import {pic,SAMPLE,scene} from './pic.js';
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const nf=n=>Math.round(n).toLocaleString('en-US').replace(/^-/,'−'),num=v=>{const n=parseFloat(v);return Number.isFinite(n)&&n>=0?Math.round(n):null};
const tw=t=>new Date(t+8*3600e3).toISOString(),ymd=(t=Date.now())=>tw(t).slice(0,10),hm=t=>tw(t).slice(11,16);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
// 測試版先收起來（ian 2026-12-25）；頁面有設 window.POS_TEST 才會用到。以前進過測試版的瀏覽器一律回到正式版
if(location.search)history.replaceState(null,'','./'+location.hash);if(!window.POS_TEST)try{localStorage.removeItem('pos-mode')}catch{}
const TRY=!!window.POS_TEST,PRE=TRY?'postea-':'pos-';
const LS={get(k,d){try{return JSON.parse(localStorage.getItem(PRE+k))??d}catch{return d}},set(k,v){try{localStorage.setItem(PRE+k,JSON.stringify(v))}catch{}}};
const WAY={cash:'現金',line:'LINE Pay',card:'刷卡',other:'其他'};
// 沒填時用的預估值，跟合夥分潤試算網頁的假設一樣
const COST=[['cogs','進貨（含損耗）',r=>r*.385],['rent','店租',()=>20000],['util','水電瓦斯網路',()=>12000],['misc','雜支',()=>20000],['help','小幫手',()=>14213],['tax','稅',r=>r*.03]];
const RULE={lab:70,pv:205,res:15,n1:'ian',c1:35,h1:173,n2:'B',c2:35,h2:173,n3:'C',c3:35,h3:0};
const RL=[['pv','出力每小時（元）'],['lab','出力最多拿（%）'],['res','預備金（%）'],...[1,2,3].flatMap(i=>[['n'+i,`第 ${i} 人名字`],['c'+i,'出資（萬）'],['h'+i,'平常每月顧店時數']])];
let me=LS.get('me',null),menu=LS.get('menu',[]),menuOk=false,cart=LS.get('cart',{lines:[],way:'cash',kind:'內用'}),got='',disc='',note='',last=null,voiding='',day=ymd(),mon=day.slice(0,7),seenDay=day;
let box=LS.get('box',[]),srv={},since={},docs={},stale='',lost=null,authed=false,photos={},webs=[],webset={};
// 放在別的網站時（window.POS_API 有值），連回後台的 API，用 token 登入
const API=window.POS_API||'',auth=()=>{const t=API&&LS.get('token','');return t?{Authorization:'Bearer '+t}:{}};
// 老闆太久沒動會上鎖（me.locked）：點餐照用，帳務那些要再輸入一次密碼
const boss=()=>me?.role==='owner',owner=()=>boss()||!!me?.locked;

// 內容沒變就不重畫，避免雲端回傳時把正要按的按鈕換掉
const H=(i,h)=>{const e=$(i);if(e._h!==h){e._h=h;e.innerHTML=h}};

/* ---- 資料 ---- */
// 所有修改都先放進 box（存在這台），照順序送出；斷線就留著，連上再補傳
function say(){const n=box.length,m=lost||(stale?(n?`${stale}${n} 筆資料先存在這台，連上會自動補傳。`:stale):'');$('msg').hidden=!m;$('msg').textContent=m}
async function call(path,body){if(TRY){const [p,q]=path.split('?');return local[p](body,new URLSearchParams(q))}
 const c=new AbortController(),t=setTimeout(()=>c.abort(),12000);
 try{const r=await fetch(API+'api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json','X-Pos':'1',...auth()},body:JSON.stringify(body),signal:c.signal}:{headers:auth(),signal:c.signal}),j=await r.json();
  if(!r.ok)throw Object.assign(new Error(j.error||'出錯了'),{status:r.status});return j}
 catch(e){if(e.status===401&&path!=='login'&&authed){authed=false;showLogin()}if(e.status===423)shut();throw e}finally{clearTimeout(t)}}
