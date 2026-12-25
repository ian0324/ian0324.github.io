const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const nf=n=>Math.round(n).toLocaleString('en-US').replace(/^-/,'−'),num=v=>{const n=parseFloat(v);return Number.isFinite(n)&&n>=0?Math.round(n):null};
const tw=t=>new Date(t+8*3600e3).toISOString(),ymd=(t=Date.now())=>tw(t).slice(0,10),hm=t=>tw(t).slice(11,16);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
// 網址加 ?test 或按「測試版」就進測試版；測試版的資料另外存，不會混進正式訂單
if(/[?&]test\b/.test(location.search)){try{localStorage.setItem('pos-mode','test')}catch{}history.replaceState(null,'','./'+location.hash)}
const TRY=(()=>{try{return !!window.POS_API&&localStorage.getItem('pos-mode')==='test'}catch{return false}})(),PRE=TRY?'postest-':'pos-';
const LS={get(k,d){try{return JSON.parse(localStorage.getItem(PRE+k))??d}catch{return d}},set(k,v){try{localStorage.setItem(PRE+k,JSON.stringify(v))}catch{}}};
const WAY={cash:'現金',line:'LINE Pay',card:'刷卡',other:'其他'};
// 沒填時用的預估值，跟合夥分潤試算網頁的假設一樣
const COST=[['cogs','進貨',r=>r*.35],['rent','店租',()=>20000],['util','水電瓦斯網路',()=>12000],['misc','雜支',()=>20000],['help','小幫手',()=>14213],['tax','稅',r=>r*.03]];
const RULE={lab:70,res:15,n1:'ian',c1:35,d1:5,n2:'B',c2:35,d2:5,n3:'C',c3:35,d3:0};
const RL=[['lab','出力先分（%）'],['res','預備金（%）'],...[1,2,3].flatMap(i=>[['n'+i,`第 ${i} 人名字`],['c'+i,'出資（萬）'],['d'+i,'每週顧店天數']])];
let me=LS.get('me',null),menu=LS.get('menu',[]),menuOk=false,cart=LS.get('cart',{lines:[],way:'cash',kind:'內用'}),got='',disc='',note='',last=null,voiding='',day=ymd(),mon=day.slice(0,7),seenDay=day;
let box=LS.get('box',[]),srv={},since={},docs={},stale='',lost=null,authed=false;
// 放在別的網站時（window.POS_API 有值），連回後台的 API，用 token 登入
const API=window.POS_API||'',auth=()=>{const t=API&&LS.get('token','');return t?{Authorization:'Bearer '+t}:{}};
const boss=()=>me?.role==='owner';

// 內容沒變就不重畫，避免雲端回傳時把正要按的按鈕換掉
const H=(i,h)=>{const e=$(i);if(e._h!==h){e._h=h;e.innerHTML=h}};

/* ---- 資料 ---- */
// 所有修改都先放進 box（存在這台），照順序送出；斷線就留著，連上再補傳
function say(){const n=box.length,m=lost||(stale?(n?`${stale}${n} 筆資料先存在這台，連上會自動補傳。`:stale):'');$('msg').hidden=!m;$('msg').textContent=m}
async function call(path,body){if(TRY){const [p,q]=path.split('?');return local[p](body,new URLSearchParams(q))}
 const c=new AbortController(),t=setTimeout(()=>c.abort(),12000);
 try{const r=await fetch(API+'api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json','X-Pos':'1',...auth()},body:JSON.stringify(body),signal:c.signal}:{headers:auth(),signal:c.signal}),j=await r.json();
  if(!r.ok)throw Object.assign(new Error(j.error||'出錯了'),{status:r.status});return j}
 catch(e){if(e.status===401&&path!=='login'&&authed){authed=false;showLogin()}throw e}finally{clearTimeout(t)}}
/* ---- 測試版：不用登入，資料只存在這個瀏覽器 ---- */
const SAMPLE=[['雙人下午茶組合','下午茶',380],['單人下午茶組合','下午茶',220],['草莓蛋糕','甜點',120],['巧克力蛋糕','甜點',110],['檸檬塔','甜點',100],['焦糖布丁','甜點',70],['馬卡龍','甜點',60],['伯爵紅茶','飲品',80],['冰紅茶','飲品',70],['拿鐵','飲品',100],['美式咖啡','飲品',70],['火腿三明治','鹹點',90]];
const tdb={get:(k,d)=>LS.get('db-'+k,d),set:(k,v)=>LS.set('db-'+k,v),patch(k,v){const o={...tdb.get(k,{}),...v};for(const i in o)if(o[i]===null)delete o[i];tdb.set(k,o)}};
if(TRY&&!tdb.get('menu',null))tdb.set('menu',SAMPLE.map(([n,c,p],i)=>({id:'s'+i,n,c,p,off:0,s:i})));
const local={me:()=>({me:{id:'t',name:'測試',role:'owner'}}),logout:()=>({}),
 sync:(_,q)=>({now:Date.now(),orders:Object.values(tdb.get('orders',{})).filter(o=>o.day===q.get('day')),menu:tdb.get('menu',[]),closing:tdb.get('closing/'+q.get('day'),{})}),
 month:(_,q)=>({now:Date.now(),orders:Object.values(tdb.get('orders',{})).filter(o=>o.day.startsWith(q.get('m'))),costs:tdb.get('month/'+q.get('m'),{}),split:tdb.get('split',{})}),
 order(b){const all=tdb.get('orders',{});if(!all[b.id]){const t=Date.now()-(b.age||0),d=ymd(t);all[b.id]={id:b.id,items:b.items,disc:b.disc,way:b.way,got:b.got,kind:b.kind,note:b.note,tmp:b.tmp,day:d,t,upd:t,no:Object.values(all).reduce((a,o)=>o.day===d?Math.max(a,o.no):a,0)+1,total:b.items.reduce((a,i)=>a+i.p*i.q,0)-b.disc,void:''};tdb.set('orders',all)}return{order:all[b.id]}},
 void(b){const all=tdb.get('orders',{}),o=all[b.id];o.void=b.why;o.upd=Date.now();tdb.set('orders',all);return{order:o}},
 closing(b){const {day,...v}=b;tdb.patch('closing/'+day,v);return{}},costs(b){const {m,...v}=b;tdb.patch('month/'+m,v);return{}},split(b){tdb.patch('split',b);return{}},
 soldout(b){tdb.set('menu',tdb.get('menu',[]).map(m=>m.id===b.id?{...m,off:b.off?1:0}:m));return{}},
 menu(b){const l=tdb.get('menu',[]);tdb.set('menu',b.del?l.filter(m=>m.id!==b.id):l.some(m=>m.id===b.id)?l.map(m=>m.id===b.id?{...m,n:b.n,c:b.c,p:b.p}:m):[...l,{...b,off:0,s:Date.now()}]);return{}}};
