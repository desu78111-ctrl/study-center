/* 멘토 센터 #consult "상담기록부" 탭. 화면 본문은 공개 저장소에 두지 않고 로그인한 뒤 서버(bestian_private_pages)에서 받습니다.
   누가 무엇을 볼 수 있는지는 서버 권한(bestian_consult_setup.sql)이 정합니다. 시험: node --test tests/consult.test.js */
(function(root){
'use strict';
var COLS={consultations:'consult',mock_records:'consultmock',mock_meta:'consultmeta'};
/* 배정 명단의 "소하고2"는 2026년 학년이라 2027년에는 한 학년 올린다. "예비고1"처럼 적힌 것은 그대로 */
function grade(school){var s=String(school||'').replace(/\s/g,''),m=/예비(?:고)?([123])/.exec(s);if(m)return '고'+m[1];
  m=/고\/?([123])/.exec(s);if(m)return m[1]==='3'?'졸업':'고'+(+m[1]+1);return /중\/?3/.test(s)?'고1':''}
function schoolName(s){return String(s||'').replace(/\s*예비\s*(고|중)?\s*\d?\s*$/,'').replace(/[\s\/]*\d\s*(학년)?\s*$/,'').trim()}
function roster(students,mentors){var M={};mentors.forEach(function(m){M[m.id]=m.name});
  return students.filter(function(s){return s.name}).map(function(s){return {id:s.id,name:s.name,school:schoolName(s.school),grade:grade(s.school),mentorId:M[s.mentorId]?s.mentorId:'',mentor:M[s.mentorId]||''}})
    .sort(function(a,b){return a.name.localeCompare(b.name,'ko')||a.school.localeCompare(b.school,'ko')})}
var api={COLS:COLS,grade:grade,schoolName:schoolName,roster:roster};
if(typeof module!=='undefined'&&module.exports){module.exports=api;return}

var box=null,started=false,cbs=[],last=null,st=null,mt=null;
function say(t){box.textContent='';var p=document.createElement('p');p.style.cssText='margin:0;padding:24px;color:var(--muted)';p.textContent=t;box.appendChild(p)}
async function body(){
  if(/[?&]mock=1/.test(location.search)){var f=await fetch('_consult.html');if(!f.ok)throw new Error('연습 모드에는 상담기록부 화면이 없어요.');return f.text()}
  var r=await root.__mcSupabase.from('bestian_private_pages').select('body').eq('id','consult').maybeSingle();
  if(r.error||!r.data)throw new Error('상담기록부를 불러오지 못했어요. 새로고침해 보세요.');
  if(typeof DecompressionStream==='undefined')throw new Error('이 브라우저는 오래되어 상담기록부를 열 수 없어요. 크롬을 최신으로 바꿔 주세요.');
  var bin=atob(r.data.body),u=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text()}
function tell(){if(!st||!mt)return;last=roster(root.__mcMine.only(st),mt);cbs.forEach(function(f){f(last)})}
async function start(){
  if(started)return;started=true;say('상담기록부를 여는 중…');
  try{
    var db=await root.claude.use('db'),me=root.__mcMe();
    if(me.role!=='admin'&&!me.mentor_id){say('아직 담당 멘토가 연결되지 않아 학생이 보이지 않아요. 원장님께 계정 관리에서 연결해 달라고 하세요.');started=false;return}
    var html=await body();
    var list=function(s){return s.docs.map(function(d){return Object.assign({},d.data(),{id:d.id})})};
    db.collection('students').onSnapshot(function(s){st=list(s);tell()});
    db.collection('mentors').onSnapshot(function(s){mt=list(s);tell()});
    var cdb={collection:function(n){if(!COLS[n])throw new Error('unknown collection '+n);return db.collection(COLS[n])}};
    root.__consult={use:function(n){return n==='db'?Promise.resolve(cdb):root.claude.use(n)},admin:me.role==='admin',name:me.name||'',
      onRoster:function(f){cbs=[f];if(last)f(last)}};
    var fr=document.createElement('iframe');fr.title='상담기록부';fr.style.cssText='display:block;width:100%;height:calc(100vh - 62px);border:0;background:transparent';
    fr.srcdoc=html;box.textContent='';box.appendChild(fr);
  }catch(e){started=false;say(e&&e.message||'상담기록부를 열지 못했어요.')}}
function route(){if(location.hash!=='#consult')return;start();setTimeout(function(){var n=document.querySelector('nav');if(n&&location.hash==='#consult')root.scrollTo(0,n.offsetTop)},60)}
document.addEventListener('DOMContentLoaded',function(){box=document.getElementById('v-consult');if(!box)return;route();root.addEventListener('hashchange',route)});
})(this);
