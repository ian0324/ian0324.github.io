import {pic,SAMPLE,scene} from './pic.js';
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const nf=n=>Math.round(n).toLocaleString('en-US').replace(/^-/,'−'),num=v=>{const n=parseFloat(v);return Number.isFinite(n)&&n>=0?Math.round(n):null};
const tw=t=>new Date(t+8*3600e3).toISOString(),ymd=(t=Date.now())=>tw(t).slice(0,10),hm=t=>tw(t).slice(11,16);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
if(location.search)history.replaceState(null,'','./'+location.hash);if(!window.POS_TEST)try{localStorage.removeItem('try-mode')}catch{}
const TRY=!!window.POS_TEST,PRE=TRY?'postea-':'try-';
const LS={get(k,d){try{return JSON.parse(localStorage.getItem(PRE+k))??d}catch{return d}},set(k,v){try{localStorage.setItem(PRE+k,JSON.stringify(v))}catch{}}};
const WAY={cash:'現金',line:'LINE Pay',card:'刷卡',other:'其他'};
const COST=[['cogs','進貨（含損耗）',r=>r*.385],['rent','店租',()=>10000],['util','水電瓦斯網路',()=>12000],['misc','雜支',()=>20000],['help','小幫手',()=>14213],['tax','稅',r=>r*.03]];
const RULE={res:20,pe:50000,pi:45,pa:40,fw:40,fy:200,n1:'A',c1:20,n2:'B',c2:20,n3:'',c3:0};
const cart0=()=>{const c=LS.get('cart',null);return Array.isArray(c?.lines)?c:{lines:[],way:'cash',kind:'內用'}};
const RL=[['res','先留在店裡（%）'],['pe','可分紅金額先算到多少（元）'],['pi','這個金額以內，第 1 人分（%）'],['pa','超過的部分，第 1 人分（%）'],['fw','每週至少顧店（小時）'],['fy','少顧一小時扣（元）'],...[1,2,3].flatMap(i=>[['n'+i,`第 ${i} 人名字${i===3?'（沒有就留白）':''}`],['c'+i,'出資（萬）']])];
let me=LS.get('me',null),menu=LS.get('menu',[]),menuOk=false,cart=cart0(),got='',disc=cart.disc||'',note=cart.note||'',last=null,voiding='',waying='',day=ymd(),mon=day.slice(0,7),seenDay=day;
const bring=/^#bring=(.+)/.exec(location.hash);
if(bring){try{const old=JSON.parse(decodeURIComponent(bring[1])),has=new Set(LS.get('box',[]).map(e=>JSON.stringify([e.p,e.b,e.t]))),add=old.filter(e=>e&&typeof e.p==='string'&&/^[a-z]{1,20}$/.test(e.p)&&e.b&&typeof e.b==='object'&&!has.has(JSON.stringify([e.p,e.b,e.t]))).map(e=>{delete e.held;return e});
 if(add.length&&confirm(`舊收銀台有 ${add.length} 筆還沒傳完的資料，要補進來嗎？`))LS.set('box',[...LS.get('box',[]),...add])}catch{}history.replaceState(null,'','./')}
let box=LS.get('box',[]),srv={},since={},docs={},stale='',lost=null,authed=false,photos={},gen=0;
let {webs,left,webset}=LS.get('webs',{}).day===ymd()?LS.get('webs',{}):{webs:[],left:[],webset:{}};
const API=window.POS_API||'',auth=()=>{const t=API&&LS.get('token','');return t?{Authorization:'Bearer '+t}:{}};
const boss=()=>me?.role==='owner',owner=()=>boss()||!!me?.locked;

const H=(i,h)=>{const e=$(i);if(e._h!==h){e._h=h;e.innerHTML=h}};

/* ---- 資料 ---- */
const clash=()=>box.find(e=>e.clash);
function say(){const n=box.filter(e=>!e.clash).length,c=clash(),m=lost||(stale?(n?`${stale}${n} 筆資料先存在這台，連上會自動補傳。`:stale):'');$('msg').hidden=!m&&!c;H('msg',esc(m)+(c?`<p>${esc(c.clash)}，這台又結了一次 ${nf(c.o.total)} 元，還沒記進去。</p><div class="row"><button data-same>同一筆，不用再記</button><button data-both>真的又收了一次</button></div>`:''))}
$('msg').onclick=e=>{const b=e.target.closest('button'),c=clash();if(!b||!c)return;if('same' in b.dataset){box=box.filter(x=>x!==c);if(last?.id===c.b.id)last=null}else{delete c.clash;c.b.again=1}LS.set('box',box);flush()};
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
 for(let e;e=box.find(x=>!x.held&&!x.clash);){
  try{const r=await call(e.p,e.p==='order'?{...e.b,age:Date.now()-e.t}:e.b);if(r.order){keepSrv(r.order);if(last?.id===r.order.id)last=r.order}stale=''}
  catch(x){if(x.status===423){e.held=1;LS.set('box',box);continue}if(x.status===409&&e.p==='order'){e.clash=x.message;LS.set('box',box);continue}if(temp(x)){stale=x.status===401?'請重新登入。':'網路不穩。';retry=setTimeout(flush,x.status===401?60000:8000);break}
   lost=`有一筆修改沒存成功：${x.message}`+(e.p==='order'?`（暫 ${e.b.tmp}，${nf(e.o.total)} 元，請手動補記）`:'');setTimeout(()=>{lost=null;say()},20000)}
  box=box.filter(x=>x!==e);LS.set('box',box)}
 busy=false;say();draw()}
function send(p,b,x={}){box.push({p,b,t:Date.now(),...x});LS.set('box',box);flush()}
function orders(m){const r={};for(const o of Object.values(srv))if(o.day.startsWith(m))r[o.id]={...o};
 for(const e of box){if(e.p==='order'&&!e.clash&&!r[e.b.id]&&e.o.day.startsWith(m))r[e.b.id]={...e.o};if(e.p==='void'&&r[e.b.id])r[e.b.id].void=e.b.why;if(e.p==='way'&&r[e.b.id])r[e.b.id].way=e.b.way}
 return Object.values(r).sort((a,b)=>b.t-a.t)}
const no=o=>o.no?`${o.no} 號`:`暫 ${o.tmp}`;
const live=l=>l.filter(o=>!o.void),tot=l=>l.reduce((a,o)=>a+o.total,0);
const pending=p=>box.filter(e=>e.p===p);
function setMenu(l){menu=l.map(m=>({...m,off:!!m.off}));menuOk=true;
 for(const e of box){const m=menu.find(x=>x.id===e.b.id);if(e.p==='soldout'&&m)m.off=e.b.off;if(e.p==='menu'){if(e.b.del)menu=menu.filter(x=>x.id!==e.b.id);else if(m)Object.assign(m,e.b);else menu.push({...e.b,off:false})}}
 LS.set('menu',menu);
 if(!cart.web){let ch=0;for(const l of cart.lines){const m=menu.find(x=>x.id===l.i),off=!m||m.off;if(m&&m.p!==l.p){l.was=l.p;l.p=m.p;ch=1}if(!!l.off!==off){l.off=off;ch=1}}if(ch)keep()}}
let turn=0;
async function pull(){if(!authed)return;const id=++turn,v=view(),g=gen;
 try{const days=new Set([ymd()]);if(v==='today')days.add(day);
  for(const d of days){const r=await call(`sync?day=${d}&since=${since[d]||0}`);if(g!==gen)return;since[d]=r.now;r.orders.forEach(keepSrv);if(!pending('menu').length||id===turn)setMenu(r.menu);if(!pending('closing').length)docs['closings/'+d]=r.closing;if(!pending('photo').length)photos=r.photos||{};webs=(r.web||[]).filter(o=>o.day===ymd());left=(r.web||[]).filter(o=>o.day!==ymd());webset=r.webset||{};LS.set('webs',{day:ymd(),webs,left,webset});todoN(r.todos);ring()}
  if(v==='work')await loadWork();
  if(v==='report'&&boss()){const m=mon,r=await call('month?m='+m);if(g!==gen)return;r.orders.forEach(keepSrv);if(!pending('costs').length)docs['months/'+m]=r.costs;docs['book/'+m]=r.book;docs['settle/'+m]=r.settle;if(!pending('split').length)docs.split=r.split;docs['hours/'+m]=r.hours;docs.duty=r.duty}
  if(v==='book'&&boss()){const b=await books();await b.load();if(jot){jot=false;b.add()}}
  if(!box.length)stale='';say();draw();if(box.length)flush()}
 catch(e){if(temp(e)&&e.status!==401){stale='網路不穩，畫面可能不是最新的。';say()}else if(e.status!==401&&e.status!==423){lost=e.message;say();setTimeout(()=>{lost=null;say()},8000)}}}