/* ---- 測試版：不用登入，資料只存在這個瀏覽器 ---- */
const tdb={get:(k,d)=>LS.get('db-'+k,d),set:(k,v)=>LS.set('db-'+k,v),patch(k,v){const o={...tdb.get(k,{}),...v};for(const i in o)if(o[i]===null)delete o[i];tdb.set(k,o)}};
if(TRY&&!tdb.get('menu',null))tdb.set('menu',SAMPLE.map(([n,c,p],i)=>({id:'s'+i,n,c,p,off:0,s:i})));
const local={me:()=>({me:{id:'t',name:'測試',role:'owner'}}),logout:()=>({}),
 sync:(_,q)=>({now:Date.now(),orders:Object.values(tdb.get('orders',{})).filter(o=>o.day===q.get('day')),menu:tdb.get('menu',[]),photos:tdb.get('photos',{}),web:tdb.get('web',[]).filter(o=>o.day===ymd()),webset:tdb.get('webset',{on:1}),closing:tdb.get('closing/'+q.get('day'),{})}),
 month:(_,q)=>({now:Date.now(),orders:Object.values(tdb.get('orders',{})).filter(o=>o.day.startsWith(q.get('m'))),costs:tdb.get('month/'+q.get('m'),{}),split:tdb.get('split',{})}),
 order(b){const all=tdb.get('orders',{});if(!all[b.id]){const t=Date.now()-(b.age||0),d=ymd(t);all[b.id]={id:b.id,items:b.items,disc:b.disc,way:b.way,got:b.got,kind:b.kind,note:b.note,tmp:b.tmp,day:d,t,upd:t,no:Object.values(all).reduce((a,o)=>o.day===d?Math.max(a,o.no):a,0)+1,total:b.items.reduce((a,i)=>a+i.p*i.q,0)-b.disc,void:''};tdb.set('orders',all);if(b.web)local.webstate({id:b.web,state:'done'})}return{order:all[b.id]}},
 webstate(b){tdb.set('web',tdb.get('web',[]).map(o=>o.id===b.id?{...o,state:b.state}:o));return{}},webset(b){tdb.patch('webset',b);return{}},photo(b){tdb.patch('photos',{[b.id]:'data:image/jpeg;base64,'+b.img});return{}},
 void(b){const all=tdb.get('orders',{}),o=all[b.id];o.void=b.why;o.upd=Date.now();tdb.set('orders',all);return{order:o}},
 closing(b){const {day,...v}=b;tdb.patch('closing/'+day,v);return{}},costs(b){const {m,...v}=b;tdb.patch('month/'+m,v);return{}},split(b){tdb.patch('split',b);return{}},
 soldout(b){tdb.set('menu',tdb.get('menu',[]).map(m=>m.id===b.id?{...m,off:b.off?1:0}:m));return{}},
 menu(b){const l=tdb.get('menu',[]);tdb.set('menu',b.del?l.filter(m=>m.id!==b.id):l.some(m=>m.id===b.id)?l.map(m=>m.id===b.id?{...m,n:b.n,c:b.c,p:b.p}:m):[...l,{...b,off:0,s:Date.now()}]);return{}}};
