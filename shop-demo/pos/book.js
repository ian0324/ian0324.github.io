export default function book({$,H,esc,nf,num,ymd,hm,call,COST,shrink,me,month,setMonth,setDay,setWork,refresh}){
const D={book:'記帳',audit:'審核',cash:'管錢'},CAT=Object.fromEntries(COST),KIND={cost:'每月支出',cap:'開店支出',in:'出資'};
const KH={cost:'每個月開店要花的，像食材、房租、水電。會從當月賺的錢扣掉，剩下的才分紅。',cap:'開店時一次買齊的，像咖啡機、冷氣、桌椅、裝潢。只記下開店總共花多少，不會扣到每個月的分紅。',in:'合夥人把錢拿進店裡。這是進帳，不是花費。'},
 CH={cogs:'做餐點和飲料的材料，像鮮奶、茶葉、水果。',rent:'店面的租金。',util:'水費、電費、瓦斯費、網路費。',misc:'其他零碎的，像垃圾袋、清潔用品、修東西。',help:'付給小幫手的薪水。',tax:'要繳的稅。'},
 TH={todo:'輪到誰處理，都列在這裡。',list:'這個月記過的每一筆支出。',settle:'月底算這個月賺多少、每個人分多少。',fund:'每個人拿出多少錢，開店用掉多少，還剩多少。'};
let fresh=false,d=null,tab='todo',form=null,ask='',askTo='',busy=false,snap='',lastGo=0,dueAgain='';
const can=k=>d.duty[k]?d.duty[k]===me().id:true;
const who=k=>d.users.find(u=>u.id===d.duty[k])?.name||'';
const person=i=>d.split['n'+i]||`第 ${i} 位合夥人`,crew=()=>[1,2,3].filter(i=>d.split['n'+i]);
const sender=()=>d.both?'cash':'audit'; // 誰來確認結算：記帳和審核同一人時，換管錢的人核對
const md=s=>`${+s.slice(5,7)}/${+s.slice(8,10)}`,ym=m=>`${m.slice(0,4)} 年 ${+m.slice(5)} 月`;
const name=x=>x.kind==='in'?`${person(x.who)} 出資${x.what?'：'+x.what:''}`:x.what;
const say=(m,ok)=>{$('bmsg').className=ok?'':'bad';$('bmsg').textContent=m;setTimeout(()=>{if($('bmsg').textContent===m)$('bmsg').textContent=''},7000)};
const state=x=>x.st==='new'?`等${who('audit')||''}審核`:x.st==='post'&&!x.pic?'已從抽屜付，缺收據照片':x.st==='post'?`已從抽屜付，等${who('audit')}看過`:x.st==='no'?'被退回':x.st==='ok'?(x.kind==='in'?`核可，等${who('cash')}確認收到`:`核可，等${who('cash')}付款`):x.kind==='in'?'已收到':'已付';

$('book').innerHTML=`<div class="head"><h2>帳務</h2><div class="row"><input type="month" id="bmon" aria-label="選月份"><button id="badd" class="badd">＋ 記一筆</button></div></div><p id="bduty" class="mut"></p>
<div class="row seg btabs" id="btabs"></div><p id="bth" class="mut"></p><p id="bmsg" role="status"></p><form id="bform" hidden></form><div id="bbody"></div>`;

/* ---- 記一筆 ---- */
function open(x,pre){form={id:x?.id||pre?.id||crypto.randomUUID(),upd:x?.upd,pic:x?.pic,img:''};const v=x||pre||{kind:tab==='fund'?'cap':'cost',cat:'cogs',day:ymd(),what:'',amt:'',who:'0'};fresh=!x&&!pre;form.pre=!!pre;
 $('bform').hidden=false;$('bform').innerHTML=`<h3>${x?'修改這筆':'記一筆'}</h3><div class="row seg" id="bk">${Object.entries(KIND).map(([k,n])=>`<button type="button" data-k="${k}">${n}</button>`).join('')}</div><p id="bkh" class="bhint" role="status"></p>
<label class="ba">金額<input id="ba" type="number" min="1" inputmode="numeric" required value="${esc(v.amt)}"></label>
<div class="bf"><label id="bcl">分類<select id="bc">${COST.map(([k,n])=>`<option value="${k}">${n}</option>`).join('')}</select></label>
<label><span id="bwl"></span><select id="bw"></select></label><label>日期<input id="bd" type="date" required max="${ymd()}" value="${esc(v.day)}"></label></div>
<p id="bwh" class="bhint" role="status"></p>
<label><span id="btl"></span><input id="bt" maxlength="40" value="${esc(v.what)}"></label>
<label class="bck" id="bfl"><input id="bfx" type="checkbox">${pre?'以後每個月都用這個金額':'每個月都固定付這筆，下個月自動帶出來'}</label>
<label class="pick" id="bpl"><span>${x?.pic?'換收據照片':'拍收據或選照片'}</span><input id="bp" type="file" accept="image/*" hidden></label>
<div class="row seg"><button class="go" id="bs">${d.both?'記下來':'送出審核'}</button><button type="button" id="bx">取消</button></div>`;
 $('bc').value=v.cat||'cogs';kind(v.kind,v.who);$('bform').scrollIntoView({block:'nearest'});if(!x)$('ba').focus()}
function kind(k,w=$('bw').value){form.kind=k;for(const b of $('bk').children)b.setAttribute('aria-pressed',b.dataset.k===k);
 $('bkh').textContent=KH[k];$('bcl').hidden=k!=='cost';$('bfl').hidden=k!=='cost'||!!form.upd;$('bwl').textContent=k==='in'?'誰出的錢':'誰付的錢';$('btl').textContent=k==='in'?'備註（可以不填）':'買了什麼';$('bt').required=k!=='in';$('bt').placeholder=k==='cap'?'例如 二手冰箱':k==='in'?'例如 第一期':'例如 鮮奶 10 瓶';
 $('bw').innerHTML=(k==='in'?'':`<option value="0">從抽屜拿的（已付）</option><option value="">店裡的錢（${d.both?'還沒付':'先審核'}）</option>`)+[...new Set([...crew(),...(+w?[+w]:[])])].map(i=>`<option value="${i}">${esc(person(i))}${k==='in'?'':' 先墊'}</option>`).join('');$('bw').value=w;if($('bw').selectedIndex<0)$('bw').selectedIndex=0;fit()}
const hint=()=>{const k=form.kind,w=$('bw').value,p=person(w),c=who('cash')||'管錢的人';$('bwh').textContent=(k==='cost'?`${CAT[$('bc').value]}：${CH[$('bc').value]}\n`:'')+(k==='in'?`送出後，${c} 確認有收到這筆錢才算數。`:w==='0'?`從收銀抽屜拿現金，已經付掉了，關店點鈔會自動扣掉。${nf(d.petty)} 元以下可以自己決定，收據照片可以晚點補，${who('audit')||'審核的人'}事後看。`:w===''?`${d.both?`還沒付。記下來之後，${c} 才用店裡的錢付。`:`還沒付。先給 ${who('audit')||'審核的人'} 核可，一個人看過就可以，再由 ${c} 用店裡的錢付。`}`:`${p} 先用自己的錢付了，${d.both?'記下來之後':'核可後'}${p===c?'從店裡的錢拿回來':`由 ${c} 還給他`}。`)};
function fit(){const o=$('bw').querySelector('option[value="0"]');if(!o)return hint();const big=(num($('ba').value)||0)>d.petty;o.disabled=big;if(big&&$('bw').value==='0')$('bw').value='';else if(!big&&fresh&&$('bw').value==='')$('bw').value='0';hint()}
$('bform').oninput=e=>{if(e.target.id==='ba')fit();if(e.target.id==='bw')fresh=false;if(e.target.id==='bw'||e.target.id==='bc')hint()};
$('bform').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.k)kind(b.dataset.k);if(b.id==='bx')close()};
$('bform').onchange=async e=>{if(e.target.id!=='bp')return;const f=e.target.files[0],s=$('bpl').firstChild;if(!f)return;try{form.img=await shrink(f,1500);s.innerHTML=`<img src="${form.img}" alt="">換一張`}catch{form.img='';s.textContent='這張讀不到，換一張'}};
const close=()=>{form=null;$('bform').hidden=true;$('bform').innerHTML=''};
$('bform').onsubmit=async e=>{e.preventDefault();const amt=num($('ba').value);if(!amt)return say('金額要大於 0');const k=form.kind,b={id:form.id,kind:k,cat:k==='cost'?$('bc').value:'',day:$('bd').value,what:$('bt').value.trim(),amt,who:$('bw').value,...(form.upd?{upd:form.upd}:$('bfx').checked&&k==='cost'?{[form.pre?'refix':'fixed']:1}:{}),...(form.again?{again:1}:{}),...(form.img?{img:form.img.split(',')[1]}:{})};
 $('bs').disabled=true;if(await post('book',b,b.who==='0'?(form.img||form.pic?'已記下，審核的人之後會看':'已記下，收據照片記得補'):d.both?`已記下，等${who('cash')||'管錢的人'}${k==='in'?'確認收到':'付款'}${k==='cost'&&!form.img&&!form.pic?'。收據照片記得補':''}`:'已送出，等審核')){close()}else if($('bs'))$('bs').disabled=false};
