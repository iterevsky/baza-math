'use strict';
// Classic deferred scripts also work when someone opens index.html without a server.
const $=s=>document.querySelector(s), main=$('#main');
const els=(s,root=main)=>[...root.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const txtLines=v=>esc(Array.isArray(v)?v.join('\n'):v).replace(/\n/g,'<br>');
const nn=n=>String(n).padStart(2,'0'), sum=a=>a.reduce((s,n)=>s+Number(n||0),0);
const fmtTime=m=>{m=Math.max(0,Math.round(m));let h=Math.floor(m/60),r=m%60;return (h?h+' ч':'')+(h&&r?' ':'')+(r||!h?r+' мин':'')};
const signTime=n=>(n>0?'+':n<0?'−':'')+fmtTime(Math.abs(n));
const pct=(v,total)=>total>0?Math.max(0,Math.min(100,Math.round(100*v/total))):0;
const hero=(k,t,d='')=>`<section class="hero"><div class="eyebrow">${esc(k)}</div><h1>${esc(t)}</h1>${d?`<p>${txtLines(d)}</p>`:''}</section>`;
const card=(s,cls='')=>`<section class="card ${cls}">${s}</section>`;
const studyLink=(r,t)=>`<a class="primary study-cta" href="#${esc(r)}">${esc(t)}<span aria-hidden="true">→</span></a>`;
const tileLink=(r,t)=>`<a class="tile inline-link" href="#${esc(r)}">${esc(t)}</a>`;
const stat=(v,t)=>`<div class="tile"><div class="stat">${esc(v)}</div><small>${esc(t)}</small></div>`;
const pill=(t,c='')=>`<span class="pill ${c}">${esc(t)}</span>`;
const progress=(v,t)=>`<div class="progress" role="progressbar" aria-label="${esc(t)}" aria-valuenow="${v}" aria-valuemin="0" aria-valuemax="100"><i style="width:${v}%"></i></div>`;
const isRecord=v=>v&&typeof v==='object'&&!Array.isArray(v);
const STORAGE='baza100.v1';
const defaults=()=>({theme:'dark',done:{},practice:{},notes:{},exam:{},hours:{},review:{},attestation:{},attestation02:{},passport:{},mastery:{},blocks:{},written:{},checks:{},delays:{},errors:{},settings:{},work:{},recovery:{}});
let state=defaults(),storageOK=true,blocked=false;
let route='home',lastRoute=null,timer=null;
function stopTimer(){if(timer!==null)clearInterval(timer);timer=null}
function toast(t){let el=$('#toast');el.textContent=t;el.style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.style.display='none',4100)}
function alertSave(t){const el=$('#save-alert');el.hidden=!t;el.textContent=t||''}
function validate(raw){
  const obj=JSON.parse(raw,(k,v)=>{if(['__proto__','constructor','prototype'].includes(k))throw Error('object key');return v});
  if(!isRecord(obj))throw Error('state');
  const s=defaults();
  for(const k of Object.keys(s)){
    if(k==='theme'){s.theme=obj.theme==='light'?'light':'dark';continue}
    if(obj[k]!==undefined){if(!isRecord(obj[k]))throw Error(k);s[k]=obj[k]}
  }
  for(const k of ['practice','exam','checks','written','delays','errors','work']){
    for(const f of Object.values(s[k]))if(!isRecord(f))throw Error(k);
  }
  for(const k of ['exam','checks'])for(const f of Object.values(s[k])){
    if(!isRecord(f.answers)||f.start&&(!Number.isFinite(f.start)||Math.abs(f.start)>8.64e15))throw Error(k);
    for(const x of ['grades','causes','reasons'])if(f[x]!==undefined&&!isRecord(f[x]))throw Error(x);
  }
  for(const [d,h] of Object.entries(s.hours))if(!/^\d{4}-\d\d-\d\d$/.test(d)||!Number.isFinite(+h)||+h<0||+h>24)throw Error('hours');
  for(const k of ['done','notes','review','settings','passport','mastery','blocks','recovery']){
    for(const v of Object.values(s[k]))if(v!==null&&typeof v==='object')throw Error(k);
  }
  return s;
}
// The form can stay open for hours. A saved aggregate from another tab must
// never become this form's baseline until the form itself has been redrawn.
const freshProfile=()=>({...defaults(),settings:{startDate:''}});
let viewJSON='',lastRaw=null,writeConflict=false,lastWrite=null;
const snapshot=v=>JSON.stringify(v);
const sameValue=(a,b)=>a===b||snapshot(a)===snapshot(b);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k)?o[k]:undefined;
function mergeEdits(base,mine,theirs,path=[]){
  if(sameValue(base,mine))return theirs;
  if(sameValue(base,theirs)||sameValue(mine,theirs))return mine;
  // Never splice two timelines of the same exam, proof or graded attempt.
  // Different exercises, dates, notes and parts of a lesson stay independent.
  const atomic=path.length===2&&['checks','exam','practice','written','delays'].includes(path[0]);
  if(!atomic&&isRecord(mine)&&isRecord(theirs)&&(base===undefined||isRecord(base))){
    const before=base||{},out={};
    for(const k of new Set([...Object.keys(before),...Object.keys(mine),...Object.keys(theirs)])){
      const v=mergeEdits(own(before,k),own(mine,k),own(theirs,k),path.concat(k));
      if(v!==undefined)out[k]=v
    }
    return out
  }
  throw Object.assign(Error('concurrent edit'),{conflict:path.join('.')})
}
function mergedProfile(base,mine,theirs){
  const result=mergeEdits(base,mine,theirs);
  const active=s=>[...Object.values(s.exam),...Object.values(s.checks)].filter(e=>e.start&&!e.finish).length;
  if(active(result)>Math.max(1,active(theirs)))throw Object.assign(Error('two papers'),{conflict:'timer'});
  return result
}
function conflictNotice(path){
  if(writeConflict)return false;
  writeConflict=true;storageOK=false;stopTimer();
  const source=({notes:'заметка',written:'письменное решение',checks:'контрольная работа',exam:'контрольная работа',timer:'таймер работы',practice:'задача',delays:'проверка памяти',work:'запись урока'})[path.split('.')[0]]||'прогресс';
  alertSave('В другой вкладке изменилась та же запись ('+source+'). Автосохранение здесь остановлено. На устройстве осталась сохранённая версия. Скачай свой черновик перед обновлением страницы.');
  const el=$('#save-alert'),actions=document.createElement('div');
  actions.className='actions';
  const button=(label,fn)=>{const b=document.createElement('button');b.textContent=label;b.onclick=fn;actions.append(b)};
  button('Скачать мой черновик',()=>exportProfile(state,'baza100-draft.json'));
  button('Скачать сохранённое',()=>{try{exportProfile(validate(localStorage.getItem(STORAGE)),'baza100-device.json')}catch{toast('Не удалось прочитать сохранённую копию')}});
  button('Открыть сохранённое',()=>{
    if(!confirm('Несохранённый черновик этой вкладки пропадёт. Уже скачал его?'))return;
    writeConflict=false;location.reload()
  });
  el.append(actions);el.tabIndex=-1;el.focus();el.scrollIntoView({block:'center'});
  toast('Запись остановлена: сохрани свой черновик');return false
}
function readInitial(){
  try{
    lastRaw=localStorage.getItem(STORAGE);
    state=lastRaw===null?freshProfile():validate(lastRaw)
  }catch{
    storageOK=false;blocked=true;
    alertSave('Сохранённые данные недоступны. Исходник не перезаписан. Проверь настройки браузера или импортируй резервную копию в журнале.')
  }
  viewJSON=snapshot(state)
}
readInitial();
// Import and navigation may rebind the page. Ordinary input handlers keep
// their original nested objects (timer, draft, grade) until then.
function syncForRender(){
  if(!storageOK||blocked||writeConflict||viewJSON!==snapshot(state))return;
  try{
    const raw=localStorage.getItem(STORAGE);
    if(raw===lastRaw&&(!lastWrite||lastWrite.local===lastWrite.aggregate))return;
    const next=raw===null?freshProfile():validate(raw);
    const changedTheme=state.theme!==next.theme;
    state=next;if(changedTheme)theme();
    lastRaw=raw;viewJSON=snapshot(state);lastWrite=null
  }catch{storageOK=false;alertSave('Не удалось прочитать свежую версию. Скачай черновик через журнал до закрытия вкладки.')}
}
function storeProfile(previous,profile,local){
  const revision=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  let parent=null;
  try{if(previous)parent=JSON.parse(previous)._revision||null}catch{/* Explicit recovery of a broken old file. */}
  const raw=snapshot({...profile,_revision:revision,_parent:parent});
  localStorage.setItem(STORAGE,raw);
  lastWrite={parent,revision,previous,local,aggregate:snapshot(profile)};
  lastRaw=raw;viewJSON=local;storageOK=true;blocked=false;writeConflict=false;alertSave('');
  return true
}
function save(candidate=state,restore=false,expected){
  if(writeConflict&&!restore)return false;
  try{
    if(blocked&&!restore)throw Error('locked');
    if(!restore&&candidate.settings.startDate===''&&hasCourseRecord(candidate))candidate.settings.startDate=isoToday();
    const raw=localStorage.getItem(STORAGE),local=snapshot(candidate);
    if(restore){
      if(expected!==undefined&&raw!==expected){toast('Пока выбирали копию, данные изменились. Импорт отменён.');return false}
      return storeProfile(raw,candidate,local)
    }
    if(lastRaw!==null&&raw===null)return conflictNotice('deleted');
    let result=candidate;
    if(raw!==lastRaw||lastWrite&&lastWrite.local!==lastWrite.aggregate){
      result=mergedProfile(JSON.parse(viewJSON),JSON.parse(local),validate(raw))
    }
    return storeProfile(raw,result,local)
  }catch(err){
    if(err.conflict!==undefined)return conflictNotice(err.conflict);
    storageOK=false;
    if(!blocked)alertSave('Нет записи на устройство. Изменения пока в памяти: экспортируй JSON через журнал до закрытия вкладки.');
    toast('Не удалось сохранить в браузере');return false
  }
}
// Two browser processes can both read a snapshot before either one writes.
// Detect sibling revisions, not a normal later edit made after a new render.
window.addEventListener('storage',ev=>{
  if(ev.key!==STORAGE||writeConflict||!lastWrite||!ev.newValue)return;
  try{
    const raw=localStorage.getItem(STORAGE);
    if(!raw||raw===lastRaw)return;
    const current=JSON.parse(raw);
    if(current._parent!==lastWrite.parent||!current._revision||current._revision===lastWrite.revision)return;
    const base=lastWrite.previous?validate(lastWrite.previous):freshProfile(),latest=validate(raw);
    const combined=mergedProfile(base,JSON.parse(lastWrite.aggregate),latest);
    if(!sameValue(latest,combined)&&raw===localStorage.getItem(STORAGE))storeProfile(raw,combined,viewJSON)
  }catch(err){if(err.conflict!==undefined)conflictNotice(err.conflict);else conflictNotice('storage')}
});
window.addEventListener('beforeunload',ev=>{if(writeConflict){ev.preventDefault();ev.returnValue=''}});
function download(name,txt,type='text/plain'){const u=URL.createObjectURL(new Blob([txt],{type})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000)}
function exportProfile(profile,name='baza100-progress.json'){
  download(name,JSON.stringify({version:1,project:'baza-math',release:BAZA100.version,state:profile},null,2),'application/json')
}
function backup(){
  if(!storageOK||writeConflict||snapshot(state)!==viewJSON)return exportProfile(state,'baza100-draft.json');
  try{const raw=localStorage.getItem(STORAGE);exportProfile(raw?validate(raw):state)}
  catch{exportProfile(state,'baza100-draft.json')}
}
async function importBackup(file){
  try{
    if(!file||file.size>8000000)throw Error('size');
    const expected=localStorage.getItem(STORAGE);
    const parsed=JSON.parse(await file.text());
    if(parsed.version!==1||parsed.project&&parsed.project!=='baza-math'||!isRecord(parsed.state)||!['done','practice','notes','exam'].every(k=>isRecord(parsed.state[k])))throw Error('type');
    const s=validate(JSON.stringify(parsed.state));
    if(!confirm('Заменить прогресс в этом браузере? В копии отмечено уроков: '+Object.values(s.done).filter(Boolean).length+'. Текущие данные заменятся целиком.'))return;
    if(!save(s,true,expected))return;
    state=s;theme();render();toast('Копия импортирована');
  }catch{toast('Не удалось прочитать копию БАЗА. Математика. Старые данные сохранены.')}
}
async function copy(t){
  try{await navigator.clipboard.writeText(t);toast('Скопировано')}
  catch{const a=document.createElement('textarea');a.value=t;document.body.append(a);a.select();try{if(!document.execCommand('copy'))throw Error();toast('Скопировано')}catch{download('baza-text.txt',t);toast('Буфер недоступен. Текст сохранён в файл.')}finally{a.remove()}}
}
function theme(){
  document.documentElement.dataset.theme=state.theme;
  $('meta[name=theme-color]').content=state.theme==='light'?'#f4f7fa':'#101722';
  $('#theme').setAttribute('aria-label',state.theme==='dark'?'Включить светлую тему':'Включить тёмную тему')
}
const dayNames=['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'];
const DAY=86400000,localISO=d=>[d.getFullYear(),nn(d.getMonth()+1),nn(d.getDate())].join('-');
const isoToday=()=>localISO(new Date());
const validDay=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const serialISO=s=>Math.floor(Date.parse(s+'T00:00:00Z')/DAY);
const addDate=(iso,n)=>new Date((serialISO(iso)+n)*DAY).toISOString().slice(0,10);
const dateText=(day,year=false)=>new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',...(year?{year:'numeric'}:{}),timeZone:'UTC'}).format(new Date(day+'T00:00:00Z'));
const initialStart='2026-12-07';
// Existing 1.0 and older copies have no startDate key: keep their original
// schedule. An explicitly blank key is a new profile preview, not week 2.
const hasCourseRecord=s=>Object.values(s.done).some(Boolean)||Object.values(s.blocks).some(Boolean)||
  Object.values(s.work).some(x=>x.minutes>0||x.proof)||[...Object.values(s.exam),...Object.values(s.checks)].some(x=>x.start||x.finish);