const temp=e=>e.status===undefined||e.status===401||e.status===429||e.status>=500;
const keepSrv=o=>{if(!(srv[o.id]?.upd>o.upd))srv[o.id]=o};
let busy=false,retry=0;
async function flush(){if(busy||!authed)return say();busy=true;clearTimeout(retry);
 while(box.length){const e=box[0];
  try{const r=await call(e.p,e.p==='order'?{...e.b,age:Date.now()-e.t}:e.b);if(r.order){keepSrv(r.order);if(last?.id===r.order.id)last=r.order}stale=''}
  catch(x){if(temp(x)){stale=x.status===401?'請重新登入。':'網路不穩。';retry=setTimeout(flush,x.status===401?60000:8000);break}
   lost=`有一筆修改沒存成功：${x.message}`+(e.p==='order'?`（暫 ${e.b.tmp}，${nf(e.o.total)} 元，請手動補記）`:'');setTimeout(()=>{lost=null;say()},20000)}
  box=box.filter(x=>x!==e);LS.set('box',box)}
 busy=false;say();draw()}
function send(p,b,x={}){box.push({p,b,t:Date.now(),...x});LS.set('box',box);flush()}
// 畫面＝伺服器的資料，加上這台還沒送出的修改
function orders(m){const r={};for(const o of Object.values(srv))if(o.day.startsWith(m))r[o.id]={...o};
 for(const e of box){if(e.p==='order'&&!r[e.b.id]&&e.o.day.startsWith(m))r[e.b.id]={...e.o};if(e.p==='void'&&r[e.b.id])r[e.b.id].void=e.b.why}
 return Object.values(r).sort((a,b)=>b.t-a.t)}
const no=o=>o.no?`${o.no} 號`:`暫 ${o.tmp}`;
const live=l=>l.filter(o=>!o.void),tot=l=>l.reduce((a,o)=>a+o.total,0);
const pending=p=>box.filter(e=>e.p===p);
function setMenu(l){menu=l.map(m=>({...m,off:!!m.off}));menuOk=true;
 for(const e of box){const m=menu.find(x=>x.id===e.b.id);if(e.p==='soldout'&&m)m.off=e.b.off;if(e.p==='menu'){if(e.b.del)menu=menu.filter(x=>x.id!==e.b.id);else if(m)Object.assign(m,e.b);else menu.push({...e.b,off:false})}}
 LS.set('menu',menu)}
let turn=0;
async function pull(){if(!authed)return;const id=++turn,v=view();
 try{const days=new Set([ymd()]);if(v==='today')days.add(day);
  for(const d of days){const r=await call(`sync?day=${d}&since=${since[d]||0}`);since[d]=r.now;r.orders.forEach(keepSrv);if(!pending('menu').length||id===turn)setMenu(r.menu);if(!pending('closing').length)docs['closings/'+d]=r.closing}
  if(v==='report'&&boss()){const m=mon,r=await call('month?m='+m);r.orders.forEach(keepSrv);if(!pending('costs').length)docs['months/'+m]=r.costs;if(!pending('split').length)docs.split=r.split}
  if(!box.length)stale='';say();draw();if(box.length)flush()}
 catch(e){if(temp(e)&&e.status!==401){stale='網路不穩，畫面可能不是最新的。';say()}else if(e.status!==401){lost=e.message;say();setTimeout(()=>{lost=null;say()},8000)}}}