$('bmsg').onclick=e=>{if(e.target.id==='bnow'){$('bd').value=ymd();say('日期改好了，再按一次送出',1)}};
$('badd').onclick=()=>form?close():open();

/* ---- 送出動作 ---- */
async function post(p,b,ok){if(busy)return false;busy=true;try{await call(p,b);say(ok,1);ask=dueAgain='';await load();lastGo=Date.now();return true}catch(x){say(x.status?x.message:'連不上網路，沒有存到，請再按一次');if(x.status===412&&form){form.again=1;$('bs').textContent='不是同一筆，還是要記'}else if(x.status===412&&p==='book'){dueAgain=b.id;draw()}if(x.status===410&&form){$('bmsg').insertAdjacentHTML('beforeend',' <button type="button" id="bnow">日期改成今天</button>');$('bmsg').scrollIntoView({block:'center'})}if(x.status===409)await load();return false}finally{busy=false}}
async function load(){const m=month();const r=await call('book?m='+m);if(m!==month())return;d=r;draw();refresh(r.todos)}

/* ---- 畫面 ---- */
const why=(id,to,label)=>`<form class="row brej" data-id="${esc(id)}" data-to="${to}"><input maxlength="40" required placeholder="${label}" aria-label="${label}"><button>確定退回</button><button type="button" data-noask>取消</button></form>`;
function card(x){const b=[];if(ask===x.id)return `<article class="bi">${top(x)}${askTo==='del'?`<div class="row"><span>確定刪掉這筆？</span><button data-go="del" data-id="${esc(x.id)}">刪掉</button><button data-noask>取消</button></div>`:why(x.id,'no','退回原因，例如少收據')}</article>`;
 if(x.st==='new'&&can('audit'))b.push(`<button class="go" data-go="ok" data-id="${esc(x.id)}">核可</button><button data-ask="no" data-id="${esc(x.id)}">退回</button>`);
 if(x.kind!=='in'&&!x.pic&&'post ok paid'.includes(x.st)&&(can('book')||can('audit')||x.who!=='0'&&can('cash')||x.by===me().name))b.push(`<button class="go" data-snap="${esc(x.id)}">補收據照片</button>`);
 if(x.st==='post'&&can('audit'))b.push(`${x.pic?`<button class="go" data-go="seen" data-id="${esc(x.id)}">看過了</button>`:''}<button data-ask="no" data-id="${esc(x.id)}">退回</button>`);
 if(x.st==='ok'&&can('cash'))b.push(...(x.kind==='in'?[['轉帳','收到轉帳'],['現金','收到現金']]:[['轉帳','轉帳付了'],['抽屜現金','從抽屜付了'],['現金','別的現金付了']]).map(([w,n])=>`<button class="go" data-go="paid" data-way="${w}" data-id="${esc(x.id)}">${n}</button>`));
 if('new post no'.includes(x.st)&&can('book'))b.push(`<button data-edit="${esc(x.id)}">修改</button><button data-ask="del" data-id="${esc(x.id)}">刪掉</button>`);
 const more=(x.st==='ok'&&can('cash')&&x.kind!=='in'?`<button data-go="paid" data-way="抽屜現金" data-ago="1" data-id="${esc(x.id)}">昨天就從抽屜付了</button> `:'')+(x.st==='ok'&&can('audit')?`<button data-ask="no" data-id="${esc(x.id)}">退回重審</button>`:x.st==='paid'&&x.who==='0'?(can('audit')?`<button data-ask="no" data-id="${esc(x.id)}">退回</button>`:''):x.st==='paid'&&can('cash')?`<button data-go="unpaid" data-id="${esc(x.id)}">改回還沒${x.kind==='in'?'收到':'付'}</button>`:'');
 return `<article class="bi">${top(x)}${x.dup?`<p class="bwhy">可能重複：跟 ${md(x.dup.day)} 的「${esc(x.dup.what||'出資')}」金額一樣</p>`:''}${x.why?`<p class="bwhy">退回原因：${esc(x.why)}</p>`:''}${b.length?`<div class="row seg">${b.join('')}</div>`:''}<details data-h="${esc(x.id)}"><summary>誰做了什麼</summary>${hist(x.hist)}${more}</details></article>`}
