{
const G=[
['每月營業額','左右拉，看生意好壞時每個人拿多少。',[['rev','營業額',0,600000,5000,'元',150000]]],
['每天要做多少生意','只用來換算每天要賣多少，不影響分紅。',[['od','每月營業天數',1,31,1,'天',30],['oh','每天營業幾小時',1,16,.5,'小時',8],['tk','每位客人平均消費',10,500,5,'元',100]]],
['誰出多少錢','不出錢就拉到 0。要多一個人，按「每人每月拿多少」下面的「＋ 新增合夥人」。',[
['sI','{I} 出資',0,200,5,'萬',20],['sB','{B} 出資',0,200,5,'萬',20],...['C','D','E','F'].map(p=>['s'+p,`{${p}} 出資`,0,200,5,'萬',20])]],
['分紅規則','分紅先切一塊給出力的人，剩下照出資分。',[['pv','每小時多少錢',0,1000,5,'元',205],['pf','出力最多拿（上限）',0,100,1,'%',70]]],
['每月成本','',[
['rent','店租',0,150000,1000,'元',20000],['cogs','進貨成本',0,80,1,'%',35],['waste','甜點損耗（占進貨）',0,50,1,'%',10],
['util','水電瓦斯網路',0,60000,500,'元',12000],['misc','雜支',0,100000,1000,'元',20000,'耗材、刷卡手續費、行銷、維修、勞健保'],
['pos','收銀系統月費',0,8000,50,'元',2000,'免費到約 2,500 元都有；平板、出單機算在生財設備'],['hw','小幫手時薪',0,400,5,'元',205],['hh','小幫手每週時數',0,80,1,'小時',16],['tax','稅（占營業額）',0,10,.5,'%',3]]],
['預備金','每月先留在店裡、不分的錢。',[['res','每月留（占淨利）',0,50,1,'%',15],['rf','每月固定留',0,100000,500,'元',10000]]],
['開店資金','店一開始要準備的錢，可以一項一項加，例如把生財設備拆成冰箱、爐具、桌椅。',[
['dep','押金',0,6,1,'個月',2],['work','週轉金',0,200,1,'萬',30]]]];
// 其他業務：最多 9 項，名字、大約幾小時、誰負責都能改。勾了「也算其他業務」（pts）才會算。名字是空的就是沒有這一項
const N=[1,2,3,4,5,6,7,8,9],WHO=['','I','B','C','D','E','F'],JOB=[['進貨',20,1],['記帳',10,1],['行銷、回訊息',20,2],['設備維修',5,1]];
// 開店資金的細項：最多 30 項，名字和金額（元）都能改。名字是空的就是沒有這一項
const K=[...Array(30)].map((_,i)=>i+1),CAP=[['生財設備',450000],['首批進貨',100000],['招牌、開幕、登記',50000]];
// 兩種開店估法：原本的 94 萬；兩人各出 20 萬時省著開的 40 萬（不買義式咖啡機、冰箱買二手、先開一樓）。work 是週轉金（萬）
const PLAN=[[CAP,30],[[['冷氣',55000],['二手冰箱',25000],['烤箱',15000],['桌椅',20000],['杯盤和小器具',30000],['磨豆機、手沖壺',8000],['點餐平板',7000],['首批進貨',40000],['招牌、開幕、登記',20000]],14]];
// 開店之後：[欄位, 名稱, 單位, 預設, 最小, 最大, 說明]。前五項估店值多少，加入和退出共用；再三項是退出，最後三項是收店。每月分潤不會用到
const Z=[['jm','開店後第幾個月','個月',12,1,360,''],['zc','那時公司現金','元',0,0,999999999,''],['zd','欠款、未付帳單','元',50000,0,999999999,''],
['zs','還沒用掉的存貨','元',20000,0,999999999,''],['zl','設備用幾年折舊完','年',5,1,20,'建議 5 年'],['zq','幾個月內算太早退','個月',12,0,120,'建議 12 個月'],['zp','太早退，只拿','%',80,0,100,'建議 80%，就是打 8 折'],['zn','分幾期付','期',12,1,60,'建議 6～12 期，一個月一期'],
['zr','設備賣掉，剩現值的','%',50,0,100,'先抓一半'],['zb','押金拿得回','%',0,0,100,'最壞當作拿不回來'],['zo','收店要花的錢','元',30000,0,999999999,'拆除、搬運、違約金']];
// 一開始只有我和 B 兩個人；C 到 F 是之後可以加進來的，x 是 1 才算有這個人，占比照大家出的錢算。
// N 是「開店之後」那一頁的新人，不影響主頁；店的價值加入和退出共用：ja 店值多少用估的；jw 自己填的（萬）；jf 有人加入時店最少算多少（萬），退出不用
const ALL=['I','B','C','D','E','F'],NEW=['C','D','E','F'],CN=['','一','兩','三','四','五','六'];
const F=G.flatMap(g=>g[2]),D={v:16,rx:0,hI:173,hB:173,hC:0,hD:0,hE:0,hF:0,B:'B',C:'C',D:'D',E:'E',F:'F',I:'我',pts:0,xC:0,xD:0,xE:0,xF:0,N:'新的人',sN:20,hN:0,ja:1,jw:70,jf:70};
const ppl=s=>ALL.filter(p=>!NEW.includes(p)||s['x'+p]),week=h=>Math.round(h*120/52)/10;
for(const i of N)[D['n'+i],D['q'+i],D['w'+i]]=JOB[i-1]||['',10,0];for(const i of K)[D['k'+i],D['c'+i]]=CAP[i-1]||['',0];F.forEach(f=>D[f[0]]=f[6]);
// zw 誰退出，za 現金照上面的帳目估；e1..e30 這個項目算不算設備：0 不算、1 算、2 看名字猜
Z.forEach(z=>D[z[0]]=z[3]);D.zw=2;D.za=1;for(const i of K)D['e'+i]=2;
const $=i=>document.getElementById(i),KEY='partner-calc-v1';
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const neg=v=>v<=-.5?' neg':'';
const nf=n=>Math.round(n).toLocaleString('en-US').replace(/^-0$/,'0'),yen=n=>nf(n)+' 元';
const n1=n=>(+n.toFixed(1)).toLocaleString('en-US');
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
 // 現在只留每小時固定金額，舊存檔選的固定比例、分三級（pm、flat、t*、p*）不會讀進來
 // 第 9 版拿掉進階規則：D 裡沒有的欄位（留稅、階段、代墊、活動等）不會讀進來，也就不會算到
 // 每小時 100 元是剛上線時的範例，沒動過就換成新預設；其他存過的數字都不動
 if(o?.v>=8&&!(o.v>=10)&&o.pv===100)o={...o,pv:205};
 // 顧店改成直接填每月時數，舊的「每週幾天 × 每天幾小時」換算過來
 if(o&&!(o.v>=11))for(const p of 'IB')if(o['d'+p]>=0)o={...o,['h'+p]:Math.round(o['d'+p]*(o.hr>=0?o.hr:8)*520/12)/10};
 // 開店資金改成細項，舊的三條拉桿（萬）換成前三項（元）
 if(o&&!(o.v>=12))['eq','stock','open'].forEach((k,i)=>{if(o[k]>=0)o={...o,['c'+(i+1)]:Math.round(o[k]*1e4)}});
 // 其他業務改成勾了才算，預設不勾；填過的內容留著
 if(o&&!(o.v>=13))o={...o,pts:0};
 // 合夥改成兩個人：舊存檔的第三個人先收起來，名字、出資、時數都留著，按「新增合夥人」就會回來
 if(o&&!(o.v>=14))o={...o,xC:0,...(o.zw===3?{zw:2}:{})};
 // 加入和退出改成共用同一個月份
 if(o&&!(o.v>=15)&&o.zm>=1&&o.zm!==24&&!(o.jm>=1&&o.jm!==12))o={...o,jm:o.zm};
 // 出資預設從 35 萬改成 20 萬，自己改過的不動
 if(o&&!(o.v>=16))for(const k of ['sI','sB','sC','sD','sE','sF','sN'])if(o[k]===35)o={...o,[k]:20};
 o={...o,v:16};
 for(const k in D){if(/^[nk]\d+$/.test(k)&&o?.[k]===''){r[k]='';continue}const v=o?.[k];if(typeof D[k]==='number'?Number.isFinite(v)&&v>=0:typeof v==='string'&&(v.trim()||/^[nk]\d+$/.test(k)))r[k]=typeof v==='string'?v.slice(0,8):v}return r};
const nm=t=>t.replace(/\{(\w)\}/g,(m,k)=>S[k]);

