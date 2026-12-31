/* 엔제 검사: 데스크와 멘토 센터가 같은 좌석도에서 함께 검사하고, 기록은 한곳에 모입니다.
   학생을 누르면 1~11번 체크 창이 뜨고, 아래 [완료]를 누르면 끝납니다. 단계 번호를 다 체크하지 않아도 완료할 수 있습니다(남은 번호는 버튼에 보임).
   단계는 students의 njeStep(1~4)에 저장합니다. 끝 번호를 바꾸려면 STEPS만 고치면 됩니다.
   학생·자리는 students, 검사 기록은 checks/{날짜}_nje_{학생} (멘토 센터 저장소 bestian_mc_docs, 로그인한 선생님만).
   시험: node --test tests/check.test.js */
(function(root){
'use strict';
var KIND='nje',WHERE={desk:'데스크',mentor:'멘토'},MAX=11,STEPS=[4,5,8,11],BASE=3; /* 1단계 1~4번 … 4단계 1~11번, 정하지 않은 학생은 3단계 기준 */
var ROOMS=[
 {name:'1열람실',cols:6,rows:[[16,17,18,'',14,15],[19,20,21,'',12,13],[22,23,24,'',11,''],[25,26,27,'',9,10],[28,29,30,'',7,8],[31,32,33,'',5,6],[34,35,36,'',3,4],[37,38,'','문',2,1]]},
 {name:'2열람실',cols:6,rows:[['',52,53,'',50,51],[54,55,56,'',48,49],[57,58,59,'','',47],[60,61,62,'',45,46],[63,64,65,'',43,44],[66,67,68,'',41,42],[69,70,71,'',39,40],[72,73,74,75,'','문']]},
 {name:'3열람실 · 남자',cols:7,rows:[['',82,83,84,85,86,87],['문',76,77,78,79,80,81]]},
 {name:'4열람실 · 여자',cols:7,rows:[[96,95,94,'',93,92,91],[97,98,99,'문',88,89,90]]}];
function pad(n){return ('0'+n).slice(-2)}
/* 독서실 하루는 새벽 1시 10분에 바뀐다 */
function bizDay(ms){var d=new Date(ms-70*60000);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function docId(date,sid){return date+'_'+KIND+'_'+sid}
/* 자리 번호 → 학생. 자리가 없거나 겹친 학생은 rest */
function seating(students){var by={},rest=[];students.forEach(function(s){var n=Math.round(Number(s.seat));if(n>=1&&n<=99&&!by[n])by[n]=s;else rest.push(s)});
  rest.sort(function(a,b){return a.name.localeCompare(b.name,'ko')});return {by:by,rest:rest}}
function step(s){var n=Number(s&&s.njeStep);return n>=1&&n<=STEPS.length&&n%1===0?n:0}
function need(s){return STEPS[(step(s)||BASE)-1]}
/* 1번부터 단계의 끝 번호까지 다 체크했는지 */
function ready(nums,end){for(var i=1;i<=end;i++)if((nums||[]).indexOf(i)<0)return false;return true}
/* 지금 기록 cur에 바꿀 것 ch만 얹는다: {on:[번호], off:[번호], done:true|false}. 두 곳에서 같은 학생을 체크해도 서로 지우지 않는다.
   완료는 선생님이 누른 대로 둔다: 번호를 덜 체크했어도, 나중에 번호나 단계를 바꿔도 그대로 */
function apply(cur,who,ch){var on=ch.on||[],off=ch.off||[],old=cur||{},nums=(old.nums||[]).filter(function(n){return off.indexOf(n)<0});
  on.forEach(function(n){if(n>=1&&n<=MAX&&nums.indexOf(n)<0)nums.push(n)});nums.sort(function(a,b){return a-b});
  var done=ch.done==null?!!old.done:ch.done;
  var r=Object.assign({},old,{date:who.date,kind:KIND,sid:who.sid,name:who.name,seat:who.seat,nums:nums,done:done});
  if(!old.at||done!==!!old.done||!done){r.where=who.where;r.by=who.by;r.at=who.at}return r}
/* 취합: done 완료, half 체크 중, left 완료 안 한 학생 */
function summary(students,checks){var o={total:students.length,done:0,half:0,desk:0,mentor:0,member:[0,0],other:[0,0],left:[]},c={};
  checks.forEach(function(x){if(x.kind===KIND)c[x.sid]=x});
  students.forEach(function(s){var x=c[s.id],g=s.member?o.member:o.other;g[1]++;if(x&&x.done){o.done++;g[0]++;o[x.where==='desk'?'desk':'mentor']++}else{if(x&&(x.nums||[]).length)o.half++;o.left.push(s)}});
  o.left.sort(function(a,b){return (Number(a.seat)||999)-(Number(b.seat)||999)||a.name.localeCompare(b.name,'ko')});return o}

/* 자리 색: 체크한 문제가 1개에서 11개로 늘수록 진한 파란색, 글자는 더 잘 보이는 쪽 */
function shade(k){if(!(k>=1))return {bg:'#ffffff',fg:'#10202e'};var q=(Math.min(k,MAX)-1)/(MAX-1)*2,a=q<1?[217,236,251]:[56,138,224],b=q<1?[56,138,224]:[0,48,120];if(q>=1)q-=1;var c=a.map(function(v,i){return Math.round(v+(b[i]-v)*q)});
  var l=c.map(function(v){v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)}),L=.2126*l[0]+.7152*l[1]+.0722*l[2];
  return {bg:'#'+c.map(function(v){return ('0'+v.toString(16)).slice(-2)}).join(''),fg:1.05/(L+.05)>=4.5?'#ffffff':'#000000'}}

/* ---------- 저장소 ---------- */
var COL='checks';
function supa(sb){var T=function(){return sb.from('bestian_mc_docs')};
  var list=async function(col){var r=await T().select('id,data').eq('col',col);if(r.error)throw r.error;return r.data.map(function(x){return Object.assign({},x.data,{id:x.id})}).filter(function(s){return s.name})};
  return {students:function(){return list('students')},mentors:function(){return list('mentors')},
  checks:async function(date){var r=await T().select('data').eq('col',COL).eq('data->>date',date);if(r.error)throw r.error;return r.data.map(function(x){return x.data})},
  /* 읽은 뒤 다른 곳에서 먼저 바꿨으면(updated_at이 다르면) 다시 읽어서 얹는다 */
  edit:async function(who,ch){var id=docId(who.date,who.sid);
    for(var i=0;i<6;i++){var g=await T().select('data,updated_at').eq('col',COL).eq('id',id).maybeSingle();if(g.error)throw g.error;
      var rec=apply(g.data&&g.data.data,who,ch);
      if(!g.data){var a=await T().insert({col:COL,id:id,data:rec});if(!a.error)return rec;if(a.error.code!=='23505')throw a.error;continue}
      var u=await T().update({data:rec}).eq('col',COL).eq('id',id).eq('updated_at',g.data.updated_at).select('id');if(u.error)throw u.error;if(u.data.length)return rec}
    throw new Error('BUSY')},
  setStep:async function(sid,n){for(var i=0;i<6;i++){var g=await T().select('data,updated_at').eq('col','students').eq('id',sid).maybeSingle();if(g.error)throw g.error;if(!g.data)throw new Error('NO_STUDENT');
      var u=await T().update({data:Object.assign({},g.data.data,{njeStep:n})}).eq('col','students').eq('id',sid).eq('updated_at',g.data.updated_at).select('id');if(u.error)throw u.error;if(u.data.length)return}
    throw new Error('BUSY')},
  watch:function(fn){sb.channel('bestian-check-'+Math.random().toString(36).slice(2)).on('postgres_changes',{event:'*',schema:'public',table:'bestian_mc_docs'},fn).subscribe()}}}
var MK='bestian_mc_mock';
function mock(){var get=function(){return JSON.parse(localStorage.getItem(MK)||'{}')},vals=function(o){return Object.keys(o||{}).map(function(k){return Object.assign({},o[k],{id:k})})},named=function(c){return vals(get()[c]).filter(function(s){return s.name})};
  return {students:async function(){return named('students')},mentors:async function(){return named('mentors')},checks:async function(d){return vals(get()[COL]).filter(function(x){return x.date===d})},
    edit:async function(who,ch){var a=get(),id=docId(who.date,who.sid);a[COL]=a[COL]||{};a[COL][id]=apply(a[COL][id],who,ch);localStorage.setItem(MK,JSON.stringify(a));return a[COL][id]},
    setStep:async function(sid,n){var a=get();a.students[sid].njeStep=n;localStorage.setItem(MK,JSON.stringify(a))},
    watch:function(fn){window.addEventListener('storage',fn)}}}

/* ---------- 화면 ---------- */
var CSS='.ck{display:grid;gap:12px;font-size:14.5px;min-width:0}.ck [hidden]{display:none!important}.ck button,.ck input,.ck select{font:inherit}'
+'.ck-bar{display:flex;gap:8px 14px;flex-wrap:wrap;align-items:center}.ck-bar input,.ck-bar select{padding:8px 10px;border-radius:8px;border:1px solid var(--line,#d8dfe5);background:var(--surface,#fff);color:inherit;width:auto}'
+'.ck-sum{border:2px solid #0072b5;border-radius:12px;padding:10px 14px;display:flex;gap:4px 16px;flex-wrap:wrap;align-items:baseline}.ck-sum b{font-size:17px}.ck-sum big{font-size:22px;font-weight:900;font-variant-numeric:tabular-nums}.ck-sum small{font-size:13px}'
+'.ck-leg{display:flex;gap:6px 14px;flex-wrap:wrap;font-size:13px}.ck-leg span{display:inline-flex;gap:5px;align-items:center}.ck-leg i:not(.ck-ramp){width:18px;height:18px;border-radius:5px;border:1.5px solid}'
+'.ck-halls{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:12px;align-items:start}.ck-hall{border:1px solid var(--line,#d8dfe5);border-radius:12px;padding:10px;display:grid;gap:8px;min-width:0}.ck-hall h3{margin:0;font-size:15px;display:flex;justify-content:space-between}'
+'.ck-grid{display:grid;gap:6px}.ck-door{display:flex;align-items:center;justify-content:center;border:1px dashed var(--line,#d8dfe5);border-radius:8px;font-size:12px;opacity:.7}'
+'.ck-s{min-width:0;min-height:58px;border-radius:9px;border:1.5px solid;padding:4px 1px;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.2;overflow:hidden;touch-action:manipulation}.ck-s small{font-size:11px;font-weight:700}.ck-s b{font-size:13px;white-space:nowrap;letter-spacing:-.4px}.ck-s em{font-style:normal;font-size:10.5px;font-weight:700;white-space:nowrap}'
+'.ck .m{border-color:#0072b5}.ck .o{border-color:#e08a00}.ck-s.m,.ck-s.o{border-width:2.5px}.ck-s.on{background:#000!important;color:#fff!important}.ck-s.m.on{border-color:#000}.ck-ramp{width:132px;height:18px;border-radius:5px;border:1px solid #0072b5}'
+'.ck-grid .lg b{font-size:11px;letter-spacing:-.8px}'
+'.ck .my{box-shadow:0 0 0 3px #d6006c}.ck-s.my small{white-space:nowrap}'
+'.ck-s.e{border:1.5px dashed var(--line,#d8dfe5);color:inherit;opacity:.6;cursor:default}.ck button:focus-visible{outline:3px solid #f2c100;outline-offset:1px}'
+'.ck-chips{display:flex;gap:8px;flex-wrap:wrap}.ck-chips .ck-s{min-height:0;flex-direction:row;gap:5px;padding:6px 11px}'
+'.ck-msg{margin:0;font-size:13.5px;min-height:1.4em}.ck-msg.bad{color:#b02a37;font-weight:700}.ck summary{cursor:pointer;font-weight:700}'
+'.ck-dlg{border:0;border-radius:16px;padding:0;width:min(440px,calc(100vw - 24px));max-height:calc(100dvh - 24px);background:var(--surface,#fff);color:var(--fg,#1d2328);box-shadow:0 18px 60px rgba(0,0,0,.35)}.ck-dlg::backdrop{background:rgba(15,25,35,.55)}'
+'.ck-in{padding:16px;display:grid;gap:12px}.ck-hd{display:flex;justify-content:space-between;align-items:center;gap:8px}.ck-hd h3{margin:0;font-size:20px}.ck-x{border:0;background:none;color:inherit;font-size:20px!important;width:44px;height:44px;cursor:pointer}'
+'.ck-nums{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.ck-nums button{min-height:58px;border-radius:12px;border:2px solid #0072b5;background:transparent;color:inherit;font-size:20px;font-weight:900;cursor:pointer;touch-action:manipulation}.ck-nums button.x{border-style:dashed}.ck-nums button[aria-pressed=true]{background:#0072b5;color:#fff;border-style:solid}'
+'.ck-row{display:flex;gap:8px;flex-wrap:wrap}.ck-row button{flex:1 1 0;min-height:42px;border-radius:10px;border:1px solid var(--line,#c5ced6);background:transparent;color:inherit;font-weight:700;cursor:pointer;white-space:nowrap}'
+'.ck-steps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}.ck-steps button{border:1.5px solid var(--line,#c5ced6);border-radius:10px;background:transparent;color:inherit;padding:7px 2px;min-height:48px;cursor:pointer;font-weight:900;line-height:1.25}.ck-steps small{display:block;font-size:12px;font-weight:500}.ck-steps button[aria-pressed=true]{background:#004f80;border-color:#004f80;color:#fff}'
+'.ck-pen{border:1.5px solid #004f80;border-radius:10px;background:transparent;color:inherit;font-weight:700;padding:8px 14px;cursor:pointer}.ck-pen[aria-pressed=true]{background:#004f80;color:#fff}.ck-paint{border:2px dashed #004f80;border-radius:12px;padding:12px;display:grid;gap:8px;max-width:560px}.ck-paint p{margin:0;font-size:13.5px}'
+'.ck-ok{border:0;border-radius:12px;min-height:56px;background:#177245;color:#fff;font-size:19px!important;font-weight:900;cursor:pointer}.ck-ok small{display:block;font-size:13px;font-weight:500}.ck-ok.part{background:transparent;color:inherit;border:2px solid #177245;padding:6px}.ck-st{margin:0;text-align:center;font-weight:700}';
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function hm(t){var d=new Date(t);return pad(d.getHours())+':'+pad(d.getMinutes())}
function seq(a,b){var o=[];for(;a<=b;a++)o.push(a);return o}
/* o: {store, where:'desk'|'mentor', mentor:로그인한 멘토 id 또는 '', name:()=>누가, now:()=>지금(ms)} */
function mount(el,o){
  if(!document.getElementById('ck-css')){var st=document.createElement('style');st.id='ck-css';st.textContent=CSS;document.head.appendChild(st)}
  var now=o.now||Date.now,DATE=bizDay(now()),AUTO=true,ST=[],MT=[],CK=[],loaded=false,turn=0,timer=0,OPEN='',queue=Promise.resolve(),wait=0,failed=false,MY=o.mentor||'',PEN=0;
  if(!MY)try{MY=localStorage.getItem('bestian-ck-mentor')||''}catch(e){}
  el.classList.add('ck');
  el.innerHTML='<div class="ck-sum"></div><div class="ck-bar"><label>날짜 <input type="date" data-f="date"></label><label data-pick>멘티 표시 <select data-f="mentor"></select></label><button type="button" class="ck-pen" data-pen aria-pressed="false">단계 정하기</button></div><div class="ck-paint" hidden></div>'
    +'<div class="ck-leg"><span>1문제 <i class="ck-ramp" style="background:linear-gradient(90deg,'+shade(1).bg+','+shade(6).bg+','+shade(MAX).bg+')"></i> 11문제</span><span><i style="background:#000;border-color:#000"></i>완료</span><span><i style="border:3px solid #0072b5"></i>파란 테두리 학원 다니는 학생</span><span><i style="border:3px solid #e08a00"></i>주황 테두리 스터디센터만 다니는 학생</span><span data-myleg><i class="my" style="border-color:transparent"></i>★ <b data-myname></b></span></div><p class="ck-msg" role="status">불러오는 중…</p><div class="ck-halls"></div><div data-rest></div><details><summary></summary><div class="ck-chips" data-left style="margin-top:8px"></div></details>'
    +'<dialog class="ck-dlg" aria-labelledby="ck-t"><div class="ck-in"></div></dialog>';
  var q=function(s){return el.querySelector(s)},dlg=q('dialog'),msg=function(t,bad){q('.ck-msg').textContent=t;q('.ck-msg').className='ck-msg'+(bad?' bad':'')};
  q('[data-pick]').hidden=!!o.mentor;
  function find(sid){return CK.filter(function(c){return c.kind===KIND&&c.sid===sid})[0]}
  function stu(sid){return ST.filter(function(x){return x.id===sid})[0]}
  function mine(s){return !!MY&&s.mentorId===MY}
  function steps(cur,attr){return '<div class="ck-steps" role="group" aria-label="단계">'+STEPS.map(function(e,i){return '<button type="button" data-k="'+attr+i+'" data-'+attr+'="'+(i+1)+'" aria-pressed="'+(cur===i+1)+'">'+(i+1)+'단계<small>1~'+e+'번'+(attr==='pick'?' · '+ST.filter(function(s){return step(s)===i+1}).length+'명':'')+'</small></button>'}).join('')+'</div>'}
  function tile(s,n){var c=find(s.id)||{},k=(c.nums||[]).length,my=mine(s),sh=shade(k);
    return '<button type="button" class="ck-s '+(s.member?'m':'o')+(c.done?' on':'')+(my?' my':'')+(s.name.length>3?' lg':'')+'" style="background:'+sh.bg+';color:'+sh.fg+'" data-sid="'+esc(s.id)+'" aria-label="'+(n?n+'번 ':'')+esc(s.name)+(my?', 내 멘티':'')+', 엔제 '+(c.done?'완료':k?k+'문제 체크':'검사 전')+', '+(step(s)?step(s)+'단계':'단계 미정')+'"><small>'+(my?'★':'')+(n||'')+'</small><b>'+esc(s.name)+'</b><em>'+(PEN?(step(s)?step(s)+'단계':'미정'):c.done?'✓ '+(k&&!ready(c.nums,need(s))?k+'/'+need(s):k?k+'문제':'완료'):k?(k>=need(s)?k+'문제':k+'/'+need(s)):step(s)?step(s)+'단계':'미정')+'</em></button>'}
  function draw(){var f=q('[data-f=date]');if(f.value!==DATE)f.value=DATE;
    var sum=summary(ST,CK),m=seating(ST),me=ST.filter(mine),ms=summary(me,CK),mn=(MT.filter(function(x){return x.id===MY})[0]||{}).name||'';
    q('.ck-sum').innerHTML='<b>엔제 검사</b><big>'+sum.done+' / '+sum.total+'명 완료</big>'+(me.length?'<small><b style="color:#d6006c;font-size:14px">★ '+(o.mentor?'내':esc(mn)+' 멘토')+' 멘티 '+ms.done+' / '+ms.total+'</b></small>':'')+'<small>체크 중 '+sum.half+' · 데스크 '+sum.desk+' · 멘토 '+sum.mentor+'</small><small>학원생 '+sum.member.join('/')+' · 센터만 '+sum.other.join('/')+'</small>';
    var sel=q('[data-f=mentor]'),h='<option value="">표시 안 함</option>'+MT.map(function(x){return '<option value="'+esc(x.id)+'">'+esc(x.name)+' 멘토</option>'}).join('');if(sel._h!==h){sel._h=h;sel.innerHTML=h}sel.value=mn?MY:'';
    q('[data-pen]').setAttribute('aria-pressed',String(!!PEN));q('[data-pen]').textContent=PEN?'단계 정하기 끝내기':'단계 정하기';q('.ck-paint').hidden=!PEN;
    if(PEN)q('.ck-paint').innerHTML='<p><b>단계를 고른 다음 학생을 차례로 누르세요.</b> 아직 안 정한 학생 '+ST.filter(function(s){return !step(s)}).length+'명은 '+BASE+'단계(1~'+STEPS[BASE-1]+'번) 기준으로 검사해요.</p>'+steps(PEN,'pick');
    q('[data-myleg]').hidden=!me.length;q('[data-myname]').textContent=o.mentor?'내 멘티':mn+' 멘토의 멘티';
    q('.ck-halls').innerHTML=ROOMS.map(function(r){var t=0,d=0;var cells=r.rows.map(function(row){return row.map(function(x){if(x==='')return '<div></div>';if(x==='문')return '<div class="ck-door">문</div>';var s=m.by[x];if(!s)return '<div class="ck-s e"><small>'+x+'</small></div>';t++;if((find(s.id)||{}).done)d++;return tile(s,x)}).join('')}).join('');
      return '<div class="ck-hall"><h3><span>'+r.name+'</span><span>'+d+' / '+t+'</span></h3><div class="ck-grid" style="grid-template-columns:repeat('+r.cols+',minmax(0,1fr))">'+cells+'</div></div>'}).join('');
    q('[data-rest]').innerHTML=m.rest.length?'<b>자리 없는 학생 '+m.rest.length+'명</b><div class="ck-chips" style="margin-top:6px">'+m.rest.map(function(s){return tile(s,0)}).join('')+'</div>':'';
    q('summary').textContent='완료 안 한 학생 '+sum.left.length+'명 이름 보기';q('[data-left]').innerHTML=sum.left.map(function(s){return tile(s,Number(s.seat)||0)}).join('');
    sheet()}
  /* 번호 체크 창 */
  function sheet(){if(!OPEN)return;var s=stu(OPEN);if(!s){close();return}var c=find(OPEN)||{},nums=c.nums||[],end=need(s),ok=ready(nums,end),left=seq(1,end).filter(function(n){return nums.indexOf(n)<0});
    var act=document.activeElement,key=act&&dlg.contains(act)?act.getAttribute('data-k'):null;
    q('.ck-in').innerHTML='<div class="ck-hd"><h3 id="ck-t">'+(Number(s.seat)?Number(s.seat)+'번 ':'')+esc(s.name)+'</h3><button type="button" class="ck-x" data-k="x" data-close aria-label="닫기">✕</button></div>'
      +steps(step(s),'step')+(step(s)?'':'<p class="ck-st" style="font-size:13.5px">단계가 아직 없어 '+BASE+'단계 기준으로 검사해요.</p>')
      +'<div class="ck-nums" role="group" aria-label="푼 번호">'+seq(1,MAX).map(function(n){return '<button type="button" data-k="n'+n+'" data-n="'+n+'"'+(n>end?' class="x"':'')+' aria-pressed="'+(nums.indexOf(n)>-1)+'" aria-label="'+n+'번">'+n+'</button>'}).join('')+'</div>'
      +'<div class="ck-row"><button type="button" data-k="a1" data-all="'+end+'">1~'+end+'번 모두</button>'+(end<MAX?'<button type="button" data-k="a11" data-all="11">1~11번 모두</button>':'')+'<button type="button" data-k="a0" data-all="0">모두 지우기</button></div>'
      +(c.done?'<p class="ck-st" style="color:#177245">✓ 완료 · '+(WHERE[c.where]||'')+(c.by&&c.by!==WHERE[c.where]?' '+esc(c.by):'')+' '+hm(c.at)+'</p><div class="ck-row"><button type="button" data-k="undo" data-undo>완료 취소</button><button type="button" data-k="x2" data-close>닫기</button></div>'
        :'<button type="button" class="ck-ok'+(ok?'':' part')+'" data-k="ok" data-ok>완료'+(ok?'':'<small>'+(left.length===end?'번호 체크 없이 완료':'남은 번호 '+left.join(', '))+'</small>')+'</button>');
    if(key){var b=dlg.querySelector('[data-k="'+key+'"]')||dlg.querySelector('[data-ok],[data-close]');if(b)b.focus()}}
  function close(){OPEN='';if(dlg.open)dlg.close()}
  /* 오래 걸린 이전 응답이나 저장 중인 체크를 덮지 않게 거른다 */
  async function load(){if(AUTO&&!OPEN)DATE=bizDay(now());var my=++turn,d=DATE;
    try{var r=await Promise.all([o.store.students(),o.store.checks(d),o.store.mentors()]);if(my!==turn||wait)return;ST=r[0];CK=r[1];MT=r[2].sort(function(a,b){return a.name.localeCompare(b.name,'ko')});if(!loaded){loaded=true;msg(ST.length?'학생을 누르고 푼 번호를 체크한 다음 [완료]를 누르세요. 체크는 바로 저장되고, 데스크와 멘토 화면에 같이 보여요.':'등록된 학생이 없어요.')}draw()}
    catch(e){if(my===turn){msg('불러오지 못했어요. 인터넷을 확인해 주세요. 잠시 뒤 다시 시도해요.',true);loaded=false}}}
  function soon(){clearTimeout(timer);timer=setTimeout(load,250)}
  /* 누르면 화면에 먼저 보이고, 저장은 누른 순서대로 한다 */
  function change(s,ch,say){var who={date:DATE,sid:s.id,name:s.name,seat:Number(s.seat)||0,where:o.where,by:String(o.name()||'').slice(0,40),at:new Date(now()).toISOString()},old=find(s.id),rec=apply(old,who,ch);
    CK=CK.filter(function(c){return c!==old}).concat([rec]);wait++;msg('저장 중…');draw();
    queue=queue.then(function(){return o.store.edit(who,ch)}).then(function(){if(!failed)msg(s.name+' '+say+' · 저장했어요.')},function(){failed=true;close();
        msg(s.name+' 학생 체크를 저장하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.',true)})
      .then(function(){wait--;if(!wait){failed=false;load()}})}
  function setStep(s,n){if(step(s)===n)return;var next=Object.assign({},s,{njeStep:n});ST=ST.map(function(x){return x===s?next:x});wait++;msg('저장 중…');
    draw();
    queue=queue.then(function(){return o.store.setStep(s.id,n)}).then(function(){if(!failed)msg(s.name+' '+n+'단계(1~'+STEPS[n-1]+'번) · 저장했어요.')},function(){failed=true;close();msg(s.name+' 학생 단계를 저장하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.',true)})
      .then(function(){wait--;if(!wait){failed=false;load()}})}
  el.addEventListener('click',function(e){if(e.target===dlg){close();return}var b=e.target.closest('button');if(!b)return;
    if(b.hasAttribute('data-close')){close();return}
    if(b.hasAttribute('data-pen')){PEN=PEN?0:1;draw();return}
    if(b.dataset.pick){PEN=Number(b.dataset.pick);draw();return}
    if(b.dataset.sid){if(!loaded){msg('아직 불러오는 중이에요.');return}if(!stu(b.dataset.sid))return;if(PEN){setStep(stu(b.dataset.sid),PEN);return}OPEN=b.dataset.sid;sheet();dlg.showModal();return}
    var s=stu(OPEN);if(!s)return;var c=find(OPEN)||{},nums=c.nums||[];
    if(b.dataset.step){setStep(s,Number(b.dataset.step));return}
    if(b.dataset.n){var n=Number(b.dataset.n),has=nums.indexOf(n)>-1;change(s,has?{off:[n]}:{on:[n]},n+'번 '+(has?'지움':'체크'))}
    else if(b.dataset.all){var k=Number(b.dataset.all);if(k)change(s,{on:seq(1,k)},'1~'+k+'번 체크');else if((nums.length||c.done)&&confirm(s.name+' 학생이 체크한 번호를 모두 지울까요?'))change(s,{off:seq(1,MAX),done:false},'체크 모두 지움')}
    else if(b.hasAttribute('data-ok')){change(s,{done:true},'엔제 완료');close()}
    else if(b.hasAttribute('data-undo'))change(s,{done:false},'완료 취소')});
  dlg.addEventListener('close',function(){OPEN=''});
  q('[data-f=date]').addEventListener('change',function(e){AUTO=!e.target.value||e.target.value===bizDay(now());DATE=e.target.value||bizDay(now());CK=[];draw();load()});
  q('[data-f=mentor]').addEventListener('change',function(e){MY=e.target.value;try{localStorage.setItem('bestian-ck-mentor',MY)}catch(x){}draw()});
  draw();load();o.store.watch(soon);setInterval(load,20000);window.addEventListener('focus',soon)}

var api={ROOMS:ROOMS,bizDay:bizDay,docId:docId,seating:seating,step:step,need:need,ready:ready,shade:shade,apply:apply,summary:summary,supa:supa,mock:mock,mount:mount};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BCheck=api;
})(this);