const top=x=>`<div class="bt">${x.pic?`<button class="bpic" data-pic="${DEMO.pic(x.id)}"><img src="${DEMO.pic(x.id)}" alt="看收據" loading="lazy"></button>`:''}<div><b>${esc(name(x))}</b><small>${md(x.day)}　${x.kind==='cost'?CAT[x.cat]:KIND[x.kind]}　${x.kind==='in'?'':x.who==='0'?'從抽屜付　':x.who?esc(person(x.who))+' 先墊　':'店裡的錢　'}${esc(x.by)} 記${x.pic||x.kind==='in'||x.st==='post'?'':'　沒有收據'}</small><span class="bs ${x.st}">${esc(state(x))}</span></div><strong>${nf(x.amt)}</strong></div>`;
const hist=h=>`<ul>${h.map(y=>`<li><span>${esc(y.a)}</span><span class="mut">${esc(y.u)}　${md(ymd(y.t))} ${hm(y.t)}</span></li>`).join('')}</ul>`;
const group=(t,l,mine)=>l.length?`<section><h3>${t}（${l.length}）${mine?'<em>輪到你</em>':''}</h3>${l.map(card).join('')}</section>`:'';
function todo(){const s=Object.entries(d.settle),by=st=>d.items.filter(x=>x.st===st),go=(m,t)=>`<div class="bi bgo"><span>${ym(m)}</span><span class="mut">${t}</span><button data-month="${m}">去看</button></div>`;
 const w=s.filter(([,x])=>x.st==='wait'),p=s.filter(([,x])=>x.st==='done'&&x.share.some(h=>h.v&&!h.paid));
 const rd=Object.entries(d.ready||{});
 const g=[[can('book')&&rd.length,can('book')&&rd.length?`<section><h3>可以結算了</h3>${rd.map(([m,w])=>go(m,w?`<span class="bwhy">被退回：${esc(w)}</span>`:'還沒送出')).join('')}</section>`:''],[can('audit'),group('等審核',by('new'),can('audit')&&d.duty.audit)],[can(sender()),w.length?`<section><h3>${d.both?'月底核對':'結算等確認'}（${w.length}）${d.both&&d.duty.cash&&can('cash')?'<em>輪到你</em>':''}</h3>${w.map(([m])=>go(m,d.both?`等${esc(who('cash')||'管錢的人')}拿銀行明細核對`:'等審核的人確認')).join('')}</section>`:''],[can('audit'),group('缺收據照片',d.items.filter(x=>d.bare.includes(x.id)),can('book')&&d.duty.book)],[can('audit'),group('從抽屜先付的，事後看',by('post').filter(x=>x.pic),can('audit')&&d.duty.audit).replace('</h3>',can('audit')&&by('post').filter(x=>x.pic).length>1?'</h3><button data-allseen>這些都看過了</button>':'</h3>')],[can('book'),can('book')&&d.due.length?`<section><h3>固定支出到期（${d.due.length}）</h3>${d.due.map(x=>`<div class="bi bgo"><span><b>${esc(x.what)}</b>　${md(x.day)}　${nf(x.amt)} 元</span><span></span>${can('book')?`<button data-due="${esc(x.id)}">${dueAgain===x.id?'不是同一筆，送出':'照這樣送出'}</button><button data-dueedit="${esc(x.id)}">改金額</button><button data-skip="${esc(x.id)}">${dueAgain===x.id?'記過了，跳過':'這個月沒有'}</button>`:''}</div>`).join('')}</section>`:''],[can('cash')&&!!d.duty.cash,can('cash')?drawer():''],[0,d.drift.length?`<section><h3>關店現金有差</h3>${d.drift.map(x=>`<div class="bl"><a href="#close" data-cday="${x.day}">${md(x.day)}</a><span>${x.gap==null?'沒有點現金':(x.gap>0?'多 ':'少 ')+nf(Math.abs(x.gap))+' 元'}</span></div>`).join('')}<p class="mut">短少的話，先看看有沒有拿現金買東西忘了記。補記時日期填那一天，差額會自己消失。按日期可以補點或改。</p></section>`:''],[can('cash'),group('等付款或收款',by('ok'),can('cash')&&d.duty.cash)],[can('cash'),p.length?`<section><h3>分潤還沒結清（${p.length}）</h3>${p.map(([m,x])=>go(m,x.share.filter(h=>h.v&&!h.paid).map(h=>esc(h.n)).join('、'))).join('')}</section>`:''],[can('book'),group('被退回，要修改',by('no'),can('book')&&d.duty.book)]].filter(x=>x[1]).sort((a,b)=>b[0]-a[0]);
 return g.length?g.map(x=>x[1]).join(''):'<div class="empty">沒有要處理的帳。</div>'}
