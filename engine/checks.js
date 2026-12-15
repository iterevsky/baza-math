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
// Краткий ответ: числовое равенство и запись в бланке проверяются раздельно.
// Формат из демоверсии профильного ЕГЭ, ч. 1: целое или конечная десятичная дробь.
const BLANK_NOTE='Для бланка: целое число или десятичная дробь с запятой, без единиц измерения. Пример: −12,375.';
const blankOK=raw=>/^[−-]?\d+(?:,\d+)?$/.test(String(raw??'').trim());
const blankMistake=(p,e,t,i)=>p.mock&&t.n<=12&&answered(e,i)&&!blankOK(e.answers[i]);
const blankOnly=(p,e,t,i)=>blankMistake(p,e,t,i)&&equal(e.answers[i],t.a);
function grade(p,e,t,i,legacyFormat=false){
  if(!e?.finish||p.legacy)return null;
  if(!answered(e,i))return 0;
  if(!paperLong(p,t)){
    if(!legacyFormat&&blankMistake(p,e,t,i))return 0;
    return equal(e.answers[i],t.a)?t.points:0
  }
  const s=e.grades?.[i];return Number.isInteger(s)&&s>=0&&s<=t.points?s:null
}
function hasWrittenAnswer(p,e){
  return p.tasks.some((t,i)=>paperLong(p,t)&&answered(e,i))
}
// Это только отметка ученика, не удостоверение личности или квалификации проверяющего.
function isExternal(s){return !!(s?.done&&s.e?.reviewed===true&&hasWrittenAnswer(s.p,s.e))}
function paperSummary(p){
  const e=paperState(p),none={p,e,score:0,pending:0,done:false,complete:false,loss:[],confidence:'нет данных'};
  if(!e?.finish||p.legacy)return {...none,complete:!!e?.finish};
  // Старые завершённые работы оставляем в прежней шкале; сравнение с бланком выводим рядом.
  const legacyFormat=!!p.mock&&e.blankVersion===undefined;
  const scores=p.tasks.map((t,i)=>grade(p,e,t,i,legacyFormat));
  const pending=scores.filter(x=>x==null).length,score=sum(scores),loss=p.tasks.filter((t,i)=>scores[i]!=null&&scores[i]<t.points);
  const s={p,e,score,scores,pending,loss,done:pending===0,complete:true,legacyFormat};
  s.confidence=pending?'часть решений не проверена':isExternal(s)?'проверяющий · по твоей отметке':hasWrittenAnswer(p,e)?'самопроверка':p.mock?'без письменных ответов':'автопроверка';
  if(p.mock){
    const short=p.tasks.slice(0,12);
    s.valueCorrect=short.filter((t,i)=>answered(e,i)&&equal(e.answers[i],t.a)).length;
    s.formatMistakes=short.filter((t,i)=>blankMistake(p,e,t,i)).map(t=>t.n);
    s.blankCorrect=short.filter((t,i)=>grade(p,e,t,i)===t.points).length;
    s.blankScore=s.blankCorrect+sum(scores.slice(12));
    if(legacyFormat)s.confidence+=' · прежняя шкала'
  }
  return s
}
const mockSummaries=()=>BAZA100.mocks.map(m=>paperSummary(papers.get(m.id)));
function independentAttempt(p,e){
  const elapsed=Date.parse(e.finish)-e.start;
  return e.fresh===true&&e.solo===true&&e.timed===true&&Number.isFinite(e.start)&&elapsed>=0&&elapsed<=p.minutes*60000
}
function timedSeries(){
  return mockSummaries().filter(s=>s.done&&independentAttempt(s.p,s.e)).sort((a,b)=>a.e.start-b.e.start)
}
// Номер урока в работе А/Б служит для возврата к объяснению.
// Он не гарантирует проверку того же умения. Сохраняем API для старых экранов.
function weeklyTransfers(l){return []}
function paperReason(p,t){
  if(t.routeKind==='bridge')return [];
  return (t.lessonIds||[t.lessonId]).filter(id=>byId[id])
}
function paperKey(p,i){return 'paper:'+p.id+':'+i}
function logPaperErrors(p){
  if(p.legacy)return;
  const s=paperSummary(p);
  for(let i=0;i<p.tasks.length;i++){
    const t=p.tasks[i],k=paperKey(p,i),n=s.scores[i];
    if(n!=null&&n<t.points){
      const formatOnly=blankOnly(p,s.e,t,i);
      const lessonId=formatOnly?'':paperReason(p,t)[0]||'';
      if(!state.errors[k])markError(k,{lessonId,source:'paper',paper:p.id,index:i,...(formatOnly?{cause:'Формат бланка'}:{})});
      else if(p.mock)state.errors[k]={...state.errors[k],lessonId}
    }else if(state.errors[k]){delete state.errors[k];delete state.review[k]}
  }
}
function mockLosses(series){
  if(!series.length)return '';
  const tally=BAZA100.map.items.map(t=>{
    const attempts=series.filter(s=>s.loss.some(x=>x.n===t.n));
    const missed=sum(attempts.map(s=>t.points-s.scores[t.n-1]));
    return {t,times:attempts.length,missed,attempts}
  }).filter(x=>x.times).sort((a,b)=>b.times-a.times||b.missed-a.missed||a.t.n-b.t.n);
  if(!tally.length)return '';
  return card(`<h2>Где чаще теряются баллы</h2>
    <p>Смотрим последние работы: ${series.length}. В одном номере могут проверять разные умения. Смотри, что не получилось в каждом варианте.</p>
    ${tally.map(x=>`<details><summary>№${x.t.n} · ${esc(x.t.title)} · ${x.times} из ${series.length}</summary>
      <p>Суммарная потеря: ${x.missed} б. Пропуск тоже даёт 0.</p>
      ${x.attempts.map(s=>{
        const i=x.t.n-1,q=s.p.tasks[i],cause=state.errors[paperKey(s.p,i)]?.cause;
        const links=paperReason(s.p,q).map(lessonLink);
        const next=blankOnly(s.p,s.e,q,i)?'Значение верное. Проверь формат бланка.':
          q.bridge?'Открой разбор графа в задаче.':links.join(' · ');
        return `<p><a href="#${s.p.id}-q${q.n}">${esc(s.p.title)} · №${q.n}</a> · ${esc(cause||'Причина не отмечена')}<br>${next}</p>`
      }).join('')}</details>`).join('')}`)
}
function startText(p,e){
  return !e?.start?'Начать':!e.finish?'Продолжить работу':p.legacy?'Посмотреть запись':'Разобрать результат'
}
function paperBox(p){
  let s=paperSummary(p),e=s.e;
  return `<div class="paper-box"><div><h3>${esc(p.title)}</h3>
  <small>${p.tasks.length} зад. · ${fmtTime(p.minutes)}${p.mock?' · неделя '+nn(p.week)+', день '+p.day:''}</small>
  ${s.done?`<p class="rule">${s.score} / ${p.total} · ${esc(s.confidence)}</p>`:e?.finish?`<p class="action">${p.legacy?'Работа сдана · ручная проверка':'Проверить решений: '+s.pending}</p>`:e?.start?'<p class="action">Таймер запущен</p>':''}</div>
  ${tileLink(p.id,startText(p,e))}</div>`
}
function seriesGroup(items,heading){
  return `<h3>${esc(heading)} · ${items.length}</h3>${items.length?items.map(s=>`<div class="rowtitle"><a href="#${s.p.id}">${esc(s.p.title)}</a><strong>${s.score} / 32</strong></div>
    ${progress(pct(s.score,32),s.p.title)}<p class="tiny">${esc(s.confidence)} · ${s.loss.length?'Потери в № '+s.loss.map(t=>t.n).join(', '):'Нет потерь по записи'}${s.score!==s.blankScore?' · По формату бланка: '+s.blankScore+' / 32':''}</p>`).join(''):'<p class="muted">Пока нет таких работ.</p>'}`
}
function mocks(){
  const list=mockSummaries(),last=timedSeries().slice(-3);
  main.innerHTML=hero('Экзаменационная тренировка','Полные учебные варианты','19 заданий, 235 минут, максимум 32 первичных балла. Старые m01–m06 подходят для тренировки и сохраняют историю, но не входят в независимую серию.')+
    card(`<h2>Последние три тренировочные работы</h2>
    <p>Здесь работы, сданные за 235 минут или быстрее, с выставленными баллами. Ты отметил, что вариант незнаком и помощи не было. Это исторические отметки, а не проверенная серия. Для нового варианта открой <a href="exam-review.html#new-attempt">двойную проверку Астрами</a>.</p>
    ${seriesGroup(last.filter(isExternal),'С проверяющим, по твоей отметке')}
    ${seriesGroup(last.filter(s=>!isExternal(s)),'Без внешней проверки')}
    <p class="tiny">Эти результаты помогают найти потери, но не предсказывают балл ЕГЭ.</p>${tileLink('pace','Все показатели')}`)+mockLosses(last)+
    card(`<h2>Встроенные варианты для тренировки</h2><p><a href="methodology/bridges.html">Семь разборов №13–19</a>.</p><p>Варианты с известными разборами не выдаём за новые. Итоговые слоты на неделях 23–25 используют отдельные формы.</p>${list.map(s=>paperBox(s.p)).join('')}`)
}
function blankReport(s){
  const {e,p}=s;
  const changedRubric=p.id==='m04'?15:p.id==='m05'?16:null;
  return `<p><b>№ 1–12.</b> По значению верно: ${s.valueCorrect} из 12. По правилам бланка: ${s.blankCorrect} из 12.</p>
    ${s.formatMistakes.length?`<p class="action">Запись не подходит для бланка: № ${s.formatMistakes.join(', ')}. ${BLANK_NOTE}</p>`:''}
    ${s.legacyFormat?`<p class="tiny">Сохранён прежний подсчёт. С учётом формата бланка${s.pending?' до завершения проверки':''}: ${s.blankScore} из ${p.total}.${changedRubric&&answered(e,changedRubric-1)?' Для № '+changedRubric+' уточнили критерии: сверь оценку ещё раз.':''}</p>`:''}
    <p>${independentAttempt(p,e)?'По твоим отметкам: незнакомый вариант, на время, без помощи.':'Это тренировочная работа: не все условия самостоятельного пробника отмечены.'}</p>`
}
function conclusion(p){
  const s=paperSummary(p),e=s.e;
  if(p.legacy)return card(`<h2>Ответы зафиксированы</h2>
  <p>Это исходный формат курса; старый бланк можно сохранить без оценки. Для автономной проверки фундамента используй короткую диагностику; для полной работы открой <a href="exam-review.html#new-attempt">двойную проверку Астрами</a>.</p>
  <p>Для недель 01 и 02: 18 кратких по 1 баллу и 4 развёрнутых по 3. За полный аргумент 3, за устранимый пропуск 2, за существенный шаг 1, за отсутствие решения 0. Внеси проверенные баллы в журнал.</p>
  <div class="actions">${tileLink('journal','Аттестация')}${tileLink('checkin','Короткая диагностика')}</div>`);
  const nextPending=p.mock&&s.pending?s.scores.findIndex(n=>n===null)+1:0;
  const lost=s.loss.map(t=>p.mock?`<a href="#${p.id}-q${t.n}">№ ${t.n}</a>`:t.n).join(', ');
  return card(`<div class="eyebrow">${p.mock?'Первичные баллы':'Учебная шкала'}</div><h2 id="summary-score">${s.pending?'Пока ':''}${s.score} из ${p.total} · ${esc(s.confidence)}</h2>
  ${progress(pct(s.score,p.total),'Уже выставленные баллы')}
  ${p.mock?blankReport(s):''}
  <p>${s.pending?'Письменных решений без оценки: '+s.pending+'. Выставь баллы по критериям под задачами.':''} ${lost?'Где есть потери: '+lost+'. Открой разбор и отметь первую ошибку.':s.pending?'':'По этому варианту потерь не отмечено.'}</p>
  ${nextPending?tileLink(p.id+'-q'+nextPending,'Проверить решение № '+nextPending):''}
  ${p.id==='checkin'?diagnosisAction(s):''}
  ${hasWrittenAnswer(p,e)?'<label class="checkrow"><input id="reviewed" type="checkbox" '+(e.reviewed===true?'checked':'')+'>Развёрнутые ответы сверил со мной проверяющий, баллы внесены по его оценке.</label>':''}
  <p class="tiny">Это учебная работа, не официальный результат. ${p.mock?'Письменные решения не проверяются автоматически.':''}</p>
  <div class="actions">${tileLink('journal','Журнал ошибок')}${p.mock?tileLink('mocks','Другие варианты'):p.week?tileLink(MODULES[p.week-1].route,'К плану недели'):tileLink('home','Мой день')}</div>`)
}
function diagnosisAction(s){
  const problems=[...new Set(s.loss.flatMap(t=>t.lessonIds||[]))].filter(id=>byId[id]);
  const [r,label,hint]=typeof diagnosticNext==='function'?diagnosticNext(s):problems.length?
    ['lesson-'+problems[0],'Вернуться к объяснению','Проверь первую опору без подсказок.']:
    ['lesson-01-practice','Проверить перенос','Все ответы верны. Теперь примени тот же метод в новой задаче.'];
  return `<div class="call"><p>${esc(hint)}</p>${studyLink(r,label)}</div>
  ${problems.length?'<details><summary>Все темы по пропускам и ошибкам</summary><ul>'+problems.map(id=>'<li>'+lessonLink(id)+'</li>').join('')+'</ul></details>':''}`
}
function studyBridge(t){
  const b=t.bridge;
  if(!b)return '';
  return `<div class="call"><h3>${esc(b.title)}</h3><p>${txtLines(b.example)}</p><p>${txtLines(b.reason)}</p>
    <strong>Попробуй на меньших числах</strong><p>${txtLines(b.question)}</p>
    <details><summary>Сверить свой ход</summary><p>${txtLines(b.answer)}</p></details>
    <p class="tiny">Отдельного урока по этому графу пока нет. Эти уроки помогут только с общей идеей оценки и примера: ${t.lessonIds.map(lessonLink).join(' · ')}.</p></div>`
}
function paperTask(p,e,t,i){
  const long=paperLong(p,t),n=grade(p,e,t,i),d=!!e.finish,blank=p.mock&&!long;
  const id='ex-'+i,raw=esc(e.answers[i]??'');
  const label=long?'Решение с обоснованием':p.legacy?'Ответ':blank?'Ответ для бланка':'Числовой ответ';
  const rubric=Array.isArray(t.rubric)?t.rubric:[t.rubric].filter(Boolean);
  const links=paperReason(p,t).slice(0,3).map(lessonLink);
  return `<article class="question check-q" id="exam-task-${i}"><div class="level">№ ${i+1} ${p.legacy?' · '+esc(t.tag):''} ${p.total!=null?' · максимум '+t.points:''}</div>
  <p class="task-q">${txtLines(t.q)}</p>${t.svg||''}
  ${d?`<p class="examtext"><b>Твой ответ:</b> ${raw||'нет записи'}</p>`:`<label for="${id}">${label}</label>
  ${long?`<textarea id="${id}" rows="6" data-ex="${i}" maxlength="9000">${raw}</textarea><small>Решаешь на листе? Отметь «На бумаге» в поле и сохрани лист для проверки. Пустой ответ даёт 0.</small>`:`<input id="${id}" data-ex="${i}" value="${raw}" maxlength="150" autocomplete="off"${blank?` aria-describedby="blank-${i}"`:''}>${blank?`<small id="blank-${i}" class="action" aria-live="polite">${blankMistake(p,e,t,i)?BLANK_NOTE:''}</small>`:''}`}`}
  ${d&&!p.legacy?`<details class="answer"><summary>Разбор и критерии</summary>
  ${t.a!=null?`<p><b>Ответ:</b> ${txtLines(t.a)}</p>`:''}<p>${txtLines(t.solution)}</p>
  ${t.pitfall?`<div class="call trap"><strong>Проверь. </strong>${txtLines(t.pitfall)}</div>`:''}
  ${rubric.length?`<h3>Как проверить</h3><ul>${rubric.map(r=>'<li>'+esc(r)+'</li>').join('')}</ul>`:''}
  ${studyBridge(t)}
  ${links.length?'<p>К урокам: '+links.join(' · ')+'</p>':''}
  </details>
  ${long&&answered(e,i)?`<label>По критериям, баллы<select data-grade="${i}"><option value="">Ещё не проверено</option>${Array.from({length:t.points+1},(_,j)=>'<option value="'+j+'" '+(n===j?'selected':'')+'>'+j+' / '+t.points+'</option>').join('')}</select></label>`:''}
  <div class="score-line" data-loss="${i}">${lossHTML(p,i)}</div>`:''}</article>`
}
function lossHTML(p,i){
  const t=p.tasks[i],e=paperState(p),k=paperKey(p,i),legacy=p.mock&&e.blankVersion===undefined;
  const n=grade(p,e,t,i,legacy);
  const warning=blankMistake(p,e,t,i)?`<p class="action">${blankOnly(p,e,t,i)?'Значение верное. ':''}Запись не подходит для бланка. ${legacy?'Сохранена прежняя оценка. ':''}${BLANK_NOTE}</p>`:'';
  return n==null?'<small>Аргументация ещё не оценена.</small>':`<b class="${n===t.points?'good':'bad'}">${n} / ${t.points}</b>${warning}${n<t.points?causeSelector(k,state.errors[k]?.cause):''}`
}
// В выгрузку попадают только условия, встроенные рисунки и ответы ученика.
// Критерии, ключи и журнал не передаём. Подписи заменяют рисунки в тексте.
function workText(p,e){
  const rows=p.tasks.map((t,i)=>[
    (i+1)+'. '+t.q,
    t.svg?'Рисунок (описание): '+(t.figureText||'см. полную версию HTML с рисунком'):'',
    'Ответ: '+(answered(e,i)?e.answers[i]:'(нет записи)')
  ].filter(Boolean).join('\n'));
  return ['БАЗА. Математика / '+p.title,'Начало: '+new Date(e.start).toISOString(),'Сдача: '+e.finish,
    ...(p.tasks.some(t=>t.svg)?['В текстовой копии вместо рисунков приведены их описания. Рисунки есть в файле HTML.']:[]),
    ...rows,'Для проверки решений на бумаге приложи листы отдельно. Укажи первый неверный шаг и обоснуй оценку. Это учебная работа.'].join('\n\n')
}
function workHTML(p,e){
  const rows=p.tasks.map((t,i)=>`<article>
    <h2>№ ${i+1}${p.total!=null?' · максимум: '+t.points:''}</h2>
    <p>${txtLines(t.q)}</p>
    ${t.svg?`<figure>${t.svg}<figcaption>${esc(t.figureText)}</figcaption></figure>`:''}
    <div class="response"><b>Ответ ученика</b><p>${answered(e,i)?txtLines(e.answers[i]):'Нет записи'}</p></div>
  </article>`).join('');
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>БАЗА. Математика · ${esc(p.title)} · работа для проверки</title>
  <style>
    *{box-sizing:border-box}body{font:17px/1.5 system-ui,Arial,sans-serif;color:#16283d;background:#fff;margin:auto;max-width:46rem;padding:1.1rem;overflow-wrap:anywhere}
    header{border-bottom:3px solid #165773;padding-bottom:.5rem}h1,h2{line-height:1.25;color:#103f5c}h1{font-size:1.6em;margin:.3em 0}h2{font-size:1.1em;margin:0}
    article{padding:1.2em 0;border-bottom:1px solid #bed0de}p{margin:.45em 0}
    figure{margin:1em 0}figcaption,small{color:#38516a;font-size:.89em}svg{display:block;max-width:100%;height:auto}
    .response{margin-top:.8em;border-left:3px solid #39736f;padding-left:.8em}
    .response p{white-space:pre-wrap}.response b{font-size:.9em;color:#1c5855}
    @page{size:A4;margin:15mm}
    @media print{body{font-size:11pt;max-width:none;padding:0}article,figure{break-inside:avoid}h2,.response b{break-after:avoid}article{padding:.85em 0}svg{max-height:62mm}}
  </style></head><body><header><small>БАЗА. Математика · Для проверки</small>
  <h1>${esc(p.title)}</h1><p>Заданий: ${p.tasks.length}${p.total!=null?' · максимум: '+p.total:''}. <br>Начало: ${esc(new Date(e.start).toLocaleString('ru-RU'))}.<br>Сдача: ${esc(new Date(e.finish).toLocaleString('ru-RU'))}. Время местное.</p>
  <p>Укажи первый неверный шаг и обоснуй оценку. Для проверки решений на бумаге приложи листы отдельно.</p>
  ${p.mock?'<p>Для № 1–12 проверь отдельно значение и формат: целое число или конечная десятичная дробь с запятой, без единиц измерения.</p>':''}
  </header><main>${rows}</main></body></html>`
}
// Сдачу и запись ошибок сохраняем вместе. При конфликте во второй вкладке
// не открываем эталоны и не объявляем черновик сданной работой.
function finishPaper(p,e,auto){
  if(e.finish||paperState(p)!==e)return false;
  const errors=state.errors,review=state.review;
  state.errors={...errors};state.review={...review};
  if(p.mock)e.blankVersion=1;
  e.finish=new Date(Math.min(Date.now(),e.start+p.minutes*60000)).toISOString();e.autoFinish=auto;
  logPaperErrors(p);
  if(save())return true;
  state.errors=errors;state.review=review;
  delete e.finish;delete e.autoFinish;
  return false
}
function expirePapers(){
  for(const p of papers.values()){
    const e=paperState(p);
    if(e?.start&&!e.finish&&Date.now()>=e.start+p.minutes*60000)finishPaper(p,e,true)
  }
}
function draftOnly(){
  stopTimer();
  for(const el of els('[data-ex],#solo,#finish-exam,#to-finish'))el.disabled=true;
  if($('#clock'))$('#clock').textContent='Черновик не сохранён';
  if($('#rescue-exam'))return;
  const panel=document.createElement('section');panel.className='card';
  panel.innerHTML='<p role="alert">Браузер не подтвердил сохранение. Работа не сдана. Скачай черновик этой вкладки перед перезагрузкой.</p><button id="rescue-exam">Скачать черновик JSON</button>';
  main.prepend(panel);$('#rescue-exam').onclick=backup
}
function assessment(key){
  stopTimer();const p=papers.get(key);if(!p)return home();
  const e=paperState(p)||{answers:{},grades:{}};
  if(!p.legacy&&e.grades===undefined)e.grades={};
  const t=p.minutes*60000,count=()=>p.tasks.filter((_,i)=>answered(e,i)).length;
  const finished=!!e.finish,active=e.start&&!finished;
  const mismatches=()=>p.tasks.filter((q,i)=>blankMistake(p,e,q,i)).map(q=>q.n);
  const formatMsg=()=>mismatches().length?'Проверь запись в № '+mismatches().join(', ')+'. '+BLANK_NOTE:'';
  main.innerHTML=hero(p.mock?'Пробник · профильная математика':'Контроль / без подсказок',p.title,p.desc)+
    card(`<div class="grid assessment-stats">${stat(p.tasks.length,'заданий')}${stat(p.minutes,'минут')}<div class="tile"><div class="stat" id="answered-count">${count()}</div><small>ответов</small></div></div>
    ${!e.start&&(p.mock||p.week)?'<label class="checkrow"><input type="checkbox" id="fresh">Раньше не видел этот вариант и не изучал ответы.</label>':''}
    ${p.mock&&!finished?`<p><b>№ 1–12.</b> ${BLANK_NOTE} Записи через /, : или точку не засчитываются. До сдачи проверяется только формат.</p>`:''}
    ${!e.start?'<p>Условия откроются после запуска. Таймер продолжает идти при выходе. По истечении времени запись блокируется. Заранее подготовь бумагу и ручку.</p>':''}
    ${finished?`<p id="clock">${e.autoFinish?'Время истекло, работа зафиксирована.':'Работа завершена.'} ${fmtTime(Math.min(p.minutes,Math.ceil((new Date(e.finish).getTime()-e.start)/60000)))}</p>
    <div class="actions"><button id="export-exam">Скачать для проверки · HTML</button><button id="copy-exam">Скопировать текст</button></div>
    <p class="tiny">Открой файл в браузере без интернета. В нём условия${p.tasks.some(q=>q.svg)?', рисунки':''} и твои ответы без ключа. Через «Печать» можно сохранить PDF.${p.tasks.some(q=>q.svg)?' В текстовой копии рисунки заменены описаниями.':''}</p>`:
    !e.start?'<button class="primary" id="start-exam">'+(p.mock?'Начать пробник':'Начать работу')+'</button>':
    '<p>Ответы сохраняются в этом браузере. В конце страницы можно завершить работу досрочно.</p>'}`)+
    (active?`<div class="clock-bar"><b id="clock" aria-live="off"></b><button id="to-finish">К сдаче ↓</button></div>`:'')+
    (finished?'<div id="report">'+conclusion(p)+'</div>':'')+
    (e.start?p.tasks.map((item,i)=>paperTask(p,e,item,i)).join(''):'')+
    (active?card(`${p.mock?'<p class="action" id="format-alert">'+formatMsg()+'</p>':''}${p.mock||p.week?'<label class="checkrow"><input type="checkbox" id="solo" '+(e.solo?'checked':'')+'>Решал самостоятельно без подсказок. Не сверял ответы до сдачи.</label>':''}<button id="finish-exam" class="primary">Завершить и зафиксировать</button>${p.mock||p.week?'<p class="tiny">Без отметки о самостоятельности работа остаётся тренировочной.</p>':''}`):'');
  function finish(auto=false){
    if(!finishPaper(p,e,auto)){draftOnly();return}
    assessment(key);window.scrollTo(0,0)
  }
  if(!e.start){
    $('#start-exam').onclick=()=>{
      const conflict=[...papers.values()].find(x=>paperState(x)?.start&&!paperState(x).finish);
      if(conflict){toast('Сначала заверши работу: '+conflict.title);go(conflict.id);return}
      if(p.mock||p.week){e.fresh=$('#fresh').checked;e.solo=false;e.timed=true}
      if(p.mock)e.blankVersion=1;
      const bank=p.legacy?state.exam:state.checks;
      e.start=Date.now();bank[key]=e;
      if(!save()){delete bank[key];delete e.start;return}
      assessment(key)
    };return
  }
  if(active){
    function tick(){
      const s=Math.ceil((e.start+t-Date.now())/1000);
      if(s<=0){finish(true);return false}
      $('#clock').textContent='Осталось '+Math.floor(s/60)+':'+nn(s%60);
      return true
    }
    if(!tick())return;timer=setInterval(tick,1000);
    $('#to-finish').onclick=()=>$('#finish-exam').scrollIntoView({block:'center'});
    if($('#solo'))$('#solo').onchange=ev=>{if(Date.now()>=e.start+t)return finish(true);e.solo=ev.target.checked;if(!save())draftOnly()};
    $('#finish-exam').onclick=()=>{
      const warning=p.mock?formatMsg():'';
      if(confirm((warning?warning+'\n':'')+'Зафиксировать ответы? Вернуться к редактированию будет нельзя. Осталось без ответа: '+(p.tasks.length-count())+'.'))finish(Date.now()>=e.start+t)
    };
    els('[data-ex]').forEach(inp=>inp.oninput=()=>{
      if(e.finish)return;if(Date.now()>=e.start+t)return finish(true);
      const i=+inp.dataset.ex;
      e.answers[i]=inp.value;
      if(!save()){draftOnly();return}
      $('#answered-count').textContent=count();
      if(p.mock&&p.tasks[i].n<=12){
        $('#blank-'+i).textContent=blankMistake(p,e,p.tasks[i],i)?BLANK_NOTE:'';
        $('#format-alert').textContent=formatMsg()
      }
    });return
  }
  const bindReport=()=>{
    if($('#reviewed'))$('#reviewed').onchange=ev=>{
      if(ev.target.checked&&paperSummary(p).pending){ev.target.checked=false;return toast('Сначала внеси баллы за все письменные решения')}
      const old=e.reviewed;
      e.reviewed=ev.target.checked;
      if(!save()){e.reviewed=old;ev.target.checked=old===true;return}
      $('#report').innerHTML=conclusion(p);bindReport()
    }
  };
  bindReport();causeBind();
  els('[data-grade]').forEach(el=>el.onchange=()=>{
    const i=+el.dataset.grade;
    const old={grades:e.grades,reviewed:e.reviewed,errors:state.errors,review:state.review};
    e.grades={...e.grades};state.errors={...state.errors};state.review={...state.review};
    if(el.value==='')delete e.grades[i];else e.grades[i]=+el.value;
    e.reviewed=false;
    logPaperErrors(p);
    if(!save()){
      e.grades=old.grades;e.reviewed=old.reviewed;state.errors=old.errors;state.review=old.review;
      el.value=old.grades[i]??'';return
    }
    const loss=$('[data-loss="'+i+'"]');loss.innerHTML=lossHTML(p,i);causeBind(loss);
    $('#report').innerHTML=conclusion(p);bindReport()
  });
  $('#export-exam').onclick=()=>download(key+'-work.html',workHTML(p,e),'text/html;charset=utf-8');
  $('#copy-exam').onclick=()=>copy(workText(p,e))
}
