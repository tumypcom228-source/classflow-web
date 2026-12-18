const C="classflow-v1";
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png","apple-touch-icon.png"])).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET")return;e.respondWith(caches.match(r).then(h=>{const n=fetch(r).then(res=>{if(res&&res.ok&&(res.type==="basic"||res.type==="cors"))caches.open(C).then(c=>c.put(r,res.clone()));return res}).catch(()=>h);return h||n}))});