/* ---- 點餐 ---- */
const sub0=()=>cart.lines.reduce((a,l)=>a+l.p*l.q,0),due=()=>Math.max(0,sub0()-(num(disc)||0)),count=()=>cart.lines.reduce((a,l)=>a+l.q,0);
const keep=()=>{Object.assign(cart,{disc,note});LS.set('cart',cart)};
const blank=()=>{cart={lines:[],way:'cash',kind:'內用'};got=disc=note='';keep()};
const sig=l=>l.map(x=>[x.i,x.p,x.q].join()).sort().join('|');
const loose=()=>count()&&!(cart.web&&sig(cart.lines)===sig(cart.orig||[]));
let billAt=0,popAt=0;
const cats=()=>[...new Set(menu.map(m=>m.c||'其他'))];
const shot=m=>{const v=photos[m.id];return v?`<img src="${/^(data:|\.\.\/photo)/.test(v)?v:`${API}photo/${m.id}?${v}`}" alt="" loading="lazy">`:pic(m)};
function tiles(){const on=menu.filter(m=>!m.off);
 H('tiles',(cart.web&&count()?`<div class="billing"><b>正在結 ${esc(cart.table)} 號桌</b><span>現在點品項會加進這張帳單。</span><button data-hold>先放著，去做別的</button></div>`:'')+(on.length?cats().map((c,ci)=>{const l=on.filter(m=>(m.c||'其他')===c);return l.length?`<h3>${esc(c)}</h3><div class="grid" style="--t:var(--c${ci%6})">${l.map(m=>{const q=cart.lines.find(x=>x.i===m.id)?.q;return `<button class="tile" data-add="${esc(m.id)}"><div class="ph">${shot(m)}</div><em>${esc(m.n)}</em><span>${nf(m.p)} 元</span>${q?`<b>${q}</b>`:''}</button>`}).join('')}</div>`:''}).join(''):`<div class="empty"><h3>${menuOk||menu.length?'菜單還是空的':'正在讀菜單…'}</h3><p>${boss()?'到「菜單」新增品項，就能開始點餐。</p><p><a href="#menu">去新增品項</a>':'請老闆先新增品項。'}</p></div>`))}
function drawCart(){const d=due(),g=num(got),short=cart.way==='cash'&&got!==''&&(g===null||g<d);
 $('open').textContent=count()?`${count()} 件　${nf(d)} 元　去結帳`:last?`上一張 ${no(last)}`:'還沒點餐';$('open').hidden=!count()&&!last;
 const head=`<div class="row" style="justify-content:space-between;margin:0"><h3>${last&&!count()?'結帳完成':cart.web?esc(cart.table)+' 號桌結帳':'目前訂單'}</h3><button class="shut" data-shut>回菜單</button></div>`;
 if(!count()){H('cart',head+(last?`<div class="done" style="margin-top:12px"><strong style="font-size:28px;display:block">${last.no?no(last):`叫號 暫 ${last.tmp}`}</strong>${WAY[last.way]} ${nf(last.total)} 元<b>${last.way==='cash'&&last.got>last.total?`找 ${nf(last.got-last.total)} 元`:'剛好'}</b></div><button class="go" data-next>下一張</button>`:`<div class="hint">${pic({n:'茶席'})}點一下品項，就會加進這張單。</div>`));return}
 const ch=[...new Set([d,...[100,500,1000].map(x=>Math.ceil(d/x)*x)])].filter(x=>x>0).slice(0,4);
 H('cart',head+cart.lines.map(l=>`<div class="li"><span>${esc(l.n)}${l.off?'<small>剛賣完</small>':l.was!=null&&l.was!==l.p?`<small>價格 ${nf(l.was)} 改成 ${nf(l.p)}</small>`:''}</span><div class="q"><button data-m="${esc(l.i)}" aria-label="${esc(l.n)} 少一份">−</button><span>${l.q}</span><button data-add="${esc(l.i)}" aria-label="${esc(l.n)} 多一份">＋</button></div><span>${nf(l.p*l.q)}</span></div>`).join('')
 +(!cart.web&&cart.lines.some(l=>(menu.find(m=>m.id===l.i)?.c||'').includes('酒'))?'<p class="bwhy" style="margin:8px 0">有點酒：先確認客人滿 18 歲。</p>':'')
 +`${cart.web?'':`<div class="row seg">${['內用','外帶'].map(k=>`<button data-kind="${k}" aria-pressed="${cart.kind===k}">${k}</button>`).join('')}</div>`}
 ${cart.kind==='內用'&&!cart.web?`<div class="row tk" role="group" aria-label="桌號"><span>桌號</span>${Array.from({length:webset.tables||8},(_,i)=>`<button data-table="${i+1}" aria-pressed="${cart.table===String(i+1)}">${i+1}</button>`).join('')}</div>`:''}
 ${cart.kind==='內用'&&!cart.web&&cart.table&&!cart.now?`<div class="f" style="grid-template-columns:auto 1fr"><label for="note">備註</label><input id="note" maxlength="60" placeholder="例如少糖" value="${esc(note)}"></div><div class="sum"><span>這次點的</span><b id="due">${nf(d)} 元</b></div><button class="go" id="pay" data-table-send>記到 ${esc(cart.table)} 號桌</button><p class="mut" style="text-align:center;margin-top:8px">吃完再到「桌位」整桌一起結。</p><p id="ce" role="alert" class="bwhy"></p><button data-now style="width:100%;margin-top:8px">現在就收錢</button><button data-clear style="width:100%;margin-top:8px">清空訂單</button>`:`<div class="f" style="grid-template-columns:auto 4.6em auto 1fr"><label for="disc">折扣</label><input id="disc" type="number" min="0" inputmode="numeric" placeholder="0" value="${esc(disc)}"><label for="note">備註</label><input id="note" maxlength="60" placeholder="例如少糖" value="${esc(note)}"></div>
 <div class="sum"><span>應收</span><b id="due">${nf(d)} 元</b></div>
 <div class="row seg">${Object.entries(WAY).map(([k,v])=>`<button data-way="${k}" aria-pressed="${cart.way===k}">${v}</button>`).join('')}</div>
 ${cart.way==='cash'?`<div class="f"><label for="got">收到</label><input id="got" type="number" min="0" inputmode="numeric" placeholder="沒填就是剛好" value="${esc(got)}"></div><div class="row seg" id="ch">${ch.map(x=>`<button data-got="${x}">${x===d?'剛好':nf(x)}</button>`).join('')}</div><div class="sum"><span>找零</span><b id="chg">${short?'不夠':nf(got===''?0:g-d)+(short?'':' 元')}</b></div>`:''}
 ${cart.ask?`<div class="ask"><p><b>少收的 ${nf(lack().reduce((a,x)=>a+x.p*x.q,0))} 元</b>　${lack().map(x=>`${esc(x.n)} ×${x.q}`).join('、')}</p><button data-rest="1">留在桌上，等等再收</button><button data-rest="0">沒有上，不收了</button></div>`:''}<button class="go" id="pay" ${short||cart.ask?'disabled':''}>結帳 ${nf(d)} 元（${WAY[cart.way]}）</button><button ${cart.web?'data-hold':'data-clear'} style="width:100%;margin-top:8px">${cart.web?'先放著，回桌位':'清空訂單'}</button>`}`)}
const lack=()=>cart.web?(cart.orig||[]).map(x=>({...x,q:x.q-(cart.lines.find(l=>l.i===x.i&&l.p===x.p)?.q||0)})).filter(x=>x.q>0):[];
function soft(){$('cart')._h=null;const d=due(),g=num(got),short=cart.way==='cash'&&got!==''&&(g===null||g<d);$('due').textContent=nf(d)+' 元';if('tableSend' in $('pay').dataset){$('open').textContent=`${count()} 件　${nf(d)} 元　去結帳`;return}if($('chg'))$('chg').textContent=short?'不夠':nf(got===''?0:g-d)+' 元';$('pay').disabled=short||!!cart.ask;$('pay').textContent=`結帳 ${nf(d)} 元（${WAY[cart.way]}）`;$('open').textContent=`${count()} 件　${nf(d)} 元　去結帳`}
function add(id,n){const m=menu.find(x=>x.id===id),l=cart.lines.find(x=>x.i===id);if(l){l.q+=n;if(l.q<1)cart.lines=cart.lines.filter(x=>x!==l)}else if(m&&n>0)cart.lines.push({i:id,n:m.n,p:m.p,q:1});delete cart.ask;last=null;if(!count())return clear();keep();tiles();drawCart();popup()}
function clear(){blank();draw()}
async function toTable(){const b=$('pay'),t=cart.table;b.disabled=true;cart.tid??=crypto.randomUUID();keep();
 try{const all=sub0(),r=await call('tableorder',{id:cart.tid,table:+t,note:note.trim(),total:sub0(),items:cart.lines.map(l=>({id:l.i,q:l.q}))});// 上次其實有送到、只是沒收到回覆，之後又改了品項：伺服器只有舊的那張，不能當成都記好了
  if(r.order.total!==all||r.order.pick!==t){delete cart.tid;keep();b.disabled=false;$('ce').textContent=`剛才那張 ${nf(r.order.total)} 元已經記到 ${r.order.pick} 號桌了。請把記過的品項拿掉，再按一次記新加的。`;return pull()}
  webs=[...webs.filter(o=>o.id!==cart.tid),{...r.order,id:cart.tid,note,t:Date.now()}];blank();last=null;location.hash='web';tb=t;pull()}
 catch(x){b.disabled=false;$('ce').textContent=x.status?x.message:'連不上網路，還沒記到桌上，請再按一次。'}}
function pay(rest){if(!count()||Date.now()-billAt<600)return;if('tableSend' in $('pay').dataset)return toTable();
 const gone=lack();if(gone.length&&rest===undefined){cart.ask=1;return drawCart()}
const d=due(),g=num(got);if(cart.way==='cash'&&got!==''&&(g===null||g<d))return;
 const id=crypto.randomUUID(),items=cart.lines.map(({n,p,q})=>({n,p,q})),k=(LS.get('tmp',0)%99)+1;LS.set('tmp',k);
 const b={id,items,disc:sub0()-d,way:cart.way,got:cart.way==='cash'?(got===''?d:g):d,kind:cart.kind,note:((cart.kind==='內用'&&cart.table&&!cart.web?`${cart.table} 號桌　`:'')+note.trim()).slice(0,60),tmp:String(k),...(cart.web?{web:cart.web}:{}),...(rest&&gone.length?{rest:gone.map(({i,n,p,q})=>({i,n,p,q}))}:{})},o={...b,no:0,day:ymd(),t:Date.now(),total:d,void:''};
 last=o;blank();send('order',b,{o});draw()}

