// 客人的手機點餐頁：不用登入，坐在店裡選桌號，吃完到櫃台結帳
import {pic,SAMPLE,scene} from './pic.js';
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),nf=n=>n.toLocaleString('en-US');
const API=window.POS_API,TEST=!!window.POS_TEST,tw=t=>new Date(t+8*3600e3).toISOString();
const LS={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const MINE=TEST?'postea-order-id':'try-order-id';
let menu=[],photos={},set={},cart={},id=null,busy=false,poll=0,oops='',table=new URLSearchParams(location.search).get('t')||'';

async function net(path,body){const c=new AbortController(),t=setTimeout(()=>c.abort(),15000);
 try{const r=await fetch(API+'api/'+path,{signal:c.signal,...(body?{method:'POST',headers:{'Content-Type':'application/json','X-Pos':'1'},body:JSON.stringify(body)}:{})}),j=await r.json();if(!r.ok)throw Object.assign(new Error(j.error||'出錯了'),{status:r.status});return j}finally{clearTimeout(t)}}
// 測試版：訂單寫進同一個瀏覽器，收銀台測試版的「線上」看得到
const db=(k,d)=>LS.get('postea-db-'+k,d);
const mock={shopweb(){const m=db('menu',null)||SAMPLE.map(([n,c,p],i)=>({id:'s'+i,n,c,p,off:0,s:i}));return{set:{tables:8,...db('webset',{on:1})},menu:m.filter(x=>!x.off),photos:db('photos',{})}},
 place(b){const l=db('web',[]),day=tw(Date.now()).slice(0,10),o={id:b.id,day,no:l.reduce((a,x)=>x.day===day?Math.max(a,x.no):a,0)+1,t:Date.now(),pick:String(b.table),note:b.note,state:'new',total:b.total,items:b.items.map(i=>{const m=menu.find(x=>x.id===i.id);return{i:m.id,n:m.n,p:m.p,q:i.q}})};LS.set('postea-db-web',[...l.slice(-40),o]);return{order:o}},
 look(i){const o=db('web',[]).find(x=>x.id===i);if(!o)throw Object.assign(new Error('找不到這張訂單'),{status:404});return{order:o}}};
const load=()=>TEST?mock.shopweb():net('shopweb'),place=b=>TEST?mock.place(b):net('weborder',b),look=i=>TEST?mock.look(i):net('weborder?id='+encodeURIComponent(i));

// 酒看得到但不能自己點，要請店員確認滿 18 歲。伺服器也會擋
const booze=m=>(m.c||'').includes('酒');
const lines=()=>menu.filter(m=>cart[m.id]).map(m=>({...m,q:cart[m.id]})),total=()=>lines().reduce((a,l)=>a+l.p*l.q,0),count=()=>lines().reduce((a,l)=>a+l.q,0);
const shot=m=>{const v=photos[m.id];return v?`<img src="${/^(data:|\.\.\/photo)/.test(v)?esc(v):`${API}photo/${esc(m.id)}?${esc(v)}`}" alt="" loading="lazy">`:pic(m)};
const step=m=>cart[m.id]?`<div class="q"><button type="button" data-id="${esc(m.id)}" data-d="-1" aria-label="${esc(m.n)} 少一份">−</button><span>${cart[m.id]}</span><button type="button" data-id="${esc(m.id)}" data-d="1" aria-label="${esc(m.n)} 多一份">＋</button></div>`:`<button type="button" class="add" data-id="${esc(m.id)}" data-d="1" aria-label="加入 ${esc(m.n)}">＋</button>`;
function draw(){const open=set.on&&menu.length,cats=[...new Set(menu.map(m=>m.c||'其他'))];
 $('tip').textContent=(TEST?'測試版，品項和價格都是範例，不會送到真的店裡。':'')+(open?'選好送出，我們送到你的桌上，吃完到櫃台結帳。照片是示意，實際以店裡為準。':'現在沒有開放手機點餐，請直接跟店員點。');
 if(table&&!(+table>=1&&+table<=set.tables))table='';$('info').hidden=false;$('cn').hidden=!menu.length;$('cn').innerHTML=cats.map((c,i)=>`<a href="#c${i}">${esc(c)}</a>`).join('');tables();lock();before();
 $('list').innerHTML=cats.map((c,i)=>`<h3 id="c${i}">${esc(c)}</h3>${c.includes('酒')?'<p class="age">未滿 18 歲不得飲酒，店員會確認年齡。禁止酒駕，飲酒過量有害健康。</p>':''}<div class="rows" style="--t:var(--c${i%6})">${menu.filter(m=>(m.c||'其他')===c).map(m=>`<article class="it"><div><em>${esc(m.n)}</em><p>${nf(m.p)} 元</p></div><div class="ph">${shot(m)}</div><div class="st" data-s="${esc(m.id)}">${booze(m)?'<b class="ask">請跟店員點</b>':open?step(m):''}</div></article>`).join('')}</div>`).join('');bar();spy()}
// 選單頁和購物車的桌號是同一個，掃桌上的 QR code 進來會先選好
function tables(){for(const e of[$('t0'),$('table')])e.innerHTML='<option value="">請選桌號</option>'+Array.from({length:set.tables},(_,i)=>`<option value="${i+1}"${String(i+1)===table?' selected':''}>${i+1} 號桌</option>`).join('')}
// 掃桌上的碼進來就直接顯示幾號桌，坐錯了才按換桌
let pick=false;const lock=()=>{const k=!!table&&!pick;$('tn').textContent=k?table+' 號桌':'內用';$('tn').className=k?'big':'';$('tc').hidden=!k;$('tl').hidden=k;document.body.classList.toggle('seated',k)};$('tc').onclick=()=>{pick=true;lock();$('t0').focus()};
$('t0').onchange=$('table').onchange=e=>{table=e.target.value;$('t0').value=$('table').value=table;if(table)pick=false;lock();before();store()};
function bar(){$('bar').hidden=!count();$('bar').innerHTML=`<span>查看購物車</span><i>${count()}</i><span>${nf(total())} 元</span>`;
 $('lines').innerHTML=lines().map(l=>`<div class="li"><div class="ph">${shot(l)}</div><div><em>${esc(l.n)}</em><span>${nf(l.p*l.q)} 元</span></div>${step(l)}</div>`).join('');$('sum').textContent=nf(total())+' 元';if(!busy){$('send').textContent=`送出訂單　${nf(total())} 元`;$('send').disabled=!count()}if(!count()&&$('sheet').open&&!oops)$('sheet').close()}
// 選到一半重新整理也不會不見
const today=()=>tw(Date.now()).slice(0,10),store=()=>LS.set('try-guest-cart',{d:today(),c:cart,n:$('note').value,t:table}),say=m=>{oops=m;$('err').textContent=m};
// 捲到哪一類，上面的分類就亮哪一個
function spy(){const h=[...document.querySelectorAll('#list h3')];if(!h.length||$('cn').hidden)return;let k=h.findLastIndex(x=>x.getBoundingClientRect().top<150);if(k<0)k=0;const a=$('cn').children[k];if(!a||a.hasAttribute('aria-current'))return;for(const e of $('cn').children)e.removeAttribute('aria-current');a.setAttribute('aria-current','true');$('cn').scrollTo({left:a.offsetLeft-$('cn').offsetLeft-16,behavior:'smooth'})}
addEventListener('scroll',spy,{passive:true});
const change=e=>{if(busy)return;const b=e.target.closest('[data-d]')||(e=>e&&!cart[e.dataset.id]&&e)(e.target.closest('.it')?.querySelector('.add'));if(!b)return;say('');const m=menu.find(x=>x.id===b.dataset.id),q=Math.min(20,Math.max(0,(cart[m.id]||0)+ +b.dataset.d));if(q)cart[m.id]=q;else delete cart[m.id];store();
 const s=document.querySelector(`[data-s="${CSS.escape(m.id)}"]`),d=b.dataset.d,inList=s.contains(b);if(!count()&&$('sheet').open)$('sheet').close();s.innerHTML=step(m);bar();((inList?s:$('lines')).querySelector(`[data-id="${CSS.escape(m.id)}"][data-d="${d}"]`)||s.querySelector('button'))?.focus()};
$('list').onclick=$('lines').onclick=change;$('x').onclick=$('more').onclick=()=>{if(!busy)$('sheet').close()};$('sheet').oncancel=e=>{if(busy)e.preventDefault()};$('sheet').onclose=()=>{if(oops&&!count())scrollTo(0,0);say('')};
$('note').oninput=store;$('note').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();e.target.blur()}};
$('bar').onclick=()=>{say('');$('sheet').showModal();$('sheet').scrollTop=0};
$('f').onsubmit=async e=>{e.preventDefault();if(busy||!count())return;busy=true;$('send').disabled=true;$('send').textContent='送出中…';say('');
 // 同一張單重送用同一個編號，網路不穩也不會變兩張。編號先存起來：沒收到回覆就關掉網頁，下次打開查得到
 id??=crypto.randomUUID();LS.set(TRYID,id);
 const want=lines();
 try{const {order:o}=await place({id,table:+$('table').value,note:$('note').value.trim(),total:total(),items:want.map(({id,q})=>({id,q}))});sent(id);id=null;
  // 上次其實有送到，之後又改了購物車：把送到的拿掉，新加的留著再送一次
  const more=want.filter(l=>l.q>(o.items.find(x=>x.i===l.id)?.q||0));cart={};
  if(more.length){for(const l of more)cart[l.id]=l.q-(o.items.find(x=>x.i===l.id)?.q||0);store();draw();say(`剛才那張 ${nf(o.total)} 元已經送到 ${o.pick} 號桌了。這裡只留下新加的，再按一次送出。`)}
  else{$('note').value='';store();$('sheet').close();bar();show(o);scrollTo(0,0)}}
 catch(x){say(x.status?x.message:'網路不穩，沒有收到回覆。請再按一次，不會重複送出。');if(x.status){localStorage.removeItem(TRYID);await refresh()}}
 busy=false;bar();if(!$('list').querySelector('.it'))$('bar').hidden=true};