const startPending=()=>state.settings.startDate==='';
const personalStart=()=>startPending()?isoToday():validDay(state.settings.startDate)?state.settings.startDate:initialStart;
const weekStart=n=>addDate(personalStart(),7*(n-1));
const weekday=(iso,short=false)=>(short?['Пн','Вт','Ср','Чт','Пт','Сб','Вс']:dayNames)[((serialISO(iso)+3)%7+7)%7];
const dueISO=(n,d)=>addDate(weekStart(n),d-1);
const target=()=>validDay(state.settings.examDate)?state.settings.examDate:BAZA100.map.examDate;
function calendar(now=new Date()){
  const today=localISO(now),offset=serialISO(today)-serialISO(weekStart(1));
  const week=Math.floor(offset/7)+1,day=((offset%7)+7)%7+1;
  const left=serialISO(target())-serialISO(today);
  return {today,offset,week,day,left,past:left<0,activeWeek:Math.min(26,Math.max(1,week))}
}
const ALL=BAZA100.lessons, byId=Object.fromEntries(ALL.map(l=>[l.id,l]));
const MODULES=BAZA100.weeks.map(w=>{
  let n=w.week, lessons=ALL.filter(l=>l.week===n);
  return {...w,n,lessons,retakeTasks:w.retake,route:n===1?'week':'week'+nn(n),practice:n===1?'practice':'practice'+nn(n),examRoute:'exam'+nn(n),retake:'retake'+nn(n)}
});
const moduleOf=l=>MODULES[l.week-1],PLAN=MODULES.map(w=>w.title);
// The calendar keeps old storage keys as history. New tasks receive distinct keys;
 // a mark for a previous training paper must not silently complete an independent slot.