function drawer(){const w=d.drawer,e=(w.float||0)+w.cash-w.out,x=w.count==null?'還沒點':w.count===e?'剛好':(w.count>e?'多 ':'少 ')+nf(Math.abs(w.count-e))+' 元';if(!w.cash&&!w.out&&w.count==null)return'';
 return `<section><h3>今天的現金</h3><div class="bl"><span>抽屜應該要有</span><span>${nf(e)} 元</span></div><div class="bl"><span>實際點到</span><span>${w.count==null?x:nf(w.count)+' 元，'+x}</span></div>${w.take?`<div class="bl"><span>${esc(w.taker)}${w.taker==='先放保險箱'?'':' 收走'}</span><span>${nf(w.take)} 元</span></div>`:''}<a href="#close">去關店點鈔</a></section>`}
const row=x=>x.st==='paid'?`<details class="paid1" data-h="p-${esc(x.id)}"><summary><span>${md(x.day)}　${esc(name(x))}</span><b>${nf(x.amt)}</b></summary>${card(x)}</details>`:card(x);
function list(){const l=d.items.filter(x=>x.kind==='cost'&&x.day.startsWith(month())),ok=l.filter(x=>'post ok paid'.includes(x.st)),s=a=>a.reduce((t,x)=>t+x.amt,0),by=COST.map(([k,n])=>[n,s(ok.filter(x=>x.cat===k))]).filter(x=>x[1]);
 return `<section><h3>${ym(month())}支出</h3><div class="pp"><span>核可的合計</span><b>${nf(s(ok))} 元</b></div>${by.map(([n,v])=>`<div class="bl"><span>${n}</span><span>${nf(v)}</span></div>`).join('')}${l.length>ok.length?`<p class="mut">另外有 ${l.length-ok.length} 筆還沒核可，先不算進去。</p>`:''}</section>${l.length?`<section><h3>明細（${l.length}）</h3>${l.map(row).join('')}</section>`:'<div class="empty">這個月還沒有記支出。</div>'}${d.fixed.length?`<section><h3>每月固定支出</h3>${d.fixed.map(x=>`<div class="bi bgo"><span><b>${esc(x.what)}</b>　每月 ${x.day} 日</span><span>${nf(x.amt)} 元</span>${can('book')?`<button data-unfix="${esc(x.id)}">${ask==='unfix'+x.id?'確定停用':'停用'}</button>`:''}</div>`).join('')}</section>`:''}${d.takes?.length?`<section><h3>從抽屜收走的現金</h3><div class="pp"><span>這個月合計</span><b>${nf(d.takes.reduce((t,x)=>t+x.v,0))} 元</b></div>${d.takes.map(x=>`<div class="bl"><a href="#close" data-cday="${x.day}">${md(x.day)}</a><span>${esc(x.n)}　${nf(x.v)} 元</span></div>`).join('')}<p class="mut">這是店裡賣東西收到的現金，不是支出，不會影響分紅。</p></section>`:''}`}