const temp=e=>e.status===undefined||e.status===401||e.status===429||e.status>=500;
const keepSrv=o=>{if(!(srv[o.id]?.upd>o.upd))srv[o.id]=o};
let busy=false,retry=0;
async function flush(){if(busy||!authed)return say();busy=true;clearTimeout(retry);
 // 上鎖時存不進去的老闆修改先留著（held），不要擋到後面的訂單
 for(let e;e=box.find(x=>!x.held);){
  try{const r=await call(e.p,e.p==='order'?{...e.b,age:Date.now()-e.t}:e.b);if(r.order){keepSrv(r.order);if(last?.id===r.order.id)last=r.order}stale=''}
  catch(x){if(x.status===423){e.held=1;LS.set('box',box);continue}if(temp(x)){stale=x.status===401?'請重新登入。':'網路不穩。';retry=setTimeout(flush,x.status===401?60000:8000);break}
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
  for(const d of days){const r=await call(`sync?day=${d}&since=${since[d]||0}`);since[d]=r.now;r.orders.forEach(keepSrv);if(!pending('menu').length||id===turn)setMenu(r.menu);if(!pending('closing').length)docs['closings/'+d]=r.closing;if(!pending('photo').length)photos=r.photos||{};webs=r.web||[];webset=r.webset||{};todoN(r.todos);ring()}
  if(v==='report'&&boss()){const m=mon,r=await call('month?m='+m);r.orders.forEach(keepSrv);if(!pending('costs').length)docs['months/'+m]=r.costs;docs['book/'+m]=r.book;docs['settle/'+m]=r.settle;if(!pending('split').length)docs.split=r.split;docs['hours/'+m]=r.hours}
  if(v==='book'&&boss()){const b=await books();await b.load();if(jot){jot=false;b.add()}}
  if(!box.length)stale='';say();draw();if(box.length)flush()}
 catch(e){if(temp(e)&&e.status!==401){stale='網路不穩，畫面可能不是最新的。';say()}else if(e.status!==401&&e.status!==423){lost=e.message;say();setTimeout(()=>{lost=null;say()},8000)}}}

/* ---- 點餐 ---- */
const sub0=()=>cart.lines.reduce((a,l)=>a+l.p*l.q,0),due=()=>Math.max(0,sub0()-(num(disc)||0)),count=()=>cart.lines.reduce((a,l)=>a+l.q,0);
const keep=()=>LS.set('cart',cart);
const cats=()=>[...new Set(menu.map(m=>m.c||'其他'))];
// 有上傳照片就用照片，沒有就用小圖
const shot=m=>{const v=photos[m.id];return v?`<img src="${v.startsWith?.('data:')?v:`${API}photo/${m.id}?${v}`}" alt="" loading="lazy">`:pic(m)};
function tiles(){const on=menu.filter(m=>!m.off);
 H('tiles',on.length?cats().map((c,ci)=>{const l=on.filter(m=>(m.c||'其他')===c);return l.length?`<h3>${esc(c)}</h3><div class="grid" style="--t:var(--c${ci%6})">${l.map(m=>{const q=cart.lines.find(x=>x.i===m.id)?.q;return `<button class="tile" data-add="${esc(m.id)}"><div class="ph">${shot(m)}</div><em>${esc(m.n)}</em><span>${nf(m.p)} 元</span>${q?`<b>${q}</b>`:''}</button>`}).join('')}</div>`:''}).join(''):`<div class="empty"><h3>${menuOk||menu.length?'菜單還是空的':'正在讀菜單…'}</h3><p>${boss()?'到「菜單」新增品項，就能開始點餐。</p><p><a href="#menu">去新增品項</a>':'請老闆先新增品項。'}</p></div>`)}
function drawCart(){const d=due(),g=num(got),short=cart.way==='cash'&&got!==''&&(g===null||g<d);
 $('open').textContent=count()?`${count()} 件　${nf(d)} 元　去結帳`:last?`上一張 ${no(last)}`:'還沒點餐';$('open').hidden=!count()&&!last;
 const head=`<div class="row" style="justify-content:space-between;margin:0"><h3>${last&&!count()?'結帳完成':'目前訂單'}</h3><button class="shut" data-shut>回菜單</button></div>`;
 if(!count()){H('cart',head+(last?`<div class="done" style="margin-top:12px"><strong style="font-size:28px;display:block">${last.no?no(last):`叫號 暫 ${last.tmp}`}</strong>${WAY[last.way]} ${nf(last.total)} 元<b>${last.way==='cash'&&last.got>last.total?`找 ${nf(last.got-last.total)} 元`:'剛好'}</b></div><button class="go" data-next>下一張</button>`:`<div class="hint">${pic({n:'茶席'})}點一下品項，就會加進這張單。</div>`));return}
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
 const b={id,items,disc:sub0()-d,way:cart.way,got:cart.way==='cash'?(got===''?d:g):d,kind:cart.kind,note:note.trim(),tmp:String(k),...(cart.web?{web:cart.web}:{})},o={...b,no:0,day:ymd(),t:Date.now(),total:d,void:''};
 last=o;cart={lines:[],way:'cash',kind:cart.kind};got=disc=note='';keep();send('order',b,{o});draw()}

/* ---- 線上訂單 ---- */
const WS={new:'等你確認',ok:'用餐中，還沒結帳',done:'已結帳',no:'沒有接'};
// 以前外帶單的這一欄是取餐時間
const at=o=>o.pick.includes(':')?o.pick+' 取餐':o.pick+' 號桌';
let heard=null;
// 有新訂單時撥一聲弦（瀏覽器要先點過畫面才會出聲）
function ring(){const n=webs.filter(o=>o.state==='new').map(o=>o.id);if(heard&&n.some(i=>!heard.has(i)))try{const a=new AudioContext();[196,293.7,392].forEach((f,i)=>{const o=a.createOscillator(),v=a.createGain(),t=a.currentTime+i*.22;o.type='triangle';o.frequency.value=f;v.gain.setValueAtTime(.35,t);v.gain.exponentialRampToValueAtTime(.001,t+1.4);o.connect(v).connect(a.destination);o.start(t);o.stop(t+1.5)})}catch{}
 heard=new Set([...(heard||[]),...n])}
// 結帳那筆還沒傳上去之前，這張先當成已結帳，免得收兩次
const wst=o=>box.some(e=>e.p==='order'&&[].concat(e.b.web||[]).includes(o.id))?'done':o.state;
// 新的線上訂單：不管在哪一頁都跳出來，接單、不接或按「等等再看」才收起來
let later=new Set();
function popup(){const l=['web','home'].includes(view())?[]:webs.filter(o=>o.state==='new'&&!later.has(o.id)),o=l[0];$('pop').hidden=!o;if(o)H('pop',`<h3>有新的線上訂單${l.length>1?`（${l.length} 張）`:''}</h3><p><b>${esc(at(o))}</b>　線上 ${o.no}　${nf(o.total)} 元</p><p>${o.items.map(i=>`${esc(i.n)} ×${i.q}`).join('、')}</p><div class="row seg"><button class="go" data-see>去看訂單</button><button data-later>等等再看</button></div>`)}
$('pop').onclick=e=>{const b=e.target.closest('button');if(!b)return;if('see' in b.dataset)location.hash='web';else{for(const o of webs)if(o.state==='new')later.add(o.id);popup()}};
function badge(){const n=webs.filter(o=>o.state==='new').length;for(const i of ['wn','wn2']){$(i).hidden=!n;$(i).textContent=n}popup();document.title=(n?`(${n}) `:'')+NAME}
// 同一桌加點的單一起結
const same=o=>webs.filter(x=>x.pick===o.pick&&wst(x)==='ok');
function drawWeb(){$('wsw').textContent=webset.on?'開放中，按一下暫停':'沒有開放，按一下開放';$('wsw').setAttribute('aria-pressed',!!webset.on);
 const card=o=>{const s=wst(o),t=s==='ok'?same(o):[];return `<article class="w ${s}"><div><b>${esc(at(o))}</b><span class="st">${WS[s]}</span></div><p>線上 ${o.no}　${hm(o.t)}</p><ul>${o.items.map(i=>`<li><span>${esc(i.n)}</span><span>×${i.q}</span></li>`).join('')}</ul>${o.note?`<p>備註：${esc(o.note)}</p>`:''}<p class="wt">${nf(o.total)} 元</p>${s==='new'?`<div class="row seg"><button class="go" data-w="ok" data-id="${esc(o.id)}">接單</button><button data-w="no" data-id="${esc(o.id)}">不接</button></div>`:s==='ok'?`<div class="row seg"><button class="go" data-w="pay" data-id="${esc(o.id)}">${t.length>1?`整桌結帳（${t.length} 張 ${nf(t.reduce((a,x)=>a+x.total,0))} 元）`:'結帳'}</button><button data-w="no" data-id="${esc(o.id)}">取消</button></div>`:''}</article>`};
 H('wlist',webs.length?['new','ok','done','no'].map(s=>{const l=webs.filter(o=>wst(o)===s);return l.length?`<h3>${WS[s]}</h3><div class="wg">${l.map(card).join('')}</div>`:''}).join(''):`<div class="empty">今天還沒有手機點的單。${webset.on?'':'要先按右上角開放，客人才能點。'}</div>`)}
const wtell=m=>{$('wm').textContent=m;setTimeout(()=>{if($('wm').textContent===m)$('wm').textContent=''},6000)};
$('wlist').onclick=async e=>{const b=e.target.closest('[data-w]');if(!b)return;const o=webs.find(x=>x.id===b.dataset.id),s=b.dataset.w;if(!o)return;
 if(s==='pay'){if(count())return wtell('點餐畫面還有一張沒結的單，先結完或清空再按。');const t=same(o),l=[];for(const {i,n,p,q} of t.flatMap(x=>x.items)){const h=l.find(x=>x.i===i&&x.p===p);if(h)h.q+=q;else l.push({i,n,p,q})}cart={lines:l,way:'cash',kind:'內用',web:t.map(x=>x.id)};got=disc='';note=`${at(o)}，線上 ${t.map(x=>x.no).join('、')}`.slice(0,60);last=null;keep();location.hash='order';$('cart').classList.add('up');return}
 b.disabled=true;try{await call('webstate',{id:o.id,state:s});o.state=s;draw();pull()}catch(x){wtell(x.status?x.message:'連不上網路，沒有改成功');b.disabled=false}};
$('wsw').onclick=async()=>{const on=webset.on?0:1;try{await call('webset',{on});webset={...webset,on};draw()}catch(x){wtell(x.status?x.message:'連不上網路，沒有改成功')}};
$('wf').onsubmit=e=>{e.preventDefault();act(()=>call('webset',{tables:num($('wf1').value)}),'桌數已儲存')};

/* ---- 帳務（只有後台有，用到才載入） ---- */
let bk,jot=false,todos=[];const todoN=l=>{todos=l||[];const n=todos.reduce((a,x)=>a+x[0],0);$('bn').hidden=!n;$('bn').textContent=n||''};
const books=()=>bk??=import('./book.js').then(m=>m.default({$,H,esc,nf,num,ymd,hm,call,COST,shrink,me:()=>me,month:()=>mon,setMonth:m=>{mon=m},refresh:todoN})).catch(e=>{bk=null;throw e});

/* ---- 今日與報表 ---- */
const rows=(l,mx)=>l.map(([k,v,t])=>`<div class="b"><span>${k}</span><i style="width:${v/(mx||1)*100}%"></i><em>${t}</em></div>`).join('')||'<p class="mut">還沒有資料。</p>';
const pays=l=>{const r=Object.keys(WAY).map(k=>[WAY[k],tot(l.filter(o=>o.way===k))]).filter(x=>x[1]);return rows(r.map(([k,v])=>[k,v,nf(v)]),Math.max(...r.map(x=>x[1]),1))};
const bigs=(l,x)=>{const a=live(l);return `<div><span>營業額</span><b>${nf(tot(a))} 元</b></div><div><span>訂單</span><b>${a.length} 筆</b></div><div><span>${x?x[0]:'平均每筆'}</span><b>${x?x[1]:nf(a.length?tot(a)/a.length:0)+' 元'}</b></div>`};
function drawDay(){const l=orders(day.slice(0,7)).filter(o=>o.day===day),[,m,d]=day.split('-');$('dt').textContent=(day===ymd()?'今天 ':'')+`${+m}/${+d}`;if(document.activeElement!==$('day'))$('day').value=day;
 $('dbig').innerHTML=bigs(l);$('dpay').innerHTML=pays(live(l));
 H('olist',l.map(o=>`<div class="o ${o.void?'x':''}"><b class="t">${no(o)}</b><div><span class="t">${o.items.map(i=>esc(i.n)+(i.q>1?' ×'+i.q:'')).join('、')}</span><small>${o.no&&o.upd-o.t>2000&&!o.void?`原本叫 暫 ${esc(o.tmp)}　`:''}${hm(o.t)}　${esc(o.kind)}　${esc(WAY[o.way]||'其他')}${o.disc?`　折 ${nf(o.disc)}`:''}${o.note?'　'+esc(o.note):''}${o.void?`　已作廢：${esc(o.void)}${o.vby?`（${esc(o.vby)}）`:''}`:''}${o.by?`　${esc(o.by)}`:''}</small></div><div><b class="t">${nf(o.total)}</b></div><div class="row">${voiding===o.id?`<span class="mut">作廢原因</span>${['打錯單','客人取消','退錢'].map(r=>`<button data-why="${r}" data-id="${esc(o.id)}">${r}</button>`).join('')}<button data-void="">不作廢</button>`:o.void?`<button data-back="${esc(o.id)}">恢復</button>`:`<button data-void="${esc(o.id)}">作廢</button>`}</div></div>`).join('')||'<div class="empty">這天還沒有訂單。</div>');
 const c=docs['closings/'+day]||{};for(const [i,k] of [['cfloat','float'],['ccount','count']])if(document.activeElement!==$(i))$(i).value=c[k]??'';
 const exp=(c.float||0)+tot(live(l).filter(o=>o.way==='cash'))-(c.out||0);$('cout').textContent='−'+nf(c.out||0)+' 元';$('coutl').hidden=$('cout').hidden=!c.out;$('cexp').textContent=nf(exp)+' 元';$('cdiff').textContent=c.count==null?'還沒點':c.count===exp?'剛好':(c.count>exp?'多 ':'少 ')+nf(Math.abs(c.count-exp))+' 元'}
function drawMon(){const a=orders(mon),l=live(a),[y,m]=mon.split('-');$('mt').textContent=`${y} 年 ${+m} 月`;if(document.activeElement!==$('mon'))$('mon').value=mon;
 const by={},it={};for(const o of l){(by[o.day]??=[]).push(o);for(const i of o.items){const x=it[i.n]??={q:0,s:0};x.q+=i.q;x.s+=i.q*i.p}}
 const ds=Object.keys(by).sort(),mx=Math.max(1,...ds.map(d=>tot(by[d]))),top=Object.entries(it).sort((p,q)=>q[1].q-p[1].q).slice(0,10),rev=tot(l);
 $('mbig').innerHTML=bigs(a,['平均每天',nf(ds.length?rev/ds.length:0)+' 元']);
 $('mdays').innerHTML=rows(ds.map(d=>[`<button data-day="${esc(d)}">${+d.slice(8)} 日　${by[d].length} 筆</button>`,tot(by[d]),nf(tot(by[d]))]),mx);
 $('mtop').innerHTML=rows(top.map(([n,x])=>[esc(n),x.q,x.q+' 份']),top[0]?.[1].q);$('mpay').innerHTML=pays(l);
 const bc=docs['book/'+mon]||{},c={...docs['months/'+mon],...bc},st=docs['settle/'+mon],s={...RULE,...docs.split},hh=docs['hours/'+mon]||{};let cost=0;
 for(const [k,,f] of COST){const e=$('c-'+k);if(document.activeElement!==e)e.value=c[k]??'';e.placeholder=nf(f(rev));e.disabled=k in bc||!!st?.st;e.title=k in bc?'帳務裡核可的合計':'';cost+=c[k]??f(rev)}
 for(const [k] of RL)if(document.activeElement!==$('r-'+k))$('r-'+k).value=s[k];
 const net=rev-cost,pool=net>0?net*(1-Math.min(100,s.res)/100):net,cap=s.c1+s.c2+s.c3,hr=i=>hh['h'+i]??s['h'+i],dd=hr(1)+hr(2)+hr(3),L=pool>0?Math.min(dd*s.pv/pool,s.lab/100):0;
 $('cbook').hidden=!Object.keys(bc).length;if(st?.st){$('split').innerHTML=`<p class="mut">這個月已經送出結算，以<a href="#book">帳務</a>的數字為準。</p><div class="pp"><span>淨利</span><b>${nf(st.net)}</b></div>`+st.share.map(h=>`<div class="pp"><span>${esc(h.n)}${h.v<0?' 要分攤':''}</span><b>${nf(h.v)} 元</b></div>`).join('');return}
 $('split').innerHTML=l.length?`<div class="pp"><span>淨利（營業額扣掉成本）</span><b>${nf(net)}</b></div>`+[1,2,3].map(i=>{const v=pool*((cap?s['c'+i]/cap:0)*(1-L)+(dd?hr(i)/dd:0)*L);return `<div class="pp"><span>${esc(s['n'+i])}${pool<0?' 要分攤':''}</span><b>${nf(v)} 元</b></div>`}).join('')+(mon===ymd().slice(0,7)?'<p class="mut" style="margin-top:8px">這個月還沒過完，成本是用整個月算，月底看才準。</p>':''):'<p class="mut">這個月有訂單後就會算出來。</p>'}
function drawMenu(){$('cats').innerHTML=cats().map(c=>`<option value="${esc(c)}">`).join('');const L=$('mlist');
 // 一列一列更新，打字或按按鈕時不會被換掉
 for(const e of [...L.children])if(!e.dataset.id||!menu.some(m=>m.id===e.dataset.id))e.remove();
 if(!menu.length){L.innerHTML=`<div class="empty">${menuOk?'還沒有品項，從上面新增第一個。':'正在讀菜單…'}</div>`;return}
 menu.forEach((m,i)=>{let e=[...L.children].find(x=>x.dataset.id===m.id);if(!e){e=document.createElement('div');e.className='m';e.dataset.id=m.id;e.innerHTML='<input data-k="n" aria-label="品名" maxlength="30"><input data-k="c" aria-label="分類" list="cats" maxlength="12"><input data-k="p" type="number" min="0" inputmode="numeric" aria-label="價格"><button data-off></button><label class="pick"><span></span><input type="file" accept="image/*" data-ph hidden></label><button data-del></button>'}
  if(L.children[i]!==e)L.insertBefore(e,L.children[i]||null);
  for(const x of e.querySelectorAll('input[data-k]'))if(x!==document.activeElement&&x.value!==String(m[x.dataset.k]??''))x.value=m[x.dataset.k]??'';
  const o=e.querySelector('[data-off]'),d=e.querySelector('[data-del]'),ot=m.off?'賣完了':'販售中',dt=m.id===voiding?'確定刪除':'刪除';o.setAttribute('aria-pressed',!!m.off);if(o.textContent!==ot)o.textContent=ot;if(d.textContent!==dt)d.textContent=dt;d.hidden=!boss();const u=e.querySelector('.pick'),ut=photos[m.id]?'換照片':'加照片';u.hidden=!boss();if(u.firstChild.textContent!==ut)u.firstChild.textContent=ut;for(const x of e.querySelectorAll('input'))x.disabled=!boss()});$('add').hidden=!boss()}
/* ---- 首頁和更多 ---- */
function drawHome(){const l=live(orders(ymd().slice(0,7)).filter(o=>o.day===ymd())),n=webs.filter(o=>o.state==='new').length,eat=new Set(webs.filter(o=>wst(o)==='ok').map(o=>o.pick)).size;
 H('hsum',`<span>今天賣了</span><b>${nf(tot(l))} 元</b><em>${l.length} 筆</em>`);
 const t=[...(n?[[n,'張手機點的單等你接','web']]:[]),...(eat?[[eat,'桌用餐中，還沒結帳','web']]:[]),...todos.map(x=>[...x,'book'])];
 H('htodo',`<h3>輪到你的事</h3>`+(t.map(([c,s,h])=>`<a href="#${h}"><b>${c}</b><span>${esc(s)}</span></a>`).join('')||'<p class="mut">現在沒有要處理的事。</p>'));
 H('hgo',[['order','點餐','幫客人點和結帳'],me.rec?['book','記一筆','買東西、付房租','data-jot']:['book','帳務','支出和結算'],['today','關店點鈔','今天的單和現金'],['report','看報表','這個月賣多少']].map(([h,a,b,x])=>`<a href="#${h}" ${x||''}><b>${a}</b><span>${b}</span></a>`).join(''))}
$('hgo').onclick=e=>{if(e.target.closest('[data-jot]'))jot=true};
/* ---- 上鎖 ---- */
function shut(){if(!boss())return;me={...me,role:'staff',locked:1};LS.set('me',me);todoN([]);srv={};since={};docs={};draw()}
$('lock').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;$('lke').textContent='';
 try{await call('unlock',{pw:$('lkp').value});$('lkp').value='';for(const x of box)delete x.held;LS.set('seen',Date.now());enter((await call('me')).me)}catch(x){$('lke').textContent=x.status?x.message:'連不上網路，請再試一次'}b.disabled=false};