/* ---- 線上訂單 ---- */
const WS={new:'等你確認',ok:'用餐中，還沒結帳',done:'已結帳',no:'沒有接'};
const at=o=>o.pick.includes(':')?o.pick+' 取餐':o.pick+' 號桌';
let heard=null,upNext=false,tb='';
let rang=0;
function ring(){const now=Date.now(),n=webs.filter(o=>o.state==='new').map(o=>o.id),again=n.length&&rang&&now-rang>180e3;if(!n.length)rang=0;if(again)later.clear();if(again||heard&&n.some(i=>!heard.has(i)))try{rang=now;const a=new AudioContext();[196,293.7,392].forEach((f,i)=>{const o=a.createOscillator(),v=a.createGain(),t=a.currentTime+i*.22;o.type='triangle';o.frequency.value=f;v.gain.setValueAtTime(.35,t);v.gain.exponentialRampToValueAtTime(.001,t+1.4);o.connect(v).connect(a.destination);o.start(t);o.stop(t+1.5)})}catch{}
 heard=new Set([...(heard||[]),...n])}
const wst=o=>box.some(e=>e.p==='order'&&!e.clash&&[].concat(e.b.web||[]).includes(o.id))?'done':o.state;
let later=new Set(),okAt=0;
function popup(){const l=(view()==='home'||view()==='web'&&!tb)?[]:webs.filter(o=>o.state==='new'&&!later.has(o.id)),o=l[0],v=view(),wide=innerWidth>900,bar=BACK.includes(v)||['close','today','menu','pw','spend','work'].includes(v)||v==='order'&&(wide?!!count():$('cart').classList.contains('up'));$('pop').hidden=!o;$('pop').classList.toggle('strip',bar);if(!o){popAt=0;$('pop').dataset.o='';return}
 if($('pop').dataset.o!==o.id){$('pop').dataset.o=o.id;popAt=Date.now()}
 H('pop',bar?`<button data-see>有 ${l.length} 張新的單，按這裡先看</button>`:`<h3>有新的線上訂單${l.length>1?`（${l.length} 張）`:''}</h3><p><b>${esc(at(o))}</b>　線上 ${o.no}　${nf(o.total)} 元</p><p>${o.items.map(i=>`${esc(i.n)} ×${i.q}`).join('、')}</p>${o.note?`<p class="nt">${esc(o.note)}</p>`:''}<div class="row seg"><button class="go" data-ok="${esc(o.id)}">接單</button><button data-later="${esc(o.id)}">等等再看</button></div>`)}
$('sub').onclick=e=>{if(e.target.closest('[href="#web"]')&&view()==='web'&&tb){tb='';draw()}};
$('pop').onclick=e=>{const b=e.target.closest('button');if(!b)return;if('see' in b.dataset){if(view()!=='order'||innerWidth>900)return location.hash='web';$('cart').classList.remove('up');return popup()}
 if(Date.now()-popAt<500&&Date.now()-okAt<1500)return;okAt=Date.now();if(b.dataset.ok){const o=webs.find(x=>x.id===b.dataset.ok);b.disabled=true;call('webstate',{id:o.id,state:'ok',from:'new'}).then(()=>{o.state='ok';draw();pull()}).catch(x=>{b.disabled=false;lost=x.status?x.message:'連不上網路，還沒接到單';say();setTimeout(()=>{lost=null;say()},5000)})}else{later.add(b.dataset.later);popup()}};
function badge(){const n=webs.filter(o=>o.state==='new').length;for(const i of ['wn','wn2']){$(i).hidden=!n;$(i).textContent=n}popup();document.title=(n?`(${n}) `:'')+NAME}
const same=o=>[...webs,...left].filter(x=>x.pick===o.pick&&x.day===o.day&&wst(x)==='ok');
let moving=false,killing='',stuck=false;
const items=l=>l.map(i=>`${esc(i.n)} ×${i.q}`).join('、');
let wsig='',moved=0;
function drawWeb(){const sg=tb+'|'+webs.filter(o=>wst(o)==='new'||wst(o)==='ok'&&!o.served).map(o=>o.id+o.state).join();if(sg!==wsig){if(wsig.split('|')[0]===tb)moved=Date.now();wsig=sg}$('wsw').textContent=webset.on==null?'還沒連上':webset.on?($('wsw').dataset.sure?'確定暫停？客人會不能點':'開放中，按一下暫停'):'沒有開放，按一下開放';$('wsw').setAttribute('aria-pressed',!!webset.on);
 const li=l=>`<ul>${l.map(i=>`<li><span>${esc(i.n)}</span><span>×${i.q}</span></li>`).join('')}</ul>`,N=l=>`<p class="nt">${esc(l)}</p>`,sum=l=>l.reduce((a,o)=>a+o.total,0),B=(a,t,c='')=>`<button ${c} ${a}>${t}</button>`;
 const fresh=o=>`<article class="w new"><div><b>${esc(at(o))}</b><span class="st">${hm(o.t)}</span></div>${li(o.items)}${o.note?N(o.note):''}<p class="wt">${nf(o.total)} 元</p><div class="row seg"><button class="go" data-w="ok" data-id="${esc(o.id)}">接單</button><button data-w="no" data-id="${esc(o.id)}">不接</button></div></article>`;
 const kill=o=>killing===o.id?`<div class="row why"><span>取消原因</span>${['記錯了','沒有上','客人沒付就走'].map(x=>B(`data-kill="${x}" data-id="${esc(o.id)}"`,x)).join('')}${B('data-kill=""','不取消')}</div>`:'';
 const of=(p,s)=>webs.filter(o=>o.pick===p&&wst(o)===s).sort((a,b)=>a.t-b.t),n=Math.max(webset.tables||8,...webs.map(o=>+o.pick||0));$('wh').textContent=tb?tb+' 號桌':'桌位';
 const hold=stuck&&loose()?`<div class="ask"><p>「幫客人點」還有一張沒送出的單：${items(cart.lines)}</p>${B('data-goto','回去看那張')}${B('data-drop','不要了，清掉')}</div>`:'';if(!hold)stuck=false;
 if(tb){const l=of(tb,'ok'),nw=of(tb,'new');H('wlist',`<button data-tb="">‹ 所有桌位</button>${hold}${nw.map(fresh).join('')}`+(l.length?`<article class="w ok bill"><div><b>還沒結帳</b><span class="st">${hm(l[0].t)} 開始</span></div>${l.map(o=>`<h4><span>${hm(o.t)} 點的　${o.served?'已送':''}</span><span>${o.served?'':B(`data-sv="${esc(o.id)}"`,'送好了')}${B(`data-ask="${esc(o.id)}"`,'取消這張')}</span></h4>${kill(o)}${li(o.items)}${o.note?N(o.note):''}`).join('')}<p class="wt">整桌 ${nf(sum(l))} 元</p>${moving?`<div class="row why"><span>換到幾號桌？有人的桌會併在一起。</span>${Array.from({length:webset.tables||8},(_,i)=>String(i+1)).filter(p=>p!==tb).map(p=>B(`data-to="${p}"`,p+(of(p,'ok').length?'（有人）':''))).join('')}${B('data-to=""','不換了')}</div>`:`<div class="row seg"><button class="go" data-w="pay" data-id="${esc(l[0].id)}">結帳 ${nf(sum(l))} 元</button><button data-addto="${esc(tb)}">加點</button><button data-move>換桌</button></div>`}</article>`:nw.length?'':`<div class="empty">這桌現在沒有單。<br><button class="go" data-addto="${esc(tb)}">幫這桌點</button></div>`));return}
 const wait=webs.filter(o=>wst(o)==='new').sort((a,b)=>a.t-b.t),old=webs.filter(o=>['done','no'].includes(wst(o))),make=webs.filter(o=>wst(o)==='ok'&&!o.served).sort((a,b)=>a.t-b.t),late=[...new Set(left.filter(o=>wst(o)!=='done').map(o=>o.day+' '+o.pick))].map(k=>left.filter(o=>o.day+' '+o.pick===k&&wst(o)!=='done'));
 H('wlist',hold+(late.length?`<article class="w new late"><div><b>前幾天沒結的</b></div>${late.map(l=>`<div class="mk"><span><strong>${+l[0].day.slice(5,7)}/${+l[0].day.slice(8)}　${esc(at(l[0]))}　${nf(sum(l))} 元</strong>${l.map(o=>items(o.items)).join('、')}</span><span>${l.some(o=>o.state==='ok')?B(`data-w="pay" data-id="${esc(l.find(o=>o.state==='ok').id)}"`,'補結帳'):''}${B(`data-ask="${esc(l[0].id)}"`,'沒有收到')}</span></div>${killing===l[0].id?`<div class="row why"><span>這 ${nf(sum(l))} 元不收了？</span>${B(`data-lose="${l.map(o=>esc(o.id)).join(' ')}"`,'對，收掉')}${B('data-kill=""','先留著')}</div>`:''}`).join('')}</article>`:'')+(wait.length?`<h3>等你接單</h3><div class="wg">${wait.map(fresh).join('')}</div>`:'')+`<div class="tg">${Array.from({length:n},(_,i)=>String(i+1)).map(p=>{const l=of(p,'ok'),w=of(p,'new').length;return `<button data-tb="${p}" class="${w?'new':l.length?'ok':''}"><b>${p}</b>${l.length?`<strong>${nf(sum(l))} 元</strong><span>${Math.max(0,Math.floor((Date.now()-l[0].t)/60000))} 分鐘</span>${l.some(o=>o.note)?'<span class="nt">有備註</span>':''}`:w?'<strong>等接單</strong>':'<span>空桌</span>'}</button>`}).join('')}</div>`+(make.length?`<section class="make"><h3>還沒送（${make.length}）</h3>${make.map(o=>`<div class="mk"><span><strong>${esc(at(o))}　${hm(o.t)}</strong>${items(o.items)}${o.note?N(o.note):''}</span><span>${B(`data-sv="${esc(o.id)}"`,'送好了')}</span></div>`).join('')}</section>`:'')+(old.length?`<details><summary>今天已經處理的（${old.length}）</summary>${old.map(o=>`<div class="bl"><span>${esc(at(o))}　${hm(o.t)}　${WS[wst(o)]}</span><span>${nf(o.total)} 元${o.state==='no'?B(`data-back="${esc(o.id)}"`,'恢復'):''}</span></div>`).join('')}</details>`:''))}