function settle(){const m=month(),s=d.settle[m],c=s||d.calc,over=m<ymd().slice(0,7),miss=c.cost.filter(x=>!x.src).map(x=>CAT[x.k]),hand=c.cost.filter(x=>x.src==='hand').map(x=>CAT[x.k]),pend=d.items.filter(x=>x.kind==='cost'&&x.day.startsWith(m)&&'new post no'.includes(x.st)).length,bare=s?0:d.items.filter(x=>x.kind==='cost'&&x.day.startsWith(m)&&'post ok paid'.includes(x.st)&&!x.pic).length;
 const fx=s?[]:d.due.filter(x=>x.day.startsWith(m)),r=c.rule,hs=c.share.reduce((t,h)=>t+(h.h||0),0),pool=c.net-c.keep,sp=p=>p===50?`${esc(c.share[0].n)}、${esc(c.share[1].n)}各半`:`${esc(c.share[0].n)}分 ${+p.toFixed(1)}%、${esc(c.share[1].n)}分 ${+(100-p).toFixed(1)}%`;
 const rows=c.cost.filter(x=>x.src).map(x=>`<div class="bl"><span>${CAT[x.k]}${x.src==='hand'?'（報表手填）':''}</span><span>−${nf(x.v)}</span></div>`).join('');
 const tail=!s?(over?(can('book')?`${ask==='send'+m?`<p class="bwhy">${miss.join('、')}真的沒有支出嗎？沒記的會當 0 元，大家會多分到錢。</p>`:''}<button class="go" data-send ${pend||bare?'disabled':''}>${ask==='send'+m?'真的沒有，送出結算':'送出結算'}</button><p class="mut">送出後這個月的訂單和支出就鎖住，等${d.both?`${esc(who('cash')||'管錢的人')}拿銀行明細核對`:'審核的人確認'}。</p>`:`<p class="mut">等${esc(who('book'))}送出結算。</p>`):'<p class="mut">這個月還沒過完，先看大概。下個月才能送出結算。</p>')
  :s.st==='wait'?(can(sender())&&!(d.both&&s.by===me().name)?(ask===m?why(m,'back','退回原因'):d.both?check():`<div class="row seg"><button class="go" data-set="ok">確認結算</button><button data-ask="back" data-id="${m}">退回</button></div>`):ask===m?why(m,'back','退回原因'):`<p class="mut">等${esc(who(sender())||(d.both?'管錢的人':''))}${d.both?'拿銀行明細核對。':'確認。'}</p>${d.both&&can('audit')?`<button data-ask="back" data-id="${m}">我要改，先退回</button>`:''}`)
  :(can('audit')&&!s.share.some(h=>h.paid)?(ask===m?why(m,'back','為什麼要重算'):`<button data-ask="back" data-id="${m}">退回重算</button>`):'');
 return `<section><h3>${ym(m)}結算 <span class="bs ${s?.st==='done'?'paid':s?'new':''}">${s?s.st==='done'?'已確認':'等確認':'還沒送出'}</span></h3>
${!s&&d.ready?.[m]?`<p class="bwhy">上次被退回：${esc(d.ready[m])}</p>`:''}${fx.length&&over?`<p class="bwhy">固定支出還沒處理：${fx.map(x=>esc(x.what)).join('、')}。到「要處理」按送出，或按「這個月沒有」。</p>`:''}${d.gap?`<p class="mut">這個月關店點鈔合計${d.gap>0?'多':'少'}了 ${nf(Math.abs(d.gap))} 元，沒有算進淨利。</p>`:''}${d.late?`<p class="bwhy">送出結算後，營業額又${d.late>0?'多':'少'}了 ${nf(Math.abs(d.late))} 元（可能是斷線補傳的訂單）。要算進去的話，請審核的人退回重算。</p>`:''}
<div class="bl"><span>營業額</span><span>${nf(c.rev)}</span></div>${rows}<div class="pp"><span>淨利</span><b>${nf(c.net)} 元</b></div>${c.keep?`<div class="bl"><span>先留在店裡${r?` ${r.res}%`:''}</span><span>−${nf(c.keep)}</span></div>`:''}${pool>0?`<div class="pp"><span>可分紅金額</span><b>${nf(pool)} 元</b></div>`:''}
${miss.length&&!s?`<p class="bwhy">這個月還沒有記：${miss.join('、')}。沒記的先當 0 元。</p>`:''}${hand.length&&!s?`<p class="mut">${hand.join('、')}是在報表手填的總額，沒有逐筆紀錄。</p>`:''}${bare?`<p class="bwhy">還有 ${bare} 筆支出缺收據照片。到「要處理」補齊，才能送出。</p>`:''}${pend?`<p class="bwhy">還有 ${pend} 筆支出沒審核完，處理完才能送出。</p>`:''}${c.share[0].h==null?'':`<h4>這個月顧店時數</h4><p>${c.share.map(h=>`${esc(h.n)} ${h.h} 小時`).join('、')}</p>${s?'':`${d.lost?.length?`<p class="bwhy">找不到叫「${d.lost.map(esc).join('」「')}」的帳號，時數先當 0，也先不扣少顧店的錢。帳號的名字要跟報表「分潤規則」的一樣。</p>`:''}${hs?'':'<p class="bwhy">這個月還沒有人填上班時數，先不扣少顧店的錢。</p>'}<p class="mut">從<a href="#work" data-wmon="${m}" style="color:inherit">上班月曆</a>自動加總。${over?'漏填的，送出結算前都可以補。':''}</p>`}`}</section>
<section><h3>每個人${c.net<0?'要補多少':'拿多少'}</h3>${pool>0&&r?`<p class="mut">${c.share.length>2?`${esc(c.share[2].n)}先照出資分，其餘 ${nf(c.two)} 元，`:''}${c.two>c.half&&r.pe?`${nf(c.half)} 元以內${sp(r.pi??50)}，超過的 ${nf(c.two-c.half)} 元，${sp(r.pa)}。`:!r.pe?`${sp(r.pa)}。`:`沒有超過 ${nf(r.pe)} 元，${sp(r.pi??50)}。`}</p>`:''}${pool>0&&r?c.share.slice(0,2).map((h,i)=>h.lack?`<p class="bwhy">${esc(h.n)}有幾週沒顧滿 ${r.fw} 小時，一共少 ${h.lack} 小時${h.skip?'，生病或受傷，不扣。':`，扣 ${nf(h.fine)} 元給${esc(c.share[1-i].n)}。`}</p>${!s&&can('book')?`<button type="button" data-waive="${i}" data-on="${h.skip?'':1}">${h.skip?'改回照扣':'生病或受傷，不扣'}</button>`:''}`:'').join(''):''}${c.share.map((h,i)=>`<div class="pp"><span>${esc(h.n)}${h.paid?`<small class="mut">　${md(ymd(h.paid))} 結清</small>`:''}</span><b>${nf(Math.abs(h.v))} 元</b>${s?.st==='done'&&h.v&&can('cash')?`<button data-set="${h.paid?'unpaid':'paid'}" data-i="${i}">${h.paid?'改回還沒結清':h.v<0?'收到補款了':'已經給了'}</button>`:''}</div>`).join('')}${tail}</section>${s?`<section><h3>誰做了什麼</h3>${hist(s.hist)}</section>`:''}`}
function check(){const k=d.bank,l=(t,v)=>`<div class="bl"><span>${t}</span><span>${nf(v)} 元</span></div>`;
 return `<div class="bchk"><h4>月底核對：拿出這個月的銀行明細和收據</h4>
<label class="bck"><input type="checkbox" data-chk><span><b>轉出去的錢：</b>每一筆都在帳上，廠商和金額都對</span></label>${l('帳上這個月轉帳付出',k.out)}
<label class="bck"><input type="checkbox" data-chk><span><b>存進來的錢：</b>都有進銀行，沒進的知道在哪裡</span></label>${l('從抽屜收走的現金',k.take)}${l('LINE Pay',k.line)}${l('刷卡',k.card)}${k.in?l('合夥人匯進來的出資',k.in):''}<p class="mut">LINE Pay 和刷卡會扣手續費，也可能下個月才入帳，差一點是正常的。</p>
<label class="bck"><input type="checkbox" data-chk><span><b>收據：</b>抽幾張大筆的看，金額跟帳上一樣</span></label>
<div class="row seg"><button class="go" data-set="ok" id="bchk" disabled>對過了，都一樣</button><button data-ask="back" data-id="${month()}">不一樣，退回</button></div></div>`}
function fund(){const l=d.items.filter(x=>x.kind!=='cost'),s=f=>l.filter(f).reduce((t,x)=>t+x.amt,0),got=s(x=>x.kind==='in'&&x.st==='paid'),cap=s(x=>x.kind==='cap'&&'post ok paid'.includes(x.st));
 return `<section><h3>開店資金</h3>${[...new Set([...crew(),...l.filter(x=>x.kind==='in').map(x=>+x.who)])].map(i=>{const g=s(x=>x.kind==='in'&&x.st==='paid'&&x.who===String(i)),t=d.split['n'+i]?d.split['c'+i]*1e4:0;return `<div class="pp"><span>${esc(person(i))}<small class="mut">　說好出 ${nf(t)}</small></span><b>${nf(g)} 元</b></div>`}).join('')}
<div class="bl"><span>收到的合計</span><span>${nf(got)}</span></div><div class="bl"><span>核可的開店支出</span><span>−${nf(cap)}</span></div><div class="pp"><span>${got<cap?'還不夠':'還剩'}</span><b>${nf(Math.abs(got-cap))} 元</b></div><p class="mut">「說好出」的金額跟報表的分潤規則是同一個數字。開店支出不會算進每月成本。</p></section>${l.length?`<section><h3>明細（${l.length}）</h3>${l.map(card).join('')}</section>`:'<div class="empty">還沒有記出資或開店支出。</div>'}`}
function draw(){if(!d)return;if(document.activeElement!==$('bmon'))$('bmon').value=month();$('badd').hidden=!can('book')&&!form;$('bmon').hidden='todo fund'.includes(tab);
 H('bduty',Object.values(d.duty).length?(d.both?[['book','記帳＋審核'],['cash','管錢＋月底核對']]:Object.entries(D)).map(([k,n])=>`${n}：<b>${esc(who(k)||'還沒指派')}</b>`).join('　'):'還沒指派誰記帳、審核、管錢，所以老闆帳號都能按。<a href="#admin">去指派</a>');
 H('btabs',[['todo','要處理'+(d.todo?` ${d.todo}`:'')],['list','支出'],['settle','結算'],['fund','開店資金']].map(([k,n])=>`<button data-tab="${k}" aria-pressed="${tab===k}">${n}</button>`).join(''));$('bth').textContent=TH[tab];
 if($('bbody').contains(document.activeElement)&&document.activeElement.tagName==='INPUT'&&document.activeElement.type!=='checkbox')return;
 const o=[...$('bbody').querySelectorAll('details[open]')].map(x=>x.dataset.h);H('bbody',{todo,list,settle,fund}[tab]());for(const x of $('bbody').querySelectorAll('details'))if(o.includes(x.dataset.h))x.open=true}

