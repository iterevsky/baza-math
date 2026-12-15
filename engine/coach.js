'use strict';
const blockKinds={learn:'Разбор',practice:'Решение',review:'Повторение',control:'Контроль',audit:'Разбор ошибок',reserve:'Резерв'};
const kindClass={learn:'blue',practice:'teal',review:'violet',control:'amber',audit:'green',reserve:'line'};
const blocksFor=(n,d)=>blockList.filter(b=>b.week===n&&(!d||b.day===d));
const blockTotal=(bs,optional=false)=>sum(bs.filter(b=>optional||b.kind!=='reserve').map(b=>b.minutes));
const weekTotal=w=>blockTotal(blocksFor(w.n),true);
const blocksById=Object.fromEntries(blockList.map(b=>[b.id,b]));
function controlKey(b){return b.mockId||b.assessmentId||'exam'+nn(b.week)}
function actualPart(b){
  if(b.kind==='reserve')return 0;
  const ids=b.lessonIds;
  if(b.kind==='learn')return ids.length&&ids.every(id=>state.done[id])?1:0;
  if(checkinBlock(b))return state.checks.checkin?.finish?30/b.minutes:0;
  if(b.independentSlot)return 0; // the calendar mark is time only; the AI journal owns scores
  if(b.kind==='control')return paperState(papers.get(controlKey(b))||{})?.finish?1:0;
  if(b.kind==='practice'&&b.written)return ids.length&&ids.every(id=>state.work[id]?.proof)?1:0;
  if(b.kind==='practice'&&b.taskRange){
    let [a,z]=b.taskRange,tasks=ids.flatMap(id=>Array.from({length:z-a+1},(_,j)=>state.practice['l'+id+'-'+(a-1+j)]?.ok||false));
    return tasks.length?tasks.filter(Boolean).length/tasks.length:0
  }
  return 0
}
const credit=b=>b.kind!=='reserve'&&state.blocks[b.id]?1:actualPart(b);
const weighted=blocks=>Math.round(sum(blocks.map(b=>credit(b)*b.minutes)));
const debtLeft=b=>Math.round((1-credit(b))*b.minutes);
function lastSkillDate(l,e=evidence(l)){
  return e.history.filter(({item,r})=>!item.supersededForEvidence&&r.phase==='delay'&&r.result==='ok'&&
    r.independent===true&&item.kind==='numeric'&&equal(r.value,item.answer)&&validDay(r.date)&&r.date<=isoToday())
    .map(({r})=>r.date).sort().at(-1);
}
function freshness(l,e=evidence(l),today=isoToday()){
  const checked=e.good&&lastSkillDate(l,e);
  if(!checked)return null;
  const critical=l.exam?.some(n=>[14,17,18,19].includes(n));
  return {checked,due:addDate(checked,critical?14:30),critical,stale:addDate(checked,critical?14:30)<=today};
}
function skillStats(lessons){
  const found=lessons.map(evidence),old=[];
  lessons.forEach((l,i)=>{const f=freshness(l,found[i]);if(f?.stale)old.push({l,...f})});
  return {rows:found,first:found.filter(r=>r.first).length,ready:found.filter(r=>r.status==='ready').length,
    retained:found.filter(r=>r.good).length,stale:old,fresh:found.filter(r=>r.good).length-old.length,self:found.filter(r=>r.self).length,failed:found.filter(r=>r.failed).length}
}
function flaggedPrereqs(ls){
  let pairs=[];
  for(const l of ls)for(const k of l.prereq||[]){
    let ready=byId[k]?evidence(byId[k]):null;
    if(ready&&(!ready.independent||ready.failed||k==='66'&&l.id==='68'&&!state.mastery.sineBranch12)&&!pairs.some(p=>p.k===k))pairs.push({k,l,ready})
  }
  return pairs
}
// Reserved time is bounded twice: fixed protected days and the learner's own ceiling.
function reserveWindow(c){
  const raw=Number(state.passport.hours),limit=Number.isInteger(raw)&&raw>0&&raw<=80?raw*60:null;
  const reserves=[],shortfalls=[];
  for(const w of MODULES){
    if(dueISO(w.n,7)<c.today||weekStart(w.n)>=target())continue;
    const all=blocksFor(w.n).filter(b=>b.date<target()),mandatory=blockTotal(all);
    const optional=all.filter(b=>b.kind==='reserve');
    const spent=b=>Math.max(0,Math.min(b.minutes,+state.recovery[b.id]||0));
    let remaining=limit==null?Infinity:Math.max(0,limit-mandatory-sum(optional.map(spent))-(w.n===c.activeWeek?timingEstimate(w.n).extra:0));
    const projectedAdditional=w.n===c.activeWeek?timingEstimate(w.n).extra:0;
    if(limit!=null&&mandatory+projectedAdditional>limit)shortfalls.push({week:w.n,missing:mandatory+projectedAdditional-limit});
    if(w.n===26)continue;
    for(const b of optional){
      if(b.date<c.today)continue;
      const available=Math.min(remaining,b.minutes-spent(b));
      if(available>0){reserves.push({...b,available});remaining-=available}
    }
  }
  return {reserves,limit,shortfalls}
}
function coachStats(c=calendar()){
  const due=blockList.filter(b=>b.kind!=='reserve'&&b.date<c.today),today=blockList.filter(b=>b.date===c.today);
  const anchor=dueISO(c.activeWeek,7),mandatory=blockList.filter(b=>b.kind!=='reserve'),debt=blockTotal(due)-weighted(due);
  const {reserves,limit,shortfalls}=reserveWindow(c);
  const weekFree=sum(reserves.filter(b=>b.date<=anchor).map(b=>b.available)),futureFree=sum(reserves.map(b=>b.available));
  const available=Object.entries(state.hours).filter(([d])=>d>=weekStart(1)&&d<=c.today),logged=Math.round(60*sum(available.map(r=>r[1])));
  const lessonLogs=ALL.filter(l=>state.work[l.id]?.minutes!=null),over=lessonLogs.filter(l=>+state.work[l.id].minutes>=2*l.minutes);
  const here=ALL.filter(l=>dueISO(l.week,l.day)<=c.today),skills=skillStats(here),allSkills=skillStats(ALL),series=timedSeries(),planned=blockTotal(due),done=weighted(due),total=blockTotal(mandatory),allDone=weighted(mandatory);
  const todo=today.find(b=>['learn','practice'].includes(b.kind)&&credit(b)<1);
  const conflicts=flaggedPrereqs(todo?todo.lessonIds.map(id=>byId[id]):[]);
  const dateConflict=sum(mandatory.filter(b=>b.date>=target()).map(debtLeft));
  const tracked=hasCourseRecord(state);
  const futureCredit=weighted(mandatory.filter(b=>b.date>c.today));
  const ahead=!debt&&today.every(b=>b.kind==='reserve'||credit(b)===1)?futureCredit:0;
  const label=startPending()?'Старт не задан':c.left<0?'Срок прошёл':c.left===0?'День экзамена':dateConflict?'План выходит за дату':c.offset<0?'До старта':!tracked?'Нужны отметки':shortfalls.some(x=>x.week===c.activeWeek)?'Лимит ниже плана':ahead?'С опережением':debt===0?'В графике':debt<=weekFree?'В пределах резерва':'Не всё успеваем';
  return {c,here,skills,allSkills,series,dateConflict,planned,done,delta:allDone-planned,ahead,futureCredit,total,allDone,due,today,debt,reserves,limit,shortfalls,weekFree,futureFree,logged,loggedCount:available.length,lessonLogs,over,conflicts,tracked,label}
}
const checkinBlock=b=>b?.assessmentId==='diagnostic'&&!state.exam.diagnostic?.start&&!state.exam.diagnostic?.finish;
function firstTask(b){
  const [a,z]=b.taskRange;
  for(let n=a;n<=z;n++)if(!state.practice[qid(byId[b.lessonIds[0]],n-1)]?.ok)return n;
  return a
}
function transferRoute(l){
  const i=transferIndices(l).find(i=>!rec(l,i));
  return i===undefined?'delay-'+l.id:'lesson-'+l.id+'-q'+(i+1)
}
function diagnosticGroups(paper){
  const ids=[...new Set(paper.loss.flatMap(t=>t.lessonIds||[]))].filter(id=>byId[id]);
  const early=ids.filter(id=>byId[id].week===1).map(id=>byId[id]);
  const today=early.filter(l=>l.day===1);
  return {today,soon:early.filter(l=>l.day!==1),later:ids.filter(id=>byId[id].week>1).map(id=>byId[id])};
}
function diagnosticNext(s){
  const first=blocksById['1.1.0'];
  if(credit(first)===1)return ['week-d1','К плану первого дня','Входная работа уже отмечена. Повторять её не нужно.'];
  const groups=diagnosticGroups(s);
  const missing=groups.today.find(l=>!state.done[l.id]&&!evidence(l).independent);
  const l=ALL[0],result='Получилось '+s.score+' из '+s.p.total+'. ';
  if(missing)return ['lesson-'+missing.id,'Первая опора: '+missing.title,result+
    'Возьми 10–20 минут: разбери один пример и реши другой без подсказки. Ошибки из следующих недель будут видны в разборе, но не меняют сегодняшний урок.'];
  if(!groups.today.length&&!transferIndices(l).some(i=>rec(l,i)?.attempts)&&!evidence(l).independent&&!evidence(l).failed){
    return [transferRoute(l),'Проверить фундамент на новом условии',result+'Начни с переноса в уроке '+l.id+'. Дальние темы не повод прыгать через программу.'];
  }
  return ['checkin-review','Завершить разбор входной работы',result+
    'Проверь одну ближайшую опору, а не пересдавай всю диагностику. Дальние темы перенесены в список «Изучим позже».'];
}
function checkinReview(){
  const first=blocksById['1.1.0'],s=paperSummary(papers.get('checkin'));
  if(!s.complete||!checkinBlock(first))return home();
  const missed=s.loss.map(t=>t.n),next=diagnosticNext(s),groups=diagnosticGroups(s);
  main.innerHTML=hero('День 1 · разбор входной работы','Что проверить после диагностики','30 минут на диагностику и 70 на разбор уже входят в первый день. Второй таймер запускать не нужно.')+
    card(`<h2>Решено: ${s.score} из ${s.p.total}</h2>
      ${missed.length?`<p>Ошибки или пропуски: № ${missed.join(', ')}. Найди первый неверный шаг, проверь его на простых числах и реши один другой пример. Незнакомую тему оставь до соответствующего урока.</p>`:
      '<p>Измени одно условие и проверь, сохранился ли способ решения. Запиши доказательство и найди случай, когда способ не сработает.</p>'}
      ${[["Сегодня",groups.today],["Ближайшие дни",groups.soon],["Изучим позже",groups.later]].filter(([,ls])=>ls.length)
        .map(([title,ls])=>`<p><strong>${title}:</strong> ${ls.map(l=>title==='Изучим позже'?'урок '+l.id+' (нед. '+l.week+')':lessonLink(l.id)).join('; ')}.</p>`).join('')}
      <p>Запиши выводы в заметках к уроку. Это время на самостоятельную проверку, а не ещё 70 минут за просмотр результата.</p>
      <div class="actions">${tileLink('checkin','Мои ответы и пояснения')}${next[0]!=='checkin-review'?tileLink(next[0],next[1]):''}</div>
      <label class="checkrow"><input id="entry-reviewed" type="checkbox" ${state.blocks[first.id]?'checked':''}>Разбор выполнен на бумаге. Это самоотчёт, не оценка знаний.</label>
      ${studyLink('home','Вернуться в «Сегодня»')}`);
  $('#entry-reviewed').onchange=ev=>{state.blocks[first.id]=ev.target.checked;if(save())toast(ev.target.checked?'Разбор отмечен':'Отметка разбора снята')}
}
function blockAdvice(b){
  if(checkinBlock(b))return 'Короткая диагностика (30 мин) и разбор (70 мин). Отметь разбор отдельно после проверки.';
  if(b.written)return b.action.replace(/\s*Вместо повторной отработки можно взять №\d+ из банка письменных задач\. Время не добавляй\./g,'');
  return b.action
}
function blockRoute(b){
  let id=b.lessonIds[0];
  if(checkinBlock(b))return state.checks.checkin?.finish?'checkin-review':'checkin';
  if(b.independentSlot)return 'astra-review';
  if(b.kind==='control')return controlKey(b);
  if(b.kind==='learn'&&id)return 'lesson-'+id;
  if(b.kind==='practice'&&id)return 'lesson-'+id+(b.written?'-proof':b.taskRange?'-q'+firstTask(b):'-practice');
  if(b.kind==='review')return b.lessonIds.length?'mix-'+b.id:'review';
  if(b.kind==='audit')return 'journal';
  return 'pace'
}
function nextAction(s){
  const ongoing=[...papers.values()].find(p=>paperState(p)?.start&&!paperState(p).finish);
  if(ongoing)return [ongoing.id,'Продолжить '+ongoing.title,'Таймер запущен. Сначала закончи эту работу.'];
  if(s.c.left<=0)return ['journal','Сохранить журнал',s.c.left<0?'Указанная дата прошла. Маршрут и решения остаются доступны. Уточнить дату можно в учебном паспорте.':'Сегодня твоя дата экзамена. Не закрывай старые долги в последний момент.'];
  if(!state.exam.diagnostic?.finish&&!state.checks.checkin?.finish&&!s.tracked)return ['checkin','Короткая диагностика · 30 мин',startPending()?'14 задач без подсказок. Первый запуск таймера или отметка урока закрепит дату старта. Можно заранее выбрать другую дату или восстановить прогресс.':'Начни с 14 задач без подсказок. Уже занимался? Восстанови копию в журнале.'];
  const entry=blocksById['1.1.0'];
  if(checkinBlock(entry)&&state.checks.checkin?.finish&&credit(entry)<1&&(s.c.offset===0||!Object.values(state.done).some(Boolean))){
    return diagnosticNext(paperSummary(papers.get('checkin')))
  }
  const need=s.conflicts.find(x=>!x.ready.exhausted&&!(x.ready.failed&&x.ready.due>s.c.today));
  if(need&&s.c.day<6){
    if(need.k==='66'&&need.l.id==='68')return ['bridge-sine','Проверить ветвь синуса перед уроком 68','Нужна монотонная ветвь, не счёт амплитуды. Сравни два угла с одинаковым синусом.'];
    const {k,l,ready}=need,where=ready.failed?'delay-'+k:transferRoute(byId[k]);
    return [where,'Проверить опору: '+byId[k].title,'Она понадобится в уроке '+l.id+'. '+(where.startsWith('lesson-')?'Откроется первая незнакомая задача на перенос.':'Откроется отдельная проверка. Сначала запиши решение без помощи.')];
  }
  if(s.c.week===26&&s.c.day>=6){
    const finish=s.today.find(b=>b.kind==='audit'&&credit(b)<1);
    return finish?[blockRoute(finish),'Финальная сверка',finish.action]:['journal','Сохранить результаты','Защищённый день. Оставь запас на отдых и дорогу. Никаких дополнительных вариантов.']
  }
  const openFirst=s.today.find(b=>b.kind!=='reserve'&&credit(b)<1);
  if(openFirst&&s.c.week===1&&s.c.day===1&&openFirst.kind==='review'){
    const step=s.today.find(b=>b.lessonIds.includes('01')&&['learn','practice'].includes(b.kind)&&credit(b)<1);
    if(step)return [blockRoute(step),'Первый шаг в уроке 01',step.kind==='learn'?'Сначала разбор одного примера, потом первая задача. Повторение оставь после них.':'Первое решение отдельно от смешанного повтора.'];
  }
  const delayedDue=s.today.some(b=>b.kind==='review'&&credit(b)<1)?reviewPortion().next:null;
  if(delayedDue)return ['delay-'+delayedDue.id,'Проверить через паузу · '+delayedDue.title,'Одна новая задача без подсказок. Выполни в блоке повторения.'];
  const open=s.today.find(b=>b.kind!=='reserve'&&credit(b)<1);
  if(open){
    if(open.independentSlot)return ['astra-review',open.independentSlot==='rehearsal'?'Открыть полную разведку · 235 мин':'Новый независимый вариант '+open.independentSlot+' · 235 мин',open.action];
    const label=open.taskRange?'Урок '+open.lessonIds[0]+' · задача '+firstTask(open):blockKinds[open.kind];
    return [blockRoute(open),label+' · '+fmtTime(debtLeft(open)),blockAdvice(open)]
  }
  if(s.c.week===26)return ['journal','Сверить результаты','Работа на сегодня закончена. Оставь запас свободным, не накладывай на финиш долги прошлых недель.'];
  const late=s.due.find(b=>credit(b)<1);
  if(late&&s.today.some(b=>b.kind==='reserve'))return ['pace','Сверить свободный резерв','Сегодня нет обязательных занятий. Проверь, что из пропусков уже сделано, и оставь время на отдых.'];
  if(late)return [blockRoute(late),'Закрыть блок · '+fmtTime(debtLeft(late)),'Неделя '+late.week+', день '+late.day+'. '+blockAdvice(late)];
  const next=ALL.find(l=>!state.done[l.id]);
  if(next&&s.c.offset<0)return ['lesson-'+next.id,'Открыть урок '+next.id,'Старт запланирован на '+dateText(weekStart(1),true)+'. Можно начать раньше, дата в календаре не изменится.'];
  return ['pace','Сверить план и результат','На сегодня обязательных блоков не осталось. Проверь итоги и оставь время на отдых.']
}
function astraSeries(){
  const blank={latest:null,text:'Нет зачётных работ в журнале Астр.',series:0,pending:0};
  let data;try{data=JSON.parse(localStorage.getItem('baza100.astra-reviews.v1')||'{}')}catch{return blank}
  const source=Array.isArray(data?.finished)?data.finished.slice(-100):[];
  const newest=new Map();
  for(const r of source){
    if(!r||typeof r.formId!=='string'||!r.formId||!Number.isFinite(Date.parse(r.completedAt)))continue;
    if(!newest.has(r.formId)||Date.parse(newest.get(r.formId).completedAt)<Date.parse(r.completedAt))newest.set(r.formId,r);
  }
  const eligible=[...newest.values()].filter(r=>r.fresh===true&&r.blind===true&&r.timed===true&&
     typeof r.minutes==='number'&&r.minutes>0&&r.minutes<=235)
    .sort((a,b)=>Date.parse(a.completedAt)-Date.parse(b.completedAt));
  const valid=r=>r?.gradeStatus==='agreed'&&Number.isInteger(r.strictScore)&&r.strictScore>=0&&r.strictScore<=32;
  const pending=eligible.filter(r=>!valid(r)).length;
  let series=0;
  for(const r of eligible.slice().reverse()){
    if(valid(r)&&r.strictScore===32)series++;
    else break;
  }
  const latest=eligible.at(-1),label=valid(latest)?latest.strictScore+' / 32':latest?'Проверка не завершена':'Нет зачётных работ';
  return {latest,label,series,pending,text:eligible.length?
    'Последняя работа: '+label+'. Согласованных максимумов подряд: '+series+
      '. Работ без итоговой оценки: '+pending+'. Условия самостоятельности отмечены учеником.':blank.text}
}
function astraPage(){
  const q=astraSeries(),w=calendar().activeWeek,first=w<23;
  main.innerHTML=hero('БАЗА.100 · без преподавателя','Независимая проверка','Формат — свободный от подсказок вариант, два отдельных просмотра решения Астрами и сверка расхождений.')+
    card(`<h2>${first?'Первая разведка':'Новый полный вариант'}</h2>
      <p>${first?'На неделе 16 выделено 235 минут. Неизученные позиции отмечай отдельно. Здесь смотрим на время, бланк и первые необоснованные шаги.':'На неделях 23–25 выделено по одному слоту 235 минут. Известный вариант не входит в серию; 26-я неделя защищена.'}</p>
      <p>${esc(q.text)}</p><div class="actions"><a class="primary study-cta" href="exam-review.html#${first?'rehearsal':'new-attempt'}">Открыть задания и проверку</a>
      <a class="tile inline-link" href="exam-review.html#compare">Сверить оценки двух Астр</a></div>
      <p class="tiny">Снимок решения прикладывай отдельно, только когда сам готов отправить его в чат. Здесь ничего не отправляется автоматически. Оценки учебные, не итог ЕГЭ.</p>`)
}
function bridgeSine(){
  main.innerHTML=hero('Короткая опора к уроку 68','Ветвь синуса · 15 минут','Амплитуда отвечает «каковы крайние значения». Обратимость требует, чтобы выбранная ветвь не повторяла одно значение.')+
    card(`<h2>Две точки с одинаковой высотой</h2>
    <p>На окружности найди углы π/6 и 5π/6. Оба дают синус ½, поэтому на всей окружности обратного ответа одного нет. На [−π/2; π/2] синус строго возрастает, и выбирается одна ветвь.</p>
    <h3>Теперь сам</h3><p>Отметь 7π/6 и нарисуй угол из [−π/2; π/2] с той же высотой. Почему разрешена ровно одна точка?</p>
    <label for="sine-bridge">Главный угол</label><select id="sine-bridge" required>
      <option value="">Выбери после чертежа</option><option value="1">7π/6</option><option value="2">−π/6</option><option value="3">π/6</option></select>
    <button type="button" id="sine-check">Проверить выбор</button><p id="sine-result" role="status"></p>
    <p class="tiny">Выбор подтверждает только вычислительный шаг. Общий аргумент об обратимости проверь отдельно; точка под осью имеет отрицательный синус.</p>
    <div class="actions">${studyLink('delay-66','К отдельной проверке 66')}${tileLink('lesson-68','Продолжить к уроку 68')}</div>`);
  $('#sine-check').onclick=()=>{
    const value=$('#sine-bridge').value,line=$('#sine-result');
    if(!value){line.textContent='Сначала выбери угол.';return}
    if(value!=='2'){line.textContent='Не совпадает знак или угол не лежит в [-π/2; π/2]. Посмотри чертёж.';return}
    state.mastery.sineBranch12=true;
    const ok=save();
    line.textContent=ok?'Выбор верен. Теперь объясни, почему на этой ветви других углов с той же высотой нет.':'Верно. Отметка в браузере не сохранилась.';
  }
}
function tinyPace(s){
  const check=astraSeries();
  const proofs=ALL.filter(l=>BAZA100.delayed[l.id]?.[0]?.kind==='written').length;
  return `<div class="metric-grid">
  <a href="#pace"><span>Темп</span><b class="${['В графике','С опережением'].includes(s.label)?'good':s.tracked?'action':''}">${esc(s.label)}</b><small>${!s.tracked?'Заполни выполненные блоки':s.label==='Лимит ниже плана'?'Сверь доступные часы':s.label==='С опережением'?fmtTime(s.ahead)+' из будущих дней':s.debt?'За прошлые дни: '+fmtTime(s.debt)+' без отметки':'За прошлые дни всё отмечено'}</small></a>
  <a href="#review"><span>После паузы</span><b>${s.allSkills.fresh} <i>/ ${ALL.length-proofs}</i></b><small>актуальных числовых · повтор нужен в ${s.allSkills.stale.length} · письменных самопроверок ${s.allSkills.self} из ${proofs}</small></a>
  <a href="#astra-review"><span>Пробник</span><b>${check.label||'Нет серии'}</b><small>${check.series?'Максимумов подряд: '+check.series:check.pending?'Ожидают оценки: '+check.pending:'Учебная оценка двух Астр'}</small></a></div>`
}
function dateWarning(start=weekStart(1),exam=target()){
  const last=addDate(start,181);
  if(last<exam)return '';
  const count=Math.max(0,serialISO(exam)-serialISO(start));
  const unmet=sum(blockList.filter(b=>b.kind!=='reserve'&&addDate(start,7*(b.week-1)+b.day-1)>=exam).map(debtLeft));
  return 'До '+dateText(exam,true)+' входит '+count+' из 182 дней. Не помещается '+fmtTime(unmet)+' незакрытой обязательной работы. Для полного графика старт не позднее '+dateText(latestFullStart(exam),true)+'. Приложение не сжимает и не переписывает твои даты.';
}
function home(){
  const s=coachStats(),c=s.c,w=MODULES[c.activeWeek-1],next=nextAction(s),d=c.week===c.activeWeek?w.days[c.day-1]:null;
  main.innerHTML=`<section class="today-hero">
  <div class="today-meta"><div class="eyebrow">Вызов 100 · ${weekday(c.today)}</div>${pill(dateText(c.today,true))}</div>
  <div class="today-row"><div><h1>${startPending()?'С чего начать':d?'Неделя '+nn(w.n)+' <span class="muted">/ 26</span>':c.offset<0?'Время на старт':'Маршрут завершён'}</h1>
  <p>${esc(w.title)}</p></div>
  <a class="days-left" href="#passport"><strong>${Math.max(0,c.left)}</strong><span>${c.past?'дата прошла':'дн. до ЕГЭ'}<small>${dateText(target())} · ${state.settings.examDate?'моя дата':'ориентир'}</small></span></a></div>
  ${startPending()?'':tinyPace(s)}</section>`+
    card(`<div class="rowtitle"><div class="eyebrow">Следующий шаг</div><a class="tiny" href="#pace">Почему?</a></div>
    <p class="lead">${esc(next[2])}</p>${studyLink(next[0],next[1])}
    ${startPending()?'<div class="actions">'+tileLink('passport','Выбрать дату старта')+tileLink('journal','Восстановить из JSON')+'</div>':''}
    ${dateWarning()?`<p class="tiny"><a href="#passport">Даты плана.</a> ${esc(dateWarning())}</p>`:''}
    <div class="actions short-links">${tileLink('quick','В метро · 2–5 мин')}${tileLink('review','Повторение')}${tileLink('plan','Все 26 недель')}</div>`,'next-up')+
    (d&&!startPending()?card(`<div class="eyebrow">Сегодня · день ${d.day} · ${fmtTime(blockTotal(s.today))} по плану${s.today.some(b=>b.kind==='reserve')?' + '+fmtTime(blockTotal(s.today,true)-blockTotal(s.today))+' резерва':''}</div>
    <h2>${esc(d.title)}</h2>${band(s.today)}
    ${d.lessonIds?.length?lessonRows(d.lessonIds.map(id=>byId[id]).filter(Boolean)):''}
    ${studyLink(w.route+'-d'+d.day,'Открыть все блоки дня')}`):'')+
    card(`<h2>Мои данные</h2><p>Часы и ошибки хранятся в этом браузере. Перед обновлением или сменой устройства сохрани копию. Журнал Астр выгружается отдельно со страницы проверки.</p>
    <div class="actions">${tileLink('journal','Журнал и импорт')}<button id="backup-home">Экспорт JSON</button>${tileLink('passport','Паспорт и дата')}</div>`);
  $('#backup-home').onclick=backup
}
function totalsByKind(bs){
  return Object.keys(blockKinds).map(k=>[k,sum(bs.filter(b=>b.kind===k).map(b=>b.minutes))]).filter(e=>e[1]>0)
}
function band(bs){
  const vals=totalsByKind(bs);
  return `<div class="time-band" aria-hidden="true">${vals.map(([k,m])=>'<i style="flex:'+m+';background:var(--'+kindClass[k]+')"></i>').join('')}</div>
  <div class="band-labels">${vals.map(([k,m])=>'<span><i style="background:var(--'+kindClass[k]+')"></i>'+blockKinds[k]+' <b>'+fmtTime(m)+'</b></span>').join('')}</div>`
}
function blockCard(b){
  const actual=actualPart(b),v=credit(b),r=blockRoute(b),free=b.kind==='reserve';
  const extraNumber=Number(/можно взять №(1[3-9]) из банка/.exec(b.action)?.[1]);
  const id=b.lessonIds[0];
  const other=b.written?BAZA100.written.filter(t=>t.week<=b.week&&t.minutes<=b.minutes&&(!extraNumber||t.n===extraNumber)&&!state.written[t.id]?.submitted)
    .filter(t=>t.lessonIds.includes(id)&&t.lessonIds.every(k=>k===id||(+k<+id&&(state.done[k]||evidence(byId[k]).independent))))
    .sort((x,y)=>y.week-x.week||x.minutes-y.minutes)[0]:null;
  const isEntry=checkinBlock(b),reviewed=isEntry&&state.checks.checkin?.finish;
  const action=blockAdvice(b);
  const short=b.kind==='review'&&b.week<=2&&b.day===6;
  return `<article class="plan-block" data-block="${b.id}"><div class="rowtitle">
    <b><i style="background:var(--${kindClass[b.kind]})"></i>${blockKinds[b.kind]} · ${fmtTime(b.minutes)}</b>
    ${free?pill('По необходимости'):pill(v===1?(actual===1?'Есть запись':'Самоотчёт'):v>0?isEntry?'Диагностика · 30 мин':pct(v,1)+'% задач':'В плане',v===1?'good':'')}</div>
    <p>${txtLines(action)}</p>
    ${other?`<p class="tiny">На выбор вместо этого упражнения: <a href="#proof-${other.id}">№${other.n} · ${esc(other.title)}</a> (${fmtTime(other.minutes)}). Зачти в том же блоке, не добавляй время сверх плана.</p>`:''}
    ${short?tileLink('auto'+nn(b.week),'Самопроверка А · 30 мин'):''}
    ${free?`<label>Сколько минут резерва уже использовано?
    <input type="number" inputmode="numeric" min="0" max="${b.minutes}" step="1" value="${esc(state.recovery[b.id]??0)}" data-reserve="${b.id}"></label><button data-save-reserve="${b.id}">Записать</button> ${tileLink('pace','Мой резерв')}`:
    `<div class="actions">${tileLink(r,isEntry?(reviewed?'Завершить разбор':'Диагностика · 30 мин'):b.independentSlot?'Открыть условия независимой проверки':b.kind==='control'?'Открыть тренировочную работу':b.kind==='review'?'Смешать задачи':b.written?'К доказательству':b.taskRange?'К заданию '+firstTask(b):'Открыть')}
    ${actual===1?'':`<label class="checkrow"><input type="checkbox" data-block-done="${b.id}" ${state.blocks[b.id]?'checked':''}>${reviewed?'Разобрал входную работу':other?'Выполнил и проверил альтернативу':b.kind==='audit'?'Разобрал ошибки':b.kind==='review'?'Повторил без конспекта':b.independentSlot?'Выполнил работу на бумаге, без зачёта баллов':'Выполнил вне приложения'}</label>`}</div>`}
    </article>`
}
function bindBlocks(){
  els('[data-block-done]').forEach(el=>el.onchange=()=>{
    let b=blocksById[el.dataset.blockDone];
    state.blocks[b.id]=el.checked;save();
    const label=el.closest('.plan-block').querySelector('.pill');
    label.classList.toggle('good',el.checked);label.textContent=el.checked?'Самоотчёт':actualPart(b)>0?checkinBlock(b)?'Диагностика · 30 мин':pct(actualPart(b),1)+'% задач':'В плане';
    if($('#week-completed'))$('#week-completed').textContent=fmtTime(weighted(blocksFor(b.week)));
  });
  els('[data-save-reserve]').forEach(btn=>btn.onclick=()=>{
    const k=btn.dataset.saveReserve,b=blocksById[k],field=$('[data-reserve="'+k+'"]');
    if(!field.value||!Number.isInteger(+field.value)||+field.value<0||+field.value>b.minutes){toast('От 0 до '+b.minutes+' минут');return}
    state.recovery[k]=+field.value;if(save())toast('Резерв обновлён')
  })
}
function plan(){
  const c=calendar(),minutes=blockTotal(blockList),full=blockTotal(blockList,true);
  main.innerHTML=hero((startPending()?'Предпросмотр · ':'')+dateText(weekStart(1),true)+' / '+dateText(dueISO(26,7),true),'Календарь на 26 недель','Каждая строка открывает семь дней с объёмом занятий, заданиями и контролем. Резерв не обязательно вырабатывать.')+
    card(`<div class="grid">${stat(fmtTime(full),'весь бюджет')}${stat(fmtTime(minutes),'обязательные занятия')}${stat(fmtTime(full-minutes),'резерв и отдых')}</div>
    ${band(blockList)}<p class="tiny">Плановые часы не доказывают освоение. Трудоёмкость пересматривай по факту решения.</p>${studyLink('pace','Успеваю ли я?')}`)+
    card(`<div class="plan-index">${MODULES.map(w=>{
      let bs=blocksFor(w.n),required=blockTotal(bs),x=weighted(bs),u=weekTotal(w),markers=bs.filter(b=>b.mockId).map(b=>'Пробник '+b.mockId.slice(1));
      return `<a class="plan-row ${w.n===c.week?'current':''}" href="#${w.route}"><b class="w-n">${nn(w.n)}</b>
      <span><small>${dateText(weekStart(w.n))} – ${dateText(dueISO(w.n,7))}${w.n===c.week?' · сейчас':''}</small>
      <strong>${esc(w.title)}</strong><small>${fmtTime(required)} по плану + ${fmtTime(u-required)} резерва${markers.length?' · '+markers.join(' / '):''}</small>
      ${progress(pct(x,required),'Выполнено за неделю '+w.n)}</span><span class="row-arrow">›</span></a>`
    }).join('')}</div>`)
}
function weeklyGate(w){
  const dataset=BAZA100.transfer;
  const m=Array.isArray(dataset)?dataset.find(row=>row.week===w.n):null;
  const link=m&&m.id?tileLink('gate-'+nn(w.n),'Проверка переноса недели '+nn(w.n)):'';
  const label=w.n===16?'Полная разведка · 235 минут':w.n>=23&&w.n<=25?'Новый вариант '+['A','B','C'][w.n-23]+' · 235 минут':w.n===26?'Только точечные ошибки, отдых и запас':'Навык на новом условии';
  return card(`<div class="eyebrow">Контрольная точка · ${nn(w.n)}</div><h2>${label}</h2>
     <p>${w.n===26?'Не открывай новую тему за счёт отдыха. Если серия готова, разбери только главный повторяющийся провал.':
       w.n===16?'Первый полный экзаменационный ритм без вывода о готовности по ещё не пройденным темам. Время уже взято из текущей недели.':
       w.n>=23&&w.n<=25?'Решение без подсказок, отдельное условие, два независимых учебных разбора. Внутренние пробники остаются тренировкой.':
       'Сначала пройди одно непохожее условие без подсказок. Если не получилось, вернись к необходимой опоре, а не повторяй целую неделю.'}</p>
     <div class="actions">${link}${w.n>=23&&w.n<=25||w.n===16?tileLink('astra-review','Открыть независимую проверку'):''}</div>`)
}
function transferGate(n){
  const m=Array.isArray(BAZA100.transfer)?BAZA100.transfer.find(row=>row.week===n):null;
  if(!m)return week(MODULES[n-1]);
  const key='weekly-'+m.id,old=state.work[key];
  const afterAttempt=()=>`<details><summary>Что проверять в решении</summary><p>${txtLines(Array.isArray(m.criteriaPublic)?m.criteriaPublic:[])}</p></details>
      <p>При оценке Астрой передай условие и свою запись. Она не увидит историю занятий автоматически. Ключ в этом экране не загружается.</p>
      ${tileLink('astra-review','К проверке Астрами')}`;
  main.innerHTML=hero('Неделя '+nn(n)+' · перенос без подсказок','Новая задача','Решай на бумаге. Этот шаг не выставляет баллов и не влияет на зачётную серию пробников.')+
    card(`<p><strong>${fmtTime(+m.minutes||15)} вместо части знакомой практики</strong></p>
      <p class="examtext">${txtLines(m.question)}</p>
      <label for="transfer-answer">Твоя самостоятельная попытка</label>
      <textarea id="transfer-answer" rows="6" maxlength="10000">${esc(old?.solution||'')}</textarea>
      <p class="tiny">Укажи не только ответ, но и выбор метода. Критерии появятся только после фиксации первой попытки.</p>
      <div class="actions"><button type="button" id="transfer-save" class="primary">Зафиксировать попытку</button>${tileLink(MODULES[n-1].route,'Вернуться к неделе')}</div>
      <p id="transfer-status" role="status">${old?.submitted?'Попытка сохранена. Проверку навыка ещё нужно сделать.':''}</p>
      <div id="transfer-criteria">${old?.submitted?afterAttempt():''}</div>`);
  $('#transfer-save').onclick=()=>{
    const solution=$('#transfer-answer').value.trim(),status=$('#transfer-status');
    if(!solution){status.textContent='Сначала зафиксируй содержательную попытку, можно с пометой, на каком шаге застрял.';return}
    const prev=state.work[key];
    state.work[key]={...prev,solution,submitted:prev?.submitted||new Date().toISOString()};
    if(save()){$('#transfer-criteria').innerHTML=afterAttempt();status.textContent='Попытка сохранена в копии курса. Письменная проверка ещё не выставлена.';}
  };
}
function week(w,day){
  let bs=blocksFor(w.n),required=blockTotal(bs),full=blockTotal(bs,true),c=calendar(),live=day||(w.n===c.week?c.day:1);
  main.innerHTML=hero('Неделя '+nn(w.n)+' · '+dateText(weekStart(w.n))+' – '+dateText(dueISO(w.n,7)),w.title,w.goal)+
    card(`<h2>${fmtTime(required)} + ${fmtTime(full-required)} резерва</h2>
    ${band(bs)}<p>Отмечено: <strong id="week-completed">${fmtTime(weighted(bs))}</strong> из ${fmtTime(required)}. Блоки на бумаге учитываются в темпе, но не подтверждают знания.</p>
    <p class="tiny">Связь с заданиями ЕГЭ: ${(w.exam||[]).map(x=>'№'+x).join(', ')}. Сначала материал, затем новая проверка.</p>
    <div class="day-tabs" aria-label="Дни недели">${w.days.map(d=>`<a href="#${w.route}-d${d.day}" class="${d.day===live?'selected':''}">${weekday(dueISO(w.n,d.day),true)}</a>`).join('')}</div>`)+
    weeklyGate(w)+w.days.map(d=>{
      const db=bs.filter(b=>b.day===d.day),must=blockTotal(db),all=blockTotal(db,true);
      return card(`<details class="day-block" id="day-${d.day}" ${d.day===live?'open':''}>
      <summary><span><span class="eyebrow">${weekday(dueISO(w.n,d.day))} · ${dateText(dueISO(w.n,d.day))}</span>
      <strong>${esc(d.title)}</strong>
      <small>${fmtTime(must)} по плану${all>must?' + '+fmtTime(all-must)+' резерва':''}</small></span>${pill('День '+d.day)}</summary>
      ${band(db)}${d.lessonIds?.length?lessonRows(d.lessonIds.map(k=>byId[k]).filter(Boolean)):''}
      ${db.map(blockCard).join('')}</details>`)
    }).join('')+
    writtenLinks(BAZA100.written.filter(t=>t.week===w.n),'Письменные задачи этой недели')+
    card(`<h2>Контроль и повторение</h2>
    <p>Работы А/Б и m01–m06 — тренировочные. После исправления ошибки возьми незнакомый пример. Объём повторения не прибавляй сверху к своему лимиту.</p>
    <div class="actions">${tileLink(w.practice,'Смешанная практика')}${tileLink('review','Проверка памяти')}</div>
    ${[w.examRoute,w.retake,'auto'+nn(w.n),'redo'+nn(w.n),...bs.filter(b=>b.mockId).map(b=>b.mockId)].filter(k=>papers.has(k)).map(k=>paperBox(papers.get(k))).join('')}
    <div class="actions">${w.n>1?tileLink(MODULES[w.n-2].route,'← Неделя '+nn(w.n-1)):''}${tileLink('plan','Календарь')}${w.n<26?tileLink(MODULES[w.n].route,'Неделя '+nn(w.n+1)+' →'):''}</div>`);
  bindBlocks();if(day)focusAfter('day-'+day)
}