const wtell=m=>{$('wm').textContent=m;setTimeout(()=>{if($('wm').textContent===m)$('wm').textContent=''},6000)};
function bill(o){if(loose()){stuck=true;return draw()}const t=same(o),l=[];if(!t.length)return;for(const {i,n,p,q} of t.flatMap(x=>x.items)){const h=l.find(x=>x.i===i&&x.p===p);if(h)h.q+=q;else l.push({i,n,p,q})}blank();cart={...cart,lines:l,orig:l.map(x=>({...x})),table:o.pick,web:t.map(x=>x.id)};note=`${o.day===ymd()?'':o.day.slice(5).replace('-','/')+' '}${at(o)}，線上 ${t.map(x=>x.no).join('、')}`.slice(0,60);last=null;keep();billAt=Date.now();upNext=true;location.hash='order'}
$('wlist').onclick=async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset,web=id=>[...webs,...left].find(x=>x.id===id),o=web(d.id);if(Date.now()-moved<600&&(d.w==='ok'||d.w==='no'||'sv' in d))return;
 const set=async(l,x)=>{b.disabled=true;try{for(const o of l){await call('webstate',{id:o.id,...x});if(x.state==='served')o.served=1;else o.state=x.state}killing='';b.blur();draw();pull()}catch(x){wtell(x.status?x.message:'連不上網路，沒有改成功');b.disabled=false;if(x.status===409)pull()}};
 if('tb' in d){tb=d.tb;moving=false;killing='';draw();return scrollTo(0,0)}
 if('addto' in d){if(loose()&&(cart.web||cart.kind!=='內用'||cart.table&&cart.table!==d.addto)){stuck=true;return draw()}if(cart.web)blank();cart.kind='內用';cart.table=d.addto;cart.now=0;keep();location.hash='order';return}
 if('goto' in d){stuck=false;upNext=true;location.hash='order';return}
 if('drop' in d){stuck=false;blank();return draw()}
 if('move' in d){moving=!moving;return draw()}
 if('to' in d){if(!d.to){moving=false;return draw()}b.disabled=true;try{await call('webmove',{from:tb,to:+d.to});for(const x of webs)if(x.pick===tb&&['new','ok'].includes(x.state))x.pick=d.to;if(cart.web)blank();moving=false;tb=d.to;draw();pull()}catch(x){b.disabled=false;wtell(x.status?x.message:'連不上網路，沒有換成功')}return}
 if('ask' in d){killing=d.ask;return draw()}
 if('kill' in d){if(!d.kill){killing='';return draw()}return set([o],{state:'no',from:'ok',why:d.kill})}
 if('lose' in d)return set(d.lose.split(' ').map(web),{state:'no',why:'隔天沒收到錢'});
 if('back' in d)return set([web(d.back)],{state:'ok',from:'no'});
 if('sv' in d)return set([web(d.sv)],{state:'served'});
 if(!o)return;if(d.w==='pay')return bill(o);
 set([o],{state:d.w,from:'new'})};
$('wsw').onclick=async()=>{const on=webset.on?0:1,w=$('wsw');if(!on&&!w.dataset.sure){w.dataset.sure=1;setTimeout(()=>{delete w.dataset.sure;draw()},4000);return draw()}delete w.dataset.sure;try{await call('webset',{on});webset={...webset,on};draw()}catch(x){wtell(x.status?x.message:'連不上網路，沒有改成功')}};
$('wf').onsubmit=e=>{e.preventDefault();act(()=>call('webset',{tables:num($('wf1').value)}),'桌數已儲存')};

/* ---- 帳務（只有後台有，用到才載入） ---- */
let bk,cday='',jot=false,todos=[];const todoN=l=>{todos=l||[];const n=todos.reduce((a,x)=>a+x[0],0);$('bn').hidden=!n;$('bn').textContent=n||''};
const books=()=>bk??=import('./book.js').then(m=>m.default({$,H,esc,nf,num,ymd,hm,call,COST,shrink,me:()=>me,month:()=>mon,setDay:d=>{cday=d},setWork:m=>{wjump=m},setMonth:m=>{mon=m},refresh:todoN})).catch(e=>{bk=null;throw e});

/* ---- 今日與報表 ---- */
const rows=(l,mx)=>l.map(([k,v,t])=>`<div class="b"><span>${k}</span><i style="width:${v/(mx||1)*100}%"></i><em>${t}</em></div>`).join('')||'<p class="mut">還沒有資料。</p>';
const pays=l=>{const r=Object.keys(WAY).map(k=>[WAY[k],tot(l.filter(o=>o.way===k))]).filter(x=>x[1]);return rows(r.map(([k,v])=>[k,v,nf(v)]),Math.max(...r.map(x=>x[1]),1))};
const bigs=(l,x)=>{const a=live(l);return `<div><span>營業額</span><b>${nf(tot(a))} 元</b></div><div><span>訂單</span><b>${a.length} 筆</b></div><div><span>${x?x[0]:'平均每筆'}</span><b>${x?x[1]:nf(a.length?tot(a)/a.length:0)+' 元'}</b></div>`};
function drawDay(){const l=orders(day.slice(0,7)).filter(o=>o.day===day),[,m,d]=day.split('-');$('dt').textContent=(day===ymd()?'今天 ':'')+`${+m}/${+d}`;if(document.activeElement!==$('day'))$('day').value=day;
 {const n=(docs['closings/'+ymd()]?.owe||[]).length;$('powen').textContent=n?`　${n} 筆缺收據`:''}
 $('dbig').innerHTML=bigs(l);$('dpay').innerHTML=pays(live(l));
 H('olist',l.map(o=>`<div class="o ${o.void?'x':''}"><b class="t">${no(o)}</b><div><span class="t">${o.items.map(i=>esc(i.n)+(i.q>1?' ×'+i.q:'')).join('、')}</span><small>${o.no&&o.upd-o.t>2000&&!o.void?`原本叫 暫 ${esc(o.tmp)}　`:''}${hm(o.t)}　${esc(o.kind)}　${esc(WAY[o.way]||'其他')}${o.disc?`　折 ${nf(o.disc)}`:''}${o.note?'　'+esc(o.note):''}${o.void?`　已作廢：${esc(o.void)}${o.vby?`（${esc(o.vby)}）`:''}`:''}${o.by?`　${esc(o.by)}`:''}</small></div><div><b class="t">${nf(o.total)}</b></div><div class="row">${waying===o.id?`<span class="mut">改成</span>${Object.entries(WAY).filter(([k])=>k!==o.way).map(([k,v])=>`<button data-way="${k}" data-id="${esc(o.id)}">${v}</button>`).join('')}<button data-chg="">不改</button>`:voiding===o.id?`<span class="mut">作廢原因</span>${o.web?`<button data-why="重新結帳" data-put data-id="${esc(o.id)}">放回桌上重結</button>`:''}${['打錯單','客人取消','退錢'].map(r=>`<button data-why="${r}" data-id="${esc(o.id)}">${r}</button>`).join('')}<button data-void="">不作廢</button>`:o.void?`<button data-back="${esc(o.id)}">恢復</button>`:`${o.no?`<button data-chg="${esc(o.id)}">改付款方式</button>`:''}<button data-void="${esc(o.id)}">作廢</button>`}</div></div>`).join('')||'<div class="empty">這天還沒有訂單。</div>');
 const c=docs['closings/'+day]||{},f=c.float??c.open??c.last;$('ctitle').textContent=`${+m}/${+d} 關店點鈔`;$('cfloat').textContent=f==null?'':nf(f)+' 元';if(document.activeElement!==$('ccount'))$('ccount').value=cdraft??c.count??'';
 const open=day===ymd()?webs.filter(o=>['new','ok'].includes(wst(o))):[];H('cleft',open.length?`還有 ${new Set(open.map(o=>o.pick)).size} 桌沒結，共 ${nf(open.reduce((a,o)=>a+o.total,0))} 元。<a href="#web">去看</a>`:'');
 $('chint').hidden=f==null||f===c.fix;$('chint').textContent=f>c.fix?`上次沒有全部收走，所以比固定的 ${nf(c.fix)} 元多。`:`固定要有 ${nf(c.fix)} 元，開店前還沒補。`;const exp=(f||0)+tot(live(l).filter(o=>o.way==='cash'))-(c.out||0);$('cout').textContent='−'+nf(c.out||0)+' 元';$('coutl').hidden=$('cout').hidden=!c.out;$('cexp').textContent=nf(exp)+' 元';cexp=exp;okBtn()}