/* ---- 點餐 ---- */
const sub0=()=>cart.lines.reduce((a,l)=>a+l.p*l.q,0),due=()=>Math.max(0,sub0()-(num(disc)||0)),count=()=>cart.lines.reduce((a,l)=>a+l.q,0);
const keep=()=>LS.set('cart',cart);
const cats=()=>[...new Set(menu.map(m=>m.c||'其他'))];
// 品項小圖：看品名和分類挑一張
const PIC={tart:'<path d="M12 52h72l-10 30a8 8 0 0 1-8 6H30a8 8 0 0 1-8-6z" fill="#d98f45"/><path d="M66 52h18l-10 30a8 8 0 0 1-8 6h-8c6-9 8-22 8-36z" fill="#b8712e"/><path d="M27 54l5 33M41 54l2 33M55 54l-2 33M69 54l-5 33" stroke="#a86427" stroke-width="3"/><ellipse cx="48" cy="50" rx="40" ry="13" fill="#eba95c"/><ellipse cx="48" cy="48" rx="33" ry="9" fill="#ffd84d"/><path d="M32 46c-4-10 6-12 7-18 5 4 3 8 10 8 0-7 4-8 5-14 7 6 3 12 10 14 4 3 2 8 0 10-8 5-24 5-32 0z" fill="#fff"/><path d="M70 40a9 9 0 0 1 12 8l-14 3z" fill="#fff3a8" stroke="#e8b21e" stroke-width="2"/>',
pud:'<ellipse cx="48" cy="82" rx="42" ry="8" fill="#fff"/><path d="M26 34h44l10 44c-10 8-54 8-64 0z" fill="#ffd166"/><path d="M58 34h12l10 44c-5 4-15 6-24 6 6-14 6-32 2-50z" fill="#f0b23c"/><path d="M26 34c4-9 40-9 44 0l4 18c-3 6-8 5-10-1-2 9-9 9-11 1-2 6-8 6-10 0-2 10-9 9-10 0-3 5-9 5-11 0z" fill="#8a4320"/><ellipse cx="48" cy="33" rx="22" ry="6" fill="#a9582e"/><circle cx="48" cy="22" r="8" fill="#d6264b"/><path d="M49 14c1-5 4-8 8-8" fill="none" stroke="#3f7a35" stroke-width="3" stroke-linecap="round"/>',
maca:'<path d="M14 40a30 25 0 0 1 58 0z" fill="#b7a1e6"/><rect x="12" y="38" width="62" height="7" rx="3.5" fill="#9a80d3"/><rect x="15" y="45" width="56" height="8" fill="#fff"/><path d="M12 53h62c2 12-10 16-31 16S10 65 12 53z" fill="#b7a1e6"/><path d="M34 68a28 20 0 0 1 56 0z" fill="#ff9db1"/><rect x="33" y="68" width="58" height="6" rx="3" fill="#ea7690"/><rect x="36" y="74" width="52" height="6" fill="#fff"/><path d="M33 80h58c1 9-10 12-29 12s-30-3-29-12z" fill="#ff9db1"/>',
berry:'<path d="M12 46h72v40H12z" fill="#ffe9b8"/><path d="M12 60h72v9H12z" fill="#fff"/><path d="M22 60h10v9H22zM44 60h10v9H44zM66 60h10v9H66z" fill="#e8415f"/><path d="M12 38a6 6 0 0 1 6-6h60a6 6 0 0 1 6 6v14c-6 6-9 5-12 0-4 8-9 7-12 0-4 5-8 5-12 0-4 8-9 7-12 0-4 5-8 5-12 0-3 6-8 6-12 0z" fill="#fff"/><path d="M34 21c0-9 28-9 28 0 0 8-8 17-14 17s-14-9-14-17z" fill="#d6264b"/><path d="M42 23v3M50 21v3M55 26v3M47 30v3" stroke="#ffd9a0" stroke-width="2.5" stroke-linecap="round"/><path d="M36 17c4-7 8-3 12-10 4 7 8 3 12 10-7 4-17 4-24 0z" fill="#4f9440"/>',
stand:'<path d="M48 8v80" stroke="#c99a3a" stroke-width="4"/><circle cx="48" cy="8" r="5" fill="none" stroke="#c99a3a" stroke-width="4"/><ellipse cx="48" cy="44" rx="27" ry="6" fill="#fff"/><ellipse cx="48" cy="82" rx="42" ry="8" fill="#fff"/><path d="M28 41c0-14 16-14 16 0z" fill="#ff9db1"/><path d="M53 41V29h15v12z" fill="#6b3220"/><path d="M53 29h15v4H53z" fill="#fff"/><circle cx="60" cy="26" r="4" fill="#d6264b"/><path d="M12 78 26 58l14 20z" fill="#e8ab62"/><path d="M15 74h22l2 4H13z" fill="#5fa044"/><path d="M44 78c0-16 18-16 18 0z" fill="#ffd166"/><path d="M46 70c2-9 12-9 14 0z" fill="#8a4320"/><path d="M66 78l3-13h14l3 13z" fill="#d98f45"/><circle cx="76" cy="62" r="7" fill="#b7a1e6"/>',
tea:'<path d="M70 44h8a10 10 0 0 1 0 20h-8" fill="none" stroke="#fff" stroke-width="7"/><path d="M16 36h56v22a22 22 0 0 1-22 22H38a22 22 0 0 1-22-22z" fill="#fff"/><path d="M56 36h16v22a22 22 0 0 1-22 22h-6c9-6 12-20 12-44z" fill="#f0dfe2"/><ellipse cx="44" cy="36" rx="28" ry="8" fill="#c8702c"/><path d="M26 40v14" stroke="#b9a79c" stroke-width="2"/><path d="M20 54h12v13H20z" fill="#e8415f"/><circle cx="54" cy="56" r="6" fill="#ff9db1"/><circle cx="54" cy="56" r="2" fill="#ffd166"/><path d="M8 84a36 6 0 0 0 72 0 36 9 0 0 0-72 0z" fill="#fff"/><path d="M36 22c-5-6 5-8 0-15M50 22c-5-6 5-8 0-15" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
cup:'<path d="M72 44h9a11 11 0 0 1 0 22h-9" fill="none" stroke="#fff" stroke-width="7"/><path d="M18 36h56v22a22 22 0 0 1-22 22H40a22 22 0 0 1-22-22z" fill="#fff"/><path d="M58 36h16v22a22 22 0 0 1-22 22h-6c9-6 12-20 12-44z" fill="#e4d6cd"/><ellipse cx="46" cy="36" rx="28" ry="8" fill="#5a2d1c"/><path d="M46 41c-8-4-12-6-8-9 3-2 7 0 8 2 1-2 5-4 8-2 4 3 0 5-8 9z" fill="#f3d9bf"/><ellipse cx="46" cy="84" rx="36" ry="6" fill="#fff"/><path d="M10 84a36 6 0 0 0 72 0 36 9 0 0 1-72 0z" fill="#d9c8bd"/><path d="M36 22c-5-6 5-8 0-15M52 22c-5-6 5-8 0-15" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
ice:'<path d="M58 4 49 34" stroke="#c9301a" stroke-width="6" stroke-linecap="round"/><path d="M20 22h56l-7 62a8 8 0 0 1-8 7H35a8 8 0 0 1-8-7z" fill="#fff"/><path d="M24 40h48l-5 42a5 5 0 0 1-5 4H34a5 5 0 0 1-5-4z" fill="#c8702c"/><path d="M58 40h14l-5 42a5 5 0 0 1-5 4h-9c4-12 5-28 5-46z" fill="#a9541a"/><rect x="33" y="44" width="15" height="15" rx="3" fill="#fff" opacity=".65" transform="rotate(-12 40 51)"/><rect x="47" y="56" width="14" height="14" rx="3" fill="#fff" opacity=".5" transform="rotate(15 54 63)"/><rect x="16" y="17" width="64" height="8" rx="4" fill="#e6eef2"/>',
cake:'<path d="M10 52 78 30a10 10 0 0 1 12 10v12z" fill="#fff"/><path d="M10 52h80v34H10z" fill="#6b3220"/><path d="M10 62h80v8H10z" fill="#fbe3e7"/><path d="M10 52h80v5c-4 6-9 6-12 0-3 8-10 8-13 0-3 6-9 6-12 0-3 9-10 9-13 0-3 6-9 6-12 0-3 7-9 7-18 0z" fill="#fff"/><circle cx="62" cy="27" r="10" fill="#c9301a"/><circle cx="59" cy="24" r="3" fill="#ff9c8a"/><path d="M63 17c1-6 4-9 9-10" fill="none" stroke="#3f7a35" stroke-width="3" stroke-linecap="round"/>',
sand:'<path d="M8 62 48 20l42 42z" fill="#d98f45"/><path d="M15 61 48 27l34 34z" fill="#fbe7c4"/><path d="M6 62h86c0 7-6 9-10 6-5 6-11 6-15 0-5 6-11 6-15 0-5 6-11 6-15 0-5 6-11 6-15 0-6 4-16 1-16-6z" fill="#5fa044"/><path d="M10 69h78v7H10z" fill="#ef8f8a"/><path d="M8 75h82v8a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6z" fill="#d98f45"/><path d="M8 75h82v5H8z" fill="#fbe7c4"/>',
bowl:'<path d="M18 46c0-22 60-22 60 0z" fill="#fff"/><path d="M34 34c8-6 22-5 28 3l-6 9H36z" fill="#8a4524"/><circle cx="64" cy="42" r="7" fill="#ffc93c"/><path d="M8 46h80c0 24-14 38-28 40H36C22 84 8 70 8 46z" fill="#c9301a"/><path d="M66 46h22c0 24-14 38-28 40h-8c10-8 14-22 14-40z" fill="#a32311"/><path d="M12 56h72" stroke="#fff" stroke-width="4"/>',
dish:'<circle cx="48" cy="52" r="38" fill="#fff"/><circle cx="48" cy="52" r="26" fill="#efe4dc"/><path d="M48 34c14 0 18 12 16 20-3 10-28 12-32 0-3-9 3-20 16-20z" fill="#d98f45"/><path d="M38 46c6-5 14-5 20 0" fill="none" stroke="#fbe7c4" stroke-width="5" stroke-linecap="round"/>'};
const pic=(m={})=>{const s=(m.n||'')+' '+(m.c||''),k=/套餐|組合|雙人|單人|下午茶/.test(m.n||'')?'stand':/草莓|水果|戚風|千層|生乳捲/.test(m.n||'')?'berry':/塔|派/.test(m.n||'')?'tart':/布丁|奶酪|烤布蕾/.test(m.n||'')?'pud':/馬卡龍|餅乾|曲奇/.test(m.n||'')?'maca':/蛋糕|布朗尼|提拉米蘇/.test(m.n||'')?'cake':/三明治|吐司|鹹點|輕食|漢堡|貝果|可頌|麵包/.test(s)?'sand':/飯|麵|粥|主食|湯|丼/.test(s)?'bowl':/冰|汁|可樂|汽水|氣泡|奶昔/.test(m.n||'')?'ice':/茶|伯爵|大吉嶺/.test(m.n||'')?'tea':/咖啡|拿鐵|美式|卡布|摩卡|濃縮|可可|coffee|latte/i.test(s)?'cup':/飲/.test(s)?'ice':/甜|點心/.test(s)?'cake':'dish';return `<svg viewBox="0 0 96 96" aria-hidden="true">${PIC[k]}</svg>`};
function tiles(){const on=menu.filter(m=>!m.off);
 H('tiles',on.length?cats().map((c,ci)=>{const l=on.filter(m=>(m.c||'其他')===c);return l.length?`<h3>${esc(c)}</h3><div class="grid" style="--t:var(--c${ci%6})">${l.map(m=>{const q=cart.lines.find(x=>x.i===m.id)?.q;return `<button class="tile" data-add="${esc(m.id)}">${pic(m)}<em>${esc(m.n)}</em><span>${nf(m.p)} 元</span>${q?`<b>${q}</b>`:''}</button>`}).join('')}</div>`:''}).join(''):`<div class="empty"><h3>${menuOk||menu.length?'菜單還是空的':'正在讀菜單…'}</h3><p>${boss()?'到「菜單」新增品項，就能開始點餐。</p><p><a href="#menu">去新增品項</a>':'請老闆先新增品項。'}</p></div>`)}
