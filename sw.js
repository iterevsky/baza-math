'use strict';
const SCOPE=self.registration.scope;
const PREFIX='baza100:'+new URL(SCOPE).pathname+':';
const CACHE=PREFIX+"1.2.0-388a3ac0edbb";
const FILES=["./","./index.html","./manifest.webmanifest","./icons/apple-touch-icon.png","./icons/icon-192.png","./icons/icon-512.png","./icons/icon-maskable-512.png","./exam-review.html","./exams/review.css","./exams/review-core.js","./exams/review-ui.js","./methodology/bridges.html","./styles/bridges.css","./methodology/ASTRA_REVIEW.md","./styles/app.css?v=232992e42bc3","./styles/course.css?v=73038d8285c2","./weeks/coverage.js?v=15bb8ad57cb1","./weeks/week01.js?v=8db5144a6c98","./weeks/week02.js?v=3f8dff26c7aa","./weeks/week03.js?v=37d733442a9a","./weeks/week04.js?v=96b85abf922a","./weeks/week05.js?v=1f10bbaa4e9c","./weeks/week06.js?v=4dba62f62dba","./weeks/week07.js?v=c5df598c011d","./weeks/week08.js?v=b0d743499d5b","./weeks/week09.js?v=77d3caaa0451","./weeks/week10.js?v=beb7e94e3af3","./weeks/week11.js?v=d80af4f4eb00","./weeks/week12.js?v=c8d77e3e99cf","./weeks/week13.js?v=a72d0a600f81","./weeks/week14.js?v=aed817a851a4","./weeks/week15.js?v=c1570329bab1","./weeks/week16.js?v=abe4527e1bae","./weeks/week17.js?v=d4d567948764","./weeks/week18.js?v=404bfc29b048","./weeks/week19.js?v=0874300daea0","./weeks/week20.js?v=40fcfcf5e8b5","./weeks/week21.js?v=5e7509c60b2a","./weeks/week22.js?v=00c5fd0346cd","./weeks/week23.js?v=bda4188077bc","./weeks/week24.js?v=383946573c9d","./weeks/week25.js?v=5e9d74efc276","./weeks/week26.js?v=8c88bf113183","./weeks/transfer.js?v=bec113f01f77","./weeks/delayed.js?v=7367e46e0829","./exams/assessments.js?v=22bfaf587025","./exams/profile.js?v=856010117db8","./exams/written.js?v=25034912bc8d","./engine/labs.js?v=74c13e1e0b23","./engine/week02-labs.js?v=9f52481fec42","./engine/models.js?v=aa2eb49225b8","./engine/core.js?v=58d73477a6a1","./engine/learn.js?v=10d3aa0099f9","./engine/checks.js?v=e5459e8de8ed","./engine/written.js?v=07713a352d03","./engine/coach.js?v=005e7ac9a428","./engine/progress.js?v=404c3ece8aa7","./engine/app.js?v=e91683ffeeae"];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const c=await caches.open(CACHE);
  await c.addAll(FILES.map(u=>new Request(new URL(u,SCOPE),{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const own=k=>k.startsWith(PREFIX)||
    (new URL(SCOPE).pathname==='/baza-math/' && /^baza100-v0\.[12]\.\d+$/.test(k));
  await Promise.all((await caches.keys()).filter(k=>own(k)&&k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const r=event.request, url=new URL(r.url);
  if(r.method!=='GET'||url.origin!==self.location.origin||!r.url.startsWith(SCOPE))return;
  if(r.mode==='navigate'){
    event.respondWith((async()=>{
      const c=await caches.open(CACHE);
      try{const res=await fetch(r);if(res.ok)return res;}catch{}
      const dest=url.pathname.slice(new URL(SCOPE).pathname.length);
      const document=['exam-review.html','methodology/bridges.html','methodology/ASTRA_REVIEW.md'].includes(dest)?'./'+dest:'./index.html';
      return (await c.match(document))||Response.error();
    })());return;
  }
  event.respondWith(caches.open(CACHE).then(async c=>await c.match(r)||fetch(r)));
});
