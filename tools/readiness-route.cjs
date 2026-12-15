'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..');
const exe=process.env.CHROME_BIN||path.resolve(root,'../../morwork/chrome/chrome');
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://local');const f=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f))return res.writeHead(404).end();
 const ct={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'}[path.extname(f)];
 if(ct)res.setHeader('Content-Type',ct);res.end(fs.readFileSync(f));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';
 const browser=await chromium.launch({headless:true,executablePath:exe,args:['--no-sandbox','--disable-dev-shm-usage']});const faults=[];
 async function open(date,profile,href='home'){
  const ctx=await browser.newContext({viewport:{width:390,height:844},timezoneId:'Europe/Moscow',serviceWorkers:'block'});
  const p=await ctx.newPage();p.on('pageerror',e=>faults.push(e.stack||String(e)));
  if(profile)await p.addInitScript(s=>{if(!localStorage.getItem('baza100.v1'))localStorage.setItem('baza100.v1',JSON.stringify(s))},profile);
  await p.clock.install({time:new Date(date+'T12:00:00+03:00')});
  await p.goto(base+'#'+href);await p.locator('#main h1').waitFor();
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390,'page holds mobile width');
  return p;
 }
 const merge={settings:{startDate:'2026-12-15',examDate:'2027-06-07'},notes:{'01':'durable draft'},done:{'01':true}};
 const p=await open('2026-12-15',merge);
 async function evaluate(src, data){return p.evaluate(src,data)}
 const read=await evaluate(()=>({h:coachStats().label,conflict:coachStats().dateConflict,total:coachStats().total,
   w16:blockTotal(blocksFor(16)),w16d6:blockTotal(blocksFor(16,6)),w26:blockTotal(blocksFor(26)),
   totalWithReserve:blockTotal(blockList,true),keys:[16,23,24,25].map(w=>blocksFor(w).filter(b=>b.independentSlot).map(b=>[b.id,b.independentSlot,b.minutes]))}));
 assert.equal(read.h,'План выходит за дату');assert.equal(read.conflict,915);assert.equal(read.w16,1500);assert.equal(read.w16d6,300);
 assert.deepEqual(read.keys.map(x=>x[0].slice(1)),[['rehearsal',235],['A',235],['B',235],['C',235]]);
 assert.equal(read.totalWithReserve,43680);assert.equal(read.total,38415);
 console.log('PASS calendar exact',read);
 const at=await evaluate(()=>{const e={answers:Object.fromEntries(papers.get('checkin').tasks.map((t,i)=>[i,i===11?'':String(t.a)])),start:Date.now()-300000,finish:new Date().toISOString()};state.checks.checkin=e;state.done={};return {group:diagnosticGroups(paperSummary(papers.get('checkin'))).later.map(l=>l.id),score:paperSummary(papers.get('checkin')).score,next:diagnosticNext(paperSummary(papers.get('checkin')))}});
 assert.equal(at.score,13);assert.ok(at.group.includes('74'));assert.ok(at.next[0].startsWith('lesson-01'));console.log('PASS late log stays later',at);
 const zero=await evaluate(()=>{state.checks.checkin.answers={};return diagnosticNext(paperSummary(papers.get('checkin')))});
 assert.equal(zero[0],'lesson-01');const perfect=await evaluate(()=>{state.checks.checkin.answers=Object.fromEntries(papers.get('checkin').tasks.map((t,i)=>[i,String(t.a)]));return diagnosticNext(paperSummary(papers.get('checkin')))});
 assert.ok(perfect[0].startsWith('lesson-01'));console.log('PASS low/high foundations');
 const timing=await evaluate(()=>{
    const w=11,bs=blocksFor(w);for(const n of ['58','59','60']){
      for(const b of blocksFor(byId[n].week))if(b.lessonIds.includes(n)&&['learn','practice'].includes(b.kind))state.blocks[b.id]=true;
      state.work[n]={minutes:1.35*byId[n].minutes,loggedAt:new Date().toISOString()};
    }
    state.passport.hours=28;
    return {d:timingEstimate(w),f:timingForecast({c:{activeWeek:w}})};
 });
 assert.equal(timing.d.forecast,1877);assert.equal(timing.d.overhead,425);assert.match(timing.f,/31 ч 17 мин/);assert.match(timing.f,/3 ч 17 мин/);console.log('PASS whole week forecast',timing);
 const legacy=await evaluate(()=>{
   const p=papers.get('m01'),answers={},grades={};
   p.tasks.forEach((t,i)=>{answers[i]=i<12?String(t.a):'Мой текст'; if(i>=12)grades[i]=t.points});
   state.checks.m01={answers,grades,start:Date.now()-10000,finish:new Date().toISOString(),
     fresh:true,solo:true,timed:true,reviewed:true};
   return {raw:paperSummary(p).score,external:astraSeries().series};
 });
 assert.equal(legacy.raw,32);assert.equal(legacy.external,0);console.log('PASS old perfect mock does not count as independent series');
 const ledger=await evaluate(()=>{
  const shape=(num,extra={})=>({formId:'t'+num,strictScore:32,gradeStatus:'agreed',fresh:true,blind:true,timed:true,minutes:230,completedAt:'2027-05-'+(20+num)+'T10:00:00.000Z',...extra});
  localStorage.setItem('baza100.astra-reviews.v1',JSON.stringify({finished:[shape(1),shape(2),shape(3)]}));const full=astraSeries();
  localStorage.setItem('baza100.astra-reviews.v1',JSON.stringify({finished:[shape(1),shape(2),shape(3,{gradeStatus:'disputed',strictScore:null})]}));
  return {full,fail:astraSeries()};
 });
 assert.equal(ledger.full.series,3);assert.equal(ledger.fail.series,0);assert.equal(ledger.fail.pending,1);console.log('PASS strict series requires agreed assessment');
 await p.goto(base+'#astra-review');await p.locator('a[href="exam-review.html#rehearsal"]').waitFor();
 await p.goto(base+'#bridge-sine');await p.locator('#sine-bridge').selectOption('3');await p.locator('#sine-check').click();assert.match(await p.locator('#sine-result').textContent(),/Не совпадает/);
 await p.locator('#sine-bridge').selectOption('2');await p.locator('#sine-check').click();assert.match(await p.locator('#sine-result').textContent(),/Выбор верен/);
 assert.equal(await evaluate(()=>JSON.parse(localStorage.getItem(STORAGE)).notes['01']),'durable draft'); console.log('PASS sine bridge + legacy note');
 await p.goto(base+'#pace');assert.match(await p.locator('#main').innerText(),/15 ч 15 мин/);
 await p.goto(base+'#week16-d6');assert.match(await p.locator('#day-6').innerText(),/Первая полная разведка: 235 минут/);
 await p.goto(base+'#week23-d6');assert.match(await p.locator('#day-6').innerText(),/Новый вариант A · 235 минут/);
 await p.goto(base+'#week26-d1');assert.match(await p.locator('#day-1').innerText(),/Защищённое окно/);
 await evaluate(()=>{BAZA100.transfer=[{id:'transfer-w01-test',week:1,minutes:20,question:'Задача проверки интерфейса',criteriaPublic:['Критерий после записи']}]});
 await p.evaluate(()=>location.hash='#gate-01');await p.locator('#transfer-answer').waitFor();
 assert.equal(await p.locator('#transfer-criteria').innerText(),'');
 await p.locator('#transfer-answer').fill('Сначала объясню, затем посчитаю.');
 await p.locator('#transfer-save').click();assert.match(await p.locator('#transfer-criteria').innerText(),/Что проверять/);
 const gate=await evaluate(()=>JSON.parse(localStorage.getItem(STORAGE)).work['weekly-transfer-w01-test']);
 assert.equal(gate.solution,'Сначала объясню, затем посчитаю.');assert.ok(!Object.hasOwn(gate,'score'));
 console.log('PASS transfer saves before criteria, no faux grade');
 const early=await open('2026-12-07',{settings:{startDate:'2026-12-07',examDate:'2027-06-07'}},'pace');
 assert.equal(await early.evaluate(()=>coachStats().dateConflict),0);
 const jan=await open('2027-01-04',{settings:{startDate:'2027-01-04',examDate:'2027-06-07'},notes:{'01':'past'}},'passport');
 assert.equal(await jan.locator('#use-anchor').isDisabled(),true);
 await jan.locator('#target-date').fill('2026-12-06');
 await jan.locator('#psave').click();
 const current=await jan.evaluate(()=>JSON.parse(localStorage.getItem(STORAGE)));
 assert.equal(current.settings.startDate,'2027-01-04');assert.equal(current.settings.examDate,'2027-06-07');assert.equal(current.notes['01'],'past');

 assert.match(await jan.locator('#date-preview').innerText(),/Последний день/);
 console.log('PASS start at deadline and no retroactive rewrite');
 assert.equal(faults.length,0,faults.join('\n'));console.log('PASS integrated mobile playback');
 await browser.close();server.close();
})().catch(err=>{console.error(err);server.close();process.exit(1)});