function drawCart(){const d=due(),g=num(got),short=cart.way==='cash'&&got!==''&&(g===null||g<d);
 $('open').textContent=count()?`${count()} 件　${nf(d)} 元　去結帳`:last?`上一張 ${no(last)}`:'還沒點餐';$('open').hidden=!count()&&!last;
 const head=`<div class="row" style="justify-content:space-between;margin:0"><h3>${last&&!count()?'結帳完成':'目前訂單'}</h3><button class="shut" data-shut>回菜單</button></div>`;
 if(!count()){H('cart',head+(last?`<div class="done" style="margin-top:12px"><strong style="font-size:28px;display:block">${last.no?no(last):`叫號 暫 ${last.tmp}`}</strong>${WAY[last.way]} ${nf(last.total)} 元<b>${last.way==='cash'&&last.got>last.total?`找 ${nf(last.got-last.total)} 元`:'剛好'}</b></div><button class="go" data-next>下一張</button>`:`<div class="hint">${pic({n:'下午茶'})}點一下品項，就會加進這張單。</div>`));return}
 const ch=[...new Set([d,...[100,500,1000].map(x=>Math.ceil(d/x)*x)])].filter(x=>x>0).slice(0,4);
 H('cart',head+cart.lines.map(l=>`<div class="li"><span>${esc(l.n)}</span><div class="q"><button data-m="${esc(l.i)}" aria-label="${esc(l.n)} 少一份">−</button><span>${l.q}</span><button data-add="${esc(l.i)}" aria-label="${esc(l.n)} 多一份">＋</button></div><span>${nf(l.p*l.q)}</span></div>`).join('')
 +`<div class="row seg">${['內用','外帶'].map(k=>`<button data-kind="${k}" aria-pressed="${cart.kind===k}">${k}</button>`).join('')}</div>
 <div class="f" style="grid-template-columns:auto 4.6em auto 1fr"><label for="disc">折扣</label><input id="disc" type="number" min="0" inputmode="numeric" placeholder="0" value="${esc(disc)}"><label for="note">備註</label><input id="note" maxlength="60" placeholder="例如少糖" value="${esc(note)}"></div>
 <div class="sum"><span>應收</span><b id="due">${nf(d)} 元</b></div>
 <div class="row seg">${Object.entries(WAY).map(([k,v])=>`<button data-way="${k}" aria-pressed="${cart.way===k}">${v}</button>`).join('')}</div>
 ${cart.way==='cash'?`<div class="f"><label for="got">收到</label><input id="got" type="number" min="0" inputmode="numeric" placeholder="沒填就是剛好" value="${esc(got)}"></div><div class="row seg" id="ch">${ch.map(x=>`<button data-got="${x}">${x===d?'剛好':nf(x)}</button>`).join('')}</div><div class="sum"><span>找零</span><b id="chg">${short?'不夠':nf(got===''?0:g-d)+(short?'':' 元')}</b></div>`:''}
 <button class="go" id="pay" ${short?'disabled':''}>結帳 ${nf(d)} 元</button><button data-clear style="width:100%;margin-top:8px">清空訂單</button>`)}
