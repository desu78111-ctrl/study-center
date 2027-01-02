/* 입시 자료: 학교나 학과를 검색하면 정시·2028 대입·면접 자료를 보여 준다. 멘토 센터와 학생 센터가 같이 쓴다.
   자료 본문은 공개 저장소에 두지 않고 데스크 서버의 bestian_private_pages('admission')에서 받는다.
   시험: node --test tests/admission.test.js */
(function(root){
'use strict';
var ASK='등록된 학생만 볼 수 있어요. 데스크에 문의하세요.';
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function key(s){return String(s||'').toLowerCase().replace(/[\s·,()\/]/g,'')}

/* ---------- 학과 낱말: 부르는 이름이 달라도 같은 학과를 찾는다 ---------- */
var SYN=[
 [/^(의대|의예과?|의학과|의학부|의과대학?)$/,'(^|[^한치수])(의예|의과대|의학과|의학부|의대)'],
 [/^(치대|치의예과?|치의학과?|치과대학)$/,'치의예|치의학|치과대|치대'],
 [/^(수의대|수의예과?|수의학과?|수의과대학)$/,'수의예|수의과|수의학|수의대'],
 [/^(한의대|한의예과?|한의학과?|한의과대학)$/,'한의예|한의과|한의학|한의대'],
 [/^(약대|약학과?|약학부|약학대학)$/,'(^|[^한제])(약학|약대)'],
 [/^(간호|간호대|간호학과?|간호과)$/,'간호'],
 [/^(교대|초등교육과?|초등교사)$/,'초등교육|교육대|교대'],
 [/^(컴공|컴퓨터|컴퓨터공학과?|컴퓨터학과|컴퓨터공)$/,'컴퓨터|컴공'],
 [/^(소프트웨어학?과?|소프트웨어학부|소웨|sw)$/i,'소프트웨어|SW'],
 [/^(ai|인공지능학?과?|인공지능학부)$/i,'인공지능|AI'],
 [/^(전전|전자전기|전기전자|전자공학과?|전기공학과?|전자과|전기과)$/,'전자공|전자전기|전기전자|전기공|전기·전자|전자·전기|전자학부|전자과|전기과'],
 [/^(화공|화학공학과?|화공생명)$/,'화학공|화공|화학·?생물공'],
 [/^(기계|기계공학과?|기계과)$/,'기계'],
 [/^(신소재|신소재공학과?|재료공학과?)$/,'신소재|재료공'],
 [/^(산공|산업공학과?)$/,'산업공|산업경영공|산업시스템'],
 [/^(무전공|자유전공학?부?|자율전공학?부?|전공자율선택)$/,'무전공|자유전공|자율전공|전공자율|광역모집'],
 [/^(미컴|신방과?|미디어학?과?|언론정보학?과?|신문방송학?과?)$/,'미디어|언론|신문방송|커뮤니케이션'],
 [/^(사복|사회복지학?과?)$/,'사회복지'],
 [/^(정외|정치외교학?과?)$/,'정치외교|정치·외교'],
 [/^(국문과?|국어국문학?과?)$/,'국어국문|국문'],[/^(영문과?|영어영문학?과?)$/,'영어영문|영문'],
 [/^(국교과?|국어교육과?)$/,'국어교육'],[/^(영교과?|영어교육과?)$/,'영어교육'],[/^(수교과?|수학교육과?)$/,'수학교육'],
 [/^(물치과?|물리치료학?과?)$/,'물리치료'],[/^(사범대학?|사범)$/,'사범|교육과'],
 [/^수학과?$/,'수학과(?![탐학])|수학부|수학교육|수학·?통계|수리과학|응용수학|금융수학'],
 [/^국어과?$/,'국어국문|국어교육|국문'],[/^영어과?$/,'영어영문|영어교육|영어학|영어과|영문'],
 [/^(물리|물리학과?)$/,'물리학과|물리학부|물리·?천문|물리교육|응용물리|물리학전공'],
 [/^(화학|화학과)$/,'화학과|화학부|화학교육|응용화학|화학전공|화학·?생'],
 [/^(사회|사회학과?)$/,'사회학과|사회과학|사회교육'],
 [/^(경찰|경찰대학?|경찰행정학?과?)$/,'경찰']];
/* 글자 사이에 띄어쓰기나 줄바꿈이 끼어 있어도 찾는다 */
function loose(p){return p.split(/(\[[^\]]*\]|\(\?[!=])/).map(function(x,i){return i%2?x:x.replace(/([가-힣A-Za-z0-9])(?=[가-힣A-Za-z0-9])/g,'$1\\s*')}).join('')}
function term(q){var k=String(q).replace(/\s/g,''),h=SYN.filter(function(s){return s[0].test(k)})[0],p;
  if(h)p=h[1];else{p=k.length>3?k.replace(/(학과|학부|전공|과)$/,''):k.length===3?k.replace(/과$/,''):k;p=p.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}
  return new RegExp(loose(p),'i')}
function cellText(c){if(typeof c==='string')return c;
  return c.map(function(x){return typeof x==='string'?x:x.h.join(' ')+' '+x.r.map(function(r){return r.map(function(v){return Array.isArray(v)?v[0]:v}).join(' ')}).join(' ')}).join('\n')}

/* ---------- 표: 셀 = [내용, 세로칸, 가로칸, 시작열] ---------- */
/* 고른 줄만 남기고 합친 칸을 다시 맞춘다 */
function pick(rows,keep){var at=keep||rows.map(function(_,i){return i}),out=at.map(function(){return []});
  rows.forEach(function(r,o){r.forEach(function(c){var in_=[];at.forEach(function(x,i){if(x>=o&&x<o+c[1])in_.push(i)});
    if(in_.length)out[in_[0]].push([c[0],in_.length,c[2],c[3]])})});
  out.forEach(function(r){r.sort(function(a,b){return a[3]-b[3]})});return out}
/* 낱말이 들어 있는 줄 번호 */
function hits(rows,re){var on={};rows.forEach(function(r,o){r.forEach(function(c){if(re.test(cellText(c[0])))for(var i=o;i<o+c[1]&&i<rows.length;i++)on[i]=1})});
  return Object.keys(on).map(Number).sort(function(a,b){return a-b})}
/* 머리글에서 대학명 칸을 빼고, 열마다 이름 길을 만든다 */
function head(sec){var h=sec.h.map(function(r){return r.filter(function(c){return c[3]!==sec.u})}),n=0,path=[];
  h.forEach(function(r){r.forEach(function(c){for(var i=c[3];i<c[3]+c[2];i++){n=Math.max(n,i+1);var t=c[0].replace(/\s+/g,' ');if(t)(path[i]=path[i]||[]).push(t)}})});
  return {rows:h,n:n,path:path}}

/* ---------- 찾기 ---------- */
function names(u){return [u.n].concat(String(u.a||'').split(/\s+/)).filter(Boolean).map(key)}
function findUniv(D,q){var k=key(q);if(k.length<1)return [];
  var ex=[],pre=[],inc=[];D.univ.forEach(function(u){var n=names(u);
    if(n.indexOf(k)>-1||n.indexOf(k+'대')>-1||n.indexOf(k.replace(/학교$/,''))>-1)ex.push(u);
    else if(n.some(function(x){return x.indexOf(k)===0}))pre.push(u);
    else if(k.length>1&&n.some(function(x){return x.indexOf(k)>0}))inc.push(u)});
  return ex.concat(pre,inc)}
/* '항공', '경찰'처럼 학과 이름으로도 쓰는 말은 '대'를 붙여 짐작하지 않는다 */
var BOTH=/^(항공|경찰|해양|체육|교통|공학|의|약|한의|치|수의|교)$/;
function exact(D,q){var k=key(q);if(BOTH.test(k))return [];return D.univ.filter(function(u){var n=names(u);return n.indexOf(k)>-1||n.indexOf(k+'대')>-1||(/학교$/.test(k)&&n.indexOf(k.replace(/학교$/,''))>-1)})}
/* 검색어를 학교와 학과로 나눈다: "인하대 의예과", "인하대의예과", "의예과", "인하" */
function parse(D,q){q=String(q||'').trim();if(!q)return {univ:[],dept:''};
  var e=exact(D,q);if(e.length)return {univ:e,dept:''};
  var w=q.split(/\s+/),i;for(i=w.length-1;i>0;i--){e=exact(D,w.slice(0,i).join(''));if(e.length)return {univ:e,dept:w.slice(i).join(' ')};e=exact(D,w.slice(i).join(''));if(e.length)return {univ:e,dept:w.slice(0,i).join(' ')}}
  var k=key(q),best=null;D.univ.forEach(function(u){names(u).forEach(function(n){if(n.length>2&&k.indexOf(n)===0&&k.length-n.length>1&&(!best||n.length>best.l))best={l:n.length,u:u}})});
  if(best)return {univ:[best.u],dept:k.slice(best.l)};
  return {univ:[],dept:q,near:findUniv(D,q)}}
function tagged(tag,re){return !!tag&&tag.split(/\s+/).some(function(t){return re.test(t)})}
/* 한 학교에서 학과 낱말이 있는 것만 */
function deptIn(D,u,re){var s=[];u.s.forEach(function(x){var S=D.secs[x[0]],all=tagged(S.tag,re),k=all?null:hits(x[2],re);if(all||k.length)s.push([x[0],x[1],pick(x[2],k),all])});
  var i=[];u.i.forEach(function(v){if(tagged(v.tag,re)){i.push(v);return}
    var g=(v.g||[]).filter(function(r){return Array.isArray(r[1])&&r[1].some(function(t){return t.h&&/모집단위|학과|계열/.test(t.h[0])})&&re.test(cellText(r[1]))});
    var q=[];(v.q||[]).forEach(function(b){if(re.test(b[0])){q.push(b);return}var out=[],on=false;b[1].forEach(function(l){if(l[0]==='#'){on=re.test(l[1]);if(on)out.push(l)}else if(on)out.push(l)});if(out.length)q.push([b[0],out,b[2]])});
    if(g.length||q.length)i.push({t:v.t,p:v.p,g:g,q:q,part:1})});
  return {u:u,s:s,i:i}}
function findDept(D,dept,univ){var re=term(dept);return {re:re,list:(univ&&univ.length?univ:D.univ).map(function(u){return deptIn(D,u,re)}).filter(function(x){return x.s.length||x.i.length})}}

/* ---------- 그리기 ---------- */
var RE=null,NARROW=false;
function mark(t){if(!RE)return esc(t);var g=new RegExp(RE.source,'gi'),o='',p=0,m,n=0;t=String(t);
  while((m=g.exec(t))&&n++<200){if(!m[0]){g.lastIndex++;continue}var s=m.index;if(m[1]&&m[0].indexOf(m[1])===0&&m[1].length===1&&RE.source.indexOf('(^|[^')===0)s+=1;o+=esc(t.slice(p,s))+'<mark>'+esc(t.slice(s,m.index+m[0].length))+'</mark>';p=m.index+m[0].length}
  return o+esc(t.slice(p))}
/* 작은 표의 머리글은 줄 이름 칸을 빼고 적혀 있으므로 그만큼 빈칸을 앞에 둔다 */
function wide(r){return r.reduce(function(n,v){return n+(Array.isArray(v)?v[1]:1)},0)}
function mini(x){
  /* 좁은 화면에서 글이 긴 표는 줄마다 풀어서 보여 준다 */
  if(NARROW&&x.r.some(function(r){return wide(r)===x.h.length&&r.some(function(v){return String(Array.isArray(v)?v[0]:v).length>12})}))return x.r.map(function(r){var i=0;return '<div class="adm-ln">'+r.map(function(v){var a=Array.isArray(v),l=x.h.slice(i,i+(a?v[1]:1)).join('·'),o=i?'<div><i>'+esc(l)+'</i>'+mark(a?v[0]:v)+'</div>':'<b>'+mark(a?v[0]:v)+'</b>';i+=a?v[1]:1;return o}).join('')+'</div>'}).join('');
  var h=x.r.length&&wide(x.r[0])>x.h.length?[''].concat(x.h):x.h;return '<div class="adm-sc"><table class="adm-m"><thead><tr>'+h.map(function(h){return '<th>'+esc(h)+'</th>'}).join('')+'</tr></thead><tbody>'+x.r.map(function(r){return '<tr>'+r.map(function(v,i){var a=Array.isArray(v),t=a?v[0]:v;return (i?'<td':'<th')+(String(t).length<10&&String(t).indexOf('\n')<0?' class="adm-nw"':'')+(a&&v[1]>1?' colspan="'+v[1]+'"':'')+'>'+mark(t)+(i?'</td>':'</th>')}).join('')+'</tr>'}).join('')+'</tbody></table></div>'}
function cell(c){return typeof c==='string'?'<div class="adm-t">'+mark(c)+'</div>':c.map(function(x){return typeof x==='string'?'<div class="adm-t">'+mark(x)+'</div>':mini(x)}).join('')}
function isShort(c){return typeof c==='string'&&c.replace(/\s/g,'').length<=9}
function isMid(c){return typeof c==='string'&&!/[\n•]/.test(c)&&c.length<=7}
/* groups=[{name, rows}] : name이 있으면 첫 칸에 대학명을 넣는다 */
function table(sec,groups,named){var H=head(sec),n=H.rows.length;
  return '<div class="adm-sc"><table class="adm-g"><thead>'+H.rows.map(function(r,i){return '<tr>'+(named&&!i?'<th rowspan="'+n+'">대학명</th>':'')+r.filter(function(c){return c[0]!==''||n<2}).map(function(c){var up=i&&H.rows[i-1].filter(function(x){return x[3]===c[3]&&x[0]===''}).length;return '<th rowspan="'+c[1]+'" colspan="'+c[2]+'">'+esc(c[0])+'</th>'}).join('')+'</tr>'}).join('')+'</thead><tbody>'+
   groups.map(function(g){return g.rows.map(function(r,i){return '<tr'+(i?'':' class="adm-f"')+'>'+(named&&!i?'<th class="adm-u" rowspan="'+g.rows.length+'"><button type="button" data-u="'+esc(g.u)+'">'+esc(g.name)+'</button></th>':'')+r.map(function(c){return '<td rowspan="'+c[1]+'" colspan="'+c[2]+'"'+(isMid(c[0])?' class="adm-c"':'')+'>'+cell(c[0])+'</td>'}).join('')+'</tr>'}).join('')}).join('')+'</tbody></table></div>'}
/* 좁은 화면(과 열이 아주 많은 표)은 카드로: 짧은 칸은 한 줄에 나란히 */
function cards(sec,groups,named){var H=head(sec);
  function label(c){var p=H.path.slice(c[3],c[3]+c[2]).filter(Boolean),last=[],par='';p.forEach(function(x){var l=x[x.length-1];if(last.indexOf(l)<0)last.push(l);if(x.length>1)par=x[0]});return {l:last.join('·'),p:par}}
  /* 이름이 같은 칸이 잇달아 있으면(계열 | A형) 한 줄로 잇는다 */
  function join(cs){return cs.reduce(function(o,c){var p=o[o.length-1];if(p&&typeof p[0]==='string'&&typeof c[0]==='string'&&p[0]&&c[0]&&label(p).l===label(c).l&&!label(c).p)return o.slice(0,-1).concat([[p[0]+' · '+c[0],p[1],p[2],p[3]]]);return o.concat([c])},[])}
  function kv(cs){cs=join(cs);var o='',par=null,open=false;function close(){if(open){o+='</div></div>';open=false;par=null}}
    cs.forEach(function(c){if(c[0]==='')return;var L=label(c),g=L.p||(/^\d등급$/.test(H.path[c[3]]?H.path[c[3]][0]:'')?'등급별 점수':'');
      if(g&&isShort(c[0])){if(!open||par!==g){close();o+='<div class="adm-kv"><b>'+esc(g)+'</b><div class="adm-tiles">';open=true;par=g}
        o+='<span><i>'+esc(L.l.replace(/(\d)등급/g,'$1'))+'</i>'+mark(c[0])+'</span>'}
      else{close();o+='<div class="adm-kv'+(typeof c[0]==='string'?'':' adm-wd')+'"><b>'+esc(L.p?L.p+' · '+L.l:L.l)+'</b><div>'+cell(c[0])+'</div></div>'}});close();return o}
  return groups.map(function(g){var n=g.rows.length,top=[],each=g.rows.map(function(){return []});
    g.rows.forEach(function(r,i){r.forEach(function(c){if(n>1&&c[1]>=n)top.push(c);else for(var k=i;k<i+c[1]&&k<n;k++)each[k].push(c)})});
    each.forEach(function(l){l.sort(function(a,b){return a[3]-b[3]})});
    /* 모든 줄에 걸친 칸: 줄 이름보다 앞 열이면 위에, 뒤 열이면 아래에 한 번만 */
    var first=Math.min.apply(null,[].concat.apply([],each).map(function(c){return c[3]}).concat(99)),a=top.filter(function(c){return c[3]<first}),z=top.filter(function(c){return c[3]>first});
    return '<div class="adm-card">'+(named?'<h5><button type="button" data-u="'+esc(g.u)+'">'+esc(g.name)+'</button></h5>':'')+(a.length?kv(a):'')+each.map(function(l){return '<div class="adm-row">'+kv(l)+'</div>'}).join('')+(z.length?'<div class="adm-row adm-z"><small>위 줄에 모두 해당</small>'+kv(z)+'</div>':'')+'</div>'}).join('')}
function grid(sec,groups,named){return NARROW||head(sec).n>13?cards(sec,groups,named):table(sec,groups,named)}
var D=null;
function src(b,p){return '<p class="adm-src">출처: '+esc(D.by)+', 「'+esc(D.src[b])+'」 '+esc(p)+'쪽</p>'}
function box(title,inner,open,sub){return '<details class="adm-d"'+(open?' open':'')+'><summary><span>'+esc(title)+'</span>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</summary><div class="adm-in">'+inner+'</div></details>'}
function note(s){return s.n?'<p class="adm-n">'+esc(s.n)+'</p>':''}
function secBox(x,u,open){var s=D.secs[x[0]];return box(s.t,grid(s,[{rows:pick(x[2])}])+note(s)+src(s.b,s.p),open,x[1]&&x[1]!==u.n?x[1]:'')}
function ivBox(v,open){var h='';
  (v.g||[]).forEach(function(r){h+='<div class="adm-kv'+(typeof r[1]==='string'?'':' adm-wd')+'"><b>'+esc(r[0])+'</b><div>'+cell(r[1])+'</div></div>'});
  if(v.q&&v.q.length)h+='<h5 class="adm-h5">면접 질문'+(v.part?' (찾은 학과)':'')+'</h5>'+v.q.map(function(b){return '<details class="adm-q"'+(v.part||v.q.length<3?' open':'')+'><summary>'+mark(b[0]||'질문')+' <small>'+b[1].filter(function(l){return l[0]==='?'}).length+'개</small></summary>'+b[1].map(function(l){return l[0]==='#'?'<h6>'+mark(l[1])+'</h6>':'<p>'+esc(l[1])+'</p>'}).join('')+'</details>'}).join('');
  if(v.l&&v.l.length)h+='<h5 class="adm-h5">실제 나온 문제 (제시문은 책에 있어요)</h5><ul class="adm-l">'+v.l.map(function(l){return '<li>'+esc(l[0])+' <small>'+esc(l[1])+'쪽</small></li>'}).join('')+'</ul>';
  return box(v.t,h+src('i',v.p),open)}
var ORD={j:['군','일정','수능','영어','한국사','학생부','무전공'],p:['교과요약','종합요약','교과','종합','논술','교과성적','의약학','무전공','교대','과기원','사관','수능','영어','한국사']};
function order(b){return function(a,c){var x=ORD[b].indexOf(D.secs[a[0]].k),y=ORD[b].indexOf(D.secs[c[0]].k);return (x<0?50:x)-(y<0?50:y)||a[0]-c[0]}}
var PART=[['j','2027 정시','지금 지원하는 정시모집'],['p','2028 대입','2028학년도에 입학할 학생(예비 고3)'],['i','면접','2027 수시 면접 자료']];
function parts(r,part,openAll){if(r.s.length+r.i.length<3)openAll=true;return PART.map(function(P){if(part&&part!==P[0])return '';
  var l=P[0]==='i'?r.i:r.s.filter(function(x){return D.secs[x[0]].b===P[0]}).sort(order(P[0]));if(!l.length)return '';
  return '<section class="adm-p adm-'+P[0]+'"><h4>'+P[1]+' <small>'+P[2]+'</small></h4>'+l.map(function(x,i){return P[0]==='i'?ivBox(x,openAll):secBox(x,r.u,openAll||P[0]==='j'&&['군','일정','수능'].indexOf(D.secs[x[0]].k)>-1)}).join('')+'</section>'}).join('')}
function tabs(cnt,part){return '<div class="adm-chips adm-tabs" role="group" aria-label="자료 고르기">'+[['','전체']].concat(PART).map(function(P){var n=P[0]?cnt[P[0]]:cnt.j+cnt.p+cnt.i;return n||!P[0]?'<button type="button" data-part="'+P[0]+'" aria-pressed="'+(part===P[0])+'">'+P[1]+'</button>':''}).join('')+'</div>'}
function count(list){var c={j:0,p:0,i:0};list.forEach(function(r){r.s.forEach(function(x){c[D.secs[x[0]].b]++});c.i+=r.i.length});return c}
function chip(u){return '<button type="button" data-u="'+esc(u.n)+'">'+esc(u.n)+'</button>'}
function univView(u,part){var r={u:u,s:u.s,i:u.i};
  return '<div class="adm-head"><h3>'+esc(u.n)+'</h3><button type="button" class="adm-all" data-all="1">모두 펼치기</button></div>'+(u.f&&u.f.length?'<div class="adm-chips"><span>같이 보기</span>'+u.f.map(function(n){return '<button type="button" data-u="'+esc(n)+'">'+esc(n)+'</button>'}).join('')+'</div>':'')+
   '<p class="adm-hint">학과만 보려면 위에 「'+esc(u.n)+' 학과이름」처럼 이어서 적으세요.</p>'+tabs(count([r]),part)+parts(r,part,false)}
function deptView(dept,univ,part,more){var F=findDept(D,dept,univ);RE=F.re;var L=F.list,h='';
  if(!L.length){RE=null;return '<p class="adm-empty">'+(univ.length?esc(univ.map(function(u){return u.n}).join(', '))+' 자료에 ':'')+'「'+esc(dept)+'」이(가) 적힌 곳이 없어요.<br>이 책들은 학과를 모두 적지 않고 계열(인문·자연)로 묶어 둔 학교가 많아요. 학교 이름으로 찾아 보세요.</p>'+univ.map(chip).join('').replace(/^(.+)$/,'<div class="adm-chips">$1</div>')}
  var c=count(L);h+='<div class="adm-head"><h3>'+(univ.length?esc(univ.map(function(u){return u.n}).join(', '))+' · ':'')+esc(dept)+'</h3><small>'+(univ.length?'':'학교 '+L.length+'곳')+'</small></div><p class="adm-hint">이 학과가 적힌 줄만 모았어요. 학과 이름이 따로 없는 학교는 계열 기준이 적용되니 학교 이름으로도 찾아 보세요.</p>'+tabs(c,part);
  /* 학과별로 학교를 모아 둔 표(의약학·교대 등)는 학교끼리 견줄 수 있게 먼저 */
  var T={};L.forEach(function(r){r.s.forEach(function(x){if(!x[3])return;var s=D.secs[x[0]],k=s.b+s.t+head(s).n;if(part&&part!==s.b)return;(T[k]=T[k]||{s:s,g:[]}).g.push({u:r.u.n,name:x[1]||r.u.n,rows:x[2]})})});
  if(!univ.length)Object.keys(T).forEach(function(k){var t=T[k];h+=box((t.s.b==='j'?'2027 정시 · ':'2028 대입 · ')+t.s.t,grid(t.s,t.g,true)+note(t.s)+src(t.s.b,t.s.p),true,'학교 '+t.g.length+'곳')});
  var R=L.map(function(r){return univ.length?r:{u:r.u,s:r.s.filter(function(x){return !x[3]}),i:r.i}}).filter(function(r){var n=count([r]);return part?n[part]:n.j+n.p+n.i});
  if(univ.length)h+=R.map(function(r){return (univ.length>1?'<h3 class="adm-un">'+esc(r.u.n)+'</h3>':'')+parts(r,part,true)}).join('');
  else if(R.length){h+='<h3 class="adm-un">학교별 내용 <small>누르면 펼쳐져요</small></h3>'+R.slice(0,more).map(function(r){return '<details class="adm-d adm-big" data-r="'+esc(r.u.n)+'"><summary><span>'+esc(r.u.n)+'</span><small>'+[].concat(r.s.map(function(x){return D.secs[x[0]]}).map(function(s){return (s.b==='j'?'정시 ':'2028 ')+s.t.replace(/ \(.*/,'')}),r.i.length?['면접']:[]).filter(function(x,i,a){return a.indexOf(x)===i}).slice(0,4).join(' · ')+'</small></summary><div class="adm-in"></div></details>'}).join('')+(R.length>more?'<button type="button" class="adm-all" data-more="1">학교 '+(R.length-more)+'곳 더 보기</button>':'')}
  h+='';LAST=R;return h}
var LAST=[];
var INI='가나다라마바사아자차카타파하'.split('');
function ini(n){var c=n.charCodeAt(0);if(c<0xac00||c>0xd7a3)return 'A-Z';var i=Math.floor((c-0xac00)/588);return INI[[0,0,1,2,2,3,4,5,5,6,6,7,8,8,9,10,11,12,13][i]]}
var POP=['의예과','약학과','간호학과','컴퓨터공학','전자공학','반도체','인공지능','경영','경제','심리','미디어','초등교육','무전공'];
function home(){var G={};D.univ.forEach(function(u){(G[ini(u.n)]=G[ini(u.n)]||[]).push(u)});
  return '<div class="adm-chips"><span>자주 찾는 학과</span>'+POP.map(function(p){return '<button type="button" data-q="'+p+'">'+p+'</button>'}).join('')+'</div>'+
   D.common.map(function(c,i){return box(c.t,c.c.map(function(x){return typeof x==='string'?'<div class="adm-t adm-gap">'+esc(x)+'</div>':mini(x)}).join('')+src(c.b,c.p),i===0)}).join('')+
   '<h3 class="adm-un">학교 이름으로 고르기 <small>'+D.univ.length+'곳</small></h3>'+INI.concat('A-Z').filter(function(k){return G[k]}).map(function(k){return '<div class="adm-chips adm-ini"><span>'+k+'</span>'+G[k].map(chip).join('')+'</div>'}).join('')}

var CSS='.adm{--aI:var(--fg,var(--ink));--aM:var(--muted,var(--mute));--aS:var(--surface,var(--panel));--aS2:var(--surface2,var(--panel2));--aN:var(--navy,var(--blued));--aB:var(--steel,var(--blue));display:grid;gap:14px;min-width:0;color:var(--aI)}.adm>*{min-width:0}'+
'.adm h3,.adm h4,.adm h5,.adm h6,.adm p{margin:0}.adm h3{font-size:22px;font-weight:900;color:var(--aN)}.adm small{font-weight:500;color:var(--aM);font-size:13px}'+
'.adm-s{position:relative;display:flex;gap:8px}.adm-s input{flex:1;min-width:0;font:inherit;font-size:17px;padding:13px 14px;border:2px solid var(--aB);border-radius:12px;background:var(--aS);color:var(--aI)}.adm button{font:inherit;cursor:pointer}.adm-s button{border:0;border-radius:12px;background:var(--aS2);color:var(--aI);font-weight:700;padding:0 16px}'+
'.adm button:focus-visible,.adm input:focus-visible,.adm summary:focus-visible{outline:2px solid var(--aB);outline-offset:2px}'+
'.adm-out{display:grid;gap:12px;min-width:0}.adm-out>*{min-width:0}.adm-chips{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.adm-chips span{font-weight:900;font-size:13.5px;color:var(--aM);margin-right:4px}.adm-ini span{min-width:30px;text-align:center}'+
'.adm-chips button{border:1px solid var(--line);background:var(--aS);color:var(--aI);border-radius:999px;padding:7px 13px;font-size:14px;min-height:38px}.adm-chips button:hover{border-color:var(--aB)}.adm-chips button[aria-pressed=true]{background:#0072b5;border-color:#0072b5;color:#fff;font-weight:700}'+
'.adm-head{display:flex;align-items:center;gap:10px;justify-content:space-between;flex-wrap:wrap}.adm-all{border:1px solid var(--line);background:var(--aS2);color:var(--aN);font-weight:700;border-radius:8px;padding:8px 14px;min-height:40px}.adm-hint,.adm-src{font-size:13px;color:var(--aM)}.adm-un{margin-top:8px!important;font-size:18px!important}'+
'.adm-p{display:grid;gap:8px;min-width:0}.adm-p>*{min-width:0}.adm-p h4{font-size:16.5px;font-weight:900;color:var(--aN);margin-top:8px}'+
'.adm-d{border:1px solid var(--line);border-radius:12px;background:var(--aS);min-width:0}.adm-d>summary{cursor:pointer;padding:13px 16px;font-weight:900;list-style:none;display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}.adm-d>summary::-webkit-details-marker{display:none}.adm-d>summary::before{content:"▸";color:var(--aB)}.adm-d[open]>summary::before{content:"▾"}.adm-in{padding:0 14px 14px;display:grid;gap:10px;min-width:0}.adm-in>*{min-width:0}'+
'.adm .adm-sc tbody>tr>td,.adm .adm-sc tbody>tr>th{background:var(--aS);color:var(--aI);font-weight:400}.adm .adm-sc .adm-m tbody>tr>th{font-weight:700}.adm-sc{overflow-x:auto;max-width:100%}.adm table{border-collapse:collapse;font-size:13.5px;line-height:1.5}.adm-g{width:100%}.adm th,.adm td{border:1px solid var(--line);padding:6px 8px;vertical-align:middle;text-align:left;word-break:keep-all;overflow-wrap:anywhere}.adm thead th{background:var(--aS2);color:var(--aN);text-align:center;font-weight:700;white-space:pre-line;overflow-wrap:normal}.adm-g .adm-c{text-align:center;font-variant-numeric:tabular-nums;white-space:nowrap}.adm-g tr.adm-f>*{border-top:2px solid var(--aM)}'+
'.adm-g .adm-c .adm-t{white-space:nowrap}.adm-g>thead th{overflow-wrap:normal;min-width:36px}.adm-g>tbody>tr>td:not(.adm-c){min-width:120px}.adm .adm-m{width:auto;margin:4px 0;font-size:12.5px!important;font-variant-numeric:tabular-nums}.adm-m th,.adm-m td{padding:3px 7px!important;text-align:center!important;white-space:pre-line}.adm-m tbody th{font-weight:500}.adm-t{white-space:pre-line}.adm-gap+.adm-gap{margin-top:6px}'+
'.adm-m .adm-nw{white-space:nowrap}.adm-u button,.adm-card h5 button{border:0;background:none;color:var(--aN);font-weight:900;text-align:left;padding:4px 0;text-decoration:underline;text-underline-offset:3px}'+
'.adm-card{border:1px solid var(--line);border-radius:10px;padding:10px 12px;display:grid;gap:8px;min-width:0}.adm-card h5{font-size:16px}.adm-row{display:grid;gap:6px;min-width:0}.adm-row+.adm-row,.adm-kv+.adm-row{border-top:2px solid var(--line);padding-top:8px}'+
'.adm-z{background:var(--aS2);border-radius:8px;padding:8px 10px!important}.adm-kv{display:grid;grid-template-columns:96px minmax(0,1fr);gap:10px;font-size:14px;align-items:start}.adm-kv>b{color:var(--aM);font-size:13px;word-break:keep-all}@media(min-width:700px){.adm-kv{grid-template-columns:150px minmax(0,1fr)}}'+
'@media(max-width:700px){.adm-wd{grid-template-columns:minmax(0,1fr);gap:3px}}.adm-ln{border-top:1px solid var(--line);padding:8px 0;display:grid;gap:5px;font-size:14px;white-space:pre-line}.adm-ln>b{color:var(--aN)}.adm-ln i{display:block;font-style:normal;font-size:12.5px;color:var(--aM)}.adm-tiles{display:flex;flex-wrap:wrap;gap:5px}.adm-tiles span{border:1px solid var(--line);border-radius:8px;padding:2px 6px;text-align:center;font-weight:700;font-variant-numeric:tabular-nums;white-space:pre-line;min-width:36px}.adm-tiles i{display:block;font-style:normal;font-weight:500;font-size:11.5px;color:var(--aM)}'+
'.adm-n{font-size:13px;color:var(--aI);background:var(--aS2);border-radius:8px;padding:8px 11px;white-space:pre-line}.adm-h5{font-size:15px;font-weight:900;color:var(--aN)}.adm-q{border-top:1px solid var(--line);padding:8px 0}.adm-q summary{cursor:pointer;font-weight:700}.adm-q h6{font-size:14px;font-weight:900;color:var(--aN);margin:10px 0 2px}.adm-q p{font-size:14px;padding:5px 0 5px 12px;border-left:3px solid var(--line);margin:5px 0}'+
'.adm-l{margin:0;padding-left:20px;font-size:14px}.adm-empty{text-align:center;color:var(--aM);padding:28px 10px}.adm mark{background:#ffe680;color:#1d2328;border-radius:3px;padding:0 1px}.adm-foot{font-size:13px;color:var(--aM);border-top:1px solid var(--line);padding-top:12px}';

function view(st){RE=null;var P=parse(D,st.q);
  if(!st.q.trim())return home();
  if(P.univ.length===1&&!P.dept)return univView(P.univ[0],st.part);
  if(P.univ.length&&!P.dept)return '<p class="adm-hint">학교를 골라 주세요.</p><div class="adm-chips">'+P.univ.map(chip).join('')+'</div>';
  var near=P.near&&P.near.length?'<div class="adm-chips"><span>학교</span>'+P.near.slice(0,20).map(chip).join('')+'</div>':'';
  if(key(P.dept).length<2)return near||'<p class="adm-empty">두 글자 이상 적어 주세요.</p>';
  if(near&&!findDept(D,P.dept).list.length)return near;
  return near+deptView(P.dept,P.univ,st.part,st.more)}

/* ---------- 화면 붙이기 ---------- */
function mount(el,load){var st={q:'',part:'',more:30},busy=false,mq=root.matchMedia('(max-width:700px)'),t=0,doc=root.document;
  function out(){return el.querySelector('.adm-out')}
  function draw(){if(!D||!out())return;NARROW=mq.matches;out().innerHTML=view(st)}
  function go(q){st={q:q,part:'',more:30};el.querySelector('input').value=q;draw();var n=doc.querySelector('nav');root.scrollTo(0,el.offsetTop-(n?n.offsetHeight:0)-8)}
  function shell(){if(!doc.getElementById('admCss')){var s=doc.createElement('style');s.id='admCss';s.textContent=CSS;doc.head.appendChild(s)}
    el.innerHTML='<div class="adm"><div><h3>대학·학과 찾기</h3><p class="adm-hint">학교나 학과 이름을 적으면 정시, 2028 대입, 면접 자료를 모아서 보여 줘요. 예: 인하대 / 간호학과 / 인하대 의예과</p></div><form class="adm-s" role="search"><input type="search" aria-label="학교나 학과 이름" placeholder="학교나 학과 이름" autocomplete="off" enterkeyhint="search"><button type="reset">처음</button></form><div class="adm-out" aria-live="polite"></div><p class="adm-foot">'+esc(D.by)+' 자료를 '+esc(D.date)+'에 옮겨 정리했어요. 원서를 쓰기 전에는 반드시 그 대학의 모집요강을 확인하세요.</p></div>';
    var f=el.querySelector('form'),i=el.querySelector('input');
    i.addEventListener('input',function(){clearTimeout(t);t=setTimeout(function(){st={q:i.value,part:'',more:30};draw()},200)});
    f.addEventListener('submit',function(e){e.preventDefault();clearTimeout(t);st={q:i.value,part:'',more:30};draw();i.blur()});
    f.addEventListener('reset',function(e){e.preventDefault();go('')});
    el.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;
      if(b.dataset.u)go(b.dataset.u);else if(b.dataset.q)go(b.dataset.q);
      else if(b.dataset.part!==undefined){st.part=b.dataset.part;draw()}
      else if(b.dataset.more){st.more=999;draw()}
      else if(b.dataset.all){var o=b.textContent==='모두 펼치기';el.querySelectorAll('.adm-out details').forEach(function(d){d.open=o});b.textContent=o?'모두 접기':'모두 펼치기'}});
    /* 학과 검색의 학교별 내용은 펼칠 때 그린다 */
    el.addEventListener('toggle',function(e){var d=e.target;if(!d.dataset||!d.dataset.r||!d.open)return;var i=d.querySelector('.adm-in');if(i.firstChild)return;var r=LAST.filter(function(x){return x.u.n===d.dataset.r})[0];if(!r)return;
      RE=term(parse(D,st.q).dept);i.innerHTML=parts(r,st.part,true)+'<button type="button" class="adm-all" data-u="'+esc(r.u.n)+'">'+esc(r.u.n)+' 전체 보기</button>';RE=null},true);
    mq.addEventListener('change',draw);draw()}
  return async function open(){if(el.querySelector('.adm')||busy)return;busy=true;el.innerHTML='<p class="hint">입시 자료를 불러오고 있어요…</p>';
    try{D=D||await load();shell()}
    catch(e){el.innerHTML='<p class="hint"></p><button type="button" class="btn">다시 불러오기</button>';el.firstChild.textContent=e&&e.ask?ASK:'입시 자료를 불러오지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.';el.lastChild.onclick=open}
    finally{busy=false}}}
async function unzip(b){var s=root.atob(b),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);
  return JSON.parse(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text())}
/* get() = 압축된 본문을 돌려주는 함수. 연습 모드는 이 컴퓨터에만 있는 파일을 읽는다 */
function start(get){var el=root.document.getElementById('v-univ');if(!el)return;
  var open=mount(el,async function(){
    if(/[?&]mock=1/.test(root.location.search)){var f=await fetch('_admission.json');if(!f.ok)throw new Error('연습 자료 없음');return f.json()}
    var b=await get();if(!b)throw Object.assign(new Error('자료 없음'),{ask:1});return unzip(b)});
  /* 탭이 보이게 될 때 한 번만 받는다 (학생 센터는 로그인해야 보인다) */
  function r(){if(!el.hidden)open()}
  new MutationObserver(r).observe(el,{attributes:true,attributeFilter:['hidden']});r()}
var api={start:start,parse:parse,term:term,findDept:findDept,findUniv:findUniv,pick:pick,hits:hits,head:head,wide:wide,ini:ini,cellText:cellText,
  render:function(data,q,narrow,part){D=data;NARROW=!!narrow;return view({q:q,part:part||'',more:30})}};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BAdm=api;
})(typeof window!=='undefined'?window:this);
