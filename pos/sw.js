// 舊收銀台的離線快取，用不到了，自己移除
addEventListener('install',()=>skipWaiting());
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('pos-')).map(x=>caches.delete(x)))).then(()=>registration.unregister())));