function soft(){$('cart')._h=null;const d=due(),g=num(got),short=cart.way==='cash'&&got!==''&&(g===null||g<d);$('due').textContent=nf(d)+' 元';if($('chg'))$('chg').textContent=short?'不夠':nf(got===''?0:g-d)+' 元';$('pay').disabled=short;$('pay').textContent=`結帳 ${nf(d)} 元`;$('open').textContent=`${count()} 件　${nf(d)} 元　去結帳`}
function add(id,n){const m=menu.find(x=>x.id===id),l=cart.lines.find(x=>x.i===id);if(l){l.q+=n;if(l.q<1)cart.lines=cart.lines.filter(x=>x!==l)}else if(m&&n>0)cart.lines.push({i:id,n:m.n,p:m.p,q:1});last=null;keep();tiles();drawCart()}
function pay(){if(!count())return;const d=due(),g=num(got);if(cart.way==='cash'&&got!==''&&(g===null||g<d))return;
 // 號碼由伺服器給，兩台同時結帳也不會重複；連不上時先用「暫」號叫客人
 const id=crypto.randomUUID(),items=cart.lines.map(({n,p,q})=>({n,p,q})),k=(LS.get('tmp',0)%99)+1;LS.set('tmp',k);
 const b={id,items,disc:sub0()-d,way:cart.way,got:cart.way==='cash'?(got===''?d:g):d,kind:cart.kind,note:note.trim(),tmp:String(k)},o={...b,no:0,day:ymd(),t:Date.now(),total:d,void:''};
 last=o;cart={lines:[],way:'cash',kind:cart.kind};got=disc=note='';keep();send('order',b,{o});draw()}

/* ---- 今日與報表 ---- */
const rows=(l,mx)=>l.map(([k,v,t])=>`<div class="b"><span>${k}</span><i style="width:${v/(mx||1)*100}%"></i><em>${t}</em></div>`).join('')||'<p class="mut">還沒有資料。</p>';
const pays=l=>{const r=Object.keys(WAY).map(k=>[WAY[k],tot(l.filter(o=>o.way===k))]).filter(x=>x[1]);return rows(r.map(([k,v])=>[k,v,nf(v)]),Math.max(...r.map(x=>x[1]),1))};
const bigs=(l,x)=>{const a=live(l);return `<div><span>營業額</span><b>${nf(tot(a))} 元</b></div><div><span>訂單</span><b>${a.length} 筆</b></div><div><span>${x?x[0]:'平均每筆'}</span><b>${x?x[1]:nf(a.length?tot(a)/a.length:0)+' 元'}</b></div>`};
function drawDay(){const l=orders(day.slice(0,7)).filter(o=>o.day===day),[,m,d]=day.split('-');$('dt').textContent=(day===ymd()?'今天 ':'')+`${+m}/${+d}`;if(document.activeElement!==$('day'))$('day').value=day;
 $('dbig').innerHTML=bigs(l);$('dpay').innerHTML=pays(live(l));
 H('olist',l.map(o=>`<div class="o ${o.void?'x':''}"><b class="t">${no(o)}</b><div><span class="t">${o.items.map(i=>esc(i.n)+(i.q>1?' ×'+i.q:'')).join('、')}</span><small>${o.no&&o.upd-o.t>2000&&!o.void?`原本叫 暫 ${esc(o.tmp)}　`:''}${hm(o.t)}　${esc(o.kind)}　${esc(WAY[o.way]||'其他')}${o.disc?`　折 ${nf(o.disc)}`:''}${o.note?'　'+esc(o.note):''}${o.void?`　已作廢：${esc(o.void)}${o.vby?`（${esc(o.vby)}）`:''}`:''}${o.by?`　${esc(o.by)}`:''}</small></div><div><b class="t">${nf(o.total)}</b></div><div class="row">${voiding===o.id?`<span class="mut">作廢原因</span>${['打錯單','客人取消','退錢'].map(r=>`<button data-why="${r}" data-id="${esc(o.id)}">${r}</button>`).join('')}<button data-void="">不作廢</button>`:o.void?`<button data-back="${esc(o.id)}">恢復</button>`:`<button data-void="${esc(o.id)}">作廢</button>`}</div></div>`).join('')||'<div class="empty">這天還沒有訂單。</div>');
 const c=docs['closings/'+day]||{};for(const [i,k] of [['cfloat','float'],['ccount','count']])if(document.activeElement!==$(i))$(i).value=c[k]??'';
 const exp=(c.float||0)+tot(live(l).filter(o=>o.way==='cash'));$('cexp').textContent=nf(exp)+' 元';$('cdiff').textContent=c.count==null?'還沒點':c.count===exp?'剛好':(c.count>exp?'多 ':'少 ')+nf(Math.abs(c.count-exp))+' 元'}
