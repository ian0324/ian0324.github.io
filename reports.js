/* 看回報：老闆登入後台後才讀得到。內容是外面的人寫的，一律當文字顯示 */
const $=i=>document.getElementById(i),PAGES={'shop-partner':'合夥試算（公開版）','partner':'合夥試算（合夥人版）'};
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const call=async(p,body)=>{const r=await fetch('api/'+p,body?{method:'POST',headers:{'Content-Type':'application/json','X-Pos':'1'},body:JSON.stringify(body)}:{cache:'no-store'}),d=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(d.error||'連不上，請重新整理'),{status:r.status});return d};
let all=[],full=false;
function card(r){
 const c=el('div','rp'+(r.done?' done':'')),top=el('div','top'),at=r.at||{};
 top.append(el('b','',PAGES[at.page]||(at.page?String(at.page).slice(0,30):'店面 3D')),el('span','',new Date(r.t).toLocaleString('zh-TW',{hour12:false})),el('span','',r.who||'沒有留名字'));
 const on=[...new Set((Array.isArray(at.marks)?at.marks:[]).map(m=>m&&m.on).filter(Boolean))];if(on.length)top.append(el('span','','圈在：'+on.join('、')));
 const row=el('div','row'),see=el('button','','看截圖'),ok=el('button','','標成處理完');
 see.onclick=async()=>{see.disabled=true;try{const d=await call('report?id='+encodeURIComponent(r.id));for(const p of d.pics){const m=new Image();m.alt='回報的截圖';m.src='data:image/jpeg;base64,'+p;c.append(m)}see.remove()}catch(e){see.disabled=false;see.textContent=e.message}};
 ok.onclick=async()=>{ok.disabled=true;try{await call('reportdone',{id:r.id});r.done=true;draw()}catch(e){ok.disabled=false;ok.textContent=e.message}};
 row.append(see);if(!r.done)row.append(ok);c.append(top,el('p','note',r.note||'（沒有寫說明）'),row);return c;
}
function draw(){
 const n=all.filter(r=>!r.done).length,v=all.filter(r=>full||!r.done);
 $('sum').textContent=n?`還有 ${n} 筆沒處理`:'目前沒有要處理的回報';$('all').hidden=n===all.length;$('all').setAttribute('aria-pressed',full);$('list').replaceChildren(...v.map(card));
}
$('all').onclick=()=>{full=!full;draw()};
$('mk').onclick=async()=>{if(!$('mk').dataset.y){$('mk').dataset.y=1;$('mk').textContent='確定產生？舊的會失效，再按一次';return}
 $('mk').disabled=true;try{const d=await call('reportkey',{});$('kv').replaceChildren(el('code','',d.key),el('p','mut','只會顯示這一次，請馬上貼到設定裡。不要貼到聊天室。'))}catch(e){$('kv').textContent=e.message}
 $('mk').disabled=false;delete $('mk').dataset.y;$('mk').textContent='重新產生鑰匙'};
try{all=(await call('report')).reports.reverse();draw();$('key').hidden=false}
catch(e){$('sum').replaceChildren(e.status===403?'要用老闆帳號登入後台才看得到。':e.message+' ');const a=el('a','',' 去登入');a.href='./';if(e.status===403)$('sum').append(a)}
