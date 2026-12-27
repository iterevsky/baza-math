'use strict';
const scope=self.registration.scope;
const prefix='baza100:'+new URL(scope).pathname+':';
const assetNames=['index.html','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png','icons/apple-touch-icon.png'];
const hashes={"index.html":"81584a659474ede0d7a2f63edea77a77026da354ece78bd45d7eeb26426a6e06","manifest.webmanifest":"86154f4c071935a173056f5d6fe1422d7deb0f6a2cbeab3ab03750935b21a1f0","icons/icon-192.png":"eb3aa5330ed4c578115be2a5566a2ce9cc8c98b8ff1b927ecd3866ec0f95e8ef","icons/icon-512.png":"9c30a5b0edde8cb422ea34c836aa1d213e2053fa22cc94248cac8264dfd5d66d","icons/icon-maskable-512.png":"8c2e1432d1879e51d1d69ceada5e48280d49fc105fdbe68e2de82565c5865912","icons/apple-touch-icon.png":"0c32cb32c1e376d0e6c51b1647732aef60a075527172baad686ceeb6941580b8"};
const cacheName=prefix+'5.0.1-81584a659474-48e8341c';
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName);
 const verified=await Promise.all(assetNames.map(async p=>{
  const url=new URL(p,scope).href;
  const response=await fetch(new Request(url,{cache:'reload'}));
  if(!response.ok)throw Error('Файл не загружен '+p);
  const digest=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer());
  const actual=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
  if(actual!==hashes[p])throw Error('Версия файла изменилась '+p);
  return [url,response]
 }));
 await Promise.all(verified.map(([url,response])=>cache.put(url,response)));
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
