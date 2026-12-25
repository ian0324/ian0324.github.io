// 客人的手機點餐頁：不用登入，坐在店裡選桌號，吃完到櫃台結帳
import {pic,SAMPLE,scene} from './pic.js';
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),nf=n=>n.toLocaleString('en-US');
const API=window.POS_API,TEST=!!window.POS_TEST,tw=t=>new Date(t+8*3600e3).toISOString();
const LS={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const MINE=TEST?'postea-order-id':'pos-order-id';
let menu=[],photos={},set={},cart={},id=null,busy=false,poll=0,table=new URLSearchParams(location.search).get('t')||'';

async function net(path,body){const c=new AbortController(),t=setTimeout(()=>c.abort(),15000);
 try{const r=await fetch(API+'api/'+path,{signal:c.signal,...(body?{method:'POST',headers:{'Content-Type':'application/json','X-Pos':'1'},body:JSON.stringify(body)}:{})}),j=await r.json();if(!r.ok)throw Object.assign(new Error(j.error||'出錯了'),{status:r.status});return j}finally{clearTimeout(t)}}
// 測試版：訂單寫進同一個瀏覽器，收銀台測試版的「線上」看得到
const db=(k,d)=>LS.get('postea-db-'+k,d);
const mock={shopweb(){const m=db('menu',null)||SAMPLE.map(([n,c,p],i)=>({id:'s'+i,n,c,p,off:0,s:i}));return{set:{tables:8,...db('webset',{on:1})},menu:m.filter(x=>!x.off),photos:db('photos',{})}},
 place(b){const l=db('web',[]),day=tw(Date.now()).slice(0,10),o={id:b.id,day,no:l.reduce((a,x)=>x.day===day?Math.max(a,x.no):a,0)+1,t:Date.now(),pick:String(b.table),note:b.note,state:'new',total:b.total,items:b.items.map(i=>{const m=menu.find(x=>x.id===i.id);return{i:m.id,n:m.n,p:m.p,q:i.q}})};LS.set('postea-db-web',[...l.slice(-40),o]);return{order:o}},
 look(i){const o=db('web',[]).find(x=>x.id===i);if(!o)throw Object.assign(new Error('找不到這張訂單'),{status:404});return{order:o}}};
const load=()=>TEST?mock.shopweb():net('shopweb'),place=b=>TEST?mock.place(b):net('weborder',b),look=i=>TEST?mock.look(i):net('weborder?id='+encodeURIComponent(i));

const lines=()=>menu.filter(m=>cart[m.id]).map(m=>({...m,q:cart[m.id]})),total=()=>lines().reduce((a,l)=>a+l.p*l.q,0),count=()=>lines().reduce((a,l)=>a+l.q,0);
const shot=m=>{const v=photos[m.id];return v?`<img src="${String(v).startsWith('data:')?esc(v):`${API}photo/${esc(m.id)}?${esc(v)}`}" alt="" loading="lazy">`:pic(m)};
const step=m=>cart[m.id]?`<div class="q"><button type="button" data-id="${esc(m.id)}" data-d="-1" aria-label="${esc(m.n)} 少一份">−</button><span>${cart[m.id]}</span><button type="button" data-id="${esc(m.id)}" data-d="1" aria-label="${esc(m.n)} 多一份">＋</button></div>`:`<button type="button" class="add" data-id="${esc(m.id)}" data-d="1" aria-label="加入 ${esc(m.n)}">加入</button>`;
function draw(){const open=set.on&&menu.length,cats=[...new Set(menu.map(m=>m.c||'其他'))];
 $('tip').textContent=(TEST?'測試版，品項和價格都是範例，不會送到真的店裡。':'')+(open?'選好送出，我們送到你的桌上，吃完到櫃台結帳。':'現在沒有開放手機點餐，請直接跟店員點。');
 $('cn').hidden=!menu.length||innerWidth<480&&cats.length>6;$('cn').innerHTML=cats.map((c,i)=>`<a href="#c${i}">${esc(c)}</a>`).join('');
 $('list').innerHTML=cats.map((c,i)=>`<h3 id="c${i}">${esc(c)}</h3><div class="grid" style="--t:var(--c${i%6})">${menu.filter(m=>(m.c||'其他')===c).map(m=>`<article class="it"><div class="ph">${shot(m)}</div><div><div><em>${esc(m.n)}</em><p>${nf(m.p)} 元</p></div><div data-s="${esc(m.id)}">${open?step(m):''}</div></div></article>`).join('')}</div>`).join('');bar()}
function bar(){$('bar').hidden=!count();$('bar').textContent=`${count()} 份　${nf(total())} 元　看訂單`;
 $('lines').innerHTML=lines().map(l=>`<div class="li"><span>${esc(l.n)}</span>${step(l)}<span>${nf(l.p*l.q)}</span></div>`).join('');$('sum').textContent=nf(total())+' 元';if(!count()&&$('sheet').open)$('sheet').close()}
const change=e=>{const b=e.target.closest('[data-d]');if(!b)return;const m=menu.find(x=>x.id===b.dataset.id),q=Math.min(20,Math.max(0,(cart[m.id]||0)+ +b.dataset.d));if(q)cart[m.id]=q;else delete cart[m.id];
 const s=document.querySelector(`[data-s="${CSS.escape(m.id)}"]`),d=b.dataset.d,inList=s.contains(b);s.innerHTML=step(m);bar();((inList?s:$('lines')).querySelector(`[data-id="${CSS.escape(m.id)}"][data-d="${d}"]`)||s.querySelector('button'))?.focus()};
$('list').onclick=$('lines').onclick=change;$('x').onclick=()=>$('sheet').close();
$('bar').onclick=()=>{$('table').innerHTML='<option value="">請選桌號</option>'+Array.from({length:set.tables},(_,i)=>`<option value="${i+1}"${String(i+1)===table?' selected':''}>${i+1} 號桌</option>`).join('');$('err').textContent='';$('sheet').showModal()};
$('table').onchange=e=>table=e.target.value;
$('f').onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;$('send').disabled=true;$('send').textContent='送出中…';$('err').textContent='';
 // 同一張單重送用同一個編號，網路不穩也不會變兩張
 id??=crypto.randomUUID();
 try{const r=await place({id,table:+$('table').value,note:$('note').value.trim(),total:total(),items:lines().map(({id,q})=>({id,q}))});LS.set(MINE,id);$('sheet').close();cart={};bar();show(r.order);scrollTo(0,0)}
 catch(x){$('err').textContent=x.status?x.message:'網路不穩，沒有收到回覆。請再按一次，不會重複送出。';if(x.status===409)refresh()}
 busy=false;$('send').disabled=false;$('send').textContent='送出訂單'};