function drawMon(){const a=orders(mon),l=live(a),[y,m]=mon.split('-');$('mt').textContent=`${y} 年 ${+m} 月`;if(document.activeElement!==$('mon'))$('mon').value=mon;
 const by={},it={};for(const o of l){(by[o.day]??=[]).push(o);for(const i of o.items){const x=it[i.n]??={q:0,s:0};x.q+=i.q;x.s+=i.q*i.p}}
 const ds=Object.keys(by).sort(),mx=Math.max(1,...ds.map(d=>tot(by[d]))),top=Object.entries(it).sort((p,q)=>q[1].q-p[1].q).slice(0,10),rev=tot(l);
 $('mbig').innerHTML=bigs(a,['平均每天',nf(ds.length?rev/ds.length:0)+' 元']);
 $('mdays').innerHTML=rows(ds.map(d=>[`<button data-day="${esc(d)}">${+d.slice(8)} 日　${by[d].length} 筆</button>`,tot(by[d]),nf(tot(by[d]))]),mx);
 $('mtop').innerHTML=rows(top.map(([n,x])=>[esc(n),x.q,x.q+' 份']),top[0]?.[1].q);$('mpay').innerHTML=pays(l);
 const c=docs['months/'+mon]||{},s={...RULE,...docs.split};let cost=0;
 for(const [k,,f] of COST){const e=$('c-'+k);if(document.activeElement!==e)e.value=c[k]??'';e.placeholder=nf(f(rev));cost+=c[k]??f(rev)}
 for(const [k] of RL)if(document.activeElement!==$('r-'+k))$('r-'+k).value=s[k];
 const net=rev-cost,pool=net>0?net*(1-Math.min(100,s.res)/100):net,cap=s.c1+s.c2+s.c3,dd=s.d1+s.d2+s.d3,L=pool>0&&dd?Math.min(100,s.lab)/100:0;
 $('split').innerHTML=l.length?`<div class="pp"><span>淨利（營業額扣掉成本）</span><b>${nf(net)}</b></div>`+[1,2,3].map(i=>{const v=pool*((cap?s['c'+i]/cap:0)*(1-L)+(dd?s['d'+i]/dd:0)*L);return `<div class="pp"><span>${esc(s['n'+i])}${pool<0?' 要分攤':''}</span><b>${nf(v)} 元</b></div>`}).join('')+(mon===ymd().slice(0,7)?'<p class="mut" style="margin-top:8px">這個月還沒過完，成本是用整個月算，月底看才準。</p>':''):'<p class="mut">這個月有訂單後就會算出來。</p>'}
function drawMenu(){$('cats').innerHTML=cats().map(c=>`<option value="${esc(c)}">`).join('');const L=$('mlist');
 // 一列一列更新，打字或按按鈕時不會被換掉
 for(const e of [...L.children])if(!e.dataset.id||!menu.some(m=>m.id===e.dataset.id))e.remove();
 if(!menu.length){L.innerHTML=`<div class="empty">${menuOk?'還沒有品項，從上面新增第一個。':'正在讀菜單…'}</div>`;return}
 menu.forEach((m,i)=>{let e=[...L.children].find(x=>x.dataset.id===m.id);if(!e){e=document.createElement('div');e.className='m';e.dataset.id=m.id;e.innerHTML='<input data-k="n" aria-label="品名" maxlength="30"><input data-k="c" aria-label="分類" list="cats" maxlength="12"><input data-k="p" type="number" min="0" inputmode="numeric" aria-label="價格"><button data-off></button><button data-del></button>'}
  if(L.children[i]!==e)L.insertBefore(e,L.children[i]||null);
  for(const x of e.querySelectorAll('input'))if(x!==document.activeElement&&x.value!==String(m[x.dataset.k]??''))x.value=m[x.dataset.k]??'';
  const o=e.querySelector('[data-off]'),d=e.querySelector('[data-del]'),ot=m.off?'賣完了':'販售中',dt=m.id===voiding?'確定刪除':'刪除';o.setAttribute('aria-pressed',!!m.off);if(o.textContent!==ot)o.textContent=ot;if(d.textContent!==dt)d.textContent=dt;d.hidden=!boss();for(const x of e.querySelectorAll('input'))x.disabled=!boss()});$('add').hidden=!boss()}
