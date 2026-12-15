(function () {
 'use strict';
 const C=window.BazaExamReview, $=x=>document.getElementById(x);
 const refs={}; for(const el of document.querySelectorAll('[id]')) refs[el.id]=el;
 const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))||f;}catch{return f;}};
 const save=(k,o)=>{try{localStorage.setItem(k,JSON.stringify(o));return true;}catch{return false;}};
 let active=null, current=null, grades={}, ticker=null;
 const lockOK=!!navigator.locks?.request;
 const underLock=async(key,fn)=>lockOK?navigator.locks.request(key,fn):false;
 const uid=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
 const stamp = d => d?.revision || (d ? 'legacy:'+d.form?.id+':'+d.started : null);
 function toast(msg,err=false){refs.notice.hidden=false;refs.notice.textContent=msg;refs.notice.classList.toggle('error',err);}
 function guard(fn){return async (...args)=>{try {await fn(...args);}catch(e){toast(e.message||'Не получилось прочитать файл.',true);}};}
 function on(id,ev,fn){$(id).addEventListener(ev,guard(fn));}
 function node(t,s,cl){const e=document.createElement(t);if(s!=null)e.textContent=s;if(cl)e.className=cl;return e;}
 async function json(input){let f=input.files[0];input.value='';if(!f)return null;if(f.size>600000)throw Error('Файл слишком велик. Поддерживается только JSON курса до 600 КБ.'); return JSON.parse((await f.text()).replace(/^\uFEFF/,''));}
 function writeFile(name,data){
   const u=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json;charset=utf-8'}));
   const el=node('a');el.href=u;el.download=name;document.body.append(el);el.click();el.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);
 }
 const parts={};
 const tabKey=C.draftKey+'.this-tab';
 const localDraft=()=>{try{return JSON.parse(sessionStorage.getItem(tabKey));}catch{return null;}};
 function tabDraft(d){try{if(d)sessionStorage.setItem(tabKey,JSON.stringify(d));else sessionStorage.removeItem(tabKey);}catch{}}

 function snapshot(d=active){
   return {form:d.form,wasSeen:d.wasSeen,started:d.started,draftId:d.draftId,
     answers:d.form.tasks.map(t=>parts[t.n].answer.value),
     attachments:d.form.tasks.filter(t=>parts[t.n].attachment?.checked).map(t=>t.n)};
 }
 async function sessionSave(){
   const d=active;if(!d?.started||d.finishing)return;
   tabDraft({...snapshot(d),revision:d.revision});
   if(!lockOK){$('draftInfo').textContent='Общее автосохранение недоступно. Скачай копию черновика.';return;}
   await underLock(C.draftKey,()=>{
     if(active!==d||d.finishing||d.conflict)return;
     const saved=read(C.draftKey,null);
     if(stamp(saved)!==d.revision){
       d.conflict=true;$('draftInfo').textContent='Другая вкладка изменила черновик. Эта вкладка не перезапишет его; скачай свою копию.';
       return;
     }
     const out={...snapshot(d),revision:uid()};
     if(save(C.draftKey,out)){d.revision=out.revision;tabDraft(out);$('draftInfo').textContent='Черновик сохранён на этом устройстве.';}
     else $('draftInfo').textContent='Черновик не сохранён. Скачай свою копию.';
   });
 }
 async function clearDraft(observed){
   if(!lockOK)return false;
   return underLock(C.draftKey,()=>{
     const saved=read(C.draftKey,null);
     if(!saved)return true;
     if(stamp(saved)!==observed)return false;
     localStorage.removeItem(C.draftKey);return true;
   });
 }
 function tick(){
   if(!active?.started)return;
   const left=Math.max(0,active.started+235*60000-Date.now()), sec=Math.ceil(left/1000);
   $('clock').textContent=left?String(Math.floor(sec/60))+':'+String(sec%60).padStart(2,'0'):'Время вышло. Чистовик заморожен.';
   if(!left){for(const o of Object.values(parts)){o.answer.readOnly=true;if(o.attachment)o.attachment.disabled=true;}clearInterval(ticker);}
 }
 function open(d){
   active={...d,draftId:d.draftId||uid(), revision:d.revision??null};$('load').hidden=true;$('session').hidden=false;$('tasks').replaceChildren();
   const form=d.form;
   $('tasks').append(node('h2',form.title));
   for(const t of form.tasks){
     const el=node('article',null,'task');
     el.append(node('h3','№ '+t.n+' · '+t.max+' '+(t.max===1?'балл':'балла')));
     el.append(node('div',t.statement,'statement'));
     const typed=node(t.n<=12?'input':'textarea');typed.id='answer-'+t.n;
     if(t.n<=12){typed.type='text';typed.autocomplete='off';typed.inputMode='text';}
     typed.maxLength=t.n<=12?80:12000;typed.value=d.answers?.[t.n-1]||'';
     const label=node('label',t.n<=12?'Чистовой ответ':'Письменное решение','answer');label.htmlFor=typed.id;typed.className='answer';
     typed.addEventListener('input',sessionSave);el.append(label,typed);
     let attach;
     if(t.n>=13){
       attach=node('input');attach.type='checkbox';attach.id='attach-'+t.n;attach.checked=(d.attachments||[]).includes(t.n);
       const l=node('label',null,'attachment');l.append(attach,document.createTextNode(' Решение на бумаге, приложу фото в чат'));el.append(l);
       attach.addEventListener('change',sessionSave);
     }
     parts[t.n]={answer:typed,attachment:attach};$('tasks').append(el);
   }
   sessionSave();tick();clearInterval(ticker);ticker=setInterval(tick,1000);
 }
 async function updateProgress(){
   if(!current)return;
   const state=current;
   const x=C.progress(state,grades.A,grades.B);
   return underLock(C.recordKey,()=>{
     const old=read(C.recordKey,{finished:[]});
     const list=Array.isArray(old.finished)?old.finished:[];
     const previous=list.find(z=>z && z.attemptId===x.attemptId);
     if(previous&&previous.gradeStatus!=='pending'&&x.gradeStatus==='pending')return true;
     const next=list.filter(z=>z && z.attemptId!==x.attemptId);
     // Avoid counting two sittings of the same packet as independent evidence.
     if(next.some(z=>z.formId===x.formId&&z.fresh))x.fresh=false;
     return save(C.recordKey,{finished:[...next,x].sort((l,r)=>l.completedAt.localeCompare(r.completedAt)).slice(-60)});
   });
 }
 async function showAttempt(a){
   current=a;grades={};$('downloads').hidden=false;
   $('attemptMeta').textContent='Сдано: '+a.form.title+' · '+a.minutes+' мин. · код '+a.attemptId.slice(0,12)+'.';
   if(!await updateProgress())toast('Общая история недоступна. Храни чистовик и оценки в скачанных файлах.',true);
   renderGrades();
 }
 function renderGrades(){
   const cmp=C.compare(current,grades.A,grades.B);
   const present=['A','B'].filter(x=>grades[x]).join(' / ');
   $('gradeState').textContent=cmp.gradeStatus==='agreed'?'Две Астры сошлись: '+cmp.strictScore+'/32 (учебный результат).':cmp.gradeStatus==='disputed'?'Спорные или неразборчивые задания: № '+cmp.conflicts.join(', ')+'. Общий балл не установлен.':'Ждём две независимые оценки.'+(present?' Загружена: '+present+'.':'');
   $('results').replaceChildren();
   if(!present)return;
   for(let i=0;i<19;i++){
     const el=node('article',null,'task'+(cmp.conflicts.includes(i+1)?' conflict':''));
     el.append(node('h3','№ '+(i+1)));
     for(const k of ['A','B']) if(grades[k]){
       const t=grades[k].items[i];el.append(node('p',k+': '+(t.points===null?'не оценено':t.points+'/'+C.max[i])+' · '+t.reason));
     }
     $('results').append(el);
   }
 }
 on('formFile','change',async()=>{
   active=null;$('start').disabled=true;$('formMeta').textContent='';
   const obj=await json($('formFile'));if(!obj)return;
   const f=C.form(obj);
   const started=read('baza100.astra-seen.v1',[]).includes(f.id);
   active={form:f, wasSeen:started};$('formMeta').textContent=f.title+' · 19 заданий · 235 минут'+(started?' · уже открывалась':'');
   $('start').disabled=false;
 });
 on('start','click',async()=>{
   if(!active?.form||active.started)return;
   if(!window.confirm('Начать отсчёт 235 минут? Условия откроются сейчас.'))return;
   const historyKey='baza100.astra-seen.v1', d=active;
   if(lockOK)await underLock(historyKey,()=>{
     const history=read(historyKey,[]);d.wasSeen=d.wasSeen||history.includes(d.form.id);
     save(historyKey,[...new Set([...history,d.form.id])].slice(-100));return true;
   });
   open({...d,started:Date.now(),revision:null});
 });
 function refreshResume(){
   const local=localDraft(),shared=read(C.draftKey,null);
   $('resume').hidden=!local&&!shared;$('resumeShared').hidden=!local||!shared;
 }
 refreshResume();
 function reopen(d){if(d)open({...d,revision:Object.hasOwn(d,'revision')?d.revision:stamp(d),form:C.form(d.form)});}
 on('resume','click',()=>reopen(localDraft()||read(C.draftKey,null)));
 on('resumeShared','click',()=>reopen(read(C.draftKey,null)));
 on('exportDraft','click',()=>{if(active?.started)writeFile(active.form.id+'-черновик.json',{schema:'baza100.draft.v1',...snapshot()});});
 on('draftFile','change',async()=>{
   const o=await json($('draftFile'));if(!o)return;
   if(o.schema!=='baza100.draft.v1'||!Number.isSafeInteger(o.started)||o.started>Date.now()||!Array.isArray(o.answers)||o.answers.length!==19||o.answers.some((x,i)=>typeof x!=='string'||x.length>(i<=11?80:12000)))throw Error('Неверный формат черновика.');
   const f=C.form(o.form);open({form:f,started:o.started,answers:o.answers,attachments:Array.isArray(o.attachments)?o.attachments:[],wasSeen:o.wasSeen===true,revision:null});
 });
 window.addEventListener('storage',ev=>{
   if(ev.key!==C.draftKey)return;
   refreshResume();
   if(active?.started&&stamp(read(C.draftKey,null))!==active.revision){
     active.conflict=true;$('draftInfo').textContent='Другая вкладка изменила черновик. Скачай копию этой вкладки, если хочешь сохранить её отдельно.';
   }
 });
 on('print','click',()=>window.print());
 on('submit','click', async ()=>{
   if(!active?.started)return;
   if(!window.confirm('Зафиксировать чистовой бланк? После этого изменить его нельзя.'))return;
   const payload={form:active.form, started:active.started, ended:Date.now(), fresh:$('fresh').checked&&!active.wasSeen, blind:$('blind').checked,timed:$('timed').checked,
     answers:active.form.tasks.map(t=>parts[t.n].answer.value),attachments:active.form.tasks.filter(t=>parts[t.n].attachment?.checked).map(t=>t.n)};
   const d=active;d.finishing=true;
   let a;try{a=await C.seal(payload);}catch(e){d.finishing=false;throw e;}
   clearInterval(ticker);active=null;tabDraft(null);
   const removed=!d.conflict&&await clearDraft(d.revision);
   if(!removed&&read(C.draftKey,null))toast('Чистовик сдан. Другой локальный черновик оставлен без изменений.');
   $('session').hidden=true;writeFile(a.form.id+'-чистовик.json',a);
   await showAttempt(a);location.hash='compare';
 });
 on('attemptFile','change',async()=>{const data=await json($('attemptFile')); if(data)await showAttempt(await C.attempt(data));});
 for(const [id,role] of [['getA','A'],['getB','B']]){
   on(id,'click',()=>writeFile(current.form.id+'-Астра-'+role+'.json',C.packet(current,role)));
 }
 on('getAttempt','click',()=>writeFile(current.form.id+'-чистовик.json',current));
 for(const role of ['A','B'])on('grade'+role,'change',async()=>{
   if(!current)return;
   const o=await json($('grade'+role));if(!o)return;
   grades[role]=C.verdict(o,current,role); if(!await updateProgress())toast('Оценки прочитаны, но история в этом браузере не сохранилась. Оставь JSON у себя.',true);renderGrades();
 });
 on('forget','click',async()=>{
   const observed=active?.started ? active.revision : stamp(read(C.draftKey,null));
   if(!window.confirm('Удалить только текущую версию черновика с устройства?'))return;
   if(!await clearDraft(observed)){toast('Удаление отменено: черновик изменился в другой вкладке либо сохранение недоступно. Скачай копию этой вкладки.',true);return;}
   if(active?.started){active=null;clearInterval(ticker);$('session').hidden=true;$('load').hidden=false;$('start').disabled=true;}
   tabDraft(null);refreshResume();toast('Черновик удалён. История оценок и скачанные файлы не затронуты.');
 });
 if(!window.isSecureContext || !crypto.subtle)toast('Для контрольной суммы открой страницу через HTTPS или штатный локальный сервер курса, не как файл.',true);
}());
