const C='stories-v5',F=['./','index.html','core.js','app.js','tts.js','extra.js','studio.js','samples/samples.js','manifest.json','icon-192.png','icon-512.png'];
self.oninstall=e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>skipWaiting()));
self.onactivate=e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('stories-')&&n!==C).map(n=>caches.delete(n)))).then(()=>clients.claim()));
self.onfetch=e=>{const u=e.request.url;
 if(e.request.method==='GET'&&(u.startsWith('https://huggingface.co/supertone-oss-archive/')||u.startsWith('https://cdn.jsdelivr.net/')))return e.respondWith(caches.open('tts-model').then(async c=>{const hit=await c.match(u);if(hit)return hit;const r=await fetch(e.request);if(r.ok&&u.includes('jsdelivr'))c.put(u,r.clone());return r}));
 if(e.request.method!=='GET'||!e.request.url.startsWith(location.origin))return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const x=r.clone();caches.open(C).then(c=>c.put(e.request,x))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))};