// nw：有人開店後才加入時，店那時值多少（元）。沒給就是主頁的算法，照大家出的錢
function calc(s,nw){
 const help=s.hw*s.hh*52/12;
 const cost={cogs:s.rev*s.cogs/100,waste:s.rev*s.cogs/100*s.waste/100,rent:s.rent,util:s.util,misc:s.misc,pos:s.pos,help,tax:s.rev*s.tax/100};
 const net=s.rev-Object.values(cost).reduce((a,b)=>a+b,0);
 const res=net>0?(s.rx?Math.min(s.rf,net):net*s.res/100):0,pool=net-res;
 const ps=nw?[...ppl(s),'N']:ppl(s),cap=ps.reduce((a,p)=>a+s['s'+p],0),m=1-(s.cogs*(1+s.waste/100)+s.tax)/100,fixed=s.rent+s.util+s.misc+s.pos+help;
 const pt=Object.fromEntries(ps.map(p=>[p,s['h'+p]]));
 if(s.pts)for(const i of N)if(s['n'+i]&&WHO[s['w'+i]]in pt)pt[WHO[s['w'+i]]]+=s['q'+i];
 const qty=ps.reduce((a,p)=>a+pt[p],0);
 // 出力先拿：時數 × 每小時多少錢，最多到上限；沒有可分紅就是 0，不欠發
 const want=qty*s.pv,top=Math.max(0,pool)*s.pf/100;
 const L=pool>0?Math.min(want,top)/pool:0;
 // 出資占比。開店後才加入的人，照「店那時值多少」算：原本的人合起來占店的價值，新人占他拿進來的錢
 const add=ps.filter(p=>NEW.includes(p)),old=cap-(nw?s.sN:0);
 const wt=p=>nw&&p!=='N'?div(nw*s['s'+p],old):s['s'+p]*1e4,all=ps.reduce((a,p)=>a+wt(p),0);
 const c=Object.fromEntries(ps.map(p=>[p,div(wt(p),all)])),w=Object.fromEntries(ps.map(p=>[p,div(pt[p],qty)]));
 const P={};
 for(const p of ps){
  const share=cap?c[p]*(1-L)+w[p]*L:0;
  const up=pool>0&&cap,dc=up?pool*c[p]*(1-L):pool<0?pool*c[p]:0,dl=up?pool*w[p]*L:0,d=dc+dl;
  P[p]={share,cap:c[p],d,dc,dl,t:d,inv:s['s'+p]*1e4};
 }
 const need=K.reduce((a,i)=>a+(s['k'+i]?s['c'+i]:0),0)+s.work*1e4+s.dep*s.rent;
 // 公司帳上：出資扣掉開店花掉的（細項和押金）。週轉金沒有花掉，還在帳上。分紅都發掉，所以每月只多預備金；賠錢就從帳上扣
 const spent=need-s.work*1e4,left=cap*1e4-spent,mon=net>0?res:net;
 const capPool=pool>0?pool*(1-L):0;
 return{ps,add,spent,left,mon,qty,want,top,unit:cap&&pool>0?div(Math.min(want,top),qty):0,cost,net,res,pt,w,fixed,pool,cap:cap*1e4,P,even:m>0?fixed/m:Infinity,need,back:cap&&capPool>0?cap*1e4/capPool:Infinity,capPool};
}
// 拿不回來的項目（裝潢、招牌、登記這些）不算設備
const gear=(s,i)=>!!s['k'+i].trim()&&(s['e'+i]===2?!/裝潢|裝修|招牌|開幕|登記|進貨|食材|材料|設計|工程|水電|油漆|廣告|行銷|押金|規費|執照|保險|顧問|週轉/.test(s['k'+i]):!!s['e'+i]);
// 開店第 m 個月，自動估店值多少
const worthAt=(s,r,m)=>exit({...s,jm:m,za:1,ja:1},r);
// 撤資：a 有人退出、店繼續開；b 直接收店
function exit(s,r){
 const est=r.left+r.mon*s.jm,raw=s.za?est:s.zc,cash=Math.max(0,raw),debt=s.zd+Math.max(0,-raw),dep=s.dep*s.rent;
 const items=K.filter(i=>gear(s,i)),cost=items.reduce((a,i)=>a+s['c'+i],0),eq=cost*Math.max(0,1-s.jm/12/s.zl);
 const w=r.ps.includes(WHO[s.zw])?WHO[s.zw]:'B',o=r.ps.filter(p=>p!==w),early=s.jm<=s.zq&&s.zp<100;
 const auto=cash+dep+eq+s.zs-debt,val=s.ja?auto:s.jw*1e4,part=val*r.P[w].cap,get=Math.max(0,part)*(early?s.zp/100:1),oc=o.reduce((a,p)=>a+r.P[p].cap,0);
 const sell=eq*s.zr/100,back=dep*s.zb/100,end=cash+sell+back-debt-s.zo;
 return{est,cash,debt,dep,items,cost,eq,w,early,auto,val,part,get,each:get/s.zn,pay:o.map(p=>[p,get*(oc?r.P[p].cap/oc:1/o.length)]),sell,back,end,P:r.ps.map(p=>[p,end*r.P[p].cap])};
}
// 流程圖：從營業額一步一步到每個人拿多少
function chart(){
 const x=S,r=calc(S),n=p=>esc(S[p]),pn=a=>+a.toFixed(1),ps=r.ps,cn=CN[ps.length];
 const box=(c,a,b,d='')=>`<div class="bx ${c}"><span>${a}</span><b>${b}</b>${d?`<small>${d}</small>`:''}</div>`;
 const out=[],step=(l,c,b)=>out.push(`<li><h3><i>${out.length+1}</i>${l}</h3><div class="fr ${c}">${b}</div></li>`);
 const k=r.cost,all=Object.values(k).reduce((a,b)=>a+b,0),each=f=>ps.map(p=>`${n(p)} ${nf(f(r.P[p]))}`).join('、');
 step('這個月賣了多少','',box('fg','營業額',yen(x.rev)));
 step(`扣掉成本，共 ${yen(all)}`,'fc one',[['進貨（含損耗）',k.cogs+k.waste],['小幫手',k.help],['店租',k.rent],['水電網路',k.util],['雜支、收銀',k.misc+k.pos],[`稅 ${pn(x.tax)}%`,k.tax]].map(([a,b])=>box('fk',a,yen(b))).join(''));
 if(r.net<=-.5)step('成本比營業額多，這個月虧錢','one',box('fb','虧損',yen(-r.net),`沒有分紅，也不留預備金。${r.cap?`虧損照出資分攤：${each(q=>-q.d)} 元。`:''}`));
 else{
  step('剩下的就是淨利','one',box('fn','淨利',yen(r.net),r.net<.5?'剛好打平，這個月沒有錢可以分。':''));
  if(r.net>=.5){
   step(x.rx?`先留預備金 ${yen(r.res)}，其餘才能分`:`先留 ${pn(x.res)}% 預備金，其餘才能分`,'f4',box('fs','預備金，留在店裡',yen(r.res))+box('fn','可分紅',yen(r.pool),r.pool<.5?'淨利全部留下來了，這個月沒有錢可以分。':''));
   if(r.pool>=.5&&!r.cap)step('可分紅切兩塊','one',box('fg','還不能分','大家都沒出資','沒有出資比例可以照，請先填誰出多少錢。'));
   else if(r.pool>=.5){
    const lab=r.pool-r.capPool,q=`${pn(r.qty)} 小時 × ${pn(x.pv)} 元＝${yen(r.want)}`,ds=ps.map(p=>r.P[p].dc),same=Math.max(...ds)-Math.min(...ds)<.5;
    step(`可分紅切兩塊，出力最多拿 ${pn(x.pf)}%`,'f5',
     box('fl','出力先拿',yen(lab),!r.qty?'沒有人填時數，所以全部照出資分。':!x.pv?'每小時是 0 元，所以全部照出資分。':!x.pf?'上限是 0%，所以全部照出資分。':r.want>r.top?`${q}，超過上限 ${yen(r.top)}，所以每小時實際約 ${pn(r.unit)} 元。`:`${q}，沒超過上限 ${yen(r.top)}，每小時領滿 ${pn(x.pv)} 元。`)
     +box('fn','照出資分',yen(r.capPool),r.capPool<.5?'這個月出力的人拿完了。':same?`${cn}人占比一樣，各 ${yen(ds[0])}`:each(q=>q.dc)+' 元'));
    step('每個人拿到多少',ps.length===2||ps.length===4?'f6 f2':'f6',ps.map(p=>{const q=r.P[p],a=q.dl>=.5,c=q.dc>=.5;return box('fp',`${n(p)}，${pn(r.pt[p])} 小時`,yen(q.t),a&&c?`出力 ${nf(q.dl)}<br>出資 ${nf(q.dc)}`:a?'只有出力分到':c?'只有出資分到':'這個月沒有分到')}).join(''));
   }
  }
 }
 $('fsteps').innerHTML=out.join('');
}
// 一般咖啡廳各項占營業額的粗略範圍（%），只供對照
const RG=[['進貨（含損耗）',['cogs','waste'],25,35],['小幫手',['help'],25,30],['店租',['rent'],10,15],['水電瓦斯網路',['util'],5,8],['雜支和收銀系統',['misc','pos'],5,10]];
const ratio=(r,s)=>{const f=v=>+(v/s.rev*100).toFixed(1),row=(l,v,a,b,net)=>{const p=f(v);return{l,v,p,a,b,w:p>b?(net?'高於一般':'偏高'):p<a?(net?'偏低':'低於一般'):'在範圍內',bad:net?p<a:p>b}};
 return[...RG.map(([l,k,a,b])=>row(l,k.reduce((x,i)=>x+r.cost[i],0),a,b)),{l:'稅',v:r.cost.tax,p:f(r.cost.tax)},row('淨利',r.net,10,20,1)]};
