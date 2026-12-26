/* 전달: 멘토 센터와 학생 센터가 같이 쓰는 규칙과 저장소 연결.
   연습 모드(?mock=1)는 이 브라우저 안에서만 돌고, 두 화면을 나란히 열면 서로 주고받는다.
   학생 맞추기 규칙은 bestian_relay_setup.sql 과 같아야 한다. 시험: node --test tests/relay.test.js */
(function(root){
'use strict';
var MAX=500,DAYS=30,PER_DAY=20,DAY=86400000,MK='bestian_relay_mock',MCK='bestian_mc_mock';
function trim(s){return String(s==null?'':s).trim()}
function school(s){return String(s==null?'':s).replace(/(고등학교|중학교|학년|고|중|[0-9]|\s|·)/g,'')}
/* 이름이 같고 학교가 어긋나지 않는 학생이 딱 한 명일 때만 돌려준다 */
function match(students,name,sch){var n=trim(name),s=school(sch);if(!n)return null;
  var l=students.filter(function(x){var t=school(x.school);return trim(x.name)===n&&(!s||!t||t===s)});
  if(l.length>1)l=s?l.filter(function(x){return school(x.school)===s}):[];
  return l.length===1?l[0]:null}
function fresh(r,now){return now-new Date(r.created_at).getTime()<DAYS*DAY}
/* 이 전달이 이 학생에게 온 것인가 */
function isForStudent(r,key,sid,mid,now){if(r.from_kind!=='staff'||r.cancelled_at||!fresh(r,now))return false;
  if(r.to_kind==='students')return true;
  if(r.to_kind==='mentee')return !!mid&&r.to_id===mid;
  if(r.to_kind==='student')return r.to_key?r.to_key===key:!!sid&&r.to_id===sid;
  return false}
/* 이 전달이 이 선생님에게 온 것인가. 멘토로 지정되지 않은 선생님(원장님 등)은 멘토 앞으로 온 것을 모두 본다 */
function isForStaff(r,email,mid){if(r.cancelled_at||(r.from_kind==='staff'&&r.from_email===email))return false;
  return r.to_kind==='mentors'||(r.to_kind==='mentor'&&(!mid||r.to_id===mid))}
/* 보낸 전달을 누가 확인했나: {done:[이름], wait:[이름] 또는 null(전체 인원을 알 수 없음)} */
function receipt(r,reads,students,mentors){var done=reads.filter(function(x){return x.relay_id===r.id}).map(function(x){return x.reader_name||'이름 없음'}),all=null;
  if(r.to_kind==='mentee')all=students.filter(function(s){return s.mentorId===r.to_id}).map(function(s){return s.name});
  else if(r.to_kind==='student'||r.to_kind==='mentor')all=done.length?[]:[r.to_name];
  else if(r.to_kind==='mentors')all=mentors.map(function(m){return m.name}).filter(function(n){return !done.some(function(d){return d.indexOf(n)>-1||n.indexOf(d)>-1})});
  if(!all)return {done:done,wait:null};
  var left=done.slice();return {done:done,wait:all.filter(function(n){var i=left.indexOf(n);if(i<0)return true;left.splice(i,1);return false})}}

/* ---------- 연습 모드 저장소 ---------- */
function read(k,d){try{return JSON.parse(root.localStorage.getItem(k))||d}catch(e){return d}}
function mget(){return read(MK,{seq:1,relay:[],reads:[]})}
function mset(s){root.localStorage.setItem(MK,JSON.stringify(s))}
function mcol(c){var a=read(MCK,{})[c]||{};return Object.keys(a).map(function(id){return Object.assign({id:id},a[id])})}
function mwho(st){var s=match(mcol('students'),st.name,st.school),m=s&&mcol('mentors').filter(function(x){return x.id===s.mentorId})[0];return {sid:s?s.id:null,mid:m?m.id:null,mname:m?m.name:null}}
function madd(o){var s=mget();mset({seq:s.seq+1,reads:s.reads,relay:s.relay.concat([Object.assign({id:s.seq,created_at:new Date().toISOString(),cancelled_at:null},o)])})}
function mread(id,reader,name){var s=mget();if(s.reads.some(function(x){return x.relay_id===id&&x.reader===reader}))return;mset(Object.assign({},s,{reads:s.reads.concat([{relay_id:id,reader:reader,reader_name:name,read_at:new Date().toISOString()}])}))}
function must(r){if(r.error)throw r.error;return r.data}

/* ---------- 학생 센터 ---------- */
function student(db,mock){return {
  inbox:async function(st){
    if(!mock)return must(await db.rpc('bestian_relay_inbox',{p_student:String(st.id),p_name:st.name,p_school:st.school}));
    var s=mget(),w=mwho(st),now=Date.now(),key=String(st.id);
    return {mentor:w.mname,
      items:s.relay.filter(function(r){return isForStudent(r,key,w.sid,w.mid,now)}).map(function(r){return Object.assign({},r,{read:s.reads.some(function(x){return x.relay_id===r.id&&x.reader==='u:'+key})})}),
      sent:s.relay.filter(function(r){return r.from_kind==='student'&&r.student_key===key&&fresh(r,now)}).map(function(r){return Object.assign({},r,{read:s.reads.some(function(x){return x.relay_id===r.id})})})}},
  ack:async function(st,id){if(mock){mread(id,'u:'+st.id,st.name);return}
    must(await db.rpc('bestian_relay_ack',{p_student:String(st.id),p_name:st.name,p_school:st.school,p_id:id}))},
  send:async function(st,body){
    if(!mock)return must(await db.rpc('bestian_relay_send',{p_student:String(st.id),p_name:st.name,p_school:st.school,p_body:body}));
    var key=String(st.id),w=mwho(st),to=w.mname||'멘토 전체';
    if(mget().relay.filter(function(r){return r.student_key===key&&Date.now()-new Date(r.created_at).getTime()<DAY}).length>=PER_DAY)throw new Error('RELAY_LIMIT');
    madd({from_kind:'student',from_name:st.name,student_key:key,student_id:w.sid,to_kind:w.mid?'mentor':'mentors',to_id:w.mid,to_name:to,body:trim(body)});return {to_name:to}}}}

/* ---------- 멘토 센터 ---------- */
function staff(sb,mock,me){return {
  load:async function(){
    if(mock){var s=mget();return {relay:s.relay.slice().reverse(),reads:s.reads}}
    var since=new Date(Date.now()-DAYS*DAY).toISOString();
    var list=must(await sb.from('bestian_relay').select('*').gte('created_at',since).order('id',{ascending:false}).limit(1000));
    var reads=[],from=0,step=1000,part;if(!list.length)return {relay:[],reads:[]};
    do{part=must(await sb.from('bestian_relay_reads').select('relay_id,reader,reader_name').gte('relay_id',list[list.length-1].id).order('relay_id').order('reader').range(from,from+step-1));reads=reads.concat(part);from+=step}while(part.length===step);
    return {relay:list,reads:reads}},
  send:async function(o){var row={from_kind:'staff',to_kind:o.to_kind,to_id:o.to_id||null,to_key:o.to_key||null,to_name:o.to_name,body:trim(o.body)};
    if(mock){madd(Object.assign({from_name:me.name,from_email:me.email},row));return}must(await sb.from('bestian_relay').insert(row))},
  read:async function(id){if(mock){mread(id,'s:'+me.email,me.name);return}
    must(await sb.from('bestian_relay_reads').upsert({relay_id:id,reader:'s:'+me.email},{onConflict:'relay_id,reader',ignoreDuplicates:true}))},
  cancel:async function(id){var at=new Date().toISOString();
    if(mock){var s=mget();mset(Object.assign({},s,{relay:s.relay.map(function(r){return r.id===id?Object.assign({},r,{cancelled_at:at}):r})}));return}
    var d=must(await sb.from('bestian_relay').update({cancelled_at:at}).eq('id',id).select('id'));if(!d.length)throw new Error('NOT_MINE')},
  watch:function(fn){if(mock){root.addEventListener('storage',function(e){if(e.key===MK)fn()});return}
    try{sb.channel('bestian-relay').on('postgres_changes',{event:'*',schema:'public',table:'bestian_relay'},fn).on('postgres_changes',{event:'*',schema:'public',table:'bestian_relay_reads'},fn).subscribe()}catch(e){/* 30초마다 다시 읽으므로 끊겨도 늦게라도 뜬다 */}}}}

var api={MAX:MAX,MK:MK,school:school,match:match,isForStudent:isForStudent,isForStaff:isForStaff,receipt:receipt,student:student,staff:staff};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BRelay=api;
})(typeof window!=='undefined'?window:globalThis);
