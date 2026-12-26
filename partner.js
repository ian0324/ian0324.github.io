{
const G=[
['每月營業額','左右拉，看生意好壞時每個人拿多少。',[['rev','營業額',0,600000,5000,'元',150000]]],
['每天要做多少生意','只用來換算每天要賣多少，不影響分紅。',[['od','每月營業天數',1,31,1,'天',30],['oh','每天營業幾小時',1,16,.5,'小時',8],['tk','每位客人平均消費',10,500,5,'元',100]]],
['誰出多少錢','不出錢就拉到 0。',[
['sB','{B} 出資',0,200,5,'萬',35],['sC','{C} 出資',0,200,5,'萬',35],['sI','{I} 出資',0,200,5,'萬',35]]],
['顧店的人','照顧店天數分勞務股。{C} 只出錢，沒有勞務股。',[
['dI','{I} 每週顧店',0,7,.5,'天',5],
['dB','{B} 每週顧店',0,7,.5,'天',5],['hr','每天顧幾小時',1,14,.5,'小時',8]]],
['分紅規則','分紅先切一塊給出力的人，剩下照出資分。',[['pv','每點多少錢',0,1000,5,'元',100],['pf','出力的先分（勞務股）',0,100,1,'%',70],
['t1','第一級：營業額超過',0,600000,1000,'元',100000],['p1','第一級勞務股',0,100,1,'%',20],
['t2','第二級：營業額超過',0,600000,1000,'元',150000],['p2','第二級勞務股',0,100,1,'%',40],
['t3','第三級：營業額超過',0,600000,1000,'元',200000],['p3','第三級勞務股',0,100,1,'%',60],
['p0','還沒到第一級的勞務股',0,100,1,'%',0],['adv','每月保底預支',0,60000,1000,'元',0]]],
['每月成本','',[
['rent','店租',0,150000,1000,'元',20000],['cogs','進貨成本',0,80,1,'%',35],['waste','甜點損耗（占進貨）',0,50,1,'%',10],
['util','水電瓦斯網路',0,60000,500,'元',12000],['misc','雜支',0,100000,1000,'元',20000,'耗材、刷卡手續費、行銷、維修、勞健保'],
['pos','收銀系統月費',0,8000,50,'元',2000,'免費到約 2,500 元都有；平板、出單機算在生財設備'],['hw','小幫手時薪',0,400,5,'元',205],['hh','小幫手每週時數',0,80,1,'小時',16],['tax','稅（占營業額）',0,10,.5,'%',3],['res','預備金（占淨利）',0,50,1,'%',15]]],
['開店資金','店一開始要準備的錢。',[
['eq','生財設備',0,200,1,'萬',45,'冰箱、爐具、桌椅、收銀平板、出單機、錢箱等'],['dep','押金',0,6,1,'個月',2],['stock','首批進貨',0,60,1,'萬',10],
['open','招牌、開幕、登記',0,60,1,'萬',5],['work','週轉金',0,200,1,'萬',30]]],
// 以下是進階區。預設值都不影響結果，要打開或填數字才會算進去
['出資找補','約定出多少，照上面「誰出多少錢」。這裡填實際付了多少，看誰要補給誰。',[
['yI','{I} 已經付',0,200,1,'萬',35],['yB','{B} 已經付',0,200,1,'萬',35],['yC','{C} 已經付',0,200,1,'萬',35]]],
['留稅和三個階段','先留稅，再留預備金和再投資，最後才分。',[
['itx','每月留稅（占淨利）',0,40,1,'%',0],
['rm','預備金存到幾個月開銷',0,12,1,'個月',3],['r1','第 1 階段留預備金',0,50,1,'%',20],
['v2','第 2 階段留再投資',0,50,1,'%',10],['v3','第 3 階段留再投資',0,50,1,'%',20],
['pf2','回本後，出力的先分',0,100,1,'%',70]]],
['代墊、飲料帳、活動獎金','分完錢之後，再加減每個人自己的部分。',[
['aI','{I} 代墊',0,50000,100,'元',0],['uI','{I} 飲料帳',0,10000,10,'元',0],
['aB','{B} 代墊',0,50000,100,'元',0],['uB','{B} 飲料帳',0,10000,10,'元',0],
['aC','{C} 代墊',0,50000,100,'元',0],['uC','{C} 飲料帳',0,10000,10,'元',0],
['ev','每月活動收入',0,200000,500,'元',0],['ec','活動直接成本',0,200000,500,'元',0,'材料、外請講師等'],['eb','帶來的人拿獎金',0,50,1,'%',10]]]];
// 其他業務：最多 9 項，名字、點數、誰負責都能改。名字是空的就是沒有這一項
const ADV=7,N=[1,2,3,4,5,6,7,8,9],WHO=['','I','B','C'],SEL=['ew'],JOB=[['進貨',20,1],['記帳',20,2],['行銷、回訊息',20,2],['設備維修',10,1]];
const F=G.flatMap(g=>g[2]),D={v:8,pm:1,flat:1,B:'B',C:'C',I:'我',pay:0,stg:0,pts:1,ew:0};
for(const i of N)[D['n'+i],D['q'+i],D['w'+i]]=JOB[i-1]||['',10,0];F.forEach(f=>D[f[0]]=f[6]);
const $=i=>document.getElementById(i),KEY='partner-calc-v1';
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const nf=n=>Math.round(n).toLocaleString('en-US').replace(/^-0$/,'0'),yen=n=>nf(n)+' 元';
const sg=n=>(n<0?'−':'＋')+nf(Math.abs(n));
const wan=n=>(+n.toFixed(1)).toLocaleString('en-US')+' 萬',pc=n=>+(n*100).toFixed(1)+'%';
const div=(a,b)=>b?a/b:0;
let S={...D},H=[],last='';
const clean=o=>{const r={...D};
 // 舊版存檔：沒動過的舊預設值換成新預設
 if(o&&!(o.v>=2)){o={...o,v:2};if(o.pf===50)o.pf=70;if(o.rev===300000)o.rev=150000}
 if(o&&!(o.v>=3)){o={...o,v:3};if(o.help>=0&&o.help!==15000)o.hh=Math.round(o.help/205/52*12)}
 if(o&&!(o.v>=5)){o={...o,v:5};if(o.tax===5)o.tax=3}
 if(o&&!(o.v>=6)){o={...o,v:6};if(o.rent===30000)o.rent=20000}
 if(o&&!(o.v>=7)){o={...o,v:7,pts:1};['q','b','m','x'].forEach((k,i)=>{if(o['g'+k]>=0)o['q'+(i+1)]=o['g'+k];if(o['w'+k]>=0)o['w'+(i+1)]=o['w'+k]})}
 // pm：1 每點固定金額（pf、pf2 當上限），0 照比例（flat）或分三級
 if(o&&!(o.v>=8))o={...o,v:8,pm:o.flat===0?0:1};
 for(const k in D){if(/^n\d$/.test(k)&&o?.[k]===''){r[k]='';continue}const v=o?.[k];if(typeof D[k]==='number'?Number.isFinite(v)&&v>=0:typeof v==='string'&&(v.trim()||/^n\d$/.test(k)))r[k]=typeof v==='string'?v.slice(0,8):v}return r};
const nm=t=>t.replace(/\{(\w)\}/g,(m,k)=>S[k]);

function calc(s){
 const help=s.hw*s.hh*52/12;
 // 活動：收入進店裡，獎金算店的成本
 const bonus=WHO[s.ew]?Math.max(0,s.ev-s.ec)*s.eb/100:0,turn=s.rev+s.ev,E=s.ev*(1-s.tax/100)-s.ec-bonus;
 const cost={cogs:s.rev*s.cogs/100,waste:s.rev*s.cogs/100*s.waste/100,rent:s.rent,util:s.util,misc:s.misc,pos:s.pos,help,tax:turn*s.tax/100,act:s.ec+bonus};
 const net=turn-Object.values(cost).reduce((a,b)=>a+b,0);
 // 順序：先留稅，剩下的才留預備金或再投資。有分階段時，不用「預備金」那條拉桿
 const rr=s.stg?(s.stg===1?s.r1:0):s.res,vr=s.stg===2?s.v2:s.stg===3?s.v3:0,pf=s.stg===3?s.pf2:s.pf;
 const keep=net>0?net*s.itx/100:0,prof=net-keep,res=net>0?prof*rr/100:0,ivt=net>0?prof*vr/100:0,pool=prof-res-ivt;
 const cap=s.sB+s.sC+s.sI,m=1-(s.cogs*(1+s.waste/100)+s.tax)/100,fixed=s.rent+s.util+s.misc+s.pos+help;
 const pt={I:s.dI,B:s.dB,C:0};
 if(s.pts){for(const p of 'IB')pt[p]*=s.hr*52/12;for(const i of N)if(s['n'+i]&&WHO[s['w'+i]])pt[WHO[s['w'+i]]]+=s['q'+i]}
 const days=pt.I+pt.B+pt.C;
 // 分段算：每一段營業額多賺的分紅，用那一級的勞務股。級距由小到大排
 const poolAt=v=>Math.max(0,(v*m-fixed+E)*(1-s.itx/100)*(1-(rr+vr)/100)),T=[0,...[s.t1,s.t2,s.t3].sort((a,b)=>a-b)],q=s.pm||s.flat?[pf,pf,pf,pf]:[s.p0,s.p1,s.p2,s.p3];
 const tier=T.map((a,i)=>{const b=T[i+1]??Infinity,v=poolAt(Math.min(s.rev,b))-(i?poolAt(Math.min(s.rev,a)):0);return{a,b,p:q[i],v,lab:days?v*q[i]/100:0}});
 // 每點固定金額：點數 × 每點，最多到上限；沒有可分紅就是 0，不欠發。只算顧店時數時，1 小時 1 點
 const qty=s.pts?days:(s.dI+s.dB)*s.hr*52/12,want=qty*s.pv,top=Math.max(0,pool)*pf/100;
 const L=pool>0?(s.pm?Math.min(want,top):tier.reduce((a,x)=>a+x.lab,0))/pool:0;
 const c={B:div(s.sB,cap),C:div(s.sC,cap),I:div(s.sI,cap)},w={B:div(pt.B,days),C:div(pt.C,days),I:div(pt.I,days)};
 const P={};
 for(const p of ['I','B','C']){
  const share=cap?c[p]*(1-L)+w[p]*L:0;
  const up=pool>0&&cap,dc=up?pool*c[p]*(1-L):pool<0?pool*c[p]:0,dl=up?pool*w[p]*L:0,d=dc+dl;
  // 保底預支：分紅不到保底時，店先墊差額，之後從分紅扣回
  const g=p!=='C'?s.adv*s['d'+p]/5:0,adv=Math.max(0,g-Math.max(0,d));
  const bon=WHO[s.ew]===p?bonus:0,adj=s['a'+p]-s['u'+p]+bon;
  P[p]={share,cap:c[p],d,dc,dl,adv,bon,adj,t:d+adv+adj,inv:s['s'+p]*1e4};
 }
 const need=(s.eq+s.stock+s.open+s.work)*1e4+s.dep*s.rent;
 const adv=P.I.adv+P.B.adv,capPool=pool>0?pool*(1-L):0;
 return{tier,qty,want,top,unit:cap&&pool>0?div(Math.min(want,top),qty):0,adv,drain:adv-Math.min(net,res+ivt),cost,net,keep,res,ivt,pf,pt,w,turn,fixed,pool,cap:cap*1e4,P,even:m>0?Math.max(0,fixed-E)/m:Infinity,need,back:capPool>0?need/capPool:Infinity,capPool};
}
// 三個階段各分多少、大約多久。預備金從 0 開始存；回本＝累計的出資分紅追上開店資金
function phases(s){
 const R=[1,2,3].map(i=>calc({...s,stg:i})),[a,b]=R,goal=s.rm*a.fixed,need=a.need;
 const m1=goal?(a.res>0?goal/a.res:Infinity):0,got=a.capPool>0&&m1?m1*a.capPool:0;
 const early=got>=need,m2=early?0:b.capPool>0?(need-got)/b.capPool:Infinity;
 return{R,goal,m1,m2,back:early?(need?need/a.capPool:0):m1+m2};
}
// 出資找補：少付的人先補給多付的人，剩下的差額才跟店算
function settle(s){
 const x=['I','B','C'].map(p=>({p,v:Math.round((s['y'+p]-s['s'+p])*1e4)})),out=[];
 for(const a of x)for(const b of x)if(a.v<0&&b.v>0){const v=Math.min(-a.v,b.v);a.v+=v;b.v-=v;out.push([a.p,b.p,v])}
 for(const a of x)if(a.v)out.push(a.v<0?[a.p,'',-a.v]:['',a.p,a.v]);
 return out;
}
// 一般咖啡廳各項占營業額的粗略範圍（%），只供對照
const RG=[['進貨（含損耗）',['cogs','waste'],25,35],['小幫手',['help'],25,30],['店租',['rent'],10,15],['水電瓦斯網路',['util'],5,8],['雜支和收銀系統',['misc','pos'],5,10]];
const ratio=(r,s)=>{const f=v=>+(v/r.turn*100).toFixed(1),row=(l,v,a,b,net)=>{const p=f(v);return{l,v,p,a,b,w:p>b?(net?'高於一般':'偏高'):p<a?(net?'偏低':'低於一般'):'在範圍內',bad:net?p<a:p>b}};
 return[...RG.map(([l,k,a,b])=>row(l,k.reduce((x,i)=>x+r.cost[i],0),a,b)),{l:'稅',v:r.cost.tax,p:f(r.cost.tax)},row('淨利',r.net,10,20,1)]};
const months=n=>!Number.isFinite(n)?'無法回本':n>600?'超過 50 年':Math.ceil(n)+' 個月';

// 營業額一直開著，其他設定收起來，標題旁邊直接寫現在的數字
$('ctl').innerHTML=G.map((g,i)=>`${i?`<details class="gp"><summary><b>${g[0]}</b><span id="gs${i}"></span></summary>`:`<fieldset><legend>${g[0]}</legend>`}<p data-t="${g[1]}"></p><div class="g">${g[2].map(([id,l,a,b,st,u,,h])=>`<div class="s"><label for="${id}" data-t="${l}"></label><span><input type="number" inputmode="decimal" id="${id}-n" min="0" step="any">${u}</span><input type="range" id="${id}" min="${a}" max="${b}" step="${st}"><small id="${id}-h">${h||''}</small></div>`).join('')}</div>${i?'</details>':'</fieldset>'}`).join('');
$('ctl').firstElementChild.after($('quick'));
$('gs'+ADV).closest('details').insertAdjacentHTML('beforebegin','<div id="adv0"><h2>進階規則</h2><p>沒有打開的，不會影響上面的結果。</p><div class="row"><button type="button" id="sug">套用建議組合</button></div><p>建議組合：留稅 20%、從第 1 階段開始、出力的先分 50%（回本後 70%）；選「每點固定金額」時，這兩個是上限。只是起點，要三個人談過。</p></div>');
const btns=(id,l,b)=>$(id).closest('.g').insertAdjacentHTML('beforebegin',`<div class="row" role="group" aria-label="${l}" style="margin-top:10px">${b.map(([k,x])=>`<button type="button" id="${k}">${x}</button>`).join('')}</div>`);
btns('yI','出資狀況',[['pay0','都照約定付'],['pay1','有人多付或少付']]);
btns('itx','目前階段',[['stg0','不分階段'],['stg1','1 預備金沒滿'],['stg2','2 滿了，沒回本'],['stg3','3 回本後']]);
const sel=(id,k,l)=>$(id+'-h').insertAdjacentHTML('afterend',`<div class="wh"><label for="${k}">${l}</label><select id="${k}">${WHO.map((_,i)=>`<option value="${i}"></option>`).join('')}</select></div>`);
// 其他業務的清單先做好 9 列，沒用到的藏起來
$('jobs').innerHTML=N.map(i=>`<div class="job" id="j${i}"><input id="n${i}" maxlength="8" aria-label="業務名稱" placeholder="業務名稱"><span><input type="number" inputmode="decimal" id="q${i}" min="0" max="999" aria-label="點數"> 點</span><select id="w${i}" aria-label="誰負責">${WHO.map((_,k)=>`<option value="${k}"></option>`).join('')}</select><button type="button" id="x${i}" aria-label="刪除這一項">×</button></div>`).join('');
sel('eb','ew','誰帶來的');
// 窄螢幕：每人拿多少緊跟在營業額下面，不用滑到最底
const nar=matchMedia('(max-width:860px)'),place=()=>nar.matches?$('quick').after($('who')):$('detail').prepend($('who'));nar.addEventListener('change',place);place();
$('pf').closest('.g').insertAdjacentHTML('beforebegin','<div class="row" role="group" aria-label="分紅方式" style="margin-top:10px"><button type="button" id="mpt">每點固定金額</button><button type="button" id="mflat">固定比例</button><button type="button" id="mtier">分三級</button></div>');
$('names').innerHTML=[['I','找來經營的'],['B','想開店、會顧店'],['C','只出錢']].map(([k,l])=>`<label>${l}<input id="nm${k}" maxlength="8"></label>`).join('');

function draw(){
 const r=calc(S),fl=S.pm||S.flat,hit=r.want>r.top,u1=v=>+v.toFixed(1),ph=S.stg?phases(S):null,n=k=>esc(S[k]);
 document.querySelectorAll('[data-t]').forEach(e=>e.textContent=nm(e.dataset.t));
 if(ph)r.back=ph.back;
 for(const f of F){const id=f[0],e=$(id),q=$(id+'-n');e.value=S[id];e.style.setProperty('--v',Math.min(100,(S[id]-f[2])/(f[3]-f[2])*100)+'%');
  e.setAttribute('aria-valuetext',S[id]+' '+f[5]);if(document.activeElement!==q)q.value=+S[id].toFixed(2)}
 for(const k of 'BCI')if(document.activeElement!==$('nm'+k))$('nm'+k).value=S[k];
 $('undo').disabled=!H.length;
 const h=(id,t)=>$(id+'-h').textContent=t,sh=(p,x)=>pc(x/100*r.w[p]),by=S.pts?'照積點分':'照天數分',each=x=>['I','B','C'].filter(p=>p!=='C'||r.w.C).map(p=>`${S[p]} ${sh(p,x)}`).join('、');
 for(const p of 'BCI')h('s'+p,r.cap?`占店的出資 ${pc(r.P[p].cap)}`:'');
 h('rev',S.rev>r.even?`比不虧的營業額多 ${yen(S.rev-r.even)}`:Number.isFinite(r.even)?`離不虧還差 ${yen(r.even-S.rev)}`:'');h('hh',`每月約 ${yen(r.cost.help)}`);h('hw',S.hh&&S.hw<205?'低於 2027 年最低時薪 205 元':'2027 年最低時薪是 205 元');h('cogs',`約 ${yen(r.cost.cogs)}`);h('waste',`賣不完、壞掉的甜點，約 ${yen(r.cost.waste)}。10% 是假設`);h('tax',`約 ${yen(r.cost.tax)}`);h('res',`每月留 ${yen(r.res)} 在店裡`);h('dep',`約 ${yen(S.dep*S.rent)}`);
 $('mpt').setAttribute('aria-pressed',!!S.pm);$('mflat').setAttribute('aria-pressed',!S.pm&&!!S.flat);$('mtier').setAttribute('aria-pressed',!fl);
 for(const i of ['t1','t2','t3','p0','p1','p2','p3'])$(i).closest('.s').hidden=!!fl;
 $('pf').closest('.s').hidden=!fl;$('pv').closest('.s').hidden=!S.pm;$('tiers').closest('section').hidden=!!fl;
 h('pv',r.pool>0?`${nf(r.qty)} 點，一共 ${yen(r.want)}${hit?`，超過上限，每點實際 ${u1(r.unit)} 元`:''}`:'這個月沒有可分紅，所以是 0');
 h('pf',S.pm?`${r.pf===S.pf&&S.stg!==3?`最多 ${yen(r.top)}，`:''}沒拿完的都照出資分`:`${each(S.pf)}，${by}；剩下 ${pc(1-S.pf/100)} 照出資分`);
 for(const i of [0,1,2,3])h('p'+i,`${each(S['p'+i])}，${by}`);
 for(const i of [1,2,3])h('t'+i,S.rev>S['t'+i]?`已超過 ${yen(S.rev-S['t'+i])}`:S.rev===S['t'+i]?'剛好做到':`還差 ${yen(S['t'+i]-S.rev)}`);
 h('adv',S.adv?`分紅不到這個數，店先墊差額，之後從分紅扣回（做滿 5 天的金額）`:'0 就是沒有保底');
 // 進階區
 const hide=(id,x)=>$(id).closest('.s').hidden=!!x,on=(id,x)=>$(id).setAttribute('aria-pressed',!!x);
 for(const i of [0,1]){on('pay'+i,S.pay===i);on('pts'+i,S.pts===i)}for(const i of [0,1,2,3])on('stg'+i,S.stg===i);
 for(const p of 'BCI')hide('y'+p,!S.pay);
 for(const i of ['rm','r1','v2','v3'])hide(i,!S.stg);hide('pf2',!S.stg||!fl);hide('res',S.stg);
 const lb=(i,x)=>document.querySelector(`label[for=${i}]`).textContent=x;
 if(S.pm){lb('pf',(S.stg?'回本前，':'')+'出力最多拿（上限）');lb('pf2','回本後，出力最多拿（上限）')}else if(S.stg)lb('pf','回本前，出力的先分');
 document.querySelector('label[for=pv]').closest('details').querySelector('p').textContent=S.pm?'出力的先拿「點數 × 每點多少錢」，不超過上限，剩下照出資分。100 元和 70% 是範例。':S.flat?'出力的先分固定比例，剩下照出資分。每點多少錢不會算進去。':'營業額越高，出力的分越多，剩下照出資分。每點多少錢不會算進去。';
 if(S.pts)document.querySelector('label[for=dI]').closest('.g').previousElementSibling.textContent='照積點分勞務股：顧店 1 小時 1 點，再加上「出力怎麼分」裡負責的業務。';
 for(const k of SEL){[...$(k).options].forEach((o,i)=>o.textContent=i?S[WHO[i]]:k==='ew'?'沒有人領獎金':'不算點數');$(k).value=S[k]}
 const ST=S.pay?settle(S):[],tag3=(p,s)=>{const v=S['y'+p]-S['s'+p];return `約定出 ${wan(S['s'+p])}${v?`，${v>0?'多':'少'}付 ${wan(Math.abs(v))}`:'，剛好'}`};
 for(const p of 'BCI')h('y'+p,tag3(p));
 h('itx',S.itx?`每月先留 ${yen(r.keep)} 繳所得稅，多退少補`:'0 就是不留。成本裡的「稅」是營業稅那種，這裡是賺錢要繳的稅，兩個不重複');
 h('rm',`目標 ${yen(S.rm*r.fixed)}（店租、水電、雜支、收銀、小幫手）`);h('r1','留稅之後，再留這麼多');h('v2','只能花在這間店');h('v3','只能花在這間店');
 h('pf2',S.pm?'第 3 階段用這個上限':`${each(S.pf2)}，${by}`);
 for(const p of 'BCI'){h('a'+p,'先幫店付的錢，店還給你。成本裡要已經有這筆');h('u'+p,'自己喝、請朋友的，從自己的錢扣')}
 h('ev','用店的場地、材料或名字，收入先進店裡');h('eb',S.ev>S.ec?`活動淨利 ${yen(S.ev-S.ec)}，獎金 ${yen((S.ev-S.ec)*S.eb/100)}`:'只介紹客人約 10%，自己規劃又帶活動約 20%。沒有淨利就沒有獎金');
 $('top').innerHTML=['I','B','C'].map(p=>`<div class="big"><span>${n(p)} 每月拿</span><b>${yen(r.P[p].t).replace('-','−')}</b></div>`).join('')+`<div class="net"><span>${r.net<0?'店每月虧損':'店每月淨利'}</span><b>${yen(Math.abs(r.net))}</b></div><div class="net"><span>回本</span><b>${months(r.back)}</b></div>`;
 const gs=['',`每天 ${yen(div(S.rev,S.od))}`,`共 ${wan(r.cap/1e4)}`,`${S.I} ${+S.dI.toFixed(1)} 天、${S.B} ${+S.dB.toFixed(1)} 天`,S.pm?`每點 ${nf(S.pv)} 元，上限 ${r.pf}%`:S.flat?`出力先分 ${r.pf}%`:'分三級',`共 ${yen(Object.values(r.cost).reduce((a,b)=>a+b,0)-r.cost.act)}`,`共 ${wan(r.need/1e4)}`,S.pay?(ST.length?`${ST.length} 筆要補`:'剛好，不用補'):'都照約定付',[S.itx?`留稅 ${S.itx}%`:'',S.stg?`第 ${S.stg} 階段`:''].filter(Boolean).join('、')||'沒有打開',['I','B','C'].filter(p=>Math.abs(r.P[p].adj)>=.5).map(p=>`${S[p]} ${sg(r.P[p].adj)}`).join('、')||(S.ev||S.ec?'有活動':'沒有')];gs.forEach((t,i)=>{if(i)$('gs'+i).textContent=t});$('gsn').textContent=`${S.I}、${S.B}、${S.C}`;
 const W=[];
 if(r.net<0)W.push(`這樣每月虧 ${yen(-r.net)}，沒有分紅。`);
 if(r.adv>=.5)W.push(`分紅不到保底，店每月要先墊 ${yen(r.adv)}，之後要從分紅扣回。`);
 if(r.drain>.5)W.push(`店的現金每月少 ${yen(r.drain)}，${S.work?`${wan(S.work)}週轉金大約撐 ${Math.floor(S.work*1e4/r.drain)} 個月。`:'而且沒有準備週轉金。'}`);
 if(!r.cap)W.push('三個人都沒出資，分紅和虧損沒辦法照比例算。');
 else if(r.cap<r.need)W.push(`出資總共 ${wan(r.cap/1e4)}，開店需要 ${wan(r.need/1e4)}，還差 ${wan((r.need-r.cap)/1e4)}。`);
 for(const p of ['I','B','C'])if(r.net>=0&&r.P[p].t<-.5)W.push(`${S[p]} 這個月的錢不夠扣飲料帳，還要付給店 ${yen(-r.P[p].t)}。`);
 $('warn').hidden=!W.length;$('warnin').innerHTML=W.map(x=>`<p>${esc(x)}</p>`).join('');
 const mx=Math.max(1,...Object.entries(r.P).map(([k,p])=>Math.max(0,p.d)+p.adv+p.bon+S['a'+k]));
 $('people').innerHTML=['I','B','C'].map(p=>{const q=r.P[p],seg=[['出資分紅',Math.max(0,q.dc),'div'],['勞務分紅',q.dl,'lab'],['保底預支',q.adv,'cost'],['活動獎金',q.bon,'focus'],['還代墊',S['a'+p],'mut']].filter(x=>x[1]>=.5);
  const tx=seg.map(x=>`${x[0]} ${nf(x[1])}`);if(q.d<-.5)tx.push(`分攤虧損 −${nf(-q.d)}`);
  if(S['u'+p]>=.5)tx.push(`扣飲料帳 −${nf(S['u'+p])}`);
  const back=q.inv&&S.stg!==3?(q.dc>0?`出資 ${wan(q.inv/1e4)}，${S.stg?'一直照這個階段分，':''}光靠出資分紅 ${months(q.inv/q.dc)}拿回`:`出資 ${wan(q.inv/1e4)}，目前沒有分紅可以回本`):'';
  const H1=p==='C'?0:S['d'+p]*S.hr*52/12,rate=H1?`出力分紅換算時薪約 ${yen(q.dl/H1)}`:'';
  return `<div class="p"><div><h3>${n(p)} <span>${pc(q.share)}</span></h3><b>${yen(q.t)}</b></div><div class="bar">${seg.map(x=>`<i title="${x[0]} ${yen(x[1])}" style="width:${x[1]/mx*100}%;background:var(--${x[2]})"></i>`).join('')}</div><small>${tx.join('＋').replace(/＋(分攤|扣)/g,'，$1')||'沒有收入'}</small>${rate?`<small class="ex">${rate}</small>`:''}${back?`<small class="ex">${back}</small>`:''}</div>`}).join('');
 const RT=r.turn?ratio(r,S):[],work=(S.dI+S.dB)*S.hr*52/12*S.hw,mn=v=>String(v).replace('-','−');
 const td=(l,v,p='',w='',c='')=>`<tr class="${c}"><td>${l}</td><td>${mn(nf(v))}</td><td>${p===''?'':mn(p)+'%'}</td><td>${w}</td></tr>`,rg=x=>x.b?`<span${x.bad?' class="bad"':''}>${x.w}</span><small>一般 ${x.a}～${x.b}%</small>`:'';
 const mid=RT.slice(0,-1),win=RT.at(-1),of=v=>r.turn?+(v/r.turn*100).toFixed(1):'';
 $('rt').innerHTML=td(S.ev?'營業額＋活動':'營業額',r.turn,of(r.turn),'','tot')+(RT.length?mid.map(x=>td(x.l,-x.v,x.p,rg(x))).join(''):RG.map(([l,k])=>td(l,-k.reduce((a,j)=>a+r.cost[j],0))).join(''))+(r.cost.act?td('活動成本和獎金',-r.cost.act,of(r.cost.act)):'')
  +td(r.net<0?'每月虧損':'淨利',r.net,win?win.p:'',win?rg(win):'','on')
  +(r.net>0?[['留稅',r.keep],['留預備金',r.res],['留再投資',r.ivt]].filter(([l,v])=>v||l==='留預備金'&&!S.stg).map(([l,v])=>td(l,-v,of(v))).join('')+td('可分紅',r.pool,of(r.pool),'','on'):'');
 $('rtn').innerHTML=(Number.isFinite(r.even)?`每月營業額要做到 <b>${yen(r.even)}</b> 才不會虧`:'進貨、損耗和稅已經超過營業額，賣越多虧越多')+(S.rent?`，做到 <b>${yen(S.rent/.15)}</b> 店租才會在 15% 以內。`:'。')+(work&&r.turn?`<br>${n('I')}和${n('B')}顧店沒有算薪水。照時薪 ${nf(S.hw)} 元算，兩人每月 ${yen(work)}，淨利會${r.net-work<0?'變成虧':'剩'} <b>${yen(Math.abs(r.net-work))}</b>。`:'');
 const dy=div(S.rev,S.od),hy=div(dy,S.oh);h('tk',S.rev?`每天要做 ${yen(dy)}，每小時 ${yen(hy)}，大約 ${+div(hy,S.tk).toFixed(1)} 位客人`:'');
 $('tiers').innerHTML=r.tier.filter(x=>x.b>x.a).map(x=>`<tr class="${S.rev>x.a&&S.rev<=x.b?'on':''}"><td>${x.b===Infinity?`超過 ${wan(x.a/1e4)}`:x.a?`${+(x.a/1e4).toFixed(1)}～${wan(x.b/1e4)}`:`${wan(x.b/1e4)}以下`}</td><td>${nf(x.v)}</td><td>${nf(x.lab)}（${x.p}%）</td><td>${nf(x.v-x.lab)}</td></tr>`).join('');
 // 出力怎麼分：時數、其他業務、點數、換成多少錢
 const PP=['I','B','C'],lab=PP.reduce((a,p)=>a+r.P[p].dl,0),tot=PP.reduce((a,p)=>a+r.pt[p],0),hrs=p=>p==='C'?0:S['d'+p]*S.hr*52/12;
 $('shn').innerHTML=`${S.pts?'顧店 1 小時 1 點，再加負責的業務。':'只看顧店，其他業務不算。'}`+(S.pm?`現在用<b>每點固定金額</b>：${nf(r.qty)} 點 × ${nf(S.pv)} 元＝${nf(r.want)} 元，`+(r.pool>0?hit?`超過上限 ${nf(r.top)} 元（可分紅的 ${r.pf}%），所以<b>每點實際 ${u1(r.unit)} 元</b>。`:`沒有超過上限 ${nf(r.top)} 元（可分紅的 ${r.pf}%），全額發。`:'但這個月沒有可分紅，所以是 0，也不會欠到下個月。'):`現在用<b>${S.flat?'固定比例':'分三級'}</b>：出力的人一共先分 ${nf(lab)} 元${S.flat?`（可分紅的 ${r.pf}%）`:''}。`)+'要換算法，到「分紅規則」改。';
 PP.forEach(p=>$('hn'+p).textContent=S[p]);
 for(const p of 'IB'){const e=$('hr'+p);if(document.activeElement!==e)e.value=Math.round(hrs(p)*10)/10}
 for(const p of PP){$('jp'+p).textContent=nf(r.pt[p]-hrs(p));$('tp'+p).textContent=nf(r.pt[p]);$('sp'+p).textContent=pc(r.w[p]);$('mp'+p).textContent=nf(r.P[p].dl)}
 for(const e of document.querySelectorAll('.pto'))e.hidden=!S.pts;
 for(const i of N){$('j'+i).hidden=!S['n'+i];const a=$('n'+i),q=$('q'+i),w=$('w'+i);if(document.activeElement!==a)a.value=S['n'+i].trim();if(document.activeElement!==q)q.value=S['q'+i];[...w.options].forEach((o,k)=>o.textContent=k?S[WHO[k]]:'還沒定');w.value=S['w'+i]}
 $('addj').hidden=N.every(i=>S['n'+i]);$('shw').textContent=tot?'':'還沒有人有點數，所以全部照出資分。';
 const V=[...new Set([...(fl?[100000,150000,200000]:[S.t1,S.t2,S.t3]),300000,S.rev])].filter(v=>v>0).sort((a,b)=>a-b);
 $('cmph').innerHTML='<th>每月營業額</th>'+['I','B','C'].map(p=>`<th>${n(p)}</th>`).join('');
 $('cmp').innerHTML=V.map(v=>{const x=calc({...S,rev:v});return `<tr class="${v===S.rev?'on':''}"><td>${nf(v)}</td>${['I','B','C'].map(p=>`<td>${nf(x.P[p].t).replace('-','−')}</td>`).join('')}</tr>`}).join('');
 $('stage').hidden=!ph;if(ph){
  $('sgh').innerHTML='<th>階段</th><th>店留下</th>'+['I','B','C'].map(p=>`<th>${n(p)}</th>`).join('')+'<th>大約多久</th>';
  $('sgb').innerHTML=ph.R.map((x,i)=>`<tr class="${S.stg===i+1?'on':''}"><td>${['1 存預備金','2 等回本','3 回本後'][i]}</td><td>${nf(x.res+x.ivt)}</td>${['I','B','C'].map(p=>`<td>${nf(x.P[p].t).replace('-','−')}</td>`).join('')}<td>${i===2?'之後一直':(i?ph.m2:ph.m1)?Number.isFinite(i?ph.m2:ph.m1)?months(i?ph.m2:ph.m1):'到不了':'直接跳過'}</td></tr>`).join('');
  $('sgn').textContent=`預備金目標 ${yen(ph.goal)}，從 0 開始存，用掉就回到第 1 階段補滿。時間是假設每個月生意都一樣。`}
 $('fix').hidden=!S.pay;$('fixb').innerHTML=ST.map(([a,b,v])=>`<div class="f sum"><span style="grid-column:1/3">${a?n(a):'店'} ${a&&b?'付給':a?'補給':'多收了'} ${b?n(b):'店'}${a?'':' 的錢'}</span><em>${wan(v/1e4)}</em></div>`).join('')||'<p>三個人付的跟約定一樣，不用找補。</p>';
 $('fixn').textContent='公司登記前，由少付的人直接付給多付的人。登記後，不能從公司把出資拿回來。'+(ST.some(x=>!x[0])?'店多收的部分，要先談好是加碼出資，還是借給店。':'');
 last=`開店合夥分潤試算（不領薪水，${S.pm?`每點 ${nf(S.pv)} 元，上限 ${r.pf}%${hit&&r.pool>0?`，實際每點 ${u1(r.unit)} 元`:''}`:S.flat?`出力先分 ${r.pf}%`:'分三級'}${S.pts?'，照積點':''}${S.stg?`，第 ${S.stg} 階段`:''}）\n每月營業額 ${yen(S.rev)}，淨利 ${yen(r.net)}，可分紅 ${yen(Math.max(0,r.pool))}${r.keep>=.5?`，留稅 ${yen(r.keep)}`:''}${r.ivt>=.5?`，留再投資 ${yen(r.ivt)}`:''}\n`+['I','B','C'].map(p=>{const q=r.P[p];return `${S[p]}：每月 ${yen(q.t)}（${q.d<0?`分攤虧損 ${nf(-q.d)}`:`出資分紅 ${nf(q.dc)}、勞務分紅 ${nf(q.dl)}`}${q.adv>=.5?`、保底預支 ${nf(q.adv)}`:''}${q.bon>=.5?`、活動獎金 ${nf(q.bon)}`:''}${S['a'+p]>=.5?`、還代墊 ${nf(S['a'+p])}`:''}${S['u'+p]>=.5?`、扣飲料帳 ${nf(S['u'+p])}`:''}）`}).join('\n')+`\n占營業額：${RT.map(x=>`${x.l} ${mn(x.p)}%${x.bad?`（${x.w}）`:''}`).join('、')}\n開店資金需要 ${wan(r.need/1e4)}，出資 ${wan(r.cap/1e4)}，回本 ${months(r.back)}\n損益平衡：每月營業額 ${Number.isFinite(r.even)?yen(r.even):'算不出來'}`+(ST.length?`\n出資找補：${ST.map(([a,b,v])=>a?`${S[a]} ${b?`付給 ${S[b]}`:'補給店'} ${wan(v/1e4)}`:`店多收 ${S[b]} ${wan(v/1e4)}`).join('、')}`:'');
}
let tag='';
// 共用存檔：頁面上有「儲存」按鈕才啟用（公開模板沒有）。base 是這份數字從第幾版改來的
const shared=$('save')&&(()=>{
 const b=$('save'),say=t=>$('svm').textContent=t,same=(x,y)=>Object.keys(D).every(k=>x[k]===y[k]);
 let base=0,saved=null,at=0,busy=false,clash=false,ready=false;
 const when=()=>new Date(at).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
 const dirty=()=>!saved||!same(S,saved);
 const api=async body=>{const r=await fetch('api/partner',body?{method:'POST',headers:{'Content-Type':'application/json','X-Pos':'1'},body:JSON.stringify(body)}:{cache:'no-store'}),d=await r.json();if(!r.ok)throw Object.assign(new Error(d.error),{status:r.status});return d};
 const take=d=>{base=d.n;at=d.t;saved=d.v?clean(d.v):null};
 const mark=()=>{if(busy||!ready)return;b.disabled=!dirty();b.textContent=clash?'用我的蓋過去':'儲存';
  say(clash?'別人剛剛存過新的數字。要用你的，請再按一次；要看對方的，請重新整理。':!saved?'還沒有人存過。按「儲存」，其他人打開就會看到這組數字。':dirty()?`有改過，還沒儲存。上次儲存 ${when()}`:`已儲存 ${when()}`)};
 const load=async first=>{if(busy)return;
  try{const d=await api();if(busy||!first&&(d.n===base||dirty()))return;const mine={...S};take(d);ready=true;
   if(saved&&!same(mine,saved)){if(first)H.push(mine);S={...saved};save();draw();if(first)say(`已打開 ${when()} 儲存的數字。按「復原」可以回到你這台之前的數字。`)}else mark()}
  catch{if(first){ready=true;mark();say('讀不到存檔，現在看到的是這台裝置的數字。請重新整理再試。');b.disabled=true;ready=false}}};
 b.onclick=async()=>{if(busy)return;busy=true;b.disabled=true;say('儲存中…');const s={...S};let err='';
  try{if(clash)base=(await api()).n;take(await api({v:s,base}));clash=false}
  catch(e){if(e.status===409)clash=true;else err='沒有存成功：'+(e.status?e.message:'連不上網路')+'。請再按一次。'}
  busy=false;mark();if(err)say(err)};
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&ready)load()});
 return{mark,load};
})();
function set(o,t=''){if(!t||t!==tag){H.push({...S});if(H.length>60)H.shift()}tag=t;S=clean({...S,...o});save();draw()}
function save(){shared?.mark();try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}window.claude?.hot?.snapshot?.(()=>({S,H}))}
for(const f of F){const id=f[0];
 $(id).addEventListener('input',e=>set({[id]:+e.target.value},id));$(id).addEventListener('change',()=>tag='');
 $(id+'-n').addEventListener('input',e=>{const v=parseFloat(e.target.value);if(v>=0&&v<1e9)set({[id]:/^(cogs|waste|tax|res|p[0-3f]|pf2|itx|r1|v2|v3|eb)$/.test(id)?Math.min(v,100):/^d[IB]$/.test(id)?Math.min(v,7):/^(hr|oh)$/.test(id)?Math.min(v,24):id==='od'?Math.min(v,31):v},id)});
 $(id+'-n').addEventListener('blur',()=>{tag='';setTimeout(draw)});}