let cexp=0,cdraft=null;
const gap=v=>v===cexp?'剛好':(v>cexp?'多 ':'少 ')+nf(Math.abs(v-cexp))+' 元';
function okBtn(){const c=docs['closings/'+day]||{},v=cdraft==null?c.count:num(cdraft),no=(c.float??c.open??c.last)==null,saved=c.count!=null&&(cdraft==null||v===c.count),low=v!=null&&v<(c.take||0),wait=box.some(e=>e.p==='closing'),b=$('cok');
 $('cdiff').textContent=v==null?'還沒點':no?'讀取中':gap(v);b.hidden=saved;b.disabled=no||!!cdraft&&v==null||low;b.textContent=no?'讀取中…':low?`收走的 ${nf(c.take)} 元也要算進來`:v==null?`剛好，就是 ${nf(cexp)} 元，送出`:`送出　實際 ${nf(v)} 元（${gap(v)}）`;
 $('cdone').hidden=!saved;$('cdone').textContent=c.count==null?'':wait?'正在送出…':`✓ 已送出　實際 ${nf(c.count)} 元，${gap(c.count)}`;$('cre').hidden=!(saved&&cexp>c.count);$('cre').textContent=`重新點過了，剛好 ${nf(cexp)} 元，送出`;takeBox(c,saved,wait)}
let tk=null;
const SAFE='先放保險箱',tnum=c=>{const keep=c.fix??2000,can=Math.max(0,c.count-(keep||0));return{keep,can,take:tk?.take!=null?num(tk.take):can}};
function takeBox(c,saved,wait){const show=c.count!=null&&(saved||c.take!=null);$('ctake').hidden=!show;if(!show)return;const left=c.count-(c.take||0),miss=Math.max(0,(c.fix??2000)-left),ms=miss?`抽屜剩 ${nf(left)} 元，下次開店前要補 ${nf(miss)} 元。`:'';
 if(c.take==null&&c.count<(c.fix??2000)){$('tform').hidden=$('tre').hidden=true;$('tdone').hidden=false;$('tdone').textContent=ms;return}
 const done=c.take!=null&&!tk;$('tform').hidden=done;$('tdone').hidden=$('tre').hidden=!done;
 if(done){$('tdone').textContent=wait?'正在送出…':`✓ 已記下　${c.take?`${c.taker===SAFE?'保險箱放了':c.taker+' 收走'} ${nf(c.take)} 元`:'這次沒有收走'}，抽屜留 ${nf(c.count-c.take)} 元`+(ms?`\n${ms}`:'');return}
 const {keep,can,take}=tnum(c),bad=take==null?'先填收走多少':take>c.count?`抽屜裡只有 ${nf(c.count)} 元`:'';$('tkeep').textContent=nf(keep)+' 元';if(document.activeElement!==$('ttake'))$('ttake').value=take??'';
 $('tcan').textContent=nf(can)+' 元';H('twho',[...new Set([me.name,...(c.names||[]),SAFE])].map(n=>`<option>${esc(n)}</option>`).join(''));if(tk?.who)$('twho').value=tk.who;
 $('tok').disabled=!!bad||!take;$('tok').textContent=bad||(take?`記下　收走 ${nf(take)} 元，抽屜留 ${nf(c.count-take)} 元`:'沒有可以收走的')}
function took(take){const c=docs['closings/'+day]||{},b={take,keep:tnum(c).keep,taker:take?$('twho').value:''};tk=null;document.activeElement?.blur();docs['closings/'+day]={...c,...b};send('closing',{day,...b});draw()}
$('tform').oninput=e=>{const i=e.target.id,v=e.target.value;tk={...tk,...(i==='ttake'?{take:v}:{who:v})};okBtn()};
$('tform').onsubmit=e=>{e.preventDefault();took(tnum(docs['closings/'+day]).take)};$('tno').onclick=()=>took(0);
$('tre').onclick=()=>{const c=docs['closings/'+day];tk={take:c.take||null,who:c.taker};okBtn()};
function shut1(v){const c=docs['closings/'+day]||{},b={count:v,...(c.float==null?{float:c.open??c.last}:{})};cdraft=null;$('ccount').blur();docs['closings/'+day]={...c,...b};send('closing',{day,...b});draw()}
$('ccount').oninput=e=>{cdraft=e.target.value;okBtn()};$('ccount').onkeydown=e=>{if(e.key==='Enter'&&!$('cok').hidden&&!$('cok').disabled&&cdraft)$('cok').click()};
$('cok').onclick=()=>shut1(cdraft?num(cdraft):cexp);$('cre').onclick=()=>shut1(cexp);
function drawMon(){const a=orders(mon),l=live(a),[y,m]=mon.split('-');$('mt').textContent=`${y} 年 ${+m} 月`;if(document.activeElement!==$('mon'))$('mon').value=mon;
 const by={},it={};for(const o of l){(by[o.day]??=[]).push(o);for(const i of o.items){const x=it[i.n]??={q:0,s:0};x.q+=i.q;x.s+=i.q*i.p}}
 const ds=Object.keys(by).sort(),mx=Math.max(1,...ds.map(d=>tot(by[d]))),top=Object.entries(it).sort((p,q)=>q[1].q-p[1].q).slice(0,10),rev=tot(l);
 $('mbig').innerHTML=bigs(a,['平均每天',nf(ds.length?rev/ds.length:0)+' 元']);
 const dl=rows([...ds].reverse().map(d=>[`<button data-day="${esc(d)}">${+d.slice(8)} 日　${by[d].length} 筆</button>`,tot(by[d]),nf(tot(by[d]))]),mx),cut=dl.split('<div class="b">');H('mdays',cut.length>9?cut.slice(0,8).join('<div class="b">')+`<details><summary>其他 ${cut.length-8} 天</summary><div class="b">${cut.slice(8).join('<div class="b">')}</details>`:dl);
 $('mtop').innerHTML=rows(top.map(([n,x])=>[esc(n),x.q,x.q+' 份']),top[0]?.[1].q);$('mpay').innerHTML=pays(l);
 const bc=docs['book/'+mon]||{},c={...docs['months/'+mon],...bc},st=docs['settle/'+mon],s={...RULE,...docs.split},hh=docs['hours/'+mon]||{};let cost=0;
 for(const [k,,f] of COST){const e=$('c-'+k);if(document.activeElement!==e)e.value=c[k]??'';e.placeholder=nf(f(rev));e.disabled=k in bc||!!st?.st||!!docs.duty&&c[k]==null;e.title=k in bc?'帳務裡核可的合計':'';cost+=c[k]??f(rev)}
 for(const [k] of RL)if(document.activeElement!==$('r-'+k))$('r-'+k).value=s[k];
 const net=rev-cost,pool=net>0?net*(1-Math.min(100,s.res)/100):net,T=[1,2,3].filter(i=>s['n'+i]),cap=T.reduce((a,i)=>a+s['c'+i],0),pt=i=>cap?s['c'+i]/cap:1/T.length,
  two=pool*(1-(T.includes(3)?pt(3):0)),half=Math.min(two,s.pe),bs=i=>pool<=0||i===3?pool*pt(i):(half*(i===1?s.pi:100-s.pi)+(two-half)*(i===1?s.pa:100-s.pa))/100,fine=i=>pool>0&&i<3?Math.min(bs(i),(hh['l'+i]??0)*s.fy):0,get=i=>bs(i)-fine(i)+(i<3?fine(3-i):0);
 $('cbook').hidden=!Object.keys(bc).length&&!docs.duty;if(st?.st){$('split').innerHTML=`<p class="mut">這個月已經送出結算，以<a href="#book">帳務</a>的數字為準。</p><div class="pp"><span>淨利</span><b>${nf(st.net)}</b></div>`+st.share.map(h=>`<div class="pp"><span>${esc(h.n)}${h.v<0?' 要分攤':''}</span><b>${nf(h.v)} 元</b></div>`).join('');return}
 $('split').innerHTML=l.length?`<div class="pp"><span>淨利（營業額扣掉成本）</span><b>${nf(net)}</b></div>`+(pool>0?`<div class="pp"><span>可分紅金額（先留 ${s.res}% 在店裡）</span><b>${nf(pool)}</b></div>`:'')+T.map(i=>{const v=get(i);return `<div class="pp"><span>${esc(s['n'+i])}${pool<0?' 要分攤':''}</span><b>${nf(v)} 元</b></div>`}).join('')+(mon===ymd().slice(0,7)?'<p class="mut" style="margin-top:8px">這個月還沒過完，成本是用整個月算，月底看才準。</p>':''):'<p class="mut">這個月有訂單後就會算出來。</p>'}
function drawMenu(){$('cats').innerHTML=cats().map(c=>`<option value="${esc(c)}">`).join('');const L=$('mlist');
 for(const e of [...L.children])if(!e.dataset.id||!menu.some(m=>m.id===e.dataset.id))e.remove();
 if(!menu.length){L.innerHTML=`<div class="empty">${menuOk?'還沒有品項，從上面新增第一個。':'正在讀菜單…'}</div>`;return}
 menu.forEach((m,i)=>{let e=[...L.children].find(x=>x.dataset.id===m.id);if(!e){e=document.createElement('div');e.className='m';e.dataset.id=m.id;e.innerHTML='<input data-k="n" aria-label="品名" maxlength="30"><input data-k="c" aria-label="分類" list="cats" maxlength="12"><input data-k="p" type="number" min="0" inputmode="numeric" aria-label="價格"><button data-off></button><label class="pick"><span></span><input type="file" accept="image/*" data-ph hidden></label><button data-del></button>'}
  if(L.children[i]!==e)L.insertBefore(e,L.children[i]||null);
  for(const x of e.querySelectorAll('input[data-k]'))if(x!==document.activeElement&&x.value!==String(m[x.dataset.k]??''))x.value=m[x.dataset.k]??'';
  const o=e.querySelector('[data-off]'),d=e.querySelector('[data-del]'),ot=m.off?'賣完了':'販售中',dt=m.id===voiding?'確定刪除':'刪除';o.setAttribute('aria-pressed',!!m.off);if(o.textContent!==ot)o.textContent=ot;if(d.textContent!==dt)d.textContent=dt;d.hidden=!boss();const u=e.querySelector('.pick'),ut=photos[m.id]?'換照片':'加照片';u.hidden=!boss();if(u.firstChild.textContent!==ut)u.firstChild.textContent=ut;for(const x of e.querySelectorAll('input'))x.disabled=!boss()});$('add').hidden=!boss();$('mlock').hidden=!me?.locked}
