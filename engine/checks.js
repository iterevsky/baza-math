'use strict';
// Timed local work. A self-evaluation is never presented as an official exam result.
const papers=new Map();
for(const [id,a] of Object.entries(ASSESSMENTS)){
  papers.set(id,{id,legacy:true,title:a.title,minutes:a.minutes,desc:a.desc,tasks:a.items.map(([tag,q,long],i)=>({q,tag,n:i+1,points:long?3:1,written:!!long})),total:id==='diagnostic'?null:30})
}
const DQ=Array.isArray(BAZA100.diagnosis)?BAZA100.diagnosis:BAZA100.diagnosis.tasks;
papers.set('checkin',{id:'checkin',title:'Короткая диагностика',desc:'По две минуты на задачу, ещё две на проверку. Если метод незнаком, пропусти задачу. После сдачи увидишь, с каких тем начать. Это не прогноз баллов.',minutes:30,tasks:DQ,total:DQ.length});
for(const m of BAZA100.mocks)papers.set(m.id,{...m,mock:true,desc:'Авторский пробник по структуре профильного ЕГЭ. Одна попытка в журнале. Без калькулятора, подсказок и пауз. Во второй части понадобится обоснование.'});
for(const w of MODULES){
  const c=blockList.find(b=>b.week===w.n&&b.kind==='control'&&!b.mockId&&!b.assessmentId);
  for(const [key,bank,name] of [[w.examRoute,w.control,'Работа А'],[w.retake,w.retakeTasks,'Работа Б']]){
    const id=w.n<=2?(key===w.examRoute?'auto':'redo')+nn(w.n):key;
    const tasks=(bank||[]).map((t,i)=>({...t,n:i+1}));
    if(tasks.length)papers.set(id,{id,week:w.n,title:(w.n<=2?'Самопроверка · ':'')+name+' · неделя '+nn(w.n),tasks,total:sum(tasks.map(t=>t.points)),minutes:w.controlMinutes||c?.minutes||({1:30,2:30,24:90,25:75,26:60}[w.n])||110,desc:'Смешанный срез без названий тем. Сначала реши на бумаге. Сверяй развёрнутые решения по критериям после завершения. Внутренняя шкала курса, не баллы ЕГЭ.'});
  }
}
function paperState(p){return (p.legacy?state.exam:state.checks)[p.id]}
const paperLong=(p,t)=>p.legacy?!!t.written:p.mock?t.n>12:t.a==null||t.points>1||t.kind==='written'||!numberPair(t.a);
const answered=(e,i)=>!!String(e?.answers?.[i]??'').trim();
function grade(p,e,t,i){
  if(!e?.finish||p.legacy)return null;
  if(!answered(e,i))return 0;
  if(!paperLong(p,t))return equal(e.answers[i],t.a)?t.points:0;
  const s=e.grades?.[i];return Number.isInteger(s)&&s>=0&&s<=t.points?s:null
}
function paperSummary(p){
  const e=paperState(p),none={p,e,score:0,pending:0,done:false,complete:false,loss:[],confidence:'нет данных'};
  if(!e?.finish||p.legacy)return {...none,complete:!!e?.finish};
  let scores=p.tasks.map((t,i)=>grade(p,e,t,i));
  const pending=scores.filter(x=>x==null).length,score=sum(scores),loss=p.tasks.filter((t,i)=>scores[i]!=null&&scores[i]<t.points);
  return {p,e,score,scores,pending,loss,done:pending===0,complete:true,confidence:pending?'часть решений не проверена':e.reviewed?'проверяющий · по твоей отметке':'самопроверка'}
}
const mockSummaries=()=>BAZA100.mocks.map(m=>paperSummary(papers.get(m.id)));
function timedSeries(){
  return mockSummaries().filter(s=>s.done&&s.e.fresh===true&&s.e.solo===true&&s.e.timed!==false).sort((a,b)=>a.e.start-b.e.start)
}
// A new weekly number can replace a transfer problem spoiled by hints.
// Index only authored lesson links, never an entire exam-number category.
const weeklyBySkill=new Map();
for(const p of papers.values())if(p.week&&!p.mock&&!p.legacy){
  p.tasks.forEach((t,i)=>{
    if(t.lessonId&&!paperLong(p,t)){
      if(!weeklyBySkill.has(t.lessonId))weeklyBySkill.set(t.lessonId,[]);
      weeklyBySkill.get(t.lessonId).push({p,t,i})
    }
  })
}
function weeklyTransfers(l){
  const dates=[];
  for(const {p,t,i} of weeklyBySkill.get(l.id)||[]){
    const e=paperState(p);
    if(!e?.finish||!e.solo||!e.fresh||grade(p,e,t,i)!==t.points)continue;
    const d=new Date(e.finish);
    if(Number.isFinite(d.getTime()))dates.push(localISO(d))
  }
  return dates
}
function mockLosses(series){
  if(!series.length)return '';
  let tally=BAZA100.map.items.map(t=>{
    const attempts=series.filter(s=>s.loss.some(x=>x.n===t.n));
    const reasons=attempts.map(s=>state.errors[paperKey(s.p,t.n-1)]?.cause).filter(Boolean);
    const missed=sum(attempts.map(s=>t.points-s.scores[t.n-1]));
    return {t,times:attempts.length,reasons:[...new Set(reasons)],missed,last:attempts.at(-1)}
  }).filter(x=>x.times).sort((a,b)=>b.times-a.times||b.missed-a.missed||a.t.n-b.t.n);
  if(!tally.length)return '';
  return card(`<h2>Где чаще теряются баллы</h2>
    <p>Учитываются последние независимые работы: ${series.length}. Сначала проверь повторяющиеся ошибки. Пропуск тоже даёт 0.</p>
    ${tally.map(x=>`<details><summary>№${x.t.n} · ${esc(x.t.title)} · ${x.times} из ${series.length}</summary>
      <p>Суммарная потеря: ${x.missed} б. Причины: ${esc(x.reasons.join(', ')||'пока не отмечены')}.</p>
      <p>${esc(x.t.pitfall)}</p>
      <div class="actions">${tileLink(x.last.p.id,'Последняя работа')}${tileLink(x.t.n>=13?'written':'coverage',x.t.n>=13?'Практикум 13–19':'Карта ЕГЭ')}</div>
      <ul>${x.t.lessonIds.slice(-4).map(k=>'<li>'+lessonLink(k)+'</li>').join('')}</ul></details>`).join('')}`)
}
function startText(p,e){
  return !e?.start?'Начать':!e.finish?'Продолжить работу':p.legacy?'Посмотреть запись':'Разобрать результат'
}
function paperReason(p,t){return p.mock?BAZA100.map.items.find(x=>x.n===t.n)?.lessonIds||[]:t.lessonIds||[t.lessonId].filter(Boolean)}
function paperKey(p,i){return 'paper:'+p.id+':'+i}
function logPaperErrors(p){
  if(p.legacy)return;
  const s=paperSummary(p);
  for(let i=0;i<p.tasks.length;i++){
    const t=p.tasks[i],k=paperKey(p,i),n=s.scores[i];
    if(n!=null&&n<t.points){if(!state.errors[k])markError(k,{lessonId:paperReason(p,t)[0],source:'paper',paper:p.id,index:i})}
    else if(state.errors[k]){delete state.errors[k];delete state.review[k]}
  }
}
function paperBox(p){
  let s=paperSummary(p),e=s.e;
  return `<div class="paper-box"><div><h3>${esc(p.title)}</h3>
  <small>${p.tasks.length} зад. · ${fmtTime(p.minutes)}${p.mock?' · неделя '+nn(p.week)+', день '+p.day:''}</small>
  ${s.done?`<p class="rule">${s.score} / ${p.total} · ${esc(s.confidence)}</p>`:e?.finish?`<p class="action">${p.legacy?'Работа сдана · ручная проверка':'Проверить решений: '+s.pending}</p>`:e?.start?'<p class="action">Таймер запущен</p>':''}</div>
  ${tileLink(p.id,startText(p,e))}</div>`
}
function mocks(){
  const list=mockSummaries(),series=timedSeries(),last=series.slice(-3);
  main.innerHTML=hero('Экзаменационный режим','Полные варианты','19 заданий, 235 минут, максимум 32 первичных балла. Сначала сдаёшь работу. Затем сверяешь решение и оцениваешь аргументы по критериям.')+
    card(`<h2>Три последние независимые попытки</h2>
    <p>В серии только законченные работы на время, по которым отмечено, что вариант незнаком и помощь не использовалась. Помощь или знакомый вариант полезны для практики, но не для оценки готовности.</p>
    ${last.length?last.map(s=>`<div class="rowtitle"><a href="#${s.p.id}">${esc(s.p.title)}</a><strong>${s.score} / 32</strong></div>${progress(pct(s.score,32),s.p.title)}<p class="tiny">${esc(s.confidence)} · ${s.loss.length?'Потери в № '+s.loss.map(t=>t.n).join(', '):'Нет потерь по записи'}</p>`).join(''):'<p class="muted">Пока нет завершённых независимых работ с проверенной второй частью.</p>'}
    <p class="tiny">${last.length<3?'Для серии '+(last.length===2?'нужна ещё одна работа':'нужны ещё '+(3-last.length)+' работы')+'.':last.every(s=>s.score===32)?'В трёх работах подряд без потерь. Это наблюдение, а не обещание результата.':'Сначала разбери номера, на которых потерял баллы повторно.'}</p>${tileLink('pace','Все показатели')}`)+mockLosses(last)+
    card(`<h2>Варианты в календаре</h2><p>Не трать их на чтение ответов. Лучше открыть в назначенный день.</p>${list.map(s=>paperBox(s.p)).join('')}`)
}
function conclusion(p){
  const s=paperSummary(p),e=s.e;
  if(p.legacy)return card(`<h2>Ответы зафиксированы</h2>
  <p>Исходный формат курса: работу оценивает проверяющий по записи. Если нужен автономный срез, используй короткую диагностику и тренировочные задания.</p>
  <p>Для недель 01 и 02: 18 кратких по 1 баллу и 4 развёрнутых по 3. За полный аргумент 3, за устранимый пропуск 2, за существенный шаг 1, за отсутствие решения 0. Внеси проверенные баллы в журнал.</p>
  <div class="actions">${tileLink('journal','Аттестация')}${tileLink('checkin','Короткая диагностика')}</div>`);
  let lost=s.loss.map(t=>t.n).join(', ');
  return card(`<div class="eyebrow">${p.mock?'Первичные баллы':'Учебная шкала'}</div><h2 id="summary-score">${s.pending?'Пока ':''}${s.score} из ${p.total} · ${esc(s.confidence)}</h2>
  ${progress(pct(s.score,p.total),'Уже выставленные баллы')}
  <p>${s.pending?'Письменных решений без оценки: '+s.pending+'. Выставь баллы по критериям под задачами.':''} ${lost?'Где есть потери: № '+lost+'. Обозначь причину и вернись к опорному уроку.':s.pending?'':'По этому варианту потерь не отмечено.'}</p>
  ${p.mock?`<p>${e.solo&&e.fresh?'По твоим отметкам: незнакомый вариант, без помощи.':'Не попадает в независимую серию: ранее знаком или использовалась помощь.'}</p>`:''}
  ${p.id==='checkin'?diagnosisAction(s):''}
  ${p.tasks.some(t=>paperLong(p,t))?'<label class="checkrow"><input id="reviewed" type="checkbox" '+(e.reviewed?'checked':'')+'>Развёрнутые ответы сверил со мной проверяющий, баллы внесены по его оценке.</label>':''}
  <p class="tiny">Это учебная работа, не официальный результат. Вторая часть не проверяется автоматически.</p>
  <div class="actions">${tileLink('journal','Журнал ошибок')}${p.mock?tileLink('mocks','Другие варианты'):p.week?tileLink(MODULES[p.week-1].route,'К плану недели'):tileLink('home','Мой день')}</div>`)
}
function diagnosisAction(s){
  let problems=[...new Set(s.loss.flatMap(t=>t.lessonIds||[]))].filter(id=>byId[id]);
  return problems.length?`<div class="call"><strong>Начни с ${lessonLink(problems[0])}.</strong> Проверь этот навык без помощи, затем переходи к остальным.</div>
  <details><summary>Все темы по пропускам и ошибкам</summary><ul>${problems.map(id=>'<li>'+lessonLink(id)+'</li>').join('')}</ul></details>`:'<p>Все короткие задачи получились. Это не отменяет письменных доказательств и нового варианта.</p>'
}
function paperTask(p,e,t,i){
  const long=paperLong(p,t),k=paperKey(p,i),n=grade(p,e,t,i),d=!!e.finish;
  const id='ex-'+i,raw=esc(e.answers[i]??'');
  const label=long?'Решение с обоснованием':p.legacy?'Ответ':'Числовой ответ';
  const rubric=Array.isArray(t.rubric)?t.rubric:[t.rubric].filter(Boolean);
  const links=paperReason(p,t).slice(0,3).map(lessonLink).filter(Boolean);
  return `<article class="question check-q" id="exam-task-${i}"><div class="level">№ ${i+1} ${p.legacy?' · '+esc(t.tag):''} ${p.total!=null?' · максимум '+t.points:''}</div>
  <p class="task-q">${txtLines(t.q)}</p>${t.svg||''}
  ${d?`<p class="examtext"><b>Твой ответ:</b> ${raw||'нет записи'}</p>`:`<label for="${id}">${label}</label>
  ${long?`<textarea id="${id}" rows="6" data-ex="${i}" maxlength="9000">${raw}</textarea><small>Решаешь на листе? Отметь «На бумаге» в поле и сохрани лист для проверки. Пустой ответ даёт 0.</small>`:`<input id="${id}" data-ex="${i}" value="${raw}" maxlength="150" autocomplete="off">`}`}
  ${d&&!p.legacy?`<details class="answer"><summary>Разбор и критерии</summary>
  ${t.a!=null?`<p><b>Ответ:</b> ${txtLines(t.a)}</p>`:''}<p>${txtLines(t.solution)}</p>
  ${t.pitfall?`<div class="call trap"><strong>Проверь. </strong>${txtLines(t.pitfall)}</div>`:''}
  ${rubric.length?`<h3>Как проверить</h3><ul>${rubric.map(r=>'<li>'+esc(r)+'</li>').join('')}</ul>`:''}
  ${links.length?'<p>К урокам: '+links.join(' · ')+'</p>':''}
  </details>
  ${long&&answered(e,i)?`<label>По критериям, баллы<select data-grade="${i}"><option value="">Ещё не проверено</option>${Array.from({length:t.points+1},(_,j)=>'<option value="'+j+'" '+(n===j?'selected':'')+'>'+j+' / '+t.points+'</option>').join('')}</select></label>`:''}
  <div class="score-line" data-loss="${i}">${lossHTML(p,i)}</div>`:''}</article>`
}
function lossHTML(p,i){
  const t=p.tasks[i],n=grade(p,paperState(p),t,i),k=paperKey(p,i);
  return n==null?'<small>Аргументация ещё не оценена.</small>':`<b class="${n===t.points?'good':'bad'}">${n} / ${t.points}</b>${n<t.points?causeSelector(k,state.errors[k]?.cause):''}`
}
function expirePapers(){
  let changed=false;
  for(const p of papers.values()){
    const e=paperState(p);
    if(e?.start&&!e.finish&&Date.now()>=e.start+p.minutes*60000){
      e.finish=new Date(e.start+p.minutes*60000).toISOString();e.autoFinish=true;logPaperErrors(p);changed=true
    }
  }
  if(changed)save()
}
function assessment(key){
  stopTimer();const p=papers.get(key);if(!p)return home();
  const e=paperState(p)||{answers:{},grades:{}};
  if(!p.legacy&&e.grades===undefined)e.grades={};
  const t=p.minutes*60000,count=()=>p.tasks.filter((_,i)=>answered(e,i)).length;
  const finished=!!e.finish,active=e.start&&!finished;
  main.innerHTML=hero(p.mock?'Пробник · профильная математика':'Контроль / без подсказок',p.title,p.desc)+
    card(`<div class="grid assessment-stats">${stat(p.tasks.length,'заданий')}${stat(p.minutes,'минут')}<div class="tile"><div class="stat" id="answered-count">${count()}</div><small>ответов</small></div></div>
    ${!e.start&&(p.mock||p.week)?'<label class="checkrow"><input type="checkbox" id="fresh">Раньше не видел этот вариант и не изучал ответы.</label>':''}
    ${!e.start?'<p>Условия откроются после запуска. Таймер продолжает идти при выходе. По истечении времени запись блокируется. Заранее подготовь бумагу и ручку.</p>':''}
    ${finished?`<p id="clock">${e.autoFinish?'Время истекло, работа зафиксирована.':'Работа завершена.'} ${fmtTime(Math.min(p.minutes,Math.ceil((new Date(e.finish).getTime()-e.start)/60000)))}</p>
    <div class="actions"><button id="export-exam">Скачать работу для проверки</button><button id="copy-exam">Скопировать работу</button></div>`:
    !e.start?'<button class="primary" id="start-exam">'+(p.mock?'Начать пробник':'Начать работу')+'</button>':
    '<p>Ответы сохраняются в этом браузере. В конце страницы можно завершить работу досрочно.</p>'}`)+
    (active?`<div class="clock-bar"><b id="clock" aria-live="off"></b><button id="to-finish">К сдаче ↓</button></div>`:'')+
    (finished?'<div id="report">'+conclusion(p)+'</div>':'')+
    (e.start?p.tasks.map((item,i)=>paperTask(p,e,item,i)).join(''):'')+
    (active?card(`${p.mock||p.week?'<label class="checkrow"><input type="checkbox" id="solo" '+(e.solo?'checked':'')+'>Решал самостоятельно без подсказок. Не сверял ответы до сдачи.</label>':''}<button id="finish-exam" class="primary">Завершить и зафиксировать</button>${p.mock||p.week?'<p class="tiny">Без отметки о самостоятельности работа остаётся тренировочной.</p>':''}`):'');
  function finish(auto=false){e.finish=new Date(Math.min(Date.now(),e.start+t)).toISOString();e.autoFinish=auto;logPaperErrors(p);save();assessment(key);window.scrollTo(0,0)}
  if(!e.start){
    $('#start-exam').onclick=()=>{
      const conflict=[...papers.values()].find(x=>paperState(x)?.start&&!paperState(x)?.finish);
      if(conflict){toast('Сначала заверши работу: '+conflict.title);go(conflict.id);return}
      if(p.mock||p.week){e.fresh=$('#fresh').checked;e.solo=false;e.timed=true}
      e.start=Date.now();(p.legacy?state.exam:state.checks)[key]=e;
      save();assessment(key)
    };return
  }
  if(active){
    function tick(){
      let s=Math.ceil((e.start+t-Date.now())/1000);
      if(s<=0){finish(true);return}
      $('#clock').textContent='Осталось '+Math.floor(s/60)+':'+nn(s%60)
    }
    tick();if(e.finish)return;timer=setInterval(tick,1000);
    $('#to-finish').onclick=()=>$('#finish-exam').scrollIntoView({block:'center'});
    if($('#solo'))$('#solo').onchange=ev=>{if(Date.now()>=e.start+t)return finish(true);e.solo=ev.target.checked;save()};
    $('#finish-exam').onclick=()=>{if(confirm('Зафиксировать ответы? Вернуться к редактированию будет нельзя. Осталось без ответа: '+(p.tasks.length-count())+'.'))finish()};
    els('[data-ex]').forEach(inp=>inp.oninput=()=>{
      if(e.finish)return;if(Date.now()>=e.start+t)return finish(true);
      e.answers[inp.dataset.ex]=inp.value;save();$('#answered-count').textContent=count()
    });return
  }
  const bindReport=()=>{if($('#reviewed'))$('#reviewed').onchange=ev=>{if(ev.target.checked&&paperSummary(p).pending){ev.target.checked=false;return toast('Сначала внеси баллы за все письменные решения')}e.reviewed=ev.target.checked;save();$('#report').innerHTML=conclusion(p);bindReport()}};
  bindReport();causeBind();
  els('[data-grade]').forEach(el=>el.onchange=()=>{
    const i=+el.dataset.grade;
    if(el.value==='')delete e.grades[i];else e.grades[i]=+el.value;
    e.reviewed=false;
    logPaperErrors(p);save();
    const loss=$('[data-loss="'+i+'"]');loss.innerHTML=lossHTML(p,i);causeBind(loss);
    $('#report').innerHTML=conclusion(p);bindReport()
  });
  const work=['БАЗА. Математика / '+p.title,'Начало: '+new Date(e.start).toISOString(),'Сдача: '+e.finish,...p.tasks.map((t,i)=>(i+1)+'. '+t.q+'\nОтвет: '+(e.answers[i]??'(пусто)')),'Проверь каждое решение, укажи первый неверный шаг и баллы с обоснованием. Не присваивай официальный балл.'].join('\n\n');
  $('#export-exam').onclick=()=>download(key+'-work.txt',work);$('#copy-exam').onclick=()=>copy(work)
}
