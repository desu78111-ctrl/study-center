/* 새 버전 알림: 사이트가 바뀌었는데 예전 화면이 열려 있으면 [새로고침] 띠를 띄웁니다. 쓰던 글이 사라지지 않게 저절로 새로고침하지는 않습니다.
   열린 화면의 수정 시각(document.lastModified)과 서버의 Last-Modified를 견줍니다.
   시험: node --test tests/update.test.js */
(function(root){
'use strict';
function newer(open,server){var a=Date.parse(open),b=Date.parse(server);return !!a&&!!b&&b-a>1500}
/* 저장된 예전 화면을 건너뛰도록 주소에 표시를 붙인다. 다른 표시와 #메뉴는 그대로 */
function fresh(href,now){var u=new URL(href);u.searchParams.set('u',String(now));return u.href}
var api={newer:newer,fresh:fresh};
if(typeof module!=='undefined'&&module.exports){module.exports=api;return}
root.BUpdate=api;
var last=0,skip='',bar=null;
async function check(){if(Date.now()-last<60000)return;last=Date.now();
  try{var r=await fetch(fresh(location.href.split('#')[0],Date.now()),{method:'HEAD',cache:'no-store'}),m=r.ok&&r.headers.get('last-modified');if(m&&m!==skip&&newer(document.lastModified,m))show(m)}
  catch(e){/* 인터넷이 끊긴 때는 다음 확인에서 다시 본다 */}}
function show(m){if(bar)return;bar=document.createElement('div');bar.setAttribute('role','status');
  bar.style.cssText='position:fixed;left:12px;right:12px;top:12px;z-index:200;margin:auto;max-width:560px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;background:#10202e;color:#fff;border-radius:12px;padding:12px 14px;box-shadow:0 8px 30px rgba(0,0,0,.35);font-size:15px';
  bar.innerHTML='<span style="flex:1 1 220px"><b>새 화면이 나왔어요.</b> 쓰던 글이 있으면 저장한 뒤 새로고침하세요.</span><button type="button" style="font:inherit;font-weight:800;border:0;border-radius:9px;padding:10px 16px;background:#f2c100;color:#10202e;cursor:pointer">새로고침</button><button type="button" style="font:inherit;border:1px solid #8a9aa8;border-radius:9px;padding:9px 12px;background:transparent;color:#fff;cursor:pointer">나중에</button>';
  var b=bar.querySelectorAll('button');
  b[0].onclick=async function(){b[0].disabled=true;b[0].textContent='여는 중…';
    var js=[].map.call(document.scripts,function(s){return s.src}).filter(function(s){return s.indexOf(location.origin+'/')===0});
    try{await Promise.race([Promise.all(js.map(function(s){return fetch(s,{cache:'reload'})})),new Promise(function(z){setTimeout(z,5000)})])}catch(e){/* 못 받아도 새 화면은 연다 */}
    location.replace(fresh(location.href,Date.now()))};
  b[1].onclick=function(){skip=m;bar.remove();bar=null};
  document.body.appendChild(bar)}
setTimeout(check,3000);setInterval(check,300000);window.addEventListener('focus',check);
})(this);