$('mlock').onclick=()=>{after='menu';location.hash='admin'};
/* ---- 首頁和更多 ---- */
function drawHome(){const l=live(orders(ymd().slice(0,7)).filter(o=>o.day===ymd())),n=webs.filter(o=>o.state==='new').length,eat=new Set(webs.filter(o=>wst(o)==='ok').map(o=>o.pick)).size;
 H('hsum',`<span>今天賣了</span><b>${nf(tot(l))} 元</b><em>${l.length} 筆</em>`);
 const lt=new Set(left.filter(o=>wst(o)!=='done').map(o=>o.day+o.pick)).size,t=[...(lt?[[lt,'桌前幾天沒結帳','web']]:[]),...(n?[[n,'張手機點的單等你接','web']]:[]),...(eat?[[eat,'桌用餐中，還沒結帳','web']]:[]),...todos.map(x=>[...x,'book'])];
 H('htodo',`<h3>輪到你的事</h3>`+(t.map(([c,s,h])=>`<a href="#${h}"><b>${c}</b><span>${esc(s)}</span></a>`).join('')||'<p class="mut">現在沒有要處理的事。</p>'));
 H('hgo',[['order','點餐','幫客人點和結帳'],me.rec?['book','記一筆','買東西、付房租','data-jot']:['book','帳務','支出和結算'],['close','關店點鈔','數抽屜的現金'],['report','看報表','這個月賣多少']].map(([h,a,b,x])=>`<a href="#${h}" ${x||''}><b>${a}</b><span>${b}</span></a>`).join(''))}
$('hgo').onclick=e=>{if(e.target.closest('[data-jot]'))jot=true};
/* ---- 上鎖 ---- */
let after='';
function shut(){if(!boss())return;gen++;day=ymd();me={...me,role:'staff',locked:1};LS.set('me',me);todoN([]);srv={};since={};docs={};draw()}
$('lock').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;$('lke').textContent='';
 try{await call('unlock',{pw:$('lkp').value});$('lkp').value='';for(const x of box)delete x.held;LS.set('seen',Date.now());gen++;srv={};since={};const u=(await call('me')).me;if(after){location.hash=after;after=''}enter(u)}catch(x){$('lke').textContent=x.status?x.message:'連不上網路，請再試一次'}b.disabled=false};
const V=['home','order','web','today','close','spend','report','book','menu','admin','more','pw','work','lock'],BACK=['home','report','book','admin'],TOP={web:'order',today:'order',close:'order',spend:'order',order:'order',home:'home',book:'book'};
const view=()=>{const v=location.hash.slice(1),k=V.includes(v)&&v!=='lock'&&(owner()||!BACK.includes(v))?v:boss()?'home':'order';return me?.locked&&BACK.includes(k)?'lock':k};
const NAME='茶點小店';
function draw(){if(!me||!$('login').hidden)return;const v=view(),top=v==='lock'?location.hash.slice(1)||'home':v;for(const x of V)$(x).hidden=x!==v;$('sub').hidden=TOP[v]!=='order';
 for(const a of document.querySelectorAll('nav a')){const on=a.dataset.nav?a.dataset.nav===(TOP[top]||'more'):a.hash==='#'+(v==='close'||v==='spend'?'today':v);on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')}
 badge();if(v==='home')drawHome();if(v==='more')$('mmenu').textContent=boss()?'改價錢、加照片、標賣完了':'標賣完了';if(v==='lock')$('lkn').textContent=me.name+' 的密碼';if(v==='web')drawWeb();if(v==='order'){tiles();if(!$('cart').contains(document.activeElement)||document.activeElement.tagName!=='INPUT')drawCart()}
 {const c=docs['closings/'+ymd()]||{};$('cshort').hidden=!(c.short&&c.count==null&&['home','order','web','today','close'].includes(v));H('cshort',c.short?`<span>抽屜找零錢剩 ${nf(c.last)} 元，開店前要補 <b>${nf(c.short)} 元</b></span><button>補好了</button>`:'')}
 if(v==='work')drawWork();if(v==='close')drawDay();if(v==='spend')drawPay();if(v==='today'){$('day').hidden=!boss();drawDay()}if(v==='report')drawMon();if(v==='menu')drawMenu()}
const go=()=>{draw();pull();if(view()==='admin')drawAdmin()};

/* ---- 登入與管理 ---- */
function making(on){$('lcb').hidden=$('lh').hidden=!on;$('lc').required=on;$('lt').textContent=on?'建立帳號':'登入';$('lb').textContent=on?'建立並登入':'登入';$('mk').textContent=on?'回登入':'建立帳號';$('login').dataset.fresh=on?1:'';$('err').textContent=''}
$('mk').onclick=()=>{if(API)return location.assign(API+'#new');making(!$('login').dataset.fresh)};
function showLogin(fresh=false){$('hero').innerHTML=scene('入座');for(const x of V)$(x).hidden=true;document.querySelector('nav').hidden=$('sub').hidden=true;$('login').hidden=false;$('pop').hidden=true;$('mk').hidden=!fresh;making(!API&&fresh&&location.hash==='#new');$('ln').value=me?.name||'';$('lp').value='';say()}
function enter(u){me=u;LS.set('me',u);$('login').hidden=true;document.querySelector('nav').hidden=false;pwRow();$('who').innerHTML=`<b>登出</b><span>${esc(u.name)}</span>`;for(const e of document.querySelectorAll('[data-boss]'))e.hidden=!owner();if(TRY){$('who').textContent='離開測試版';for(const e of document.querySelectorAll('[data-real]'))e.hidden=true}go();flush()}
$('login').onsubmit=async e=>{e.preventDefault();const b=$('lb');b.disabled=true;$('err').textContent='';
 try{const f=$('login').dataset.fresh,s=await call(f?'setup':'login',{name:$('ln').value,pw:$('lp').value,code:$('lc').value});if(s.token)LS.set('token',s.token);const r=await call('me');typed=r.me.newpw?$('lp').value:'';authed=true;LS.set('seen',Date.now());srv={};since={};docs={};lost=null;stale='';for(const x of box)delete x.held;history.replaceState(null,'','./'+(r.me.newpw?'#pw':''));enter(r.me)}
 catch(x){$('err').textContent=x.status?x.message:'連不上網路，請再試一次'}b.disabled=false};
$('who').onclick=async()=>{if(TRY){localStorage.removeItem('try-mode');return location.replace('./')}
 if(box.length){lost='還有資料沒傳完，連上網路後再登出。';say();setTimeout(()=>{lost=null;say()},5000);return}
 try{await call('logout',{})}catch(e){if(e.status!==401){lost='連不上網路，還沒登出。';say();setTimeout(()=>{lost=null;say()},5000);return}}
 for(const k of ['me','cart','menu','token'])localStorage.removeItem(PRE+k);location.replace('./')};
const tell=m=>{$('am').textContent=m;setTimeout(()=>{if($('am').textContent===m)$('am').textContent=''},6000)};
const act=async(f,m)=>{try{const r=await f();tell(typeof m==='function'?m(r):m);drawAdmin();return true}catch(e){tell(e.status?e.message:'連不上網路，沒有改成功')}};
let reset='',stop='';
async function drawAdmin(){if(!$('wf').contains(document.activeElement)&&webset.tables)$('wf1').value=webset.tables;$('qrl').href='../order/qr.html?n='+(webset.tables||8)+'#back';
 try{const r=await call('users');if(!$('du').contains(document.activeElement))for(const [i,k] of [['du1','book'],['du2','audit'],['du3','cash']]){$(i).innerHTML='<option value="">還沒指派</option>'+r.users.filter(u=>u.role==='owner'&&!u.off).map(u=>`<option value="${esc(u.id)}">${esc(u.name)}</option>`).join('');$(i).value=r.duty?.[k]||'';$('du4').value=r.petty??'';$('du5').value=r.fix??''}
 $('users').innerHTML=r.users.map(u=>`<div class="u" data-id="${esc(u.id)}"><span>${esc(u.name)}</span><span class="mut">${u.role==='owner'?'老闆':'店員'}${u.off?'，已停用':''}</span>${u.id===me.id?'':`<button data-reset>重設密碼</button><button data-toggle="${u.off?0:1}">${u.off?'啟用':stop===u.id?'確定停用':'停用'}</button>${stop===u.id?`<p class="bwhy" style="flex:1 1 100%">停用後不能登入${Object.values(r.duty||{}).includes(u.id)?'，負責的帳務分工也會清掉，要再指派':''}。</p>`:''}`}${reset===u.id?'<form class="row" style="flex:1 1 100%"><input type="password" aria-label="新密碼" placeholder="新密碼（至少 5 個字）" minlength="5" required autocomplete="new-password" style="flex:1"><button>存</button></form>':''}</div>`).join('');
 $('log').innerHTML=r.log.map(l=>`<div class="u"><span style="font-weight:400">${esc(l.act)}　${esc(l.ref)}</span><span class="mut">${esc(l.user)}　${ymd(l.t).slice(5).replace('-','/')} ${hm(l.t)}</span></div>`).join('')||'<p class="mut">還沒有紀錄。</p>'}catch(e){tell(e.status?e.message:'連不上網路')}}
$('users').onclick=e=>{const b=e.target.closest('button'),id=b?.closest('.u').dataset.id;if(!b)return;if('reset' in b.dataset){reset=reset===id?'':id;drawAdmin()}else if('toggle' in b.dataset){if(b.dataset.toggle==='1'&&stop!==id){stop=id;return drawAdmin()}stop='';act(()=>call('users',{id,off:b.dataset.toggle==='1'}),'已更新')}};
$('users').onsubmit=e=>{e.preventDefault();const id=e.target.closest('.u').dataset.id,pw=e.target.querySelector('input').value;reset='';act(()=>call('users',{id,pw}),'密碼已重設')};
$('du').onsubmit=e=>{e.preventDefault();document.activeElement.blur();act(()=>call('duty',{book:$('du1').value,audit:$('du2').value,cash:$('du3').value,petty:num($('du4').value)??0,fix:num($('du5').value)??0}),'分工已儲存')};
$('nu').onsubmit=async e=>{e.preventDefault();if(await act(()=>call('users',{name:$('nn').value,pw:$('np').value,role:$('nr').value}),'已新增帳號'))e.target.reset()};
let typed='';
function pwRow(){const n=!!me.newpw;$('pwn').textContent=n?'還在用別人幫你設的，請換掉':'';$('pwn').className=n?'bad':'';$('cph').hidden=$('cpl').hidden=!n;$('co').hidden=$('co').disabled=!!typed}
$('cpl').onclick=()=>{typed='';pwRow();location.hash=boss()?'home':'order'};
$('cp').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('.go'),say=m=>{$('cpm').textContent=m};b.disabled=true;say('');
 try{if($('cn').value===(typed||$('co').value))throw Object.assign(new Error('跟舊的一樣，請換一個'),{status:400});await call('password',{old:typed||$('co').value,pw:$('cn').value});typed='';me={...me,newpw:0};LS.set('me',me);e.target.reset();pwRow();say('換好了，下次用新的密碼登入。')}
 catch(x){say(x.status?x.message:'連不上網路，沒有改成功');if(x.status===403){typed='';pwRow()}}b.disabled=false};
