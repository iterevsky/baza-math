'use strict';
const scope=self.registration.scope;
const prefix='baza100:'+new URL(scope).pathname+':';
const assetNames=['index.html','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png','icons/apple-touch-icon.png'];
const cacheName=prefix+'4.0.0-f333c327aae4';
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName);
 await cache.addAll(assetNames.map(p=>new Request(new URL(p,scope),{cache:'reload'})));
 await self.skipWaiting()
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==cacheName)await caches.delete(k);
 await clients.claim()
})()));
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return;
 const path=new URL(event.request.url);path.search='';path.hash='';
 const match=path.href===scope?'index.html':assetNames.find(n=>new URL(n,scope).href===path.href);
 if(!match)return;
 event.respondWith((async()=>{const cache=await caches.open(cacheName);return (await cache.match(new URL(match,scope).href))||fetch(event.request)})())
});