for(const k of 'BCI'){$('nm'+k).addEventListener('input',e=>set({[k]:e.target.value.trim()||D[k]},'nm'+k));$('nm'+k).addEventListener('blur',()=>{tag='';setTimeout(draw)})}
$('more').onclick=()=>{const on=$('who').classList.toggle('more');$('more').setAttribute('aria-expanded',on);$('more').textContent=on?'收起':'時薪和回本'};
$('mpt').onclick=()=>set({pm:1});$('mflat').onclick=()=>set({pm:0,flat:1});$('mtier').onclick=()=>set({pm:0,flat:0});
$('pay0').onclick=()=>set({pay:0});$('pay1').onclick=()=>set(['I','B','C'].every(p=>S['y'+p]===D['y'+p])?{pay:1,yI:S.sI,yB:S.sB,yC:S.sC}:{pay:1});
for(const i of [0,1])$('pts'+i).onclick=()=>set({pts:i});for(const i of [0,1,2,3])$('stg'+i).onclick=()=>set({stg:i});
for(const k of SEL)$(k).addEventListener('change',e=>set({[k]:+e.target.value}));
for(const p of 'IB'){$('hr'+p).addEventListener('input',e=>{const v=parseFloat(e.target.value);if(v>=0&&S.hr)set({['d'+p]:Math.min(7,v/(S.hr*52/12))},'hr'+p)});$('hr'+p).addEventListener('blur',()=>{tag='';setTimeout(draw)})}
for(const i of N){
 $('n'+i).addEventListener('input',e=>set({['n'+i]:e.target.value.trim()||' '},'n'+i));
 $('q'+i).addEventListener('input',e=>{const v=parseFloat(e.target.value);if(v>=0)set({['q'+i]:Math.min(v,999)},'q'+i)});
 for(const k of 'nq')$(k+i).addEventListener('blur',()=>{tag='';setTimeout(draw)});
 $('w'+i).addEventListener('change',e=>set({['w'+i]:+e.target.value}));
 $('x'+i).onclick=()=>set({['n'+i]:'',['q'+i]:10,['w'+i]:0});
}
$('addj').onclick=()=>{const i=N.find(i=>!S['n'+i]);if(!i)return;set({['n'+i]:'新業務',['q'+i]:10,['w'+i]:0});$('n'+i).focus();$('n'+i).select()};
$('sug').onclick=()=>set({itx:20,stg:1,flat:1,pf:50,pf2:70});
$('reset').onclick=()=>set({...D});$('undo').onclick=()=>{if(H.length){S=H.pop();tag='';save();draw()}};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(last);$('msg').textContent='已複製，可以貼到 LINE'}catch{$('msg').textContent='這裡不能複製，請改用截圖'}setTimeout(()=>$('msg').textContent='',4000)};
const start=d=>{let v=d?.S;if(!v)try{v=JSON.parse(localStorage.getItem(KEY))}catch{}S=clean(v);H=Array.isArray(d?.H)?d.H.map(clean):[];draw();shared?.load(true)};
draw();window.claude?.hot?.ready?window.claude.hot.ready(start):start();
globalThis.__partner={text:()=>last}; // 給截圖回報用
globalThis.__calc=calc;globalThis.__phases=phases;globalThis.__settle=settle;globalThis.__D=D;
}
document.querySelector('form').addEventListener('submit',e=>e.preventDefault());
/* 截圖回報：截圖 → 圈起來 → 打字 → 送出，也可以複製或存圖。只有按「送出回報」才會傳出去。做法和收件的地方跟 shop3d/report.js 一樣 */
{
const $=i=>document.getElementById(i),dlg=$('rp-sheet'),pad=$('rp-pad'),pg=pad.getContext('2d');
const API='api/report',PAGE='partner';
let shot=null,lines=[],cur=null,spots=[],view={},busy=false;
const say=(t,bad)=>{$('rp-msg').textContent=t;$('rp-msg').className=bad==='ok'?'ok':bad?'bad':'';if(t)$('rp-msg').scrollIntoView({block:'nearest'})};

/* 把現在看到的畫面重畫一次變成圖。不用外部服務，也不用瀏覽器的分享螢幕權限 */
async function capture(){
 const W=document.documentElement.clientWidth,H=innerHeight,b=document.body.cloneNode(true);
 const from=document.body.querySelectorAll('input,select'),to=b.querySelectorAll('input,select');
 from.forEach((e,i)=>{if(e.tagName==='SELECT')[...to[i].options].forEach((o,j)=>o.toggleAttribute('selected',j===e.selectedIndex));else to[i].setAttribute('value',e.value)});
 b.querySelectorAll('script,#rp-sheet,#rp').forEach(e=>e.remove());
 // 置頂的那一條在圖裡不會自己黏住，照現在的位置推下來
 const band=document.querySelector('.band'),main=$('warn').hidden?document.querySelector('main'):$('warn');
 const down=band.getBoundingClientRect().bottom-main.getBoundingClientRect().top;
 b.querySelector('.band').style.cssText=`position:relative;top:${Math.max(0,down)}px`;
 b.style.cssText+=`;width:${W}px;height:${document.body.scrollHeight}px;transform:translateY(${-scrollY}px)`;
 const dark=getComputedStyle(document.documentElement).colorScheme==='dark'||!document.documentElement.dataset.theme&&matchMedia('(prefers-color-scheme:dark)').matches;
 const css=[...document.querySelectorAll('style')].map(e=>e.textContent).join('\n');
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),fo=document.createElementNS(svg.namespaceURI,'foreignObject'),st=document.createElement('style');
 svg.setAttribute('width',W);svg.setAttribute('height',H);svg.setAttribute('data-theme',dark?'dark':'light');
 fo.setAttribute('width',W);fo.setAttribute('height',H);st.textContent=css;fo.append(st,b);svg.append(fo);
 const m=new Image();m.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));await m.decode();
 const k=Math.min(2,1280/Math.max(W,H)),c=document.createElement('canvas');c.width=Math.round(W*k);c.height=Math.round(H*k);
 const g=c.getContext('2d');g.fillStyle=getComputedStyle(document.body).backgroundColor;g.fillRect(0,0,c.width,c.height);g.drawImage(m,0,0,c.width,c.height);
 g.getImageData(0,0,1,1);return c;
}
/* 截不到圖的瀏覽器：把結果文字畫成圖，一樣可以圈、可以送 */
function textShot(){
 const c=document.createElement('canvas'),g=c.getContext('2d'),F='22px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif',out=[];c.width=900;g.font=F;
 for(const l of __partner.text().split('\n')){let s='';for(const x of l){if(g.measureText(s+x).width>840){out.push(s);s=''}s+=x}out.push(s)}
 c.height=60+out.length*36;g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.fillStyle='#251f1c';g.font=F;out.forEach((l,i)=>g.fillText(l,30,52+i*36));return c;
}
function paint(){
 pg.drawImage(shot,0,0);pg.strokeStyle='#e3140c';pg.lineCap=pg.lineJoin='round';pg.lineWidth=Math.max(4,pad.width/200);
 for(const l of lines){pg.beginPath();l.forEach(([x,y],i)=>pg[i?'lineTo':'moveTo'](x*pad.width,y*pad.height));if(l.length===1)pg.lineTo(l[0][0]*pad.width+.1,l[0][1]*pad.height);pg.stroke()}
}
$('rp').onclick=async()=>{
 if(dlg.open)return;$('rp').disabled=true;let ok=true;
 const W=document.documentElement.clientWidth,H=innerHeight;view={w:W,h:H,y:Math.round(scrollY)};
 // 先記下畫面上每一塊的位置，之後知道圈到的是哪裡
 spots=[...document.querySelectorAll('.band,section,.gp,fieldset,.s')].map(e=>({r:e.getBoundingClientRect(),n:(e.matches('.band')?'最上面的金額':e.querySelector('h2,summary b,legend,label')?.textContent)||''})).filter(x=>x.n&&x.r.height&&x.r.bottom>0&&x.r.top<H);
 try{shot=await capture()}catch(_){shot=textShot();ok=false}
 pad.width=shot.width;pad.height=shot.height;lines=[];paint();
 if(!ok)setTimeout(()=>say('這個瀏覽器截不到畫面，先用文字結果代替。'));else say('');
 $('rp').disabled=false;dlg.showModal();dlg.scrollTop=0;
};
$('rp-close').onclick=()=>{if(!busy)dlg.close()};dlg.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
const pos=e=>{const r=pad.getBoundingClientRect();return[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height].map(v=>+Math.max(0,Math.min(1,v)).toFixed(3))};
pad.addEventListener('pointerdown',e=>{cur=[pos(e)];lines.push(cur);pad.setPointerCapture(e.pointerId);paint();e.preventDefault()});
pad.addEventListener('pointermove',e=>{if(cur){cur.push(pos(e));paint()}});
for(const n of['pointerup','pointercancel'])pad.addEventListener(n,()=>{cur=null});
$('rp-undo').onclick=()=>{lines.pop();paint()};$('rp-clear').onclick=()=>{lines=[];paint()};
/* 截圖、紅圈和說明合成一張圖 */
function whole(){
 const note=$('rp-note').value.trim(),W=pad.width,fs=Math.max(20,Math.round(W/45)),c=document.createElement('canvas'),g=c.getContext('2d');
 const F=`500 ${fs}px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif`,out=[];g.font=F;
 if(note)for(const l of note.split('\n')){let s='';for(const x of l){if(g.measureText(s+x).width>W-fs*2){out.push(s);s=''}s+=x}out.push(s)}
 c.width=W;c.height=pad.height+(out.length?fs*(1+out.length*1.5):0);
 g.fillStyle='#fff';g.fillRect(0,0,W,c.height);g.drawImage(pad,0,0);g.fillStyle='#a3170f';g.font=F;g.textBaseline='top';
 out.forEach((l,i)=>g.fillText(l,fs,pad.height+fs*(.8+i*1.5)));return c;
}
const png=()=>new Promise((ok,no)=>whole().toBlob(b=>b?ok(b):no(new Error('png')),'image/png'));
const NAME='partner-report.png';
$('rp-save').onclick=async()=>{const u=URL.createObjectURL(await png()),a=document.createElement('a');a.href=u;a.download=NAME;a.click();setTimeout(()=>URL.revokeObjectURL(u),10000);say('圖片存好了。','ok')};
if(!window.ClipboardItem||!navigator.clipboard?.write)$('rp-copy').hidden=true;
$('rp-copy').onclick=async()=>{try{await navigator.clipboard.write([new ClipboardItem({'image/png':png()})]);say('已複製。到聊天室按 Ctrl+V（手機長按）貼上就可以。','ok')}catch(_){say('這裡不能複製，請改按「存成圖片」。',true)}};
// 手機才有的分享選單，可以直接選 LINE
let can=false;try{can=!!navigator.canShare?.({files:[new File([''],NAME,{type:'image/png'})]})}catch(_){}
$('rp-share').hidden=!can;
$('rp-share').onclick=async()=>{try{await navigator.share({files:[new File([await png()],NAME,{type:'image/png'})]});say('')}catch(e){if(e.name!=='AbortError')say('分享不出去，請改按「存成圖片」。',true)}};
const marks=()=>lines.slice(0,12).map(l=>{
 const x=l.map(p=>p[0]),y=l.map(p=>p[1]),box=[Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)],cx=(box[0]+box[2])/2*view.w,cy=(box[1]+box[3])/2*view.h;
 const s=spots.filter(({r})=>cx>=r.left&&cx<=r.right&&cy>=r.top&&cy<=r.bottom).sort((a,b)=>a.r.width*a.r.height-b.r.width*b.r.height)[0];
 return{box,on:s?s.n.slice(0,30):''}});