const TRYID='try-try',sent=i=>{localStorage.removeItem(TRYID);LS.set(MINE,i);if(!mine().some(x=>x.id===i))LS.set('try-mine',[...mine(),{id:i,d:today()}])};
async function refresh(){try{const r=await load();menu=r.menu;photos=r.photos;set=r.set;for(const k in cart)if(!menu.some(m=>m.id===k&&!booze(m)))delete cart[k];store();draw()}catch{}}
// 這支手機今天在同一桌點過、還沒結帳的單，加起來給客人看
const mine=()=>LS.get('try-mine',[]).filter(x=>x.d===tw(Date.now()).slice(0,10));
async function past(t,not,st=['new','ok']){const l=await Promise.all(mine().filter(x=>x.id!==not).map(x=>look(x.id).then(r=>r.order).catch(()=>null)));return l.filter(o=>o&&o.pick===String(t)&&st.includes(o.state))}
async function before(){const t=table;$('had').hidden=true;if(!t)return;const l=await past(t);if(!l.length||$('info').hidden||t!==table)return;$('had').hidden=false;$('had').innerHTML=`<span>已經點了 ${nf(l.reduce((a,o)=>a+o.total,0))} 元</span><span>看點過的 ›</span>`;$('had').onclick=async()=>{const ids=mine().map(x=>x.id);for(const i of ids.reverse())try{const {order:o}=await look(i);if(o.pick===t&&['new','ok'].includes(o.state)){LS.set(MINE,i);await show(o);return scrollTo(0,0)}}catch{}}}
const SAY={new:['訂單送出了','等店員確認，這個畫面會自己更新。要改或取消，直接跟店員說。'],ok:['店家接單了','做好會送到桌上，吃完整桌一起到櫃台結帳。'],done:['已經結帳','謝謝，下次見。'],no:['店家沒辦法接這張單','不好意思，請直接問店員。']};
async function show(o){const done=o.state==='done',l=await past(o.pick,LS.get(MINE,''),done?['done']:['new','ok','no']),m=l.filter(x=>x.state!=='no'),bad=l.filter(x=>x.state==='no'),all=o.total*(o.state!=='no')+m.reduce((t,x)=>t+x.total,0);let [a,b]=SAY[o.state];
 if(o.state==='new'&&Date.now()-o.t>5*60e3)b='店員可能在忙，請招手叫我們一聲。';
 const li=x=>x.map(i=>`<li><span>${esc(i.n)} ×${i.q}</span><span>${nf(i.p*i.q)}</span></li>`).join('');$('had').hidden=true;$('bar').hidden=true;$('cn').hidden=$('info').hidden=true;
 $('list').innerHTML=`<div class="ok"><p class="s">${a}</p><p>內用</p><p class="no">${esc(o.pick)} 號桌</p><p>單號　線上 ${o.no}</p><p class="mut">${b}</p><ul>${li(o.items)}${o.note?`<li class="nt"><span>備註：${esc(o.note)}</span></li>`:''}${m.length?`<li class="mut"><span>之前點的</span><span></span></li>`+li(m.flatMap(x=>x.items))+m.filter(x=>x.note).map(x=>`<li class="nt"><span>備註：${esc(x.note)}</span></li>`).join(''):''}${all?`<li><b>這支手機${done?'點的，已付清':'點的'}</b><b>${nf(all)} 元</b></li>`:''}</ul>${bad.length?`<p class="bad">這些店家沒有接，不會算錢：${esc(bad.flatMap(x=>x.items).map(i=>`${i.n} ×${i.q}`).join('、'))}</p>`:''}<button type="button" class="go" id="again">${done?'再點一次':'繼續加點'}</button></div>`;
 $('again').onclick=()=>{clearTimeout(poll);id=null;if(!table||o.pick!==table)table=o.pick;localStorage.removeItem(MINE);refresh();scrollTo(0,0)};
 clearTimeout(poll);if(o.state==='new'||o.state==='ok')poll=setTimeout(follow,3000)}