const V=['home','order','web','today','report','book','menu','admin','more','lock'],BACK=['home','report','book','admin'],TOP={web:'order',today:'order',order:'order',home:'home',book:'book'};
const view=()=>{const v=location.hash.slice(1),k=V.includes(v)&&v!=='lock'&&(owner()||!BACK.includes(v))?v:boss()?'home':'order';return me?.locked&&BACK.includes(k)?'lock':k};
const NAME='微光造物所';
function draw(){if(!me||!$('login').hidden)return;const v=view(),top=v==='lock'?location.hash.slice(1)||'home':v;for(const x of V)$(x).hidden=x!==v;$('sub').hidden=TOP[v]!=='order';
 for(const a of document.querySelectorAll('nav a')){const on=a.dataset.nav?a.dataset.nav===(TOP[top]||'more'):a.hash==='#'+v;on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')}
 badge();if(v==='home')drawHome();if(v==='more')$('mmenu').textContent=boss()?'改價錢、加照片、標賣完了':'標賣完了';if(v==='lock')$('lkn').textContent=me.name+' 的密碼';if(v==='web')drawWeb();if(v==='order'){tiles();if(!$('cart').contains(document.activeElement)||document.activeElement.tagName!=='INPUT')drawCart()}
 if(v==='today'){$('day').hidden=!boss();drawDay()}if(v==='report')drawMon();if(v==='menu')drawMenu()}
const go=()=>{draw();pull();if(view()==='admin')drawAdmin()};

/* ---- 登入與管理 ---- */
// 一進來都是登入；還沒有老闆帳號時，下面才有「建立帳號」（要開店碼，只能在後台建立）
function making(on){$('lcb').hidden=$('lh').hidden=!on;$('lc').required=on;$('lt').textContent=on?'建立帳號':'登入';$('lb').textContent=on?'建立並登入':'登入';$('mk').textContent=on?'回登入':'建立帳號';$('login').dataset.fresh=on?1:'';$('err').textContent=''}
$('mk').onclick=()=>{if(API)return location.assign(API+'#new');making(!$('login').dataset.fresh)};
function showLogin(fresh=false){$('hero').innerHTML=scene('入座');for(const x of V)$(x).hidden=true;document.querySelector('nav').hidden=$('sub').hidden=true;$('login').hidden=false;$('pop').hidden=true;$('mk').hidden=!fresh;making(!API&&fresh&&location.hash==='#new');$('ln').value=me?.name||'';$('lp').value='';say()}
function enter(u){me=u;LS.set('me',u);$('login').hidden=true;document.querySelector('nav').hidden=false;$('who').innerHTML=`<b>登出</b><span>${esc(u.name)}</span>`;for(const e of document.querySelectorAll('[data-boss]'))e.hidden=!owner();if(TRY){$('who').textContent='離開測試版';for(const e of document.querySelectorAll('[data-real]'))e.hidden=true}go();flush()}
$('login').onsubmit=async e=>{e.preventDefault();const b=$('lb');b.disabled=true;$('err').textContent='';
 try{const f=$('login').dataset.fresh,s=await call(f?'setup':'login',{name:$('ln').value,pw:$('lp').value,code:$('lc').value});if(s.token)LS.set('token',s.token);const r=await call('me');authed=true;LS.set('seen',Date.now());srv={};since={};docs={};lost=null;stale='';for(const x of box)delete x.held;history.replaceState(null,'','./');enter(r.me)}
 catch(x){$('err').textContent=x.status?x.message:'連不上網路，請再試一次'}b.disabled=false};
$('who').onclick=async()=>{if(TRY){localStorage.removeItem('pos-mode');return location.replace('./')}
 if(box.length){lost='還有資料沒傳完，連上網路後再登出。';say();setTimeout(()=>{lost=null;say()},5000);return}
 try{await call('logout',{})}catch(e){if(e.status!==401){lost='連不上網路，還沒登出。';say();setTimeout(()=>{lost=null;say()},5000);return}}
 for(const k of ['me','cart','menu','token'])localStorage.removeItem(PRE+k);location.replace('./')};
const tell=m=>{$('am').textContent=m;setTimeout(()=>{if($('am').textContent===m)$('am').textContent=''},6000)};
const act=async(f,m)=>{try{const r=await f();tell(typeof m==='function'?m(r):m);drawAdmin();return true}catch(e){tell(e.status?e.message:'連不上網路，沒有改成功')}};
let reset='';
async function drawAdmin(){if(!$('wf').contains(document.activeElement)&&webset.tables)$('wf1').value=webset.tables;$('qrl').href='https://ian0324.github.io/pos/qr.html?n='+(webset.tables||8)+'#back';
 try{const r=await call('users');if(!$('du').contains(document.activeElement))for(const [i,k] of [['du1','book'],['du2','audit'],['du3','cash']]){$(i).innerHTML='<option value="">還沒指派</option>'+r.users.filter(u=>u.role==='owner'&&!u.off).map(u=>`<option value="${esc(u.id)}">${esc(u.name)}</option>`).join('');$(i).value=r.duty?.[k]||'';$('du4').value=r.petty??''}
 $('users').innerHTML=r.users.map(u=>`<div class="u" data-id="${esc(u.id)}"><span>${esc(u.name)}</span><span class="mut">${u.role==='owner'?'老闆':'店員'}${u.off?'，已停用':''}</span>${u.id===me.id?'':`<button data-reset>重設密碼</button><button data-toggle="${u.off?0:1}">${u.off?'啟用':'停用'}</button>`}${reset===u.id?'<form class="row" style="flex:1 1 100%"><input type="password" aria-label="新密碼" placeholder="新密碼（至少 5 個字）" minlength="5" required autocomplete="new-password" style="flex:1"><button>存</button></form>':''}</div>`).join('');
 $('log').innerHTML=r.log.map(l=>`<div class="u"><span style="font-weight:400">${esc(l.act)}　${esc(l.ref)}</span><span class="mut">${esc(l.user)}　${ymd(l.t).slice(5).replace('-','/')} ${hm(l.t)}</span></div>`).join('')||'<p class="mut">還沒有紀錄。</p>'}catch(e){tell(e.status?e.message:'連不上網路')}}
$('users').onclick=e=>{const b=e.target.closest('button'),id=b?.closest('.u').dataset.id;if(!b)return;if('reset' in b.dataset){reset=reset===id?'':id;drawAdmin()}else if('toggle' in b.dataset)act(()=>call('users',{id,off:b.dataset.toggle==='1'}),'已更新')};
$('users').onsubmit=e=>{e.preventDefault();const id=e.target.closest('.u').dataset.id,pw=e.target.querySelector('input').value;reset='';act(()=>call('users',{id,pw}),'密碼已重設')};
$('du').onsubmit=e=>{e.preventDefault();document.activeElement.blur();act(()=>call('duty',{book:$('du1').value,audit:$('du2').value,cash:$('du3').value,petty:num($('du4').value)??0}),'分工已儲存')};
$('nu').onsubmit=async e=>{e.preventDefault();if(await act(()=>call('users',{name:$('nn').value,pw:$('np').value,role:$('nr').value}),'已新增帳號'))e.target.reset()};
$('cp').onsubmit=async e=>{e.preventDefault();if(await act(()=>call('password',{old:$('co').value,pw:$('cn').value}),'密碼已更改'))e.target.reset()};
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
 else if('clear' in d){cart.lines=[];delete cart.web;got=disc=note='';keep();draw()}};
