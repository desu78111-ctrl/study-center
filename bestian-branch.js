/* 지점 설정: 지점마다 다른 값(서버·자리 배치·연락처·시간표)은 이 파일에만 둡니다. 화면 파일은 모든 지점이 같이 씁니다.
   주소에 ?b=지점 을 붙여 고릅니다. 아무것도 없으면 하안입니다. 모르는 지점이면 화면을 열지 않습니다(하안 자료가 대신 나오지 않게).
   여기에는 공개해도 되는 값만 둡니다. 학생 이름·비밀번호는 넣지 않습니다.
   시험: node --test tests/branch.test.js */
(function(root){
'use strict';
/* kiosk 출결 서버 · desk 상담·엔제·데스크 서버 · gate 직원용 화면 확인값
   자리 칸: 숫자=자리, gap=통로, blank=빈 곳, x=못 쓰는 자리, door=출입구 (door 글자는 TV 화면에서만 다르게 쓸 때)
   weekday·saturday 를 넣으면 그 지점만 다른 시간표를 씁니다. 없으면 bestian-leave.js의 시간표 */
var LIST={
 haan:{name:'하안',phone:'02-6959-9498',address:'경기도 광명시 하안로 288번길 15, 조일프라자 702-1',
  kiosk:{url:'https://qtpftloyumtffvgurvqv.supabase.co',key:'sb_publishable_XGP9n-2fuBQFuJlAA5MJ8w_R8JYIi9O'},
  desk:{url:'https://eftroiiexkpnladkiypu.supabase.co',key:'sb_publishable_XEif-nOPOZRLjPK8KQRLJg_p-KJN9n8'},
  gate:'d8553e3ac2d808918a2ff3be6f092d23550436d4f051d0fccb41dc675a3bd83a',
  rooms:[
   {name:'1열람실',cols:6,rows:[[16,17,18,'gap',14,15],[19,20,21,'gap',12,13],[22,23,24,'gap',11,'x'],[25,26,27,'gap',9,10],[28,29,30,'gap',7,8],[31,32,33,'gap',5,6],[34,35,36,'gap',3,4],[37,38,'x','door',2,1]]},
   {name:'2열람실',cols:6,rows:[['blank',52,53,'gap',50,51],[54,55,56,'gap',48,49],[57,58,59,'gap','blank',47],[60,61,62,'gap',45,46],[63,64,65,'gap',43,44],[66,67,68,'gap',41,42],[69,70,71,'gap',39,40],[72,73,74,75,'blank','door']]},
   {name:'3열람실',tag:'남자',door:'문',cols:7,rows:[['blank',82,83,84,85,86,87],['door',76,77,78,79,80,81]]},
   {name:'4열람실',tag:'여자',door:'문',cols:7,rows:[[96,95,94,'gap',93,92,91],[97,98,99,'door',88,89,90]]}]},
 /* 서버가 없는 연습 지점: ?b=sample&mock=1 에서만 열립니다 */
 sample:{name:'연습',phone:'',address:'',rooms:[{name:'A실',cols:4,rows:[[1,2,'gap',3],[4,5,'door',6]]}]}};
var MAIN='haan',NONE={url:'',key:''};
/* 주소의 ?b= 로 지점을 고른다. 모르는 지점, 서버가 없는 지점(연습 모드 제외)은 null */
function pick(search,list){var q=new URLSearchParams(search),id=q.get('b')||MAIN,L=list||LIST,c=Object.prototype.hasOwnProperty.call(L,id)?L[id]:null;
  if(!c||(q.get('mock')!=='1'&&!(c.kiosk&&c.desk)))return null;
  return Object.assign({gate:''},c,{id:id,main:id===MAIN,kiosk:c.kiosk||NONE,desk:c.desk||NONE,contact:['베스티안 스터디센터',c.phone,c.address].filter(Boolean).join(' · ')})}
function roomOf(rooms,n){n=+n;for(var i=0;i<rooms.length;i++)for(var j=0;j<rooms[i].rows.length;j++)if(rooms[i].rows[j].indexOf(n)>-1)return rooms[i];return null}
/* 같은 사이트의 다른 화면으로 갈 때 지점 표시를 이어 붙인다 */
function link(href,id,base){if(id===MAIN)return href;var b=new URL(base),u=new URL(href,b),dir=b.pathname.replace(/[^\/]*$/,'');
  if(u.origin!==b.origin||u.pathname.indexOf(dir)!==0||u.searchParams.has('b'))return href;u.searchParams.set('b',id);return u.href}
var api={LIST:LIST,pick:pick,roomOf:roomOf,link:link};
if(typeof module!=='undefined'&&module.exports){module.exports=api;return}

var B=root.BRANCH=pick(location.search);
if(!B){window.stop();document.documentElement.innerHTML='<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>베스티안 스터디센터</title></head><body style="font-family:sans-serif;padding:40px 20px;text-align:center"><h1 style="font-size:22px">아직 열리지 않은 지점이에요</h1><p>주소를 다시 확인하거나 데스크에 말해 주세요.</p></body>';return}
B.roomOf=function(n){return roomOf(B.rooms,n)};
B.link=function(h){return link(h,B.id,location.href)};
if(B.main)return;
/* 하안이 아닌 지점: 같은 기기에서 기억하는 값이 섞이지 않게 이름 앞에 지점을 붙인다 */
['getItem','setItem','removeItem'].forEach(function(m){var f=Storage.prototype[m];Storage.prototype[m]=function(k){var a=[].slice.call(arguments);a[0]=B.id+':'+k;return f.apply(this,a)}});
function mark(e){var a=e.target&&e.target.closest&&e.target.closest('a[href]');if(a&&a.getAttribute('href').charAt(0)!=='#'&&/^https?:$/.test(a.protocol)){var h=B.link(a.href);if(h!==a.href)a.href=h}}
['pointerdown','focusin','click'].forEach(function(t){document.addEventListener(t,mark,true)});
document.addEventListener('DOMContentLoaded',function(){document.title='['+B.name+'] '+document.title;var d=document.createElement('div');d.textContent=B.name+' 지점';d.style.cssText='background:#10202e;color:#fff;text-align:center;font:700 14px sans-serif;padding:6px';document.body.insertBefore(d,document.body.firstChild)});
})(this);
