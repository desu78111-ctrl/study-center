/* 플래너·엔제 검사: 데스크와 멘토 센터가 같은 좌석도에서 함께 검사하고, 기록은 한곳에 모입니다.
   학생·자리는 students, 검사 기록은 checks/{날짜}_{종류}_{학생} (멘토 센터 저장소 bestian_mc_docs, 로그인한 선생님만).
   시험: node --test tests/check.test.js */
(function(root){
'use strict';
var KIND={planner:'플래너',nje:'엔제'},WHERE={desk:'데스크',mentor:'멘토'};
var ROOMS=[
 {name:'1열람실',cols:6,rows:[[16,17,18,'',14,15],[19,20,21,'',12,13],[22,23,24,'',11,''],[25,26,27,'',9,10],[28,29,30,'',7,8],[31,32,33,'',5,6],[34,35,36,'',3,4],[37,38,'','문',2,1]]},
 {name:'2열람실',cols:6,rows:[['',52,53,'',50,51],[54,55,56,'',48,49],[57,58,59,'','',47],[60,61,62,'',45,46],[63,64,65,'',43,44],[66,67,68,'',41,42],[69,70,71,'',39,40],[72,73,74,75,'','문']]},
 {name:'3열람실 · 남자',cols:7,rows:[['',82,83,84,85,86,87],['문',76,77,78,79,80,81]]},
 {name:'4열람실 · 여자',cols:7,rows:[[96,95,94,'',93,92,91],[97,98,99,'문',88,89,90]]}];
function pad(n){return ('0'+n).slice(-2)}
/* 독서실 하루는 새벽 1시 10분에 바뀐다 */
function bizDay(ms){var d=new Date(ms-70*60000);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function docId(date,kind,sid){return date+'_'+kind+'_'+sid}
/* 자리 번호 → 학생. 자리가 없거나 겹친 학생은 rest */
function seating(students){var by={},rest=[];students.forEach(function(s){var n=Math.round(Number(s.seat));if(n>=1&&n<=99&&!by[n])by[n]=s;else rest.push(s)});
  rest.sort(function(a,b){return a.name.localeCompare(b.name,'ko')});return {by:by,rest:rest}}
/* 한 종류의 취합 */
function summary(students,checks,kind){var o={total:students.length,done:0,desk:0,mentor:0,member:[0,0],other:[0,0],left:[]},c={};
  checks.forEach(function(x){if(x.kind===kind&&x.done)c[x.sid]=x});
  students.forEach(function(s){var x=c[s.id],g=s.member?o.member:o.other;g[1]++;if(x){o.done++;g[0]++;o[x.where==='desk'?'desk':'mentor']++}else o.left.push(s)});
  o.left.sort(function(a,b){return (Number(a.seat)||999)-(Number(b.seat)||999)||a.name.localeCompare(b.name,'ko')});return o}
/* a번부터 b번까지에서 아직 검사 안 한 학생 */
function range(students,checks,kind,a,b){a=Number(a);b=Number(b);if(!(a>=1&&b>=1&&a<=99&&b<=99))return null;var lo=Math.min(a,b),hi=Math.max(a,b);
  return summary(students,checks,kind).left.filter(function(s){var n=Number(s.seat);return n>=lo&&n<=hi})}

/* ---------- 저장소 ---------- */
var COL='checks';
function supa(sb){return {
  students:async function(){var r=await sb.from('bestian_mc_docs').select('id,data').eq('col','students');if(r.error)throw r.error;return r.data.map(function(x){return Object.assign({},x.data,{id:x.id})}).filter(function(s){return s.name})},
  checks:async function(date){var r=await sb.from('bestian_mc_docs').select('data').eq('col',COL).eq('data->>date',date);if(r.error)throw r.error;return r.data.map(function(x){return x.data})},
  /* 두 곳에서 같은 학생을 동시에 눌러도 먼저 누른 기록이 남는다 */
  mark:async function(rec){var id=docId(rec.date,rec.kind,rec.sid),t=function(){return sb.from('bestian_mc_docs')};
    var r=await t().insert({col:COL,id:id,data:rec});if(!r.error)return;if(r.error.code!=='23505')throw r.error;
    var u=await t().update({data:rec}).eq('col',COL).eq('id',id).eq('data->>done','false');if(u.error)throw u.error},
  unmark:async function(rec){var r=await sb.from('bestian_mc_docs').update({data:rec}).eq('col',COL).eq('id',docId(rec.date,rec.kind,rec.sid)).select('id');if(r.error)throw r.error;if(!r.data.length)throw new Error('NOT_SAVED')},
  watch:function(fn){sb.channel('bestian-check-'+Math.random().toString(36).slice(2)).on('postgres_changes',{event:'*',schema:'public',table:'bestian_mc_docs'},fn).subscribe()}}}
var MK='bestian_mc_mock';
function mock(){var get=function(){return JSON.parse(localStorage.getItem(MK)||'{}')},vals=function(o){return Object.keys(o||{}).map(function(k){return Object.assign({},o[k],{id:k})})};
  var put=function(rec,force){var a=get(),id=docId(rec.date,rec.kind,rec.sid);a[COL]=a[COL]||{};if(!force&&a[COL][id]&&a[COL][id].done)return;a[COL][id]=rec;localStorage.setItem(MK,JSON.stringify(a))};
  return {students:async function(){return vals(get().students).filter(function(s){return s.name})},checks:async function(d){return vals(get()[COL]).filter(function(x){return x.date===d})},
    mark:async function(r){put(r)},unmark:async function(r){put(r,true)},watch:function(fn){window.addEventListener('storage',fn)}}}

/* ---------- 화면 ---------- */
var CSS='.ck{display:grid;gap:12px;font-size:14.5px;min-width:0}.ck [hidden]{display:none!important}.ck button,.ck input{font:inherit}'
+'.ck-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.ck-bar input{padding:8px 10px;border-radius:8px;border:1px solid var(--line,#d8dfe5);background:var(--surface,#fff);color:inherit}.ck-bar input[type=number]{width:72px}'
+'.ck-kind{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.ck-kind button{border:2px solid var(--line,#d8dfe5);border-radius:12px;background:var(--surface,#fff);color:inherit;padding:10px 12px;text-align:left;cursor:pointer;display:grid;gap:2px}'
+'.ck-kind button[aria-pressed=true]{border-color:#0072b5;box-shadow:inset 0 0 0 1px #0072b5}.ck-kind b{font-size:17px}.ck-kind big{font-size:22px;font-weight:900;font-variant-numeric:tabular-nums}.ck-kind small{font-size:12.5px;opacity:.8}'
+'.ck-leg{display:flex;gap:6px 14px;flex-wrap:wrap;font-size:13px}.ck-leg span{display:inline-flex;gap:5px;align-items:center}.ck-leg i{width:18px;height:18px;border-radius:5px;border:1.5px solid}'
+'.ck-halls{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:12px;align-items:start}.ck-hall{border:1px solid var(--line,#d8dfe5);border-radius:12px;padding:10px;display:grid;gap:8px;min-width:0}.ck-hall h3{margin:0;font-size:15px;display:flex;justify-content:space-between}'
+'.ck-grid{display:grid;gap:5px}.ck-door{display:flex;align-items:center;justify-content:center;border:1px dashed var(--line,#d8dfe5);border-radius:8px;font-size:12px;opacity:.7}'
+'.ck-s{min-width:0;min-height:58px;border-radius:9px;border:1.5px solid;padding:4px 1px;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.2;overflow:hidden;touch-action:manipulation}.ck-s small{font-size:11px;font-weight:700}.ck-s b{font-size:13px;white-space:nowrap;letter-spacing:-.4px}.ck-s em{font-style:normal;font-size:10.5px;font-weight:700;white-space:nowrap}'
+'.ck .m{background:#e4f1fb;border-color:#0072b5;color:#003f66}.ck .m.on{background:#0072b5;color:#fff}.ck .o{background:#fff3d6;border-color:#b87400;color:#5a3900}.ck .o.on{background:#9a5b00;border-color:#9a5b00;color:#fff}'
+'.ck-s.e{border:1.5px dashed var(--line,#d8dfe5);color:inherit;opacity:.6;cursor:default}.ck-s:focus-visible,.ck-kind button:focus-visible{outline:3px solid #f2c100;outline-offset:1px}'
+'.ck-chips{display:flex;gap:6px;flex-wrap:wrap}.ck-chips .ck-s{min-height:0;flex-direction:row;gap:5px;padding:6px 11px}.ck-go{border:0;border-radius:8px;padding:9px 13px;background:#0072b5;color:#fff;font-weight:700;cursor:pointer}.ck-go:disabled{opacity:.5}'
+'.ck-msg{margin:0;font-size:13.5px;min-height:1.4em}.ck-msg.bad{color:#b02a37;font-weight:700}.ck summary{cursor:pointer;font-weight:700}';
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function hm(t){var d=new Date(t);return pad(d.getHours())+':'+pad(d.getMinutes())}
/* o: {store, where:'desk'|'mentor', name:()=>누가, now:()=>지금(ms)} */
function mount(el,o){
  if(!document.getElementById('ck-css')){var st=document.createElement('style');st.id='ck-css';st.textContent=CSS;document.head.appendChild(st)}
  var now=o.now||Date.now,DATE=bizDay(now()),AUTO=true,K='planner',ST=[],CK=[],loaded=false,seq=0,busy={},timer=0;
  try{if(KIND[localStorage.getItem('bestian-ck-kind')])K=localStorage.getItem('bestian-ck-kind')}catch(e){}
  el.classList.add('ck');
  el.innerHTML='<div class="ck-kind" role="group" aria-label="검사 종류"></div><div class="ck-bar"><label>날짜 <input type="date" data-f="date"></label><span>번호로 한꺼번에 <input type="number" min="1" max="99" data-f="a" placeholder="1" aria-label="시작 번호"> 번 ~ <input type="number" min="1" max="99" data-f="b" placeholder="11" aria-label="끝 번호"> 번</span><button type="button" class="ck-go" data-range>완료로 표시</button></div>'
    +'<div class="ck-leg"><span><i class="m"></i>학원 다니는 학생</span><span><i class="o"></i>스터디센터만 다니는 학생</span><span>진한 색 ✓ = 검사 완료</span></div><p class="ck-msg" role="status">불러오는 중…</p><div class="ck-halls"></div><div data-rest></div><details><summary></summary><div class="ck-chips" data-left style="margin-top:8px"></div></details>';
  var q=function(s){return el.querySelector(s)},msg=function(t,bad){q('.ck-msg').textContent=t;q('.ck-msg').className='ck-msg'+(bad?' bad':'')};
  function find(k,sid){return CK.filter(function(c){return c.kind===k&&c.sid===sid&&c.done})[0]}
  function tile(s,n){var c=find(K,s.id),ok=K==='planner'?'nje':'planner',other=find(ok,s.id);
    return '<button type="button" class="ck-s '+(s.member?'m':'o')+(c?' on':'')+'" data-sid="'+esc(s.id)+'" aria-pressed="'+!!c+'" aria-label="'+(n?n+'번 ':'')+esc(s.name)+', '+KIND[K]+' '+(c?'완료':'검사 전')+'">'+(n?'<small>'+n+'</small>':'')+'<b>'+esc(s.name)+'</b><em>'+(c?'✓ '+(WHERE[c.where]||'')+' '+hm(c.at):other?KIND[ok]+' ✓':'&nbsp;')+'</em></button>'}
  function draw(){var f=q('[data-f=date]');if(f.value!==DATE)f.value=DATE;
    q('.ck-kind').innerHTML=Object.keys(KIND).map(function(k){var s=summary(ST,CK,k);return '<button type="button" data-kind="'+k+'" aria-pressed="'+(k===K)+'"><b>'+KIND[k]+' 검사</b><big>'+s.done+' / '+s.total+'명</big><small>데스크 '+s.desk+' · 멘토 '+s.mentor+' · 남은 학생 '+s.left.length+'</small><small>학원생 '+s.member.join('/')+' · 센터만 '+s.other.join('/')+'</small></button>'}).join('');
    var m=seating(ST),sum=summary(ST,CK,K);
    q('.ck-halls').innerHTML=ROOMS.map(function(r){var t=0,d=0;var cells=r.rows.map(function(row){return row.map(function(x){if(x==='')return '<div></div>';if(x==='문')return '<div class="ck-door">문</div>';var s=m.by[x];if(!s)return '<div class="ck-s e"><small>'+x+'</small></div>';t++;if(find(K,s.id))d++;return tile(s,x)}).join('')}).join('');
      return '<div class="ck-hall"><h3><span>'+r.name+'</span><span>'+d+' / '+t+'</span></h3><div class="ck-grid" style="grid-template-columns:repeat('+r.cols+',minmax(0,1fr))">'+cells+'</div></div>'}).join('');
    q('[data-rest]').innerHTML=m.rest.length?'<b>자리 없는 학생 '+m.rest.length+'명</b><div class="ck-chips" style="margin-top:6px">'+m.rest.map(function(s){return tile(s,0)}).join('')+'</div>':'';
    q('summary').textContent=KIND[K]+' 검사 남은 학생 '+sum.left.length+'명 이름 보기';q('[data-left]').innerHTML=sum.left.map(function(s){return tile(s,Number(s.seat)||0)}).join('')}
  /* 오래 걸린 이전 응답이 새 화면을 덮지 않게 seq로 거른다 */
  async function load(){if(AUTO)DATE=bizDay(now());var my=++seq,d=DATE;
    try{var r=await Promise.all([o.store.students(),o.store.checks(d)]);if(my!==seq)return;ST=r[0];CK=r[1];if(!loaded){loaded=true;msg(ST.length?'학생을 누르면 완료로 저장되고, 데스크와 멘토 화면에 같이 보여요. 완료된 학생을 다시 누르면 취소할 수 있어요.':'등록된 학생이 없어요.')}draw()}
    catch(e){if(my===seq)msg('불러오지 못했어요. 인터넷을 확인해 주세요. 잠시 뒤 다시 시도해요.',true),loaded=false}}
  function soon(){clearTimeout(timer);timer=setTimeout(load,250)}
  function rec(s,k,d,done){return {date:d,kind:k,sid:s.id,name:s.name,seat:Number(s.seat)||0,done:done,where:o.where,by:String(o.name()||'').slice(0,40),at:new Date(now()).toISOString()}}
  async function save(list,k,done){var d=DATE,bad=[],i=0;list=list.filter(function(s){return !busy[k+s.id]});if(!list.length)return;list.forEach(function(s){busy[k+s.id]=1});msg('저장 중…');
    async function work(){while(i<list.length){var s=list[i++];try{await (done?o.store.mark:o.store.unmark)(rec(s,k,d,done))}catch(e){bad.push(s.name)}delete busy[k+s.id]}}
    await Promise.all([work(),work(),work(),work()]);await load();
    var t=list.length===1?list[0].name:list.length+'명';
    if(bad.length)msg('저장하지 못한 학생: '+bad.join(', ')+'. 다시 눌러 주세요.',true);else msg(t+' '+KIND[k]+' 검사 '+(done?'완료':'취소')+' · 저장했어요.')}
  el.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;
    if(b.dataset.kind){K=b.dataset.kind;try{localStorage.setItem('bestian-ck-kind',K)}catch(x){}draw();return}
    if(!loaded){msg('아직 불러오는 중이에요.');return}
    if(b.hasAttribute('data-range')){var l=range(ST,CK,K,q('[data-f=a]').value,q('[data-f=b]').value);if(!l){msg('1에서 99 사이의 번호를 두 칸에 넣어 주세요.',true);return}if(!l.length){msg('그 번호에는 남은 학생이 없어요.');return}
      if(confirm(KIND[K]+' 검사를 '+l.length+'명 완료로 표시할까요?\n\n'+l.map(function(s){return s.seat+' '+s.name}).join(', ')))save(l,K,true);return}
    var s=ST.filter(function(x){return x.id===b.dataset.sid})[0];if(!s)return;var c=find(K,s.id);
    if(!c){save([s],K,true);return}
    if(confirm(s.name+' '+KIND[K]+' 검사 완료를 취소할까요?\n('+(WHERE[c.where]||'')+(c.by&&c.by!==WHERE[c.where]?' '+c.by:'')+' '+hm(c.at)+' 검사)'))save([s],K,false)});
  q('[data-f=date]').addEventListener('change',function(e){AUTO=!e.target.value||e.target.value===bizDay(now());DATE=e.target.value||bizDay(now());CK=[];draw();load()});
  draw();load();o.store.watch(soon);setInterval(load,20000);window.addEventListener('focus',soon)}

var api={ROOMS:ROOMS,bizDay:bizDay,docId:docId,seating:seating,summary:summary,range:range,supa:supa,mock:mock,mount:mount};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BCheck=api;
})(this);
