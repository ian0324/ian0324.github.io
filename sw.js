// 斷線時也打得開頁面：平常用最新版，連不上才用上次存的
const C='pos-v13',B=new URL('./',location).pathname,F=['','app.js','book.js','pic.js','style.css','icon.svg','icon-back.svg','manifest.json','help'].map(x=>B+x);
addEventListener('install',e=>{skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(F)))});
addEventListener('activate',e=>e.waitUntil(clients.claim()));
addEventListener('fetch',e=>{const u=new URL(e.request.url);if(u.origin!==location.origin||u.pathname.startsWith(B+'api/')||e.request.method!=='GET')return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok&&F.includes(u.pathname)){const k=r.clone();e.waitUntil(caches.open(C).then(c=>c.put(u.pathname,k)))}return r}).catch(()=>caches.match(u.pathname).then(r=>r||Response.error())))});