const months=n=>!Number.isFinite(n)?'無法回本':n>600?'超過 50 年':Math.ceil(n)+' 個月';

// 營業額一直開著，其他設定收起來，標題旁邊直接寫現在的數字
$('ctl').innerHTML=G.map((g,i)=>`${i?`<details class="gp${i===4?'':' gc'}"><summary><b>${g[0]}</b><span id="gs${i}"></span></summary>`:`<fieldset><legend>${g[0]}</legend>`}<p data-t="${g[1]}"></p><div class="g">${g[2].map(([id,l,a,b,st,u,,h])=>`<div class="s"><label for="${id}" data-t="${l}"></label><span><input type="number" inputmode="decimal" id="${id}-n" min="0" step="any">${u}</span><input type="range" id="${id}" min="${a}" max="${b}" step="${st}"><small id="${id}-h">${h||''}</small></div>`).join('')}</div>${i?'</details>':'</fieldset>'}`).join('');
$('ctl').firstElementChild.after($('quick'));
// 其他業務的清單先做好 9 列，沒用到的藏起來
$('jobs').innerHTML=N.map(i=>`<div class="job" id="j${i}"><input id="n${i}" maxlength="8" aria-label="業務名稱" placeholder="業務名稱"><span><input type="number" inputmode="decimal" id="q${i}" min="0" max="999" aria-label="大約幾小時"> 小時</span><select id="w${i}" aria-label="誰負責">${WHO.map((_,k)=>`<option value="${k}"></option>`).join('')}</select><button type="button" id="x${i}" aria-label="刪除這一項">×</button></div>`).join('');
// 窄螢幕：每人拿多少緊跟在營業額下面，不用滑到最底
const mid=$('mid'),nar=matchMedia('(max-width:860px)'),wide=matchMedia('(min-width:1500px)'),place=()=>{const cp=$('copy').parentNode,nm=$('names').closest('details');
 // 寬螢幕三欄：各項設定和出力怎麼分在中間，營業額和流程圖在右欄；兩欄時設定留在營業額下面
 const gs=[...document.querySelectorAll('.gc')];
 if(nar.matches)$('quick').after($('who'));else $('detail').prepend($('who'));
 if(wide.matches){mid.append(...gs,nm,$('lab'));$('flow').after(mid);$('ctl').after($('fc'),cp)}
 else{$('ctl').append(...gs);$('ctl').after(nm);$('detail').append($('lab'),$('fc'),cp);if(!nar.matches)nm.after($('fc'));mid.remove()}};nar.addEventListener('change',place);wide.addEventListener('change',place);place();
$('res').closest('.g').insertAdjacentHTML('beforebegin','<div class="row" role="group" aria-label="預備金怎麼留" style="margin-top:10px"><button type="button" id="rx0">照淨利的比例</button><button type="button" id="rx1">固定金額</button></div>');
// 每月成本放在「店的錢怎麼流」裡，圓餅圖上面
$('pieb').before($('rent').closest('details'));
$('dep').closest('.g').insertAdjacentHTML('beforebegin','<div id="caps">'+K.map(i=>`<div class="job cap" id="i${i}"><input id="k${i}" maxlength="8" aria-label="項目名稱" placeholder="項目名稱"><span><input type="number" inputmode="decimal" id="c${i}" min="0" step="any" aria-label="金額"> 元</span><button type="button" id="d${i}" aria-label="刪除這一項">×</button></div>`).join('')+'</div><button type="button" id="addc" style="margin-top:10px">＋ 新增項目</button><div class="row" style="margin-top:14px"><button type="button" id="pl0">照原本估（94 萬）</button><button type="button" id="pl1">省著開（40 萬）</button><small style="flex-basis:100%">按了會換掉上面的項目和週轉金，按「復原」可以回來。省著開是不買義式咖啡機、冰箱買二手、先開一樓。水電、廁所和裝潢都不在裡面。</small></div>');
const plan=j=>{const [a,w]=PLAN[j],o={work:w,dep:2};for(const i of K)[o['k'+i],o['c'+i],o['e'+i]]=[...(a[i-1]||['',0]),2];return o};
// 分紅規則的參考值：[參考, 範圍起, 範圍迄, 說明]。205 是 2027 最低時薪，其他是建議，不是統計
const REF={pv:[205,205,250,'建議 205～250 元。205 是 2027 最低時薪，相當於請外人顧店；進貨、記帳沒有另外算時數時，可以往 250 調。'],pf:[70,50,70,'建議 50～70%，先用 70%。越高越偏向顧店的人，越低越偏向出資的人。']};
for(const k in REF){const [,a,b,t]=REF[k],f=F.find(f=>f[0]===k),x=v=>(v-f[2])/(f[3]-f[2]);$(k).insertAdjacentHTML('afterend',`<i class="ref" style="--a:${x(a)};--w:${x(b)-x(a)}"></i>`);$(k+'-h').insertAdjacentHTML('afterend',`<small class="rt">${t}</small>`)}
$('pv').closest('.g').insertAdjacentHTML('afterend','<div class="row" style="margin-top:14px"><button type="button" id="useref">套用參考值</button><small class="rk"><i></i>紫色線是建議的位置</small></div>');
$('work').closest('.g').insertAdjacentHTML('afterend','<div id="acc"><h3>公司帳目：剩餘資金</h3><table><tbody id="acb"></tbody></table></div>');
$('names').innerHTML=[['I','第一位'],['B','第二位']].map(([k,l])=>`<label>${l}<input id="nm${k}" maxlength="8"></label>`).join('');

