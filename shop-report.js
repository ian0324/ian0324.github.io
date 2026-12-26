/* 截圖回報：截圖 → 圈起來 → 打字 → 送出，也可以複製或存圖。只有按「送出回報」才會傳出去。做法和收件的地方跟 shop3d/report.js 一樣 */
{
const $=i=>document.getElementById(i),dlg=$('rp-sheet'),pad=$('rp-pad'),pg=pad.getContext('2d');
const API='https://ian777.pythonanywhere.com/pos/api/report',PAGE='shop-partner';
let shot=null,lines=[],cur=null,spots=[],view={},busy=false;
const say=(t,bad)=>{$('rp-msg').textContent=t;$('rp-msg').className=bad==='ok'?'ok':bad?'bad':'';if(t)$('rp-msg').scrollIntoView({block:'nearest'})};

/* 把現在看到的畫面重畫一次變成圖。不用外部服務，也不用瀏覽器的分享螢幕權限 */
async function capture(){
 const W=document.documentElement.clientWidth,H=innerHeight,b=document.body.cloneNode(true);
 const from=document.body.querySelectorAll('input,select'),to=b.querySelectorAll('input,select');
 from.forEach((e,i)=>{if(e.tagName==='SELECT')[...to[i].options].forEach((o,j)=>o.toggleAttribute('selected',j===e.selectedIndex));else{to[i].setAttribute('value',e.value);if(e.type==='checkbox')to[i].toggleAttribute('checked',e.checked)}});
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
