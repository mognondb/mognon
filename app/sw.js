const V='cmf-v91',F=['./','index.html','style.css','config.js','model.js','sync.js','app.js','extrato.js','notif.js','inteligencia.js','orcamento.js','cartao.js','planilha.js','native.js','aprende.js','vendor/pdf.min.js','vendor/pdf.worker.min.js','manifest.webmanifest','icons/icon-192.png','icons/juno.svg','privacidade.html','icons/icon-512.png',];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
// só arquivos do próprio app entram no cache; chamadas à API (dados financeiros) nunca
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;e.respondWith(fetch(e.request).then(r=>{const c=r.clone();caches.open(V).then(x=>x.put(e.request,c));return r}).catch(()=>caches.match(e.request)))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window'}).then(l=>l.length?l[0].focus():self.clients.openWindow('./')))});