{const f=([id,l,u,,a,b,t])=>`<label class="zf"><span>${l}</span><span><input type="number" inputmode="decimal" id="${id}" min="${a}" max="${b}" step="any"> ${u}</span><small id="${id}-h">${t}</small></label>`;
$('zi').innerHTML=Z.slice(0,3).map(f).join('')+'<button type="button" id="za">現金改回照主頁的帳目估</button>';
$('zmore').innerHTML=Z.slice(3,5).map(f).join('');
$('zw0').innerHTML='<label class="zf"><span>誰要退出</span><span><select id="zw"></select></span></label>'+Z.slice(5,8).map(f).join('');
$('zcl').innerHTML=Z.slice(8).map(f).join('');
$('zg').innerHTML=K.map(i=>`<label class="ck" id="g${i}"><input type="checkbox" id="e${i}"> <span></span></label>`).join('')}
function drawExit(r){
 const x=exit(S,r),n=p=>esc(S[p]),m=v=>yen(v).replace('-','−'),bad=v=>v<=-.5;
 const row=(l,s,v,c='',k=0)=>`<tr class="${c}"><td>${l}${s?`<small>${s}</small>`:''}</td><td class="${k?'bad':''}">${m(v)}</td></tr>`;
 for(const z of Z){const e=$(z[0]);if(document.activeElement!==e)e.value=z[0]==='zc'&&S.za?Math.round(x.cash):S[z[0]]}
 $('zw').innerHTML=r.ps.map(p=>`<option value="${WHO.indexOf(p)}">${n(p)}</option>`).join('');$('zw').value=WHO.indexOf(x.w);$('za').hidden=!!S.za;
 $('zc-h').textContent=S.za?x.est<0?`照主頁的公司帳目，會倒欠 ${yen(-x.est)}，算進欠款`:`照主頁的公司帳目估：帳上剩 ${m(r.left)}，每月${r.mon<0?'少':'多'} ${yen(Math.abs(r.mon))}`:'你自己填的數字';
 $('zd-h').textContent='貨款、水電、借款這些，先假設的';
 for(const i of K){$('g'+i).hidden=!S['k'+i].trim();$('g'+i).lastElementChild.textContent=`${S['k'+i].trim()} ${yen(S['c'+i])}`;$('e'+i).checked=gear(S,i)}
 const cash=row('公司現金','含預備金',x.cash),debt=row('欠款、未付帳單',S.za&&x.est<0?'含帳上不夠的錢':'',-x.debt),inv=r.P[x.w].inv,cmp=(v,i)=>Math.abs(v-i)<.5?'跟當初出的一樣':`當初出 ${yen(i)}，${v<i?'少':'多'}了 ${yen(Math.abs(v-i))}`;
 $('za2').innerHTML=!r.cap?'大家都沒出資，算不出來。':!inv?`${n(x.w)}沒有出資，退出時沒有錢可以拿。`:bad(x.val)?`<b class="bad">${n(x.w)}拿不到錢，照占比還要分擔 ${yen(-x.part)}。</b>店欠的錢比店值的錢多，等於當初出的 ${yen(inv)}都沒了。`:
  `<b>${n(x.w)}可以拿 ${yen(x.get)}</b>，${cmp(x.get,inv)}。店值 ${w1(x.val)} × 占比 ${pc(r.P[x.w].cap)}${x.early?`，因為 ${S.zq} 個月內就退，只拿 ${S.zp}%`:''}。`+(x.get>=.5?`分 ${S.zn} 期，每期 ${yen(x.each)}。${x.pay.map(([p,v])=>`${n(p)}要出 ${yen(v)}`).join('，')}。`:'')+(r.ps.length===2?`<br>剩下 ${n(x.pay[0][0])} 一個人，合夥就等於結束了。要繼續開，得改成獨資，或找新的人進來。`:'');
 $('zb1').innerHTML=cash+row('設備賣二手',`現值 ${yen(x.eq)}的 ${S.zr}%`,x.sell)+row('押金拿回來',S.zb?`${yen(x.dep)}的 ${S.zb}%`:'當作拿不回來',x.back)+row('存貨','當作賣不掉',0)+debt+row('收店要花的錢','',-S.zo)+row(bad(x.end)?'還差多少':'最後剩多少','',x.end,'on',bad(x.end));
 $('zb2').innerHTML=!r.cap?'大家都沒出資，算不出來。':bad(x.end)?`<b class="bad">不夠還，還差 ${yen(-x.end)}，沒有錢可以拿回。</b>照出資比例，${x.P.map(([p,v])=>`${n(p)}要補 ${yen(-v)}`).join('、')}。當初出的錢也都沒了。`:
  `<b>還完欠款，剩下的照出資分。</b>${x.P.map(([p,v])=>`<br>${n(p)}拿回 ${yen(v)}${r.P[p].inv?`，${cmp(v,r.P[p].inv)}`:''}`).join('')}`;
}