const V=['order','today','report','menu','admin'],view=()=>{const v=location.hash.slice(1);return V.includes(v)&&(boss()||!['report','admin'].includes(v))?v:'order'};
function draw(){if(!me||!$('login').hidden)return;const v=view();for(const x of V){$(x).hidden=x!==v;const a=document.querySelector(`nav a[href="#${x}"]`);x===v?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')}
 if(v==='order'){tiles();if(!$('cart').contains(document.activeElement)||document.activeElement.tagName!=='INPUT')drawCart()}
 if(v==='today'){$('day').hidden=!boss();drawDay()}if(v==='report')drawMon();if(v==='menu')drawMenu()}
const go=()=>{draw();pull();if(view()==='admin')drawAdmin()};

/* ---- 登入與管理 ---- */
function showLogin(fresh=false){$('hero').innerHTML=pic({n:'下午茶'});if(API&&fresh){fresh=false;$('err').textContent='還沒有老闆帳號，請先到後台建立。'}for(const x of V)$(x).hidden=true;document.querySelector('nav').hidden=$('who').hidden=true;$('login').hidden=false;$('lcb').hidden=$('lh').hidden=!fresh;$('lt').textContent=fresh?'建立老闆帳號':'登入';$('login').dataset.fresh=fresh?1:'';$('ls').value=LS.get('shop','');$('ln').value=me?.name||'';$('lp').value='';say()}
function enter(u){me=u;LS.set('me',u);$('login').hidden=true;document.querySelector('nav').hidden=$('who').hidden=false;$('who').textContent=u.name+'　登出';for(const e of document.querySelectorAll('[data-boss]'))e.hidden=!boss();if(TRY){$('tryb').hidden=false;$('who').textContent='離開測試版';for(const e of document.querySelectorAll('[data-real]'))e.hidden=true}go();flush()}
if($('try'))$('try').onclick=()=>{location.href='./?test'};
$('login').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;$('err').textContent='';
 try{const f=$('login').dataset.fresh,s=await call(f?'setup':'login',{shop:$('ls').value,name:$('ln').value,pw:$('lp').value,code:$('lc').value});LS.set('shop',$('ls').value.trim());if(s.token)LS.set('token',s.token);const r=await call('me');authed=true;srv={};since={};docs={};lost=null;stale='';enter(r.me)}
 catch(x){$('err').textContent=x.status?x.message:'連不上網路，請再試一次'}b.disabled=false};
$('who').onclick=async()=>{if(TRY){localStorage.removeItem('pos-mode');return location.replace('./')}
 if(box.length){lost='還有資料沒傳完，連上網路後再登出。';say();setTimeout(()=>{lost=null;say()},5000);return}
 try{await call('logout',{})}catch(e){if(e.status!==401){lost='連不上網路，還沒登出。';say();setTimeout(()=>{lost=null;say()},5000);return}}
 for(const k of ['me','cart','menu','token'])localStorage.removeItem(PRE+k);location.replace('./')};
const tell=m=>{$('am').textContent=m;setTimeout(()=>{if($('am').textContent===m)$('am').textContent=''},6000)};
const act=async(f,m)=>{try{const r=await f();tell(typeof m==='function'?m(r):m);drawAdmin();return true}catch(e){tell(e.status?e.message:'連不上網路，沒有改成功')}};
let reset='';
async function drawAdmin(){try{const r=await call('users');
 if(document.activeElement!==$('sn'))$('sn').value=r.shop;$('users').innerHTML=r.users.map(u=>`<div class="u" data-id="${esc(u.id)}"><span>${esc(u.name)}</span><span class="mut">${u.role==='owner'?'老闆':'店員'}${u.off?'，已停用':''}</span>${u.id===me.id?'':`<button data-reset>重設密碼</button><button data-toggle="${u.off?0:1}">${u.off?'啟用':'停用'}</button>`}${reset===u.id?'<form class="row" style="flex:1 1 100%"><input type="password" aria-label="新密碼" placeholder="新密碼（至少 8 個字）" minlength="8" required autocomplete="new-password" style="flex:1"><button>存</button></form>':''}</div>`).join('');
 $('log').innerHTML=r.log.map(l=>`<div class="u"><span style="font-weight:400">${esc(l.act)}　${esc(l.ref)}</span><span class="mut">${esc(l.user)}　${ymd(l.t).slice(5).replace('-','/')} ${hm(l.t)}</span></div>`).join('')||'<p class="mut">還沒有紀錄。</p>'}catch(e){tell(e.status?e.message:'連不上網路')}}
$('users').onclick=e=>{const b=e.target.closest('button'),id=b?.closest('.u').dataset.id;if(!b)return;if('reset' in b.dataset){reset=reset===id?'':id;drawAdmin()}else if('toggle' in b.dataset)act(()=>call('users',{id,off:b.dataset.toggle==='1'}),'已更新')};
$('users').onsubmit=e=>{e.preventDefault();const id=e.target.closest('.u').dataset.id,pw=e.target.querySelector('input').value;reset='';act(()=>call('users',{id,pw}),'密碼已重設')};
$('nu').onsubmit=async e=>{e.preventDefault();if(await act(()=>call('users',{name:$('nn').value,pw:$('np').value,role:$('nr').value}),'已新增帳號'))e.target.reset()};
$('cp').onsubmit=async e=>{e.preventDefault();if(await act(()=>call('password',{old:$('co').value,pw:$('cn').value}),'密碼已更改'))e.target.reset()};
$('sf').onsubmit=e=>{e.preventDefault();act(()=>call('shop',{name:$('sn').value}),'公司名稱已更改，下次登入用新的')};
$('rb').onclick=()=>$('rs').click();
$('rs').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;let d;try{d=JSON.parse(await f.text())}catch{return tell('這不是收銀台的備份檔')}if(await act(()=>call('restore',d),r=>`已補回 ${r.added} 筆資料`)){srv={};since={};pull()}};

