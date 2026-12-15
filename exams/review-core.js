/* БАЗА.100: автономный, без фоновой отправки, протокол независимой проверки. */
(function (target) {
  'use strict';
  const max = Object.freeze([1,1,1,1,1,1,1,1,1,1,1,1,2,3,2,2,3,4,4]);
  const recordKey = 'baza100.astra-reviews.v1';
  const draftKey = 'baza100.astra-draft.v1';
  const idRE = /^[A-Za-z0-9][A-Za-z0-9_.-]{2,63}$/;
  const finite = n => Number.isFinite(n);
  const req = (ok, m) => { if (!ok) throw Error(m); };
  const clean = (s, limit, min=1) => {
    req(typeof s==='string' && s.trim().length>=min && s.length<=limit, 'Неверное или слишком длинное текстовое поле.');
    return s.trim();
  };
  const known = (o, fields) => Object.keys(o).every(k=>fields.includes(k));
  function form(o) {
    req(o && o.schema==='baza100.form.v1' && known(o,['schema','id','title','taskSource','duration','tasks']), 'Неверный формат формы.');
    req(idRE.test(o.id) && o.duration===235 && Array.isArray(o.tasks) && o.tasks.length===19, 'Нужна полная форма: 19 задач, 235 минут.');
    let s=o.taskSource;
    req(s && known(s,['title','url','kind','criteriaVersion']) && ['original','official'].includes(s.kind), 'У формы нет проверяемого происхождения.');
    const url=clean(s.url||'',500,s.kind==='official'?1:0);
    if (url) req(/^https:\/\//.test(url), 'Источник должен быть https.');
    s={title:clean(s.title,220),url,kind:s.kind,criteriaVersion:clean(s.criteriaVersion,100)};
    const tasks=o.tasks.map((t,i)=>{
      req(t && known(t,['n','max','statement','criterionId','criteria']) && t.n===i+1 && t.max===max[i], 'Позиция или число баллов не совпали со спецификацией.');
      return {n:t.n,max:t.max,statement:clean(t.statement,4800),criterionId:clean(t.criterionId,120),criteria:clean(t.criteria,2200)};
    });
    return {schema:o.schema,id:o.id,title:clean(o.title,160),taskSource:s,duration:235,tasks};
  }
  const canonical = x => !x || typeof x!=='object' ? JSON.stringify(x) : Array.isArray(x) ? '['+x.map(canonical).join(',')+']' : '{'+Object.keys(x).sort().filter(k=>x[k]!==undefined).map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
  async function digest(x) {
    const enc=new TextEncoder().encode(canonical(x));
    const buf=await crypto.subtle.digest('SHA-256',enc);
    return Array.from(new Uint8Array(buf),x=>x.toString(16).padStart(2,'0')).join('');
  }
  async function seal(data) {
    const f=form(data.form), started=data.started, ended=data.ended;
    req(Number.isSafeInteger(started) && Number.isSafeInteger(ended) && ended>=started, 'Неверные отметки времени.');
    req(Array.isArray(data.answers) && data.answers.length===19, 'Нужны две части бланка.');
    const work=data.answers.map((x,i)=>({n:i+1,text:clean(x,max[i]===1?80:12000,0)}));
    const attachments=Array.from(data.attachments||[], x=>Number(x));
    req(attachments.length<=7 && new Set(attachments).size===attachments.length && attachments.every(n=>Number.isInteger(n)&&n>=13&&n<=19), 'Отметь номера приложенных письменных работ.');
    req(work.some(x=>x.text) || attachments.length>0,'Работа пуста; нечего сдавать.');
    const declarations={fresh:data.fresh===true, blind:data.blind===true, timed:data.timed===true && (ended-started)<=235*60000};
    const body={schema:'baza100.attempt.v1', form:f, work, attachments, declaration:declarations, startedAt:new Date(started).toISOString(), endedAt:new Date(ended).toISOString(), minutes:Math.ceil((ended-started)/60000)};
    return {...body, attemptId:await digest(body)};
  }
  async function attempt(o) {
    req(o && o.schema==='baza100.attempt.v1' && typeof o.attemptId==='string', 'Неверный формат работы.');
    let a=await seal({form:o.form,started:Date.parse(o.startedAt),ended:Date.parse(o.endedAt),answers:o.work?.map((w,i)=>{
      req(w && w.n===i+1, 'Нарушен порядок бланка.'); return w.text;
    }), attachments:o.attachments,fresh:o.declaration?.fresh,blind:o.declaration?.blind,timed:o.declaration?.timed});
    req(canonical(o)===canonical(a), 'Работа изменена после сдачи или не совпадает с оригиналом.');
    return a;
  }
  function verdict(o,a,role) {
    req(o && o.schema==='baza100.astra-grade.v1' && o.attemptId===a.attemptId && o.formId===a.form.id && o.role===role, 'Оценка не от этой работы или не того проверяющего.');
    req(Array.isArray(o.items)&&o.items.length===19,'Нужны оценки по всем 19 заданиям.');
    return {schema:o.schema, attemptId:o.attemptId, formId:o.formId,role, items:o.items.map((t,i)=>{
      req(t && t.n===i+1 && (t.points===null || Number.isInteger(t.points)&&t.points>=0&&t.points<=max[i]),'Недопустимый балл для задания.');
      req(t.criterionId===a.form.tasks[i].criterionId,'В оценке указаны другие критерии.');
      return {n:t.n,points:t.points,criterionId:t.criterionId,reason:clean(t.reason,1800)};
    })};
  }
  function compare(a,A,B) {
    if (!A || !B) return {gradeStatus:'pending',strictScore:null, conflicts:[]};
    A=verdict(A,a,'A'); B=verdict(B,a,'B');
    const conflicts=A.items.filter((x,i)=>x.points===null||B.items[i].points===null||x.points!==B.items[i].points).map(x=>x.n);
    return {gradeStatus:conflicts.length?'disputed':'agreed', strictScore:conflicts.length?null:A.items.reduce((n,x)=>n+x.points,0), conflicts};
  }
  function packet(a, role) {
    req(role==='A'||role==='B', 'Укажи A или B.');
    return {schema:'baza100.astra-request.v1',role,attemptId:a.attemptId,formId:a.form.id,source:a.form.taskSource, tasks:a.form.tasks, work:a.work,attachments:a.attachments};
  }
  function progress(a, A, B) {
    const c=compare(a,A,B);
    return {formId:a.form.id,attemptId:a.attemptId,strictScore:c.strictScore,gradeStatus:c.gradeStatus,
      fresh:a.declaration.fresh,blind:a.declaration.blind,timed:a.declaration.timed,minutes:a.minutes,completedAt:a.endedAt,reviewMode:'astra-double',notOfficial:true};
  }
  target.BazaExamReview={max,recordKey,draftKey,form,seal,attempt,verdict,compare,packet,progress,digest};
})(typeof window==='undefined'?globalThis:window);
