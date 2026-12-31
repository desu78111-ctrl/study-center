/* 나가기 허락: 시간표와 계산 (학생 화면·데스크 화면이 같이 쓴다)
   공부 시간이 바뀌면 아래 WEEKDAY / SATURDAY 만 고치면 된다. 여기 없는 시간은 모두 자유 이동. */
(function(root){
"use strict";
var WEEKDAY=[['09:00','10:30','1교시'],['10:40','12:00','2교시'],['13:00','14:20','3교시'],['14:30','15:50','4교시'],
  ['16:00','17:30','5교시'],['18:30','19:50','6교시'],['20:00','21:20','7교시'],['21:30','22:50','8교시']];
var SATURDAY=[['09:00','12:00','모의고사'],['13:00','15:00','오답 정리']];
/* 지점 설정(bestian-branch.js)에 다른 시간표가 있으면 그것을 쓴다 */
var BR=root&&root.BRANCH||{};WEEKDAY=BR.weekday||WEEKDAY;SATURDAY=BR.saturday||SATURDAY;
var AUTO='쉬는 시간 자동 취소';
function min(t){var p=t.split(':');return +p[0]*60+ +p[1]}
function plan(d){var w=d.getDay();return w===0?[]:w===6?SATURDAY:WEEKDAY}
/* 지금이 공부 시간이면 {study:true,name,end}, 아니면 {study:false,name,next(다음 공부 시작 또는 null)} */
function at(d){var m=d.getHours()*60+d.getMinutes(),p=plan(d);
  for(var i=0;i<p.length;i++){var s=min(p[i][0]),e=min(p[i][1]);
    if(m>=s&&m<e)return {study:true,name:p[i][2],end:p[i][1]};
    if(m<s){var gap=i?s-min(p[i-1][1]):0;
      return {study:false,name:!i?'자율 시간':gap<40?'쉬는 시간':m<15*60?'점심시간':'저녁시간',next:p[i][0]}}}
  return {study:false,name:'자율 시간',next:null}}
/* wait 기다림 · out 나가 있음 · late 시간 지남 · back 돌아옴 · deny 거절 · cancel 취소 */
function state(r,now){
  if(r.status==='new')return 'wait';
  if(r.status==='doing')return r.leave_until&&new Date(r.leave_until).getTime()<=now?'late':'out';
  if(r.status==='done')return 'back';
  return r.reply&&r.done_by!=='학생'&&r.done_by!==AUTO?'deny':'cancel'}
function stats(list,sid,now){var c=0,ms=0;list.forEach(function(r){if(r.kind!=='leave'||r.student_id!==sid||!r.leave_at)return;
    c++;ms+=Math.max(0,(r.done_at?new Date(r.done_at).getTime():now)-new Date(r.leave_at).getTime())});
  return {count:c,min:Math.round(ms/60000)}}
var api={WEEKDAY:WEEKDAY,SATURDAY:SATURDAY,AUTO:AUTO,at:at,state:state,stats:stats};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BLeave=api;
})(this);