$('rb').onclick=()=>$('rs').click();
$('rs').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;let d;try{d=JSON.parse(await f.text())}catch{return tell('這不是收銀台的備份檔')}if(await act(()=>call('restore',d),r=>`已補回 ${r.added} 筆資料`)){srv={};since={};pull()}};

/* ---- 操作 ---- */
$('costs').innerHTML=COST.map(([k,l])=>`<label for="c-${k}">${l}</label><input id="c-${k}" type="number" min="0" inputmode="numeric">`).join('');
$('rules').innerHTML=RL.map(([k,l])=>`<label for="r-${k}">${l}</label><input id="r-${k}" ${k[0]==='n'?'maxlength="8"':'type="number" min="0" inputmode="decimal"'}>`).join('');
for(const [k] of COST)$('c-'+k).onchange=e=>{const v=num(e.target.value);docs['months/'+mon]={...docs['months/'+mon],[k]:v};send('costs',{m:mon,[k]:v});draw()};
for(const [k] of RL)$('r-'+k).onchange=e=>{const v=k[0]==='n'?e.target.value.trim()||RULE[k]:num(e.target.value)??RULE[k];docs.split={...docs.split,[k]:v};send('split',{[k]:v});draw()};
$('cshort').onclick=e=>{if(!e.target.closest('button'))return;const d=ymd(),c=docs['closings/'+d];docs['closings/'+d]={...c,fill:c.short,open:c.fix,short:0};send('closing',{day:d,fill:true});draw()};
$('order').onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.add)add(d.add,1);else if(d.m)add(d.m,-1);else if(d.kind){cart.kind=d.kind;keep();drawCart()}else if(d.way){cart.way=d.way;keep();drawCart()}else if(d.got){got=d.got;keep();drawCart()}
 else if(b.id==='pay')pay();else if(d.rest)pay(+d.rest);else if('hold' in d){blank();$('cart').classList.remove('up');location.hash='web'}else if(d.table){cart.table=cart.table===d.table?'':d.table;cart.now=0;keep();drawCart()}else if('now' in d){cart.now=1;keep();drawCart()}else if(b.id==='open'){$('cart').classList.add('up');popup()}else if('shut' in d){$('cart').classList.remove('up');popup()}else if('next' in d){last=null;$('cart').classList.remove('up');drawCart()}
 else if('clear' in d)clear()};
$('cart').oninput=e=>{const v=e.target.value;if(e.target.id==='got')got=v;if(e.target.id==='disc')disc=v;if(e.target.id==='note')note=v;keep();soft()};
$('olist').onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset,f=id=>orders(day.slice(0,7)).find(o=>o.id===id);
 if('chg' in d){waying=d.chg;voiding=''}else if('void' in d){voiding=d.void;waying=''}else{const o=f(d.id||d.back);if(o)d.way?send('way',{id:o.id,way:d.way}):send('void',{id:o.id,why:d.why||'',...('put' in d?{back:1}:{})});voiding=waying=''}drawDay()};
$('mdays').onclick=e=>{const b=e.target.closest('[data-day]');if(b){day=b.dataset.day;location.hash='today'}};
$('day').onchange=e=>{if(e.target.value){day=e.target.value;e.target.blur();go()}};$('mon').onchange=e=>{if(/^\d{4}-\d\d$/.test(e.target.value)){mon=e.target.value;e.target.blur();go()}};
$('add').onsubmit=e=>{e.preventDefault();const p=num($('ap').value),n=$('an').value.trim();if(!n||p===null)return;const id=uid(),m={n,c:$('ac').value.trim()||'其他',p,off:false,s:Date.now()};menu=[...menu,{id,...m}];send('menu',{id,n:m.n,c:m.c,p:m.p});if(newPhoto){photos={...photos,[id]:newPhoto};send('photo',{id,img:newPhoto.split(',')[1]});setPhoto('')}$('an').value=$('ap').value='';$('an').focus();draw()};
const edit=(id,patch)=>{menu=menu.map(m=>m.id===id?{...m,...patch}:m);if('off' in patch)send('soldout',{id,off:patch.off});else{const {n,c,p}=menu.find(m=>m.id===id);send('menu',{id,n,c:c||'其他',p})}};
async function shrink(f,most=TRY?400:800){const im=await createImageBitmap(f),k=Math.min(1,most/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=im.width*k;c.height=im.height*k;c.getContext('2d').drawImage(im,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.82)}
let newPhoto='';
const setPhoto=u=>{newPhoto=u;$('aph').value='';$('apl').firstChild.innerHTML=u?`<img src="${u}" alt="">換一張`:'拍照或選照片'};
$('aph').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{setPhoto(await shrink(f))}catch{setPhoto('');$('apl').firstChild.textContent='這張讀不到，換一張'}};
async function addPhoto(id,f){const w=$('mlist').querySelector(`[data-id="${CSS.escape(id)}"] .pick span`);try{w.textContent='上傳中…';await call('photo',{id,img:(await shrink(f)).split(',')[1]});await pull()}catch(x){w.textContent=x.status?x.message:'沒有上傳成功'}}
$('mlist').onchange=e=>{const id=e.target.closest('.m').dataset.id;if('ph' in e.target.dataset){const f=e.target.files[0];e.target.value='';if(f)addPhoto(id,f);return}const k=e.target.dataset.k,v=k==='p'?num(e.target.value):e.target.value.trim();if(v===null||(k==='n'&&!v)){e.target.value=menu.find(m=>m.id===id)[k];return}edit(id,{[k]:v})};
$('mlist').onclick=e=>{const b=e.target.closest('button');if(!b)return;const id=b.closest('.m').dataset.id;if('off' in b.dataset)edit(id,{off:!menu.find(m=>m.id===id).off});else if(voiding===id){voiding='';menu=menu.filter(m=>m.id!==id);send('menu',{id,del:true})}else voiding=id;drawMenu()};
$('csv').onclick=async()=>{const t=['日期\t時間\t號碼\t品項\t折扣\t金額\t付款\t內用外帶\t作廢\t結帳的人',...orders(mon).reverse().map(o=>[o.day,hm(o.t),o.no,o.items.map(i=>i.n+'x'+i.q).join('、'),o.disc,o.total,WAY[o.way],o.kind,o.void,o.by].map(x=>{const s=String(x??'').replace(/[\t\n]/g,' ');return /^[=+@-]/.test(s)?"'"+s:s}).join('\t'))].join('\n');try{await navigator.clipboard.writeText(t);$('csvm').textContent='已複製'}catch{$('csvm').textContent='這裡不能複製'}setTimeout(()=>$('csvm').textContent='',3000)};
/* ---- 上班月曆：大家看得到誰哪天上班，自己填自己的；每個月從 0 開始 ---- */
let wjump='',wm='',wk=null,wd='',wp='',wh=null;
const wmon=()=>wm||ymd().slice(0,7),WC=['c1','c4','c2','c5','c0','c3'],hrs=o=>Object.values(o||{}).reduce((a,x)=>a+x,0),wsay=(t,bad)=>{$('wkm').textContent=t;$('wkm').className=bad?'bad':''};
async function loadWork(){const m=wmon(),r=await call('work?m='+m);if(m===wmon())wk=r}
function drawWork(){const m=wmon(),[y,mo]=m.split('-').map(Number),now=ymd();$('wkt').textContent=`${y} 年 ${mo} 月`;$('wkn').disabled=m>=now.slice(0,7);
 if(wk?.m!==m){H('wkc','');H('wks','');H('wke','<p class="mut">正在讀…</p>');return}
 if(wd.slice(0,7)!==m)wd=m===now.slice(0,7)?now:'';const P=wk.people,col=p=>`var(--${WC[P.indexOf(p)%WC.length]})`,n=new Date(y,mo,0).getDate(),pad=new Date(y,mo-1,1).getDay();
 H('wkc',['日','一','二','三','四','五','六'].map(x=>`<i>${x}</i>`).join('')+'<s></s>'.repeat(pad)+Array.from({length:n},(_,k)=>{const d=`${m}-${String(k+1).padStart(2,'0')}`,on=P.filter(p=>wk.days[p.id]?.[d]);return `<button data-wd="${d}" aria-pressed="${d===wd}" ${d>now?'disabled':''} ${d===now?'class="now"':''} aria-label="${mo} 月 ${k+1} 日，${on.map(p=>`${esc(p.name)} ${wk.days[p.id][d]} 小時`).join('、')||'沒有人填'}"><b>${k+1}</b>${on.map(p=>`<span style="background:${col(p)}">${esc(p.name)} ${wk.days[p.id][d]}</span>`).join('')}</button>`}).join(''));
 H('wks','<h3>這個月合計</h3>'+P.map(p=>{const l=wk.days[p.id]||{};return `<div class="bl"><span><i style="background:${col(p)}"></i>${esc(p.name)}</span><span>${Object.keys(l).length} 天　<b>${hrs(l)} 小時</b></span></div>`}).join(''));
 if($('wke').contains(document.activeElement)&&'INPUT SELECT'.includes(document.activeElement.tagName))return;
 if(wk.done||!wd){H('wke',`<p class="mut">${wk.done?'這個月已經送出結算，時數不能再改。':'點自己上班的那一天，填幾小時。'}</p>`);return}
 if(!wk.fix||!P.some(p=>p.id===wp))wp=me.id;const h=wh??wk.days[wp]?.[wd]??'';
 H('wke',`<h3>${mo}/${+wd.slice(8)}　${wk.fix?'誰上了幾小時':`${esc(me.name)} 上了幾小時`}</h3>${!wk.fix?'':`<select id="wkp" aria-label="誰">${P.map(p=>`<option value="${esc(p.id)}" ${p.id===wp?'selected':''}>${esc(p.name)}</option>`).join('')}</select>`}<div class="row seg">${[4,6,8,10].map(x=>`<button type="button" data-wh="${x}" aria-pressed="${h===x}">${x}</button>`).join('')}</div><div class="row wkr"><input id="wki" type="number" min="0" max="24" step="0.5" inputmode="decimal" placeholder="其他時數" aria-label="幾小時" value="${h}"><button class="go">存起來</button></div>${wk.days[wp]?.[wd]?'<button type="button" data-wh="0">這天沒上班，拿掉</button>':''}`)}