async function follow(){const i=LS.get(MINE,'');try{const {order:o}=await look(i);if(i&&i===LS.get(MINE,''))show(o)}catch{poll=setTimeout(follow,20000)}}
$('hero').innerHTML=scene('茶點');
// GitHub 會讓手機留著舊網頁 10 分鐘；每次打開都對一下版本，有新版就自己換過去，免得舊網頁配新的店家資料
(async()=>{try{const v=document.querySelector('meta[name=ver]')?.content,n=(await(await fetch(location.pathname,{cache:'reload'})).text()).match(/name="ver" content="(\w+)"/)?.[1];
 if(v&&n&&n!==v&&!count()&&sessionStorage.getItem('ver')!==n){sessionStorage.setItem('ver',n);location.reload()}}catch{}})();
(async()=>{const k=LS.get('try-guest-cart',{}),t=LS.get(TRYID,'');if(k.d===today()){cart=k.c||{};$('note').value=k.n||'';table||=k.t||''}
 // 上次送出後沒收到回覆：查查看有沒有送到。沒送到就留著購物車，用同一個編號再送
 if(t)try{await look(t);sent(t);cart={};$('note').value='';store()}catch(x){if(x.status===404)localStorage.removeItem(TRYID);else id=t}
 // 今天點過就直接看那張；掃了別桌的碼、被退回的、結完帳的就從菜單開始
 const old=LS.get(MINE,'');
 if(old)try{const {order:o}=await look(old);if(o.day===today()&&['new','ok'].includes(o.state)&&(!table||table===o.pick)&&!count())return await show(o)}catch{}
 try{const r=await load();menu=r.menu;photos=r.photos;set=r.set;for(const k in cart)if(!menu.some(m=>m.id===k&&!booze(m)))delete cart[k];draw()}catch{$('list').innerHTML='<div class="empty">連不上店家，請重新整理再試一次。</div>'}})();

addEventListener('demo',()=>{clearTimeout(poll);if(LS.get(MINE,'')&&document.querySelector('#list .ok'))follow()});