$('cart').oninput=e=>{const v=e.target.value;if(e.target.id==='got')got=v;if(e.target.id==='disc')disc=v;if(e.target.id==='note')note=v;keep();soft()};
$('olist').onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset,f=id=>orders(day.slice(0,7)).find(o=>o.id===id);
 if('void' in d)voiding=d.void;else{const o=f(d.id||d.back);if(o)send('void',{id:o.id,why:d.why||''});voiding=''}drawDay()};
$('mdays').onclick=e=>{const b=e.target.closest('[data-day]');if(b){day=b.dataset.day;location.hash='today'}};
$('day').onchange=e=>{if(e.target.value){day=e.target.value;e.target.blur();go()}};$('mon').onchange=e=>{if(/^\d{4}-\d\d$/.test(e.target.value)){mon=e.target.value;e.target.blur();go()}};
$('add').onsubmit=e=>{e.preventDefault();const p=num($('ap').value),n=$('an').value.trim();if(!n||p===null)return;const id=uid(),m={n,c:$('ac').value.trim()||'其他',p,off:false,s:Date.now()};menu=[...menu,{id,...m}];send('menu',{id,n:m.n,c:m.c,p:m.p});if(newPhoto){photos={...photos,[id]:newPhoto};send('photo',{id,img:newPhoto.split(',')[1]});setPhoto('')}$('an').value=$('ap').value='';$('an').focus();draw()};
const edit=(id,patch)=>{menu=menu.map(m=>m.id===id?{...m,...patch}:m);if('off' in patch)send('soldout',{id,off:patch.off});else{const {n,c,p}=menu.find(m=>m.id===id);send('menu',{id,n,c:c||'其他',p})}};
// 照片先在這台縮成 800 px 再上傳
async function shrink(f,most=TRY?400:800){const im=await createImageBitmap(f),k=Math.min(1,most/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=im.width*k;c.height=im.height*k;c.getContext('2d').drawImage(im,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.82)}
let newPhoto='';
const setPhoto=u=>{newPhoto=u;$('aph').value='';$('apl').firstChild.innerHTML=u?`<img src="${u}" alt="">換一張`:'拍照或選照片'};
$('aph').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{setPhoto(await shrink(f))}catch{setPhoto('');$('apl').firstChild.textContent='這張讀不到，換一張'}};
async function addPhoto(id,f){const w=$('mlist').querySelector(`[data-id="${CSS.escape(id)}"] .pick span`);try{w.textContent='上傳中…';await call('photo',{id,img:(await shrink(f)).split(',')[1]});await pull()}catch(x){w.textContent=x.status?x.message:'沒有上傳成功'}}
$('mlist').onchange=e=>{const id=e.target.closest('.m').dataset.id;if('ph' in e.target.dataset){const f=e.target.files[0];e.target.value='';if(f)addPhoto(id,f);return}const k=e.target.dataset.k,v=k==='p'?num(e.target.value):e.target.value.trim();if(v===null||(k==='n'&&!v)){e.target.value=menu.find(m=>m.id===id)[k];return}edit(id,{[k]:v})};
$('mlist').onclick=e=>{const b=e.target.closest('button');if(!b)return;const id=b.closest('.m').dataset.id;if('off' in b.dataset)edit(id,{off:!menu.find(m=>m.id===id).off});else if(voiding===id){voiding='';menu=menu.filter(m=>m.id!==id);send('menu',{id,del:true})}else voiding=id;drawMenu()};
$('csv').onclick=async()=>{const t=['日期\t時間\t號碼\t品項\t折扣\t金額\t付款\t內用外帶\t作廢\t結帳的人',...orders(mon).reverse().map(o=>[o.day,hm(o.t),o.no,o.items.map(i=>i.n+'x'+i.q).join('、'),o.disc,o.total,WAY[o.way],o.kind,o.void,o.by].map(x=>{const s=String(x??'').replace(/[\t\n]/g,' ');return /^[=+@-]/.test(s)?"'"+s:s}).join('\t'))].join('\n');try{await navigator.clipboard.writeText(t);$('csvm').textContent='已複製'}catch{$('csvm').textContent='這裡不能複製'}setTimeout(()=>$('csvm').textContent='',3000)};
addEventListener('hashchange',()=>{voiding='';$('cart').classList.remove('up');go();scrollTo(0,0)});addEventListener('online',()=>{flush();pull()});
setInterval(()=>{const t=ymd();if(t!==seenDay){if(day===seenDay)day=t;if(mon===seenDay.slice(0,7))mon=t.slice(0,7);seenDay=t;go()}},30000);

