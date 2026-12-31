/* 멘토링 운영 규칙: 등원일, 첫 주 목표 시간, 사전 신청 → 배정 명단, 오늘 상담할 학생, 영단어 주간 점수.
   화면·저장소와 떨어진 계산만 둡니다. 시험: node --test tests/mentoring.test.js */
(function(root){
'use strict';
var GOAL=68,OPEN='2027-01-01',LATE=7,DAY=86400000;
function pad(n){return ('0'+n).slice(-2)}
function iso(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function date(s){return new Date(s+'T00:00:00')}
function days(a,b){return Math.round((date(b)-date(a))/DAY)}
/* "1월 6-7일", "01월 06일", "1/6", "2027-01-06" → 2027-01-06. "기존"이나 빈칸은 '' (이미 다니는 학생) */
function parseStart(t){t=String(t||'').trim();var y,m,d,r=t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if(r){y=+r[1];m=+r[2];d=+r[3]}
  else{r=t.match(/(\d{1,2})\s*(?:월|\/)\s*(\d{1,2})/);if(!r)return '';m=+r[1];d=+r[2];y=m>=9?2026:2027}
  var x=new Date(y,m-1,d);return x.getMonth()===m-1&&x.getDate()===d?iso(x):''}
/* 월요일 week 이 든 주(월~토)의 목표. 등원 전이면 hours 0 */
function goal(start,week){var off=start?days(week,start):0,n=Math.max(0,Math.min(6,6-off));
  return {days:n,hours:n===6?GOAL:Math.round(GOAL*n/6)}}
function school(s){return String(s||'').replace(/\s/g,'').replace(/고등학교/,'고').replace(/중학교/,'중').replace(/학년$/,'')}
function same(a,b){if(String(a.name||'').trim()!==String(b.name||'').trim())return false;var x=school(a.school),y=school(b.school);return !x||!y||x===y}
/* 사전 신청 한 줄 → 배정 명단에 넣을 학생. 신청 기록은 바꾸지 않는다 */
function toStudent(r,now){return {name:r.name,school:r.school||'',member:r.member!=='비원생',cls:r.cls==='일반 관리반'?'general':'mentor',mentorId:'',start:r.start||OPEN,preregId:r.id,addedAt:now}}
function missing(rows,students){return rows.filter(function(r){return r.status==='등록 확정'&&!students.some(function(s){return s.preregId===r.id||same(r,s)})})}
/* 멘토·반 바꾸기: 일반 관리반이면 멘토가 빠지고, 멘토를 정하면 멘토링반이 된다. 저장할 두 값만 돌려준다 */
function assign(s,p){var m=p.mentorId!==undefined?p.mentorId:(s.mentorId||''),c=p.cls||s.cls||'mentor';
  if(p.cls==='general')m='';else if(p.mentorId)c='mentor';
  return {mentorId:m,cls:c}}
/* 멘토 한 명의 오늘: todo 상담할 학생(오래 못 한 순) · done 오늘 한 학생 · wait 등원 전 */
function today(o){var out={todo:[],done:[],wait:[]};
  o.students.filter(function(s){return s.mentorId===o.mentorId&&s.cls!=='general'}).forEach(function(s){
    if(s.start&&s.start>o.today){out.wait.push({s:s});return}
    var recs=o.log.filter(function(r){return r.name===s.name&&r.role==='멘토'&&r.date<=o.today}).sort(function(a,b){return (b.date+(b.addedAt||'')).localeCompare(a.date+(a.addedAt||''))});
    var last=recs[0]||null;
    if(last&&last.date===o.today){out.done.push({s:s,last:last});return}
    var gap=Math.max(0,days(last?last.date:(s.start||OPEN),o.today));
    out.todo.push({s:s,last:last,gap:gap,late:gap>=LATE})});
  out.todo.sort(function(a,b){return b.gap-a.gap||a.s.name.localeCompare(b.s.name,'ko')});
  out.wait.sort(function(a,b){return a.s.start.localeCompare(b.s.start)});
  return out}
/* 그 주에 처음 본 영단어 시험들의 점수 → "85점" / "평균 85점 (3회)" */
function vocab(list,name,week,clean){clean=clean||function(x){return String(x||'').trim()};var a=date(week),b=new Date(a);b.setDate(b.getDate()+7);
  var hit=list.filter(function(r){var t=new Date(r.addedAt);return clean(r.name)===clean(name)&&r.total>0&&t>=a&&t<b});
  if(!hit.length)return '';
  var avg=Math.round(hit.reduce(function(n,r){return n+r.correct/r.total*100},0)/hit.length);
  return hit.length===1?avg+'점':'평균 '+avg+'점 ('+hit.length+'회)'}
var api={GOAL:GOAL,OPEN:OPEN,parseStart:parseStart,goal:goal,same:same,toStudent:toStudent,missing:missing,assign:assign,today:today,vocab:vocab};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BMentoring=api;
})(this);