const sf=Object.assign(document.createElement('input'),{type:'file',accept:'image/*',hidden:true,id:'bsnap'});$('book').append(sf);
sf.onchange=async()=>{const f=sf.files[0];if(!f||!snap)return;let img;say('照片上傳中…',1);try{img=await shrink(f,1500)}catch{return say('這張讀不到，換一張')}post('spend',{snap,img:img.split(',')[1]},'收據補好了')};
$('zoom').onclick=()=>$('zoom').close();
$('btabs').onclick=e=>{const b=e.target.closest('button');if(b){tab=b.dataset.tab;ask='';say('');draw()}};
$('bmon').onchange=e=>{if(/^\d{4}-\d\d$/.test(e.target.value)){setMonth(e.target.value);e.target.blur();load().catch(()=>say('連不上網路'))}};
async function seen(){if(busy)return;busy=true;const l=d.items.filter(x=>x.st==='post'&&x.pic);try{for(const x of l)await call('bookmove',{id:x.id,upd:x.upd,to:'seen'});say(`${l.length} 筆都看過了`,1)}catch(x){say(x.status?x.message:'連不上網路，有幾筆還沒存到')}finally{busy=false}await load().catch(()=>{})}
const item=id=>d.items.find(x=>x.id===id);
$('bbody').onclick=e=>{const cd=e.target.closest('[data-cday]');if(cd)return setDay(cd.dataset.cday);const wl=e.target.closest('[data-wmon]');if(wl)return setWork(wl.dataset.wmon);const b=e.target.closest('button');if(!b||b.form||Date.now()-lastGo<500)return;const q=b.dataset;
 if(q.pic){$('zoom').lastChild.src=q.pic;$('zoom').showModal()}
 else if(q.snap){snap=q.snap;sf.value='';sf.click()}
 else if(q.go){const x=item(q.id);if(x)post('bookmove',{id:x.id,upd:x.upd,to:q.go,...(q.way?{way:q.way}:{}),...(q.ago?{ago:1}:{})},{ok:'已核可',seen:'記下了',paid:'已記下',unpaid:'已改回',del:'已刪掉'}[q.go])}
 else if(q.ask){ask=q.id;askTo=q.ask;draw();$('bbody').querySelector('.brej input')?.focus()}
 else if(q.due)post('book',{...d.due.find(x=>x.id===q.due),...(dueAgain===q.due?{again:1}:{})},d.both?'已記下，等付款':'已送出，等審核');
 else if(q.skip)post('fixed',{skip:q.skip},'這個月先跳過');
 else if('allseen' in q)seen();
 else if(q.dueedit)open(null,d.due.find(x=>x.id===q.dueedit));
 else if(q.unfix&&ask!=='unfix'+q.unfix){ask='unfix'+q.unfix;draw()}
 else if(q.unfix)post('fixed',{id:q.unfix},'已停用');
 else if(q.edit)open(item(q.edit));
 else if(q.month){setMonth(q.month);tab='settle';load().catch(()=>say('連不上網路'))}
 else if('send' in q&&ask!=='send'+month()&&!d.due.some(x=>x.day.startsWith(month()))&&d.calc.cost.some(x=>!x.src)){ask='send'+month();draw()}
 else if(q.waive)post('settle',{m:month(),to:'waive',i:+q.waive,on:!!q.on},'已記下');
 else if('send' in q)post('settle',{m:month(),to:'send',net:d.calc.net},'已送出結算');
 else if(q.set)post('settle',{m:month(),to:q.set,...(q.i?{i:+q.i}:{}),...(q.set==='ok'&&d.both?{chk:true}:{})},'已記下')};
$('bbody').addEventListener('change',e=>{if('chk' in e.target.dataset)$('bchk').disabled=!![...$('bbody').querySelectorAll('[data-chk]')].some(x=>!x.checked)});
$('bbody').addEventListener('click',e=>{if(e.target.closest('[data-noask]')){document.activeElement.blur();ask='';draw()}});
$('bbody').onsubmit=e=>{e.preventDefault();const f=e.target,w=f.querySelector('input').value.trim(),x=item(f.dataset.id);document.activeElement.blur();
 if(f.dataset.to==='back')post('settle',{m:f.dataset.id,to:'back',why:w},'已退回，可以重新結算');else if(x)post('bookmove',{id:x.id,upd:x.upd,to:'no',why:w},'已退回')};
return{load,add(){if(d&&can('book')&&!form)open()}}}