async function wsave(h){if(!(h>=0&&h<=24&&h*2===Math.round(h*2)))return wsay('時數要是 0 到 24，可以填半小時',1);const d=wd,who=wp;try{await call('work',{day:d,h,who});document.activeElement?.blur();wh=null;await loadWork();wsay(h?`✓ 存好了，${+d.slice(5,7)}/${+d.slice(8)} 上了 ${h} 小時`:'拿掉了');draw()}catch(x){wsay(x.status?x.message:'連不上網路，沒有存到，請再按一次',1)}}
const wgo=n=>{const [y,m]=wmon().split('-').map(Number),t=new Date(y,m-1+n,1);wm=`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}`;wd='';wh=null;wsay('');draw();pull()};
$('wkb').onclick=()=>wgo(-1);$('wkn').onclick=()=>wgo(1);
$('wkc').onclick=e=>{const b=e.target.closest('[data-wd]');if(b){wd=b.dataset.wd;wh=null;wsay('');drawWork()}};
$('wke').onclick=e=>{const b=e.target.closest('[data-wh]');if(b)wsave(+b.dataset.wh)};
$('wke').onsubmit=e=>{e.preventDefault();const v=$('wki').value;v===''?wsay('先填幾小時',1):wsave(parseFloat(v))};
$('wke').onchange=e=>{if(e.target.id==='wkp'){wp=e.target.value;wh=null;e.target.blur();drawWork()}};
/* ---- 從抽屜付錢：誰在店裡誰就能記，收據照片可以事後補 ---- */
let pimg='',pid='',pagain=0,pdel='',psnap='';
function drawPay(){const c=docs['closings/'+ymd()]||{},l=c.spent||[];$('pmax').textContent=`${nf(c.petty??2000)} 元以下你可以自己決定，付了就記，審核的人之後再看。收據照片可以晚點補，月底結算前一定要補齊。關店點鈔會自動扣掉。超過的要先請審核的人核可，請老闆到「帳務」記一筆。`;
 H('pc',COST.map(([k,n])=>`<option value="${k}">${n}</option>`).join(''));
 const o=c.owe||[];H('powe',o.length?`<h3 style="margin-top:20px">還缺收據照片（${o.length}）</h3>${o.map(x=>`<div class="bl"><span>${+x.day.slice(5,7)}/${+x.day.slice(8)}　${esc(x.what)}　<small class="mut">${nf(x.amt)} 元　${esc(x.by)}</small></span><button data-psnap="${esc(x.id)}">補照片</button></div>`).join('')}<p class="mut">收據不見的話，把買了什麼、多少錢寫在紙上，拍那張紙。</p>`:'');
 H('plist',l.length?`<h3 style="margin-top:20px">今天付掉的</h3>${l.map(x=>`<div class="bl"><span>${esc(x.what)}　<small class="mut">${esc(x.by)}</small></span><span>${nf(x.amt)} 元${x.by===me.name&&x.st==='post'?` <button data-pdel="${esc(x.id)}">${pdel===x.id?'確定刪掉':'刪掉'}</button>`:''}</span></div>`).join('')}`:'')}
const psay=(t,bad)=>{$('pm').textContent=t;$('pm').className=bad?'bad':''},pclear=()=>{pimg=pid='';pagain=0;$('pf').reset();$('ppl').firstChild.textContent='拍收據或選照片（可以之後再補）';$('ps').textContent='記下來'};
$('pp').onchange=async e=>{const f=e.target.files[0],s=$('ppl').firstChild;if(!f)return;try{pimg=await shrink(f,1500);s.innerHTML=`<img src="${pimg}" alt="">收據有了，換一張`;psay('')}catch{pimg='';s.textContent='這張讀不到，換一張'}};
$('pf').onsubmit=async e=>{e.preventDefault();const amt=num($('pa').value),mx=docs['closings/'+ymd()]?.petty??2000;if(!amt)return psay('金額要大於 0',1);if(amt>mx)return psay(`超過 ${nf(mx)} 元要先審核才能付，請老闆到「帳務」記一筆`,1);const bare=!pimg;
 $('ps').disabled=true;pid||=crypto.randomUUID();try{await call('spend',{id:pid,amt,what:$('pt').value.trim(),cat:$('pc').value,...(bare?{}:{img:pimg.split(',')[1]}),...(pagain?{again:1}:{})});pclear();psay(`✓ 記好了，${nf(amt)} 元${bare?'。收據照片記得回來補':''}`);await pull()}catch(x){psay(x.status?x.message:'連不上網路，沒有存到，請再按一次',1);if(x.status===412){pagain=1;$('ps').textContent='不是同一筆，還是要記'}}$('ps').disabled=false};
$('plist').onclick=async e=>{const i=e.target.dataset.pdel;if(!i)return;if(pdel!==i){pdel=i;return drawPay()}pdel='';try{await call('spend',{del:i});psay('刪掉了');await pull()}catch(x){psay(x.status?x.message:'連不上網路，沒有刪掉',1);drawPay()}};
$('powe').onclick=e=>{const i=e.target.dataset.psnap;if(i){psnap=i;$('psnap').value='';$('psnap').click()}};
$('psnap').onchange=async e=>{const f=e.target.files[0];if(!f||!psnap)return;psay('照片上傳中…');let img;try{img=await shrink(f,1500)}catch{return psay('這張讀不到，換一張',1)}try{await call('spend',{snap:psnap,img:img.split(',')[1]});psay('✓ 收據補好了');await pull()}catch(x){psay(x.status?x.message:'連不上網路，沒有存到，請再補一次',1)}};
$('today').onclick=e=>{if(e.target.closest('[href="#close"]'))cday=day};
addEventListener('hashchange',()=>{cdraft=tk=wh=null;wd='';if(view()==='work')wm=wjump;wjump='';wsay('');voiding=waying='';moving=stuck=false;killing='';if(view()==='close'){day=cday||ymd()}cday='';if(view()!=='web')tb='';$('cart').classList.toggle('up',upNext);upNext=false;go();scrollTo(0,0)});addEventListener('online',()=>{flush();pull()});
setInterval(()=>{const t=ymd();if(t!==seenDay){if(day===seenDay)day=t;if(mon===seenDay.slice(0,7))mon=t.slice(0,7);seenDay=t;go()}},30000);

setInterval(pull,8000);addEventListener('resize',()=>popup());document.addEventListener('visibilitychange',()=>{if(!document.hidden)pull()});

const IDLE=30*60e3,idle=()=>boss()&&Date.now()-LS.get('seen',Date.now())>IDLE;let seen=0;
const touch=()=>{const t=Date.now();if(t-seen>5000){seen=t;if(authed&&!idle())LS.set('seen',t)}};
const bye=async()=>{if(box.some(x=>!x.held&&!x.clash))return;try{await call('lock',{});shut()}catch{}};
for(const k of ['pointerdown','keydown'])addEventListener(k,touch);
setInterval(()=>{if(authed&&idle())bye()},20000);
(async()=>{try{const r=await call('me');if(r.me){me=r.me;authed=true;if(idle()){await call('lock',{});r.me={...r.me,role:'staff',locked:1}}touch();enter(r.me)}else showLogin(r.fresh)}
 catch{if(!me)return showLogin();stale='網路不穩。';enter(me);say();const again=setInterval(async()=>{try{const r=await call('me');clearInterval(again);if(r.me){authed=true;enter(r.me)}else showLogin(r.fresh)}catch{}},5000)}})();
