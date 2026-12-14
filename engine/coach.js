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
function skillStats(lessons){
  const found=lessons.map(evidence);
  return {rows:found,first:found.filter(r=>r.first).length,ready:found.filter(r=>r.status==='ready').length,retained:found.filter(r=>r.good).length,self:found.filter(r=>r.self).length,failed:found.filter(r=>r.failed).length}
}
function flaggedPrereqs(ls){
  let pairs=[];
  for(const l of ls)for(const k of l.prereq||[]){
    let ready=byId[k]?evidence(byId[k]):null;
    if(ready&&(!ready.independent||ready.failed)&&!pairs.some(p=>p.k===k))pairs.push({k,l,ready})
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
    let remaining=limit==null?Infinity:Math.max(0,limit-mandatory-sum(optional.map(spent)));
    if(limit!=null&&mandatory>limit)shortfalls.push({week:w.n,missing:mandatory-limit});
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
  const conflicts=flaggedPrereqs(ALL.filter(l=>dueISO(l.week,l.day)===c.today));
  const tracked=!!(allDone||available.length||lessonLogs.length||Object.keys(state.practice).length);
  const futureCredit=weighted(mandatory.filter(b=>b.date>c.today));
  const ahead=!debt&&today.every(b=>b.kind==='reserve'||credit(b)===1)?futureCredit:0;
  const label=c.left<0?'Срок прошёл':c.left===0?'День экзамена':c.offset<0?'До старта':!tracked?'Нужны отметки':shortfalls.some(x=>x.week===c.activeWeek)?'Лимит ниже плана':ahead?'С опережением':debt===0?'В графике':debt<=weekFree?'В пределах резерва':'Не всё успеваем';
  return {c,here,skills,allSkills,series,planned,done,delta:allDone-planned,ahead,futureCredit,total,allDone,due,today,debt,reserves,limit,shortfalls,weekFree,futureFree,logged,loggedCount:available.length,lessonLogs,over,conflicts,tracked,label}
}
function blockRoute(b){
  let id=b.lessonIds[0];
  if(b.kind==='control')return controlKey(b);
  if(b.kind==='learn'&&id)return 'lesson-'+id;
  if(b.kind==='practice'&&id)return 'lesson-'+id+(b.written?'-proof':b.taskRange?'-q'+b.taskRange[0]:'-practice');
  if(b.kind==='review')return b.lessonIds.length?'mix-'+b.id:'review';
  if(b.kind==='audit')return 'journal';
  return 'pace'
}
function nextAction(s){
  const ongoing=[...papers.values()].find(p=>paperState(p)?.start&&!paperState(p).finish);
  if(ongoing)return [ongoing.id,'Продолжить '+ongoing.title,'Таймер запущен. Сначала закончи эту работу.'];
  if(s.c.left<=0)return ['journal','Сохранить журнал',s.c.left<0?'Указанная дата прошла. Маршрут и решения остаются доступны. Уточнить дату можно в учебном паспорте.':'Сегодня твоя дата экзамена. Не закрывай старые долги в последний момент.'];
  if(!state.exam.diagnostic?.finish&&!state.checks.checkin?.finish&&!s.tracked)return ['checkin','Короткая диагностика · 30 мин','Начни с 14 задач без подсказок. Уже занимался? Восстанови копию в журнале.'];
  if(s.conflicts.length&&s.c.day<6){
    const {k,l}=s.conflicts[0];
    return ['lesson-'+k+'-practice','Проверить опору: '+byId[k].title,'Она понадобится в уроке '+l.id+'. Возьми задачу на перенос. Если решается без помощи, двигайся дальше.']
  }
  if(s.c.week===26&&s.c.day>=6){
    const finish=s.today.find(b=>b.kind==='audit'&&credit(b)<1);
    return finish?[blockRoute(finish),'Финальная сверка',finish.action]:['journal','Сохранить результаты','Защищённый день. Оставь запас на отдых и дорогу. Никаких дополнительных вариантов.']
  }
  const delayedDue=ALL.find(l=>evidence(l).status==='ready');
  if(delayedDue&&s.today.some(b=>b.kind==='review'))return ['delay-'+delayedDue.id,'Проверить через паузу · '+delayedDue.title,'Одна новая задача без подсказок. Выполни в блоке повторения.'];
  const open=s.today.find(b=>b.kind!=='reserve'&&credit(b)<1);
  if(open)return [blockRoute(open),blockKinds[open.kind]+' · '+fmtTime(debtLeft(open)),open.action];
  if(s.c.week===26)return ['journal','Сверить результаты','Работа на сегодня закончена. Оставь запас свободным, не накладывай на финиш долги прошлых недель.'];
  const late=s.due.find(b=>credit(b)<1);
  if(late&&s.today.some(b=>b.kind==='reserve'))return ['pace','Сверить свободный резерв','Сегодня нет обязательных занятий. Проверь, что из пропусков уже сделано, и оставь время на отдых.'];
  if(late)return [blockRoute(late),'Закрыть блок · '+fmtTime(debtLeft(late)),'Неделя '+late.week+', день '+late.day+'. '+late.action];
  const next=ALL.find(l=>!state.done[l.id]);
  if(next&&s.c.offset<0)return ['lesson-'+next.id,'Открыть первый урок','Можно начать раньше: дата первой недели в календаре не изменится.'];
  return ['pace','Сверить план и результат','На сегодня обязательных блоков не осталось. Проверь итоги и оставь время на отдых.']
}
function tinyPace(s){
  const l=s.series.at(-1);
  const proofs=ALL.filter(l=>BAZA100.delayed[l.id]?.[0]?.kind==='written').length;
  return `<div class="metric-grid">
  <a href="#pace"><span>Темп</span><b class="${['В графике','С опережением'].includes(s.label)?'good':s.tracked?'action':''}">${esc(s.label)}</b><small>${!s.tracked?'Заполни выполненные блоки':s.label==='Лимит ниже плана'?'Сверь доступные часы':s.label==='С опережением'?fmtTime(s.ahead)+' из будущих дней':s.debt?'За прошлые дни: '+fmtTime(s.debt)+' без отметки':'За прошлые дни всё отмечено'}</small></a>
  <a href="#review"><span>После паузы</span><b>${s.allSkills.retained} <i>/ ${ALL.length-proofs}</i></b><small>числовых · письменно по самопроверке: ${s.allSkills.self} из ${proofs}</small></a>
  <a href="#mocks"><span>Пробник</span><b>${l?l.score+' <i>/ 32</i>':'Нет серии'}</b><small>${l?'первичных баллов · '+l.confidence:'Нужны независимые варианты'}</small></a></div>`
}
function home(){
  const s=coachStats(),c=s.c,w=MODULES[c.activeWeek-1],next=nextAction(s),d=c.week===c.activeWeek?w.days[c.day-1]:null;
  main.innerHTML=`<section class="today-hero">
  <div class="today-meta"><div class="eyebrow">Вызов 100 · ${dayNames[c.day-1]}</div>${pill(dateText(c.today,true))}</div>
  <div class="today-row"><div><h1>${d?'Неделя '+nn(w.n)+' <span class="muted">/ 26</span>':c.offset<0?'Время на старт':'Маршрут завершён'}</h1>
  <p>${esc(w.title)}</p></div>
  <a class="days-left" href="#passport"><strong>${Math.max(0,c.left)}</strong><span>${c.past?'дата прошла':'дн. до ЕГЭ'}<small>${dateText(target())} · ${state.settings.examDate?'моя дата':'ориентир'}</small></span></a></div>
  ${tinyPace(s)}</section>`+
    card(`<div class="rowtitle"><div class="eyebrow">Следующий шаг</div><a class="tiny" href="#pace">Почему?</a></div>
    <p class="lead">${esc(next[2])}</p>${studyLink(next[0],next[1])}
    <div class="actions short-links">${tileLink('quick','В метро · 2–5 мин')}${tileLink('review','Повторение')}${tileLink('plan','Все 26 недель')}</div>`,'next-up')+
    (d?card(`<div class="eyebrow">Сегодня · день ${d.day} · ${fmtTime(blockTotal(s.today))} по плану${s.today.some(b=>b.kind==='reserve')?' + '+fmtTime(blockTotal(s.today,true)-blockTotal(s.today))+' резерва':''}</div>
    <h2>${esc(d.title)}</h2>${band(s.today)}
    ${d.lessonIds?.length?lessonRows(d.lessonIds.map(id=>byId[id]).filter(Boolean)):''}
    ${studyLink(w.route+'-d'+d.day,'Открыть все блоки дня')}`):'')+
    card(`<h2>Мои данные</h2><p>Часы и ошибки хранятся в этом браузере. Перед обновлением или сменой устройства сохрани копию.</p>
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
  const other=b.written?BAZA100.written.filter(t=>t.week<=b.week&&(!extraNumber||t.n===extraNumber)&&!state.written[t.id]?.submitted)
      .sort((x,y)=>y.week-x.week).find(t=>t.lessonIds.some(id=>b.lessonIds.includes(id))||t.week===b.week&&t.n===extraNumber):null;
  const short=b.kind==='review'&&b.week<=2&&b.day===6;
  return `<article class="plan-block" data-block="${b.id}"><div class="rowtitle">
    <b><i style="background:var(--${kindClass[b.kind]})"></i>${blockKinds[b.kind]} · ${fmtTime(b.minutes)}</b>
    ${free?pill('По необходимости'):pill(v===1?(actual===1?'Есть запись':'Самоотчёт'):v>0?pct(v,1)+'% задач':'В плане',v===1?'good':'')}</div>
    <p>${txtLines(b.action)}</p>
    ${other?`<p class="tiny">Вместо отдельного углубления: <a href="#proof-${other.id}">№${other.n} · ${esc(other.title)}</a> (${fmtTime(other.minutes)}). Только в пределах времени блока или резерва.</p>`:extraNumber?tileLink('written','Открыть банк письменных задач'):''}
    ${short?tileLink('auto'+nn(b.week),'Самопроверка А · 30 мин'):''}
    ${free?`<label>Сколько минут резерва уже использовано?
    <input type="number" inputmode="numeric" min="0" max="${b.minutes}" step="1" value="${esc(state.recovery[b.id]??0)}" data-reserve="${b.id}"></label><button data-save-reserve="${b.id}">Записать</button> ${tileLink('pace','Мой резерв')}`:
    `<div class="actions">${tileLink(r,b.kind==='control'?'Открыть работу':b.kind==='review'?'Смешать задачи':b.written?'К доказательству':b.taskRange?'К заданию '+b.taskRange[0]:'Открыть')}
    ${actual===1?'':`<label class="checkrow"><input type="checkbox" data-block-done="${b.id}" ${state.blocks[b.id]?'checked':''}>${b.kind==='audit'?'Разобрал ошибки':b.kind==='review'?'Повторил без конспекта':'Выполнил вне приложения'}</label>`}</div>`}
    </article>`
}
function bindBlocks(){
  els('[data-block-done]').forEach(el=>el.onchange=()=>{
    let b=blocksById[el.dataset.blockDone];
    state.blocks[b.id]=el.checked;save();
    const label=el.closest('.plan-block').querySelector('.pill');
    label.classList.toggle('good',el.checked);label.textContent=el.checked?'Самоотчёт':actualPart(b)>0?pct(actualPart(b),1)+'% задач':'В плане';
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
  main.innerHTML=hero('07.12.2026 / 06.06.2027','Календарь на 26 недель','Каждая строка открывает семь дней с объёмом занятий, заданиями и контролем. Резерв не обязательно вырабатывать.')+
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
function week(w,day){
  let bs=blocksFor(w.n),required=blockTotal(bs),full=blockTotal(bs,true),c=calendar(),live=day||(w.n===c.week?c.day:1);
  main.innerHTML=hero('Неделя '+nn(w.n)+' · '+dateText(weekStart(w.n))+' – '+dateText(dueISO(w.n,7)),w.title,w.goal)+
    card(`<h2>${fmtTime(required)} + ${fmtTime(full-required)} резерва</h2>
    ${band(bs)}<p>Отмечено: <strong id="week-completed">${fmtTime(weighted(bs))}</strong> из ${fmtTime(required)}. Блоки на бумаге учитываются в темпе, но не подтверждают знания.</p>
    <p class="tiny">Связь с заданиями ЕГЭ: ${(w.exam||[]).map(x=>'№'+x).join(', ')}. Сначала материал, затем новая проверка.</p>
    <div class="day-tabs" aria-label="Дни недели">${w.days.map(d=>`<a href="#${w.route}-d${d.day}" class="${d.day===live?'selected':''}">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'][d.day-1]}</a>`).join('')}</div>`)+
    w.days.map(d=>{
      const db=bs.filter(b=>b.day===d.day),must=blockTotal(db),all=blockTotal(db,true);
      return card(`<details class="day-block" id="day-${d.day}" ${d.day===live?'open':''}>
      <summary><span><span class="eyebrow">${dayNames[d.day-1]} · ${dateText(dueISO(w.n,d.day))}</span>
      <strong>${esc(d.title)}</strong>
      <small>${fmtTime(must)} по плану${all>must?' + '+fmtTime(all-must)+' резерва':''}</small></span>${pill('День '+d.day)}</summary>
      ${band(db)}${d.lessonIds?.length?lessonRows(d.lessonIds.map(k=>byId[k]).filter(Boolean)):''}
      ${db.map(blockCard).join('')}</details>`)
    }).join('')+
    writtenLinks(BAZA100.written.filter(t=>t.week===w.n),'Письменные задачи этой недели')+
    card(`<h2>Контроль и повторение</h2>
    <p>Вариант Б оставь до разбора ошибок. ${w.n<=2?'В календаре стоит исходная аттестация с внешней проверкой. Короткая самопроверка может заменить часть повторения.':w.n>=24?'В плане только полные пробники. Короткий вариант можно взять вместо части повторения по слабым темам, без дополнительной нагрузки.':bs.some(b=>b.mockId)?'В пятницу выполни работу А, в субботу пройди полный пробник. Оба уже учтены в бюджете недели.':'Работа А стоит в плане. Если нужен вариант Б, возьми время из резерва.'}</p>
    <div class="actions">${tileLink(w.practice,'Смешанная практика')}${tileLink('review','Проверка памяти')}</div>
    ${[w.examRoute,w.retake,'auto'+nn(w.n),'redo'+nn(w.n),...bs.filter(b=>b.mockId).map(b=>b.mockId)].filter(k=>papers.has(k)).map(k=>paperBox(papers.get(k))).join('')}
    <div class="actions">${w.n>1?tileLink(MODULES[w.n-2].route,'← Неделя '+nn(w.n-1)):''}${tileLink('plan','Календарь')}${w.n<26?tileLink(MODULES[w.n].route,'Неделя '+nn(w.n+1)+' →'):''}</div>`);
  bindBlocks();if(day)focusAfter('day-'+day)
}