const latestFullStart=(exam=target())=>addDate(exam,-182);
const studyBlockCalendar=(w,d)=>{
  const ordinary=d.blocks.map((b,i)=>({...b,id:[w.n,d.day,i].join('.'),week:w.n,day:d.day,get date(){return dueISO(w.n,d.day)},lessonIds:b.lessonIds||[]}));
  if(w.n===16){
    for(const b of ordinary){
      if(d.day<=5&&b.kind==='review')b.minutes-=10; // 5 × 10 minutes
      if(d.day===6&&b.kind==='control'){
        Object.assign(b,{id:'16.6.90',minutes:235,independentSlot:'rehearsal',assessmentId:null,
          action:'Первая полная разведка: 235 минут. Темы, которых ещё не было, запиши отдельно; не используй их для вывода о готовности. Письменное можно оценить в двух независимых сеансах Астры.'});
      }
    }
    return ordinary.filter(b=>!(d.day===6&&b.kind==='review')); // another 75 minutes
  }
  for(const b of ordinary){
    if((w.n===23&&b.mockId==='m02')||(w.n===24&&b.mockId==='m04')||(w.n===25&&b.mockId==='m05')){
      const form=['A','B','C'][w.n-23];
      Object.assign(b,{id:[w.n,d.day,90].join('.'),practiceMock:b.mockId,mockId:null,independentSlot:form,
        action:'Новый вариант '+form+' · 235 минут. Не бери условия m01–m06, если они знакомы. Чистовик и фото чертежей оцениваются в двух независимых сеансах Астры. Без готовности по ещё не изученным темам это разведка, а не зачёт серии.'});
    }
    if(w.n===26&&b.mockId==='m06'){
      // Keep the original time available, but do not turn it into a new, mandatory test.
      Object.assign(b,{id:'26.1.90',practiceMock:b.mockId,mockId:null,kind:'reserve',
         action:'Защищённое окно. Нужен повтор после срыва серии? Используй его только если готовый новый вариант и время на разбор доступны. Иначе — короткая работа над конкретными потерями и отдых. Не переносить сюда старые долги.'});
    }
  }
  return ordinary;
};
const blockList=MODULES.flatMap(w=>w.days.flatMap(d=>studyBlockCalendar(w,d)));
const countsDone=ls=>ls.filter(l=>state.done[l.id]).length;
const lessonLink=id=>byId[id]?`<a href="#lesson-${esc(id)}">${esc(id)}. ${esc(byId[id].title)}</a>`:'';
function numberPair(raw){
  const s=String(raw??'').trim().replace(/[−–]/g,'-').replace(/,/g,'.').replace(/\s*[:/]\s*/g,'/');
  if(s.length>100||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:\/[-+]?(?:\d+(?:\.\d*)?|\.\d+))?$/.test(s))return null;
  const parse=v=>[BigInt(v.replace('.','')),10n**BigInt((v.split('.')[1]||'').length)];
  const [a,b='1']=s.split('/'),[p,q]=parse(a),[r,t]=parse(b);
  return r===0n?null:[p*t,q*r];
}
function equal(v,solution){let a=numberPair(v),b=numberPair(solution);return !!a&&!!b&&a[0]*b[1]===b[0]*a[1]}
const qid=(l,i)=>'l'+l.id+'-'+i;
const taskBank=new Map();
for(const l of ALL)l.tasks.forEach((q,i)=>taskBank.set(qid(l,i),{q,id:qid(l,i),l,i}));
const causes=['Вычисления','Знак или скобки','Не вижу метод','Не прочёл условие','Пропуск в доказательстве','ОДЗ или отбор','Не хватило времени','Формат бланка','Другое'];
function causeSelector(id,current){
  return `<label>Где впервые пошло не так?<select data-cause="${esc(id)}"><option value="">Выбрать причину</option>${causes.map(c=>`<option${current===c?' selected':''}>${esc(c)}</option>`).join('')}</select></label>`
}
function causeBind(root=main){
  els('[data-cause]',root).forEach(el=>el.onchange=()=>{let k=el.dataset.cause;state.errors[k]={...state.errors[k],cause:el.value,date:isoToday()};save()});
}
function markError(id,extra={}){state.errors[id]={...state.errors[id],...extra,date:isoToday(),fixed:false};state.review[id]=false}