async function refresh(){try{const r=await load();menu=r.menu;photos=r.photos;set=r.set;for(const k in cart)if(!menu.some(m=>m.id===k))delete cart[k];draw()}catch{}}
const SAY={new:['訂單送出了','等店員確認，這個畫面會自己更新。'],ok:['店家接單了','做好會送到桌上，吃完到櫃台結帳。'],done:['已經結帳','謝謝，下次見。'],no:['店家沒辦法接這張單','不好意思，請直接問店員。']};
function show(o){const [a,b]=SAY[o.state];$('bar').hidden=true;$('cn').hidden=true;$('tip').textContent=TEST?'測試版的訂單，到收銀台測試版的「線上」就看得到。':'';
 $('list').innerHTML=`<div class="ok"><p class="s">${a}</p><p class="no">${esc(o.pick)} 號桌</p><p class="s">線上 ${o.no}</p><p class="mut">${b}</p><ul>${o.items.map(i=>`<li><span>${esc(i.n)} ×${i.q}</span><span>${nf(i.p*i.q)}</span></li>`).join('')}<li><b>到櫃台結帳</b><b>${nf(o.total)} 元</b></li></ul><button type="button" id="again">再加點</button></div>`;
 $('again').onclick=()=>{clearTimeout(poll);id=null;table=o.pick;localStorage.removeItem(MINE);refresh();scrollTo(0,0)};
 clearTimeout(poll);if(o.state==='new'||o.state==='ok')poll=setTimeout(follow,TEST?2000:15000)}
async function follow(){try{show((await look(LS.get(MINE,''))).order)}catch{poll=setTimeout(follow,20000)}}
$('hero').innerHTML=scene('茶點');
// GitHub 會讓手機留著舊網頁 10 分鐘；每次打開都對一下版本，有新版就自己換過去，免得舊網頁配新的店家資料
(async()=>{try{const v=document.querySelector('meta[name=ver]')?.content,n=(await(await fetch(location.pathname,{cache:'reload'})).text()).match(/name="ver" content="(\w+)"/)?.[1];
 if(v&&n&&n!==v&&!count()&&sessionStorage.getItem('ver')!==n){sessionStorage.setItem('ver',n);location.reload()}}catch{}})();
(async()=>{const old=LS.get(MINE,'');
 if(old)try{const {order:o}=await look(old);if(o.day===tw(Date.now()).slice(0,10)&&o.state!=='done')return show(o)}catch{}
 try{const r=await load();menu=r.menu;photos=r.photos;set=r.set;draw()}catch{$('list').innerHTML='<div class="empty">連不上店家，請重新整理再試一次。</div>'}})();