/* 存成 jpg，太大就降品質 */
function jpg(){const k=Math.min(1,1280/Math.max(pad.width,pad.height)),c=document.createElement('canvas');c.width=Math.round(pad.width*k);c.height=Math.round(pad.height*k);c.getContext('2d').drawImage(pad,0,0,c.width,c.height);let q=.85,u;do{u=c.toDataURL('image/jpeg',q);q-=.12}while(u.length>800000&&q>.3);return u.split(',')[1]}
dlg.querySelector('form').onsubmit=async e=>{
 e.preventDefault();if(busy)return;const note=$('rp-note').value.trim();
 if(!note&&!lines.length)return say('先在圖上圈一下，或寫哪裡要改。',true);
 busy=true;$('rp-send').disabled=$('rp-close').disabled=true;say('送出中');
 let ok=false,why='送不出去，請檢查網路再按一次，或改用「複製圖片」。';const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),60000);
 try{
  const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json','X-Pos':'1'},body:JSON.stringify({note,who:$('rp-who').value.trim(),at:{page:PAGE,...view,marks:marks()},pics:[jpg()]}),signal:ac.signal,credentials:'omit'}),d=await r.json().catch(()=>({}));
  ok=r.ok&&d.ok;if(!ok&&d.error)why=d.error;
 }catch(_){}
 clearTimeout(tm);busy=false;$('rp-send').disabled=$('rp-close').disabled=false;
 if(!ok)return say(why,true);
 $('rp-note').value='';lines=[];say('');dlg.close();$('rp').textContent='送出了，謝謝';setTimeout(()=>$('rp').textContent='回報',5000);
};
}