/* ---- 操作 ---- */
$('costs').innerHTML=COST.map(([k,l])=>`<label for="c-${k}">${l}</label><input id="c-${k}" type="number" min="0" inputmode="numeric">`).join('');
$('rules').innerHTML=RL.map(([k,l])=>`<label for="r-${k}">${l}</label><input id="r-${k}" ${k[0]==='n'?'maxlength="8"':'type="number" min="0" inputmode="decimal"'}>`).join('');
for(const [k] of COST)$('c-'+k).onchange=e=>{const v=num(e.target.value);docs['months/'+mon]={...docs['months/'+mon],[k]:v};send('costs',{m:mon,[k]:v});draw()};
for(const [k] of RL)$('r-'+k).onchange=e=>{const v=k[0]==='n'?e.target.value.trim()||RULE[k]:num(e.target.value)??RULE[k];docs.split={...docs.split,[k]:v};send('split',{[k]:v});draw()};
for(const [i,k] of [['cfloat','float'],['ccount','count']])$(i).onchange=e=>{const v=num(e.target.value);docs['closings/'+day]={...docs['closings/'+day],[k]:v};send('closing',{day,[k]:v});draw()};
$('order').onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.add)add(d.add,1);else if(d.m)add(d.m,-1);else if(d.kind){cart.kind=d.kind;keep();drawCart()}else if(d.way){cart.way=d.way;keep();drawCart()}else if(d.got){got=d.got;keep();drawCart()}
 else if(b.id==='pay')pay();else if(b.id==='open')$('cart').classList.add('up');else if('shut' in d)$('cart').classList.remove('up');else if('next' in d){last=null;$('cart').classList.remove('up');drawCart()}
 else if('clear' in d){cart.lines=[];got=disc=note='';keep();draw()}};
$('cart').oninput=e=>{const v=e.target.value;if(e.target.id==='got')got=v;if(e.target.id==='disc')disc=v;if(e.target.id==='note')note=v;keep();soft()};
$('olist').onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset,f=id=>orders(day.slice(0,7)).find(o=>o.id===id);
 if('void' in d)voiding=d.void;else{const o=f(d.id||d.back);if(o)send('void',{id:o.id,why:d.why||''});voiding=''}drawDay()};
$('mdays').onclick=e=>{const b=e.target.closest('[data-day]');if(b){day=b.dataset.day;location.hash='today'}};
$('day').onchange=e=>{if(e.target.value){day=e.target.value;e.target.blur();go()}};$('mon').onchange=e=>{if(/^\d{4}-\d\d$/.test(e.target.value)){mon=e.target.value;e.target.blur();go()}};
$('add').onsubmit=e=>{e.preventDefault();const p=num($('ap').value),n=$('an').value.trim();if(!n||p===null)return;const id=uid(),m={n,c:$('ac').value.trim()||'其他',p,off:false,s:Date.now()};menu=[...menu,{id,...m}];send('menu',{id,n:m.n,c:m.c,p:m.p});$('an').value=$('ap').value='';$('an').focus();draw()};
const edit=(id,patch)=>{menu=menu.map(m=>m.id===id?{...m,...patch}:m);if('off' in patch)send('soldout',{id,off:patch.off});else{const {n,c,p}=menu.find(m=>m.id===id);send('menu',{id,n,c:c||'其他',p})}};
$('mlist').onchange=e=>{const id=e.target.closest('.m').dataset.id,k=e.target.dataset.k,v=k==='p'?num(e.target.value):e.target.value.trim();if(v===null||(k==='n'&&!v)){e.target.value=menu.find(m=>m.id===id)[k];return}edit(id,{[k]:v})};
$('mlist').onclick=e=>{const b=e.target.closest('button');if(!b)return;const id=b.closest('.m').dataset.id;if('off' in b.dataset)edit(id,{off:!menu.find(m=>m.id===id).off});else if(voiding===id){voiding='';menu=menu.filter(m=>m.id!==id);send('menu',{id,del:true})}else voiding=id;drawMenu()};
$('csv').onclick=async()=>{const t=['日期\t時間\t號碼\t品項\t折扣\t金額\t付款\t內用外帶\t作廢\t結帳的人',...orders(mon).reverse().map(o=>[o.day,hm(o.t),o.no,o.items.map(i=>i.n+'x'+i.q).join('、'),o.disc,o.total,WAY[o.way],o.kind,o.void,o.by].map(x=>{const s=String(x??'').replace(/[\t\n]/g,' ');return /^[=+@-]/.test(s)?"'"+s:s}).join('\t'))].join('\n');try{await navigator.clipboard.writeText(t);$('csvm').textContent='已複製'}catch{$('csvm').textContent='這裡不能複製'}setTimeout(()=>$('csvm').textContent='',3000)};
addEventListener('hashchange',()=>{voiding='';$('cart').classList.remove('up');go();scrollTo(0,0)});addEventListener('online',()=>{flush();pull()});
setInterval(()=>{const t=ymd();if(t!==seenDay){if(day===seenDay)day=t;if(mon===seenDay.slice(0,7))mon=t.slice(0,7);seenDay=t;go()}},30000);

setInterval(()=>{if(!document.hidden)pull()},8000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)pull()});
navigator.serviceWorker?.register('sw.js').catch(()=>{});
(async()=>{try{const r=await call('me');if(r.me){authed=true;enter(r.me)}else showLogin(r.fresh)}
 // 斷線時重新整理：上次登入過就先讓他繼續點餐，連上後再確認身分
 catch{if(!me)return showLogin();stale='網路不穩。';enter(me);say();const again=setInterval(async()=>{try{const r=await call('me');clearInterval(again);if(r.me){authed=true;enter(r.me)}else showLogin(r.fresh)}catch{}},5000)}})();