// 圓餅圖：一整圈是營業額；虧錢時成本比營業額多，改成一整圈是成本
function pie(r){
 const c=r.cost,loss=r.net<0,all=[['進貨（含損耗）',c.cogs+c.waste],['小幫手',c.help],['店租',c.rent],['水電、雜支、收銀、稅',c.util+c.misc+c.pos+c.tax],['留預備金',r.res],[CN[r.ps.length]+'個人分',Math.max(0,r.pool)]].map((x,i)=>[...x,i+1]),vis=all.filter(x=>x[1]>=.5),sum=all.reduce((a,x)=>a+x[1],0),of=v=>+(div(v,sum)*100).toFixed(1)+'%',xy=a=>`${+(100+96*Math.sin(a*2*Math.PI)).toFixed(2)} ${+(100-96*Math.cos(a*2*Math.PI)).toFixed(2)}`;
 $('pieh').textContent=loss?'錢花到哪裡（成本比營業額多）':'營業額分到哪裡';
 let a=0;$('pie').innerHTML=vis.map(([l,v,i])=>{const b=a+v/sum,d=vis.length===1?'M100 4a96 96 0 1 1-.01 0Z':`M100 100L${xy(a)}A96 96 0 ${b-a>.5?1:0} 1 ${xy(b)}Z`;a=b;return `<path d="${d}" style="fill:var(--p${i})"><title>${l} ${yen(v)}，${of(v)}</title></path>`}).join('');
 $('pie').setAttribute('aria-label',all.map(x=>`${x[0]} ${of(x[1])}`).join('、'));
 $('piel').innerHTML=all.map(([l,v,i])=>`<li><i style="background:var(--p${i})"></i><span>${l}</span><b>${of(v)}</b></li>`).join('');
}
// 新增合夥人：一人一張小卡，下面比較加入前後
$('jcards').innerHTML=NEW.map(p=>`<div class="jc" id="jc${p}"><label>名字<input id="jn${p}" maxlength="8"></label><label>出資（萬）<input type="number" inputmode="decimal" id="js${p}" min="0" max="9999" step="any"></label><label>每週顧店（小時）<input type="number" inputmode="decimal" id="jh${p}" min="0" max="168" step="any"></label><button type="button" id="jx${p}">拿掉</button></div>`).join('');
const put=(id,v)=>{const e=$(id);if(document.activeElement!==e)e.value=v},w1=v=>`${+(v/1e4).toFixed(1)} 萬`;
function join(r){
 const n=p=>esc(S[p]),on=r.add.length>0,m=v=>yen(v).replace('-','−');
 for(const p of NEW){$('jc'+p).hidden=!r.add.includes(p);put('jn'+p,S[p]);put('js'+p,S['s'+p]);put('jh'+p,week(S['h'+p]))}
 $('jadd').hidden=r.add.length===NEW.length;$('jadd').textContent=on?'＋ 再加一個人':'＋ 新增合夥人';$('jset').hidden=!on;if(!on)return;
 const p=r.add[0];
 $('jhow').innerHTML=!r.cap?'大家都沒出資，占比算不出來。':`<b>占比照大家出的錢算。</b>${n(p)}占 ${w1(S['s'+p]*1e4)} ÷ ${w1(r.cap)}＝${pc(r.P[p].cap)}。`;
 const o=calc({...S,xC:0,xD:0,xE:0,xF:0}),ch=(a,b)=>`${a}<span class="ar">→</span><b>${b}</b>`;
 $('jt').innerHTML=r.ps.map(q=>{const a=o.P[q],b=r.P[q];return `<tr><td>${n(q)}</td><td>${ch(a?pc(a.cap):'—',pc(b.cap))}</td><td>${ch(a?m(a.t).replace(' 元',''):'—',m(b.t))}</td></tr>`}).join('');
 $('jnote').textContent=`淨利先當作不變，還是 ${m(r.net)}，只是多人分。新人的錢放進店裡當資金，不是分給原本的人。`;
}
// 開店之後：另一頁，用主頁的設定來算，但不會改到主頁。店值多少只估一次，加入和退出共用
let L={};
function later(r){
 const n=p=>esc(S[p]),m=v=>yen(v).replace('-','−'),x=exit(S,r),raw=x.val,low=S.jf*1e4,use=Math.max(raw,low),fl=low>raw,ok=use>=.5&&r.cap>0,q=calc(S,ok?use:r.cap||1),now=S.sN*1e4,by=div(now,r.cap+now),me=q.P.N.cap,pure=raw>=.5?pc(div(now,raw+now)):'';
 L={x,raw,use,fl,low,ok,q,now,by,me};
 put('nN',S.N);put('sN',S.sN);put('hN',week(S.hN));put('jw',+(raw/1e4).toFixed(1));put('jf',S.jf);$('jfh').textContent=!S.jf?'0 就是不訂最低價，店值多少就算多少。':fl?`店估 ${w1(raw).replace('-','−')}，比最低價少，所以用 ${w1(low)}算。`:`店估 ${w1(raw)}，沒有比最低價少，照估的算。`;$('ja').hidden=!!S.ja;
 $('lset').textContent=`照主頁的設定算：${CN[r.ps.length]}個人共出 ${w1(r.cap)}，每月營業額 ${yen(S.rev)}，淨利 ${m(r.net)}。`;
 $('jwh').textContent=S.ja?'照上面自動估的。大家談好別的價錢，就自己填。':'你自己填的，加入和退出都用這個數字，但加入時不會低於下面訂的最低價。';
 const ch=(a,b)=>`${a}<span class="ar">→</span><b>${b}</b>`;
 $('lt').innerHTML=q.ps.map(p=>{const a=r.P[p],b=q.P[p];return `<tr><td>${n(p)}</td><td>${ch(a?pc(a.cap):'—',pc(b.cap))}</td><td>${ch(a?m(a.t).replace(' 元',''):'—',m(b.t))}</td></tr>`}).join('');
 $('lhow').innerHTML=!r.cap?'主頁還沒有人出資，占比算不出來。':!ok?`<b class="bad">店估起來不值錢（${m(raw)}），沒辦法照價值算，表格先照出的錢算。</b>這種時候加入，要先講好欠款誰負責。`:`${fl?`店用最低價 ${w1(low)}算`:`店值 ${w1(raw)}`}，加上新的錢 ${w1(now)}，變成 ${w1(use+now)}。${n('N')}占 ${w1(now)} ÷ ${w1(use+now)}＝<b>${pc(me)}</b>。${fl&&pure?`沒有訂最低價的話，會占 ${pure}。`:''}如果是開店前就一起出錢，會占 ${pc(by)}。每月分到的錢，先當作淨利不變。${raw<=-.5?'<b class="bad">店欠的錢比有的多，加入前要先講好欠款誰負責。</b>':''}`;
 const row=(l,s,v,c='')=>`<tr class="${c}"><td>${l}${s?`<small>${s}</small>`:''}</td><td class="${v<=-.5?'bad':''}">${m(v)}</td></tr>`;
 $('lv').innerHTML=row('帳上現金',S.za?`開店後剩 ${m(r.left)}，每月${r.mon<0?'賠掉':'多留預備金'} ${yen(Math.abs(r.mon))}，過了 ${S.jm} 個月`:'你自己填的',x.cash)+row('押金','退租時拿得回來的',x.dep)+row('設備現在的價值',x.cost?`${yen(x.cost)}買的，${S.zl} 年折舊完，用了 ${S.jm} 個月`:'沒有勾設備',x.eq)+row('存貨','還沒用掉的',S.zs)+row('欠款',S.za&&x.est<0?'還沒付的帳，加上帳上不夠的錢':'還沒付的帳',-x.debt)+row('自動估，店值多少','',x.auto,'on');
 $('lm').innerHTML=[...new Set([6,12,24,36,60,S.jm])].sort((a,b)=>a-b).map(k=>{const y=worthAt(S,r,k);const z=Math.max(y.val,low);return `<tr class="${k===S.jm?'on':''}"><td>第 ${k} 個月</td><td>${w1(y.cash)}</td><td>${w1(y.eq)}</td><td>${w1(y.val).replace('-','−')}</td><td>${z>=.5&&r.cap?pc(div(now,z+now)):'算不出來'}</td><td>${w1(y.get)}</td></tr>`}).join('');
 $('lmx').textContent=`${S[x.w]}退出拿`;
 $('lmn').textContent=S.ja?`分紅每個月都發完，所以帳上只會多預備金。${S.jf?`新人占多少，店最少算 ${w1(low)}。`:''}${S.zp<100?`前 ${S.zq} 個月退出只拿 ${S.zp}%，所以比較少。`:''}`:'這張表是自動估的，沒有用你自己填的店值。';
 const up=calc({...S,rev:S.rev+5e4}).mon-r.mon,Q=[];
 Q.push(['開店前、開店後為什麼算法不一樣',`同樣出 ${w1(now)}，開店前加入占 ${pc(by)}，開店第 ${S.jm} 個月加入占 ${ok?pc(me):'不出來'}。開店前大家的錢都還在，直接比誰出多少。開店後，錢已經拿去開店了，招牌、開幕這些花掉就賣不回來，設備也會變舊。`+(!ok?'':fl?`店估起來只有 ${w1(raw).replace('-','−')}，${pure?`照這樣算新人會占 ${pure}，`:''}所以先約定最少算 ${w1(low)}，新人就占 ${pc(me)}。`:raw<r.cap?`當初出的 ${w1(r.cap)}，現在店值 ${w1(raw)}，所以新人同樣的錢會占比較多。`:`現在店值 ${w1(raw)}，不比當初出的 ${w1(r.cap)}少，所以新人不會占比較多。`)]);
 Q.push(['為什麼營業額會影響店的價值',up>=1?`因為賺得多，每個月留在帳上的預備金就多。例如每月營業額多 5 萬，每月會多留 ${yen(up)}，到第 ${S.jm} 個月，帳上就多 ${yen(up*S.jm)}。看的是帳上留了多少錢，沒有算以後會賺多少。${fl?`不過店值還沒超過最低價 ${w1(low)}時，新人的占比不會變，只有退出拿的錢會變。`:''}`:'因為賺錢時會留預備金在帳上，賠錢時會從帳上扣。你現在選每月固定留一筆錢，所以營業額再多，帳上也不會多留。這裡沒有算以後會賺多少。']);
 Q.push(['為什麼第幾個月也有差',`每過一個月，帳上${r.mon<0?'會少':'會多'} ${yen(Math.abs(r.mon))}，設備${x.cost?`會少 ${yen(x.cost/12/S.zl)}的價值，算 ${S.zl} 年折舊完`:'沒有算'}。兩個加起來，店的價值就會變。`]);
 Q.push(['這個算法哪裡來的','這是「淨資產」算法：現金、押金、設備和存貨加起來，扣掉欠款。它是建議，不是官方公式，也還沒請會計師看過。店名、熟客和以後會賺的錢都沒有算進去，所以有人加入時，先開店的人比較吃虧；有人退出時，退出的人比較吃虧。']);
 Q.push(['為什麼加入要訂最低價',S.jf?`店剛開時，估出來的價錢會比當初出的錢少很多，新人出一樣的錢就會占太多。所以先定最少算 ${w1(low)}，估出來更高就照高的。${low>r.cap+.5?`大家一共只出 ${w1(r.cap)}，最低價比這個高，所以新人會比開店前就加入占得少。`:''}這是先定的數字，另一位合夥人還沒確認，可以改。`:'店剛開時，估出來的價錢會比當初出的錢少很多，新人出一樣的錢就會占太多。現在填 0，就是不訂。']);
 Q.push(['為什麼退出不用最低價','退出要真的拿錢出來。假如店只剩 30 萬，卻照 70 萬算，留下來的人要付的錢比店裡有的還多，會付不出來。所以退出照實際估的算。這點也要先跟合夥人講好。']);
 $('lq').innerHTML=Q.map(([a,b])=>`<li><h3>${a}</h3><p>${esc(b)}</p></li>`).join('');
}
// 白話講解：數字跟著上面的設定變，可以直接念或複製。第一段在主頁，第二段在開店後那一頁
const talk=['',''];
function how(r){
 // 還沒加人時，用「新的人出 20 萬」當例子
 const ex=r.add.length?S:{...S,xC:1,sC:S.sC||20},q=r.add.length?r:calc(ex),p=q.add[0],nm=r.add.length?S[p]:'新的人',x=exit(S,r),P=[],Q=[];
 P.push(['多一個人，要看哪兩件事','看他出多少錢，還有出多少力。出錢的照占比分，顧店的照時數分。只想出錢、不顧店的人，時數填 0 就好。']);
 P.push(['在這個網頁怎麼加','按「＋ 新增合夥人」，填名字、出資多少、每週顧店幾小時。下面會馬上列出每個人加入前和加入後的占比，還有每個月分到多少。不要了就按「拿掉」。']);
 P.push(['占比怎麼算',q.cap?`開店前一起出錢，就照大家出的錢算。例如${nm}出 ${w1(ex['s'+p]*1e4)}，全部一共 ${w1(q.cap)}，所以占 ${pc(q.P[p].cap)}。`:'開店前一起出錢，就照大家出的錢算。現在還沒有人出資，先填誰出多少錢。']);
 P.push(['每個月的錢怎麼分',`店有賺才分。先留一筆預備金在店裡，剩下的先分給顧店的人，一小時 ${n1(S.pv)} 元，最多拿 ${S.pf}%。其他的照占比分，只出錢的人也拿得到。`]);
 P.push(['賠錢怎麼辦','不分紅，先用店裡的錢付。要算每個人賠多少，就照占比分攤。']);
 P.push(['開店前先寫下來','每個人出多少錢、顧店幾小時、錢怎麼分，還有只出錢的人能不能一起做決定，都先寫進合約。簽約前請找律師或會計師看過。']);
 Q.push(['先估店現在值多少','不管有人要加入還是退出，第一步都一樣：帳上現金、押金、設備現在的價值、還沒用的存貨，加起來再扣掉欠款。'+(x.val>=.5?`例如開店第 ${S.jm} 個月，店值 ${w1(x.val)}。`:'')+'店名、熟客和以後會賺的錢沒有算進去，要算的話大家先講好。']);
 Q.push(['有人要加入（建議）',L.ok?`看他拿多少錢進來。${S.jf?`店最少算 ${w1(L.low)}，估出來更高就照高的。`:''}例如店算 ${w1(L.use)}，${S.N}拿 ${w1(L.now)}進來，就變成 ${w1(L.use+L.now)}，所以${S.N}占 ${pc(L.me)}。店越值錢，新人同樣的錢占得越少。`:'店如果欠的比有的多，算不出占比，要先講好欠款誰負責。']);
 Q.push(['有人要退出（建議）',`退的不是當初出的錢，是店那時實際估多少，乘上他的占比，不用最低價。例如現在${CN[r.ps.length]}個人，開店第 ${S.jm} 個月 ${S[x.w]} 要退出，占比 ${pc(r.P[x.w].cap)}，可以拿 ${yen(x.get)}。${S.zp<100?`${x.early?'這是打過折的，':''}開店 ${S.zq} 個月內就退的，只拿 ${S.zp}%。`:''}錢分 ${S.zn} 期付，店才不會一次被掏空。`]);
 Q.push(['先寫下來','新人要誰同意、店值多少誰來估、最低價訂多少、退出要多久前講、錢分幾期，這些先寫進合約。上面的算法都是建議，不是已經談好的條件，簽約前請找律師或會計師看過。']);
 [['hows',P],['hows2',Q]].forEach(([id,A],i)=>{$(id).innerHTML=A.map(([a,b])=>`<li><h3>${a}</h3><p>${esc(b)}</p></li>`).join('');talk[i]=A.map(([a,b],k)=>`${k+1}. ${a}\n${b}`).join('\n\n')});
}
function draw(){
 const r=calc(S),hit=r.want>r.top,u1=v=>+v.toFixed(1),n=k=>esc(S[k]);
 document.querySelectorAll('[data-t]').forEach(e=>e.textContent=nm(e.dataset.t));
 for(const f of F){const id=f[0],e=$(id),q=$(id+'-n');e.value=S[id];e.style.setProperty('--v',Math.min(100,(S[id]-f[2])/(f[3]-f[2])*100)+'%');
  e.setAttribute('aria-valuetext',S[id]+' '+f[5]);if(document.activeElement!==q)q.value=+S[id].toFixed(2)}
 for(const k of 'BI')if(document.activeElement!==$('nm'+k))$('nm'+k).value=S[k];
 $('undo').disabled=!H.length;
 const h=(id,t)=>$(id+'-h').textContent=t;
 for(const p of ALL){const on=r.ps.includes(p);$('s'+p).closest('.s').hidden=!on;if(on)h('s'+p,r.cap?`占比 ${pc(r.P[p].cap)}`:'')}
 join(r);later(r);how(r);document.querySelectorAll('[data-cn]').forEach(e=>e.textContent=CN[r.ps.length]);
 h('rev',S.rev>r.even?`比不虧的營業額多 ${yen(S.rev-r.even)}`:Number.isFinite(r.even)?`離不虧還差 ${yen(r.even-S.rev)}`:'');h('hh',`每月約 ${yen(r.cost.help)}`);h('hw',S.hh&&S.hw<205?'低於 2027 年最低時薪 205 元':'2027 年最低時薪是 205 元');h('cogs',`約 ${yen(r.cost.cogs)}`);h('waste',`賣不完、壞掉的甜點，約 ${yen(r.cost.waste)}。預設 10% 是假設`);h('tax',`約 ${yen(r.cost.tax)}`);h('res',`每月留 ${yen(r.res)} 在店裡`);h('dep',`約 ${yen(S.dep*S.rent)}`);
 h('pv',!S.pv?'0 元：顧店的人沒有多拿，全部照出資分':r.pool>0?`${n1(r.qty)} 小時，一共 ${yen(r.want)}${hit?'，超過上限':''}${r.qty?`，每小時實際 ${u1(r.unit)} 元`:''}`:'這個月沒有可分紅，所以是 0');
 h('pf',S.pf?`最多 ${yen(r.top)}，沒拿完的都照出資分`:'0%：顧店的人沒有多拿，全部照出資分');
 for(const k of ['pv','pf'])$(k+'-h').classList.toggle('bad',!S[k]);
 for(const j of [0,1])$('pl'+j).setAttribute('aria-pressed',Object.entries(plan(j)).every(([k,v])=>S[k]===v));
 $('useref').disabled=Object.keys(REF).every(k=>S[k]===REF[k][0]);
 $('pts').checked=!!S.pts;
 document.querySelector('label[for=pv]').closest('details').querySelector('p').textContent=`每小時以請外人顧店的時薪為準（2027 年最低時薪 205 元）。還賺不到那麼多時，出力分 ${S.pf}%、出資分 ${+(100-S.pf).toFixed(1)}%；發滿之後，多賺的照出資分。`;
 for(const i of [0,1])$('rx'+i).setAttribute('aria-pressed',S.rx===i);$('res').closest('.s').hidden=!!S.rx;$('rf').closest('.s').hidden=!S.rx;h('rf',r.net>0?`這個月留 ${yen(r.res)}${r.res<S.rf?'，淨利不夠，全部留下來':''}`:'這個月沒有賺錢，不留');
 chart();
 {const w=S.work*1e4,x=r.left-w,row=(l,n,v,c='',k=v<=-.5)=>`<tr class="${c}"><td>${l}<small>${n}</small></td><td class="${k?'bad':''}">${yen(v).replace('-','−')}</td></tr>`,at=m=>r.left+r.mon*m,out=r.mon<=-.5&&r.left>0?Math.floor(r.left/-r.mon):0;
 $('acb').innerHTML=row(CN[r.ps.length]+'個人出的錢','全部先進公司帳戶',r.cap)+row('開店花掉的','上面的項目加押金',-r.spent,'',0)+row('開店後帳上剩',r.left<0?'出資不夠付開店的錢':x<-.5?`比想留的週轉金少 ${yen(-x)}`:x>.5?`週轉金 ${yen(w)}，另外多 ${yen(x)}`:'剛好是週轉金',r.left,'on')+row('每個月增減',r.mon<=-.5?'賠錢，從帳上扣':r.mon<.5?'沒有留預備金，帳上不會變多':'留下來的預備金，分紅已經發掉',r.mon)+row('半年後帳上剩','假設每個月都跟現在一樣',at(6))+row('一年後帳上剩',r.mon<=-.5&&r.left>0?`照這樣賠，大約撐 ${nf(out)} 個月`:'假設每個月都跟現在一樣',at(12),'on')}
 $('top').className='w'+(r.ps.length>3?' many':'');$('top').style.setProperty('--n',r.ps.length);$('top').style.setProperty('--sp',r.ps.length%2||r.ps.length>4?2:3);$('people').style.setProperty('--n',Math.min(3,r.ps.length));
 $('top').innerHTML=r.ps.map(p=>`<div class="big${neg(r.P[p].t)}"><span>${n(p)} 每月${neg(r.P[p].t)?'賠':'拿'}</span><b>${yen(r.P[p].t).replace('-','−')}</b></div>`).join('')+`<div class="net${neg(r.net)}"><span>${r.net<0?'店每月虧損':'店每月淨利'}</span><b>${yen(r.net).replace('-','−')}</b></div><div class="net"><span>回本</span><b>${months(r.back)}</b></div>`;
 const gs=['',`每天 ${yen(div(S.rev,S.od))}`,`共 ${wan(r.cap/1e4)}`,`每小時 ${n1(S.pv)} 元，上限 ${S.pf}%`,`共 ${yen(Object.values(r.cost).reduce((a,b)=>a+b,0))}`,S.rx?`固定 ${yen(S.rf)}`:`淨利的 ${S.res}%`,`共 ${wan(r.need/1e4)}，帳上剩 ${wan(r.left/1e4).replace('-','−')}`];gs.forEach((t,i)=>{if(i)$('gs'+i).textContent=t});$('gsn').textContent=`${S.I}、${S.B}`;
 const W=[];
 if(r.pool>0&&r.cap&&r.qty&&!(S.pv&&S.pf))W.push(`${S.pv?'出力上限是 0%':'每小時是 0 元'}，顧店的人沒有多拿，全部照出資分。`);
 if(r.net<0)W.push(`這樣每月虧 ${yen(-r.net)}，沒有分紅，要先從帳上扣。${r.left>0?`帳上的 ${wan(r.left/1e4)}大約撐 ${nf(Math.floor(r.left/-r.net))} 個月。`:'但開店後帳上沒有錢了。'}`);
 if(!r.cap)W.push('大家都沒出資，分紅和虧損沒辦法照比例算。');
 else if(r.cap<r.need)W.push(`出資總共 ${wan(r.cap/1e4)}，開店需要 ${wan(r.need/1e4)}，還差 ${wan((r.need-r.cap)/1e4)}。`);
 $('warn').innerHTML=W.length?`<p>${W.map(esc).join('')}</p>`:'<p class="ok">目前沒有要特別注意的。</p>';
 // 長條：基準線是 0 元，左右用同一個比例。刻度看營業額 0 到 60 萬的範圍，拉橫桿時基準線不會動
 const lo=x=>Math.max(...Object.values(x.P).map(p=>Math.max(0,-p.d))),hi=x=>Math.max(...Object.values(x.P).map(p=>Math.max(0,p.d))),r0=calc({...S,rev:0}),r3=calc({...S,rev:600000}),lm=Math.max(lo(r0),lo(r3)),hm=Math.max(hi(r0),hi(r3)),zero=Math.min(.6,Math.max(.15,lm/(lm+hm||1))),span=Math.max(1,lm/zero,lo(r)/zero,hm/(1-zero),hi(r)/(1-zero));
 $('people').innerHTML=r.ps.map(p=>{const q=r.P[p],seg=[['出資分紅',Math.max(0,q.dc),'div'],['勞務分紅',q.dl,'lab'],['分攤虧損',Math.max(0,-q.d),'bad']].filter(x=>x[1]>=.5);
  const tx=seg.filter(x=>x[2]!=='bad').map(x=>`${x[0]} ${nf(x[1])}`);if(q.d<-.5)tx.push(`分攤虧損 −${nf(-q.d)}`);
  const back=q.inv?(q.dc>0?`出資 ${wan(q.inv/1e4)}，光靠出資分紅 ${months(q.inv/q.dc)}拿回`:`出資 ${wan(q.inv/1e4)}，目前沒有分紅可以回本`):'';
  const H1=r.pt[p],rate=H1?`出力分紅換算時薪約 ${yen(q.dl/H1)}${S.pts?'（顧店加其他業務）':''}`:'';
  return `<div class="p${neg(q.t)}"><div><h3>${n(p)} <span>分到 ${pc(q.share)}</span></h3><b>${neg(q.t)?'賠 ':''}${yen(q.t).replace('-','−')}</b></div><div class="bar" style="--z:${(zero*100).toFixed(2)}%">${[1,0].map(l=>`<span>${seg.filter(x=>(x[2]==='bad')==l).map(x=>`<i title="${x[0]} ${yen(x[1])}" style="width:${(x[1]/span/(l?zero:1-zero)*100).toFixed(2)}%;background:var(--${x[2]})"></i>`).join('')}</span>`).join('')}</div><small>${tx.join('＋').replace(/＋(分攤)/g,'，$1')||'沒有收入'}</small>${rate?`<small class="ex">${rate}</small>`:''}${back?`<small class="ex">${back}</small>`:''}</div>`}).join('');
 const RT=S.rev?ratio(r,S):[],wk=r.ps.filter(p=>S['h'+p]),work=wk.reduce((a,p)=>a+S['h'+p],0)*S.hw,mn=v=>String(v).replace('-','−');
 const td=(l,v,p='',w='',c='')=>`<tr class="${c}"><td>${l}</td><td>${mn(nf(v))}</td><td>${p===''?'':mn(p)+'%'}</td><td>${w}</td></tr>`,rg=x=>x.b?`<span${x.bad?' class="bad"':''}>${x.w}</span><small>一般 ${x.a}～${x.b}%</small>`:'';
 const none=(a,b)=>`<span>—</span><small>一般 ${a}～${b}%</small>`; // 列數和高度固定，拉橫桿時下面才不會跳
 const mid=RT.slice(0,-1),win=RT.at(-1),of=v=>S.rev?+(v/S.rev*100).toFixed(1):'';
 $('rt').innerHTML=td('營業額',S.rev,of(S.rev),'','tot')+(RT.length?mid.map(x=>td(x.l,-x.v,x.p,rg(x))).join(''):RG.map(([l,k,a,b])=>td(l,-k.reduce((x,j)=>x+r.cost[j],0),'',none(a,b))).join('')+td('稅',0))
  +td(r.net<0?'每月虧損':'淨利',r.net,win?win.p:'',win?rg(win):none(10,20),'on'+neg(r.net))
  +td('留預備金',-r.res,of(r.res))+td('可分紅',Math.max(0,r.pool),of(Math.max(0,r.pool)),'','on');
 $('rtn').innerHTML=(Number.isFinite(r.even)?`每月營業額要做到 <b>${yen(r.even)}</b> 才不會虧`:'進貨、損耗和稅已經超過營業額，賣越多虧越多')+(S.rent?`，做到 <b>${yen(S.rent/.15)}</b> 店租才會在 15% 以內。`:'。')+(work&&S.rev?`<br>${wk.map(n).join('、')}顧店沒有算薪水。照時薪 ${n1(S.hw)} 元算，每月一共 ${yen(work)}，淨利會${r.net-work<0?'變成虧':'剩'} <b>${yen(Math.abs(r.net-work))}</b>。`:'');
 const dy=div(S.rev,S.od),hy=div(dy,S.oh);h('tk',S.rev?`每天要做 ${yen(dy)}，每小時 ${yen(hy)}，大約 ${+div(hy,S.tk).toFixed(1)} 位客人`:'');
 // 出力怎麼分：時數、其他業務、換成多少錢
 const PP=r.ps,tot=PP.reduce((a,p)=>a+r.pt[p],0);
 $('shn').innerHTML=`${S.pts?'顧店加其他業務一共':'顧店一共'} ${n1(r.qty)} 小時 × ${n1(S.pv)} 元＝${nf(r.want)} 元，`+(r.pool>0?hit?`超過上限 ${nf(r.top)} 元（可分紅的 ${S.pf}%），所以<b class="bad">每小時實際 ${u1(r.unit)} 元</b>。`:`沒有超過上限 ${nf(r.top)} 元（可分紅的 ${S.pf}%），全額發${r.qty&&S.pv?`，<b class="ok">每小時實際 ${u1(r.unit)} 元</b>`:''}。`:`但這個月沒有可分紅，所以${r.qty&&S.pv?'<b class="bad">每小時實際 0 元</b>':'是 0'}，也不會欠到下個月。`)+'每小時多少錢和上限，到「分紅規則」改。';
 for(const p of ALL)$('tr'+p).hidden=!PP.includes(p);PP.forEach(p=>$('hn'+p).textContent=S[p]);
 for(const p of PP){const e=$('hr'+p);if(document.activeElement!==e)e.value=S['h'+p]}
 for(const p of PP){$('jp'+p).textContent=n1(r.pt[p]-S['h'+p]);$('tp'+p).textContent=n1(r.pt[p]);$('sp'+p).textContent=pc(r.w[p]);$('mp'+p).textContent=nf(r.P[p].dl)}
 for(const e of document.querySelectorAll('.pto'))e.hidden=!S.pts;
 for(const i of N){$('j'+i).hidden=!S['n'+i];const a=$('n'+i),q=$('q'+i),w=$('w'+i);if(document.activeElement!==a)a.value=S['n'+i].trim();if(document.activeElement!==q)q.value=S['q'+i];[...w.options].forEach((o,k)=>{o.textContent=k?S[WHO[k]]:'還沒定';o.hidden=o.disabled=!!k&&!PP.includes(WHO[k])});w.value=PP.includes(WHO[S['w'+i]])?S['w'+i]:0}
 for(const i of K){$('i'+i).hidden=!S['k'+i];const a=$('k'+i),c=$('c'+i);if(document.activeElement!==a)a.value=S['k'+i].trim();if(document.activeElement!==c)c.value=S['c'+i]}
 $('addc').hidden=K.every(i=>S['k'+i]);
 $('addj').hidden=N.every(i=>S['n'+i]);$('shw').textContent=tot?'':'還沒有人填時數，所以全部照出資分。';
 pie(r);drawExit(r);
 last=`開店合夥分潤試算（不領薪水，每小時 ${n1(S.pv)} 元，上限 ${S.pf}%${r.pool>0&&r.qty&&S.pv?`，實際每小時 ${u1(r.unit)} 元`:''}${S.pts?'，也算其他業務':''}）\n每月營業額 ${yen(S.rev)}，淨利 ${yen(r.net)}，可分紅 ${yen(Math.max(0,r.pool))}\n`+r.ps.map(p=>{const q=r.P[p];return `${S[p]}：占比 ${pc(q.cap)}，每月 ${yen(q.t)}（${q.d<0?`分攤虧損 ${nf(-q.d)}`:`出資分紅 ${nf(q.dc)}、勞務分紅 ${nf(q.dl)}`}）`}).join('\n')+`${RT.length?'\n占營業額：':''}${RT.map(x=>`${x.l} ${mn(x.p)}%${x.bad?`（${x.w}）`:''}`).join('、')}\n開店資金需要 ${wan(r.need/1e4)}，出資 ${wan(r.cap/1e4)}，開店後帳上剩 ${wan(r.left/1e4)}，${Number.isFinite(r.back)?'回本 ':''}${months(r.back)}\n損益平衡：每月營業額 ${Number.isFinite(r.even)?yen(r.even):'算不出來'}`;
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
// 拉橫桿時，上面的內容變高變矮也讓橫桿留在手指底下
const still=(e,f)=>{const y=e.getBoundingClientRect().top;f();const d=e.getBoundingClientRect().top-y;if(Math.abs(d)>=1)scrollBy({top:d,behavior:'instant'})};
for(const f of F){const id=f[0];
 $(id).addEventListener('input',e=>still(e.target,()=>set({[id]:+e.target.value},id)));$(id).addEventListener('change',()=>tag='');
 $(id+'-n').addEventListener('input',e=>{const v=parseFloat(e.target.value);if(v>=0&&v<1e9)set({[id]:/^(cogs|waste|tax|res|pf)$/.test(id)?Math.min(v,100):id==='oh'?Math.min(v,24):id==='od'?Math.min(v,31):v},id)});
 $(id+'-n').addEventListener('blur',()=>{tag='';setTimeout(draw)});}
for(const k of 'BI'){$('nm'+k).addEventListener('input',e=>set({[k]:e.target.value.trim()||D[k]},'nm'+k));$('nm'+k).addEventListener('blur',()=>{tag='';setTimeout(draw)})}
$('more').onclick=()=>{const on=$('who').classList.toggle('more');$('more').setAttribute('aria-expanded',on);$('more').textContent=on?'收起':'時薪和回本'};
$('pts').onchange=e=>set({pts:+e.target.checked});
for(const p of ALL){$('hr'+p).addEventListener('input',e=>{const v=parseFloat(e.target.value);if(v>=0)set({['h'+p]:Math.min(744,v)},'hr'+p)});$('hr'+p).addEventListener('blur',()=>{tag='';setTimeout(draw)})}
for(const i of [0,1])$('rx'+i).onclick=()=>set({rx:i});
for(const j of [0,1])$('pl'+j).onclick=()=>set(plan(j));
$('useref').onclick=()=>set(Object.fromEntries(Object.entries(REF).map(([k,v])=>[k,v[0]])));
for(const i of N){
 $('n'+i).addEventListener('input',e=>set({['n'+i]:e.target.value.trim()||' '},'n'+i));
 $('q'+i).addEventListener('input',e=>{const v=parseFloat(e.target.value);if(v>=0)set({['q'+i]:Math.min(v,999)},'q'+i)});
 for(const k of 'nq')$(k+i).addEventListener('blur',()=>{tag='';setTimeout(draw)});
 $('w'+i).addEventListener('change',e=>set({['w'+i]:+e.target.value}));
 $('x'+i).onclick=()=>set({['n'+i]:'',['q'+i]:10,['w'+i]:0});
}
for(const i of K){
 $('k'+i).addEventListener('input',e=>set({['k'+i]:e.target.value.trim()||' '},'k'+i));
 $('c'+i).addEventListener('input',e=>{const v=parseFloat(e.target.value);if(v>=0&&v<1e9)set({['c'+i]:v},'c'+i)});
 for(const k of 'kc')$(k+i).addEventListener('blur',()=>{tag='';setTimeout(draw)});
 $('d'+i).onclick=()=>set({['k'+i]:'',['c'+i]:0,['e'+i]:2});
 $('e'+i).onchange=e=>set({['e'+i]:+e.target.checked});
}
for(const [id,,,,a,b] of Z){
 $(id).addEventListener('input',e=>{const v=parseFloat(e.target.value);if(v>=a)set({[id]:/^(jm|zn)$/.test(id)?Math.round(Math.min(v,b)):Math.min(v,b),...(id==='zc'?{za:0}:{})},id)});
 $(id).addEventListener('blur',()=>{tag='';setTimeout(draw)});
}
$('jadd').onclick=()=>{const p=NEW.find(p=>!S['x'+p]);if(!p)return;set({['x'+p]:1});$('jn'+p).focus();$('jn'+p).select()};
for(const p of NEW){
 $('jx'+p).onclick=()=>set({['x'+p]:0,...Object.fromEntries(N.filter(i=>WHO[S['w'+i]]===p).map(i=>['w'+i,0]))});
 $('jn'+p).addEventListener('input',e=>set({[p]:e.target.value.trim()||D[p]},'jn'+p));
 $('js'+p).addEventListener('input',e=>{const v=parseFloat(e.target.value);if(v>=0)set({['s'+p]:Math.min(9999,v)},'js'+p)});
 $('jh'+p).addEventListener('input',e=>{const v=parseFloat(e.target.value);if(v>=0)set({['h'+p]:Math.round(Math.min(168,v)*520/12)/10},'jh'+p)});
 for(const k of ['jn','js','jh'])$(k+p).addEventListener('blur',()=>{tag='';setTimeout(draw)});
}
$('nN').addEventListener('input',e=>set({N:e.target.value.trim()||D.N},'nN'));
$('sN').addEventListener('input',e=>{const v=parseFloat(e.target.value);if(v>=0)set({sN:Math.min(9999,v)},'sN')});
$('hN').addEventListener('input',e=>{const v=parseFloat(e.target.value);if(v>=0)set({hN:Math.round(Math.min(168,v)*520/12)/10},'hN')});
$('jw').addEventListener('input',e=>{const v=parseFloat(e.target.value);if(v>=0&&v<1e5)set({jw:v,ja:0},'jw')});
for(const k of ['nN','sN','hN','jw','jf'])$(k).addEventListener('blur',()=>{tag='';setTimeout(draw)});
$('ja').onclick=()=>set({ja:1});
$('jf').addEventListener('input',e=>{const v=parseFloat(e.target.value);if(v>=0&&v<1e5)set({jf:v},'jf')});
for(const [b,t] of [['hcopy',0],['h2copy',1]])$(b).onclick=async()=>{const e=$(b).nextElementSibling;try{await navigator.clipboard.writeText(talk[t]);e.textContent='已複製'}catch{e.textContent='這裡不能複製，請改用截圖'}setTimeout(()=>e.textContent='',4000)};
$('zw').onchange=e=>set({zw:+e.target.value});$('za').onclick=()=>set({za:1});
$('addc').onclick=()=>{const i=K.find(i=>!S['k'+i]);if(!i)return;set({['k'+i]:'新項目',['c'+i]:0});$('k'+i).focus();$('k'+i).select()};
$('addj').onclick=()=>{const i=N.find(i=>!S['n'+i]);if(!i)return;set({['n'+i]:'新業務',['q'+i]:10,['w'+i]:0});$('n'+i).focus();$('n'+i).select()};
$('reset').onclick=()=>set({...D});$('undo').onclick=()=>{if(H.length){S=H.pop();tag='';save();draw()}};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(last);$('msg').textContent='已複製，可以貼到 LINE'}catch{$('msg').textContent='這裡不能複製，請改用截圖'}setTimeout(()=>$('msg').textContent='',4000)};
const start=d=>{let v=d?.S;if(!v)try{v=JSON.parse(localStorage.getItem(KEY))}catch{}S=clean(v);H=Array.isArray(d?.H)?d.H.map(clean):[];draw();shared?.load(true)};
draw();window.claude?.hot?.ready?window.claude.hot.ready(start):start();
// 兩個分頁：主頁，和開店後才用到的那一頁（網址有 #later、#out、#how2）
const side=i=>{for(const k of [0,1]){$('lx'+k).setAttribute('aria-pressed',k===i);$(k?'out':'in').hidden=k!==i}};for(const i of [0,1])$('lx'+i).onclick=()=>side(i);side(0);
{let on=null;const title=document.title,view=()=>{const h=location.hash.slice(1);if(h==='out')side(1);const l=['later','out','how2'].includes(h),first=on===null;if(l===on)return;on=l;$('home').hidden=l;$('later').hidden=!l;document.title=l?'開店之後｜'+title:title;const e=h&&h!=='later'&&h!=='home'&&$(h);if(e)e.scrollIntoView();else if(l||!first)scrollTo(0,0)};addEventListener('hashchange',view);view()}
globalThis.__partner={text:()=>last}; // 給截圖回報用
globalThis.__calc=calc;globalThis.__worth=worthAt;globalThis.__exit=exit;globalThis.__D=D;
}
document.querySelector('form').addEventListener('submit',e=>e.preventDefault());