setInterval(pull,8000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)pull()});
navigator.serviceWorker?.register('sw.js').catch(()=>{});
// 老闆帳號 30 分鐘沒人動就把帳務和管理鎖起來；關掉網頁再回來也算。點餐不受影響
const IDLE=30*60e3,idle=()=>boss()&&Date.now()-LS.get('seen',Date.now())>IDLE;let seen=0;
const touch=()=>{const t=Date.now();if(t-seen>5000){seen=t;if(authed&&!idle())LS.set('seen',t)}};
const bye=async()=>{if(box.some(x=>!x.held))return;try{await call('lock',{});shut()}catch{}};
for(const k of ['pointerdown','keydown'])addEventListener(k,touch);
setInterval(()=>{if(authed&&idle())bye()},20000);
(async()=>{try{const r=await call('me');if(r.me){me=r.me;authed=true;if(idle()){await call('lock',{});r.me={...r.me,role:'staff',locked:1}}touch();enter(r.me)}else showLogin(r.fresh)}
 // 斷線時重新整理：上次登入過就先讓他繼續點餐，連上後再確認身分
 catch{if(!me)return showLogin();stale='網路不穩。';enter(me);say();const again=setInterval(async()=>{try{const r=await call('me');clearInterval(again);if(r.me){authed=true;enter(r.me)}else showLogin(r.fresh)}catch{}},5000)}})();
