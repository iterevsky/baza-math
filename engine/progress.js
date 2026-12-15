'use strict';
function recoveryPlan(mode,id,s){
  const miss=mode==='week',double=mode==='double',w=MODULES[Number(id)-1],l=byId[id];
  const date=miss?dueISO(w.n,7):double?dueISO(l.week,l.day):s.c.today;
  const start=miss?addDate(date,1):date,from=start>s.c.today?start:s.c.today;
  const cost=miss?sum(blocksFor(w.n).filter(b=>b.kind!=='reserve').map(debtLeft)):double?Math.max(0,(+state.work[l.id]?.minutes||2*l.minutes)-l.minutes):s.debt;
  const slots=s.reserves.filter(b=>b.date>=from&&b.week<26),rows=[];
  let rest=cost;
  for(const b of slots){
    const used=Math.min(rest,b.available);
    if(used>0)rows.push({b,used});
    rest-=used;if(!rest)break
  }
  const guide=miss?'После пропуска сначала проверь опорные навыки. На знакомые примеры не трать время повторно, но оставь задачу на перенос и контроль.':double?'Здесь только лишнее время сверх плановой оценки урока. В первую очередь восстанови шаг, на котором остановился.':'Здесь только блоки прошлых дней без отметок. Сначала проверь журнал: часть работы могла остаться на бумаге.';
  const candidates=miss?blocksFor(w.n):double?blocksFor(l.week).filter(b=>b.lessonIds.includes(l.id)):s.due.filter(b=>credit(b)<1);
  const candidateIds=new Set(candidates.flatMap(b=>b.lessonIds));
  const nextWeek=blockList.filter(b=>b.date>=from&&b.date<=addDate(from,6)&&['learn','practice'].includes(b.kind)&&debtLeft(b)>0);
  const blocked=flaggedPrereqs([...new Set(nextWeek.flatMap(b=>b.lessonIds))].map(k=>byId[k]).filter(Boolean))
    .filter(({k})=>candidateIds.has(k));
  const first=candidates.find(b=>b.kind==='learn'&&b.lessonIds.includes(blocked[0]?.k))
    ||candidates.find(b=>b.kind==='learn')||candidates.find(b=>b.kind==='control'||b.kind==='practice')||candidates[0];
  let debt=cost>0?`<p><strong class="action">${miss?'Пропуск':double?'Дополнительно':'Не отмечено'}: ${fmtTime(cost)}.</strong> ${rows.length?'Нужно резервных дней: '+new Set(rows.map(r=>r.b.date)).size+'.':''}</p>`:'<p class="good">Прошлых блоков без отметки нет.</p>';
  return `<div class="call">${debt}<p>${guide}</p>
    ${blocked.length?`<p><strong>Мешает ближайшим семи дням:</strong> ${blocked.slice(0,3).map(x=>lessonLink(x.k)+' → урок '+x.l.id).join('; ')}.</p>
      ${tileLink(blocked[0].k==='66'&&blocked[0].l.id==='68'?'bridge-sine':transferRoute(byId[blocked[0].k]),'15–20 минут: проверить нужную опору')}`:
      first&&cost?tileLink(blockRoute(first),'Начать: неделя '+nn(first.week)+', день '+first.day):''}
    ${first&&cost?'<p class="tiny">После одного провала: исправь шаг на простом примере, затем новая задача. Если опора получилась, не повторяй весь блок. Независимую тему можно продолжать.</p>':''}
    ${rows.length?`<details open><summary>Как разложить по резервам</summary>
    ${rows.map(({b,used})=>`<div class="rowtitle"><a href="#${MODULES[b.week-1].route}-d${b.day}">${dateText(b.date)} · нед. ${nn(b.week)}</a><b>${fmtTime(used)}</b></div>`).join('')}</details>`:''}
    ${rest?`<p class="bad">Даже после резерва остаётся ${fmtTime(rest)}. Текущий темп не укладывается. Убери необязательное углубление, проверь знакомые темы короткой задачей и пересчитай нагрузку. Не вычёркивай контроль, доказательства или сон.</p>`:cost?'<p>По объёму помещается. Если следующая тема зависит от пропущенной, сначала закрой опору. Не жди последнего резервного дня.</p>':''}
    <small>Сценарии считаются отдельно. Доступен только свободный резерв до даты экзамена в пределах личного лимита. Неделю 26 не занимаем. Автоматического переноса нет. После занятия запиши использованные минуты в календаре.</small></div>`
}
function weeklyLoad(w){
  const daily=w.days.map(d=>{
    const list=blocksFor(w.n,d.day),required=blockTotal(list),done=weighted(list),total=blockTotal(list,true);
    return {d,total,required,done,reserve:total-required,date:dueISO(w.n,d.day)}
  });
  const max=Math.max(...daily.map(x=>x.total),1);
  const examples=daily.map(x=>`<a href="#${w.route}-d${x.d.day}" class="week-stick ${x.date===isoToday()?'current':''}" aria-label="${weekday(x.date)}: по плану ${fmtTime(x.required)}, отмечено ${fmtTime(x.done)}, запас ${fmtTime(x.reserve)}">
    <span class="bar-data">${x.required}</span><span class="stack">
      <i class="slot-reserve" style="height:${100*x.reserve/max}%"></i>
      <i class="slot-todo" style="height:${100*(x.required-x.done)/max}%"></i>
      <i class="slot-done" style="height:${100*x.done/max}%"></i>
    </span>
    <span class="bar-day">${weekday(x.date,true)}</span></a>`).join('');
  return `<div class="week-stack">${examples}</div>
    <div class="band-labels"><span><i class="slot-done"></i>Отмечено</span><span><i class="slot-todo"></i>Осталось</span><span><i class="slot-reserve"></i>Резерв</span></div>
    <p class="tiny">Числа над столбцами: минуты без резерва. Нажми на день, чтобы открыть задания.</p>`
}
function pace(){
  const s=coachStats(),c=s.c,todayBlocks=s.today,week=MODULES[c.activeWeek-1],before=blockTotal(s.due),a=nextAction(s);
  const active=blocksFor(week.n),dueNow=active.filter(b=>b.date<c.today),hoursThisWeek=Object.entries(state.hours).filter(([d])=>d>=weekStart(week.n)&&d<=c.today&&d<=dueISO(week.n,7));
  const late=s.due.filter(b=>debtLeft(b)>0),lateWeeks=[...new Set(late.map(b=>b.week))];
  const conflict=s.dateConflict;
  const forecast=timingForecast(s);
  const audit=astraSeries();
  main.innerHTML=hero('Личный маршрут · неделя '+nn(week.n),'Успеваю ли я?','Темп по блокам, память и экзаменационная работа считаются отдельно. Резерв не надо «закрывать».')+

    card(`<div class="eyebrow">01 / темп</div><h2>${s.label}</h2>
    <p>За прошедшие дни отмечено ${fmtTime(s.done)} из ${fmtTime(before)} по плану.</p>
    <div class="pace-line" role="img" aria-label="Весь курс: отмечено ${fmtTime(s.allDone)}, к началу дня запланировано ${fmtTime(s.planned)}"><span style="width:${s.allDone*100/s.total}%"></span><i style="left:${s.planned*100/s.total}%"></i></div>
    <div class="rowtitle"><small>${startPending()?'Пример старта':'Старт'} · ${dateText(weekStart(1))}</small><small>Финиш · ${dateText(dueISO(26,7))}</small></div>
    <p class="tiny">Заполнение: все отмеченные блоки (${fmtTime(s.allDone)} из ${fmtTime(s.total)}). Черта: план к началу дня без резерва. ${s.futureCredit?'Из будущих дней уже отмечено '+fmtTime(s.futureCredit)+'. ':''}Опережение не списывает старые пробелы.</p>
    ${s.tracked?`<div class="grid">${stat(fmtTime(s.debt),'не отмечено за прошлые дни')}${stat(fmtTime(s.weekFree),'текущий резерв недели')}${stat(fmtTime(s.futureFree),'резерв до финальной недели')}</div>`:'<div class="call">Сначала отметь уже сделанное в календаре. Пока записей нет, нельзя заключить, что ты отстаёшь.</div>'}
    ${conflict?'<div class="call trap"><b>Конфликт дат:</b> '+fmtTime(conflict)+' обязательных занятий стоят не раньше даты экзамена. Сверь <a href="#passport">старт и срок</a>. Автоматического сжатия плана нет.</div>':''}

    ${s.limit?`<p class="tiny">Личный предел: ${fmtTime(s.limit)} в неделю. В календаре это не дополнительные часы. В обычной неделе 25 ч обязательных и 3 ч резервных. ${s.limit>1680?fmtTime(s.limit-1680)+' сверх календаря не распределено. ':''}Резерв ограничен окнами плана и твоим пределом; из него вычитаются уже использованные минуты. Пропущенный резерв не переносится. Неделю 26 оставляем разгруженной.</p>`:'<p class="tiny">Резерв по календарю. Если в неделю доступно меньше времени, задай предел в <a href="#passport">паспорте</a>. Последняя неделя защищена от переноса.</p>'}
    ${s.shortfalls.length?`<div class="call trap"><strong>Личный предел ниже обязательных часов.</strong>
      <p>В запасе эти недели не учтены. В первой из них не хватает ${fmtTime(s.shortfalls[0].missing)} до обязательного минимума. Сначала сверь доступное время и опорные навыки.</p>
      <details><summary>Не хватает времени · недель: ${s.shortfalls.length}</summary>${s.shortfalls.map(x=>'<p><a href="#'+MODULES[x.week-1].route+'">Неделя '+nn(x.week)+'</a>: не хватает '+fmtTime(x.missing)+'</p>').join('')}</details>${tileLink('passport','Мой лимит')}</div>`:''}
    <div class="call"><strong>Следующий шаг</strong><p>${esc(a[2])}</p>${studyLink(a[0],a[1])}</div>
    <h3 class="stepspace">Неделя ${nn(week.n)} · план и отметки</h3>
    ${weeklyLoad(week)}
    <h3 class="stepspace">Фактическое время</h3>
    <p>По дневнику: ${hoursThisWeek.length?fmtTime(60*sum(hoursThisWeek.map(v=>v[1]))):'нет записей'}. Запланировано до сегодня: ${fmtTime(blockTotal(dueNow))}. ${todayBlocks.length?'Сегодня: '+fmtTime(blockTotal(todayBlocks))+' обязательных.':''}</p>
    <p class="tiny">Дневник показывает усилие, а не знания. Веса блоков дают выполненный объём: урок на 20 минут не равен уроку на два часа.</p>
    <div class="actions">${tileLink(week.route,'Блоки этой недели')}${tileLink('journal','Записать часы')}</div>
    ${s.conflicts.length?`<div class="call"><strong>Непроверенные опоры на сегодня</strong><ul>${s.conflicts.map(x=>'<li>'+lessonLink(x.k)+' → урок '+x.l.id+'</li>').join('')}</ul><small>Речь о недостатке подтверждений, не обязательно об ошибке.</small></div>`:''}
    ${late.length?`<details><summary>Где нет отметок</summary>${lateWeeks.map(n=>`<div class="rowtitle"><a href="#${MODULES[n-1].route}">Неделя ${nn(n)}</a><b>${fmtTime(sum(late.filter(b=>b.week===n).map(debtLeft)))}</b></div>`).join('')}</details>`:''}
    <details><summary>Пороги темпа и правила зачёта</summary><p>В графике: все обязательные блоки до начала дня отмечены. В пределах резерва: объём незакрытых блоков не больше оставшегося резерва этой недели. Выше резерва: нужно перестроить маршрут.</p>
    <p>Разбор засчитывается по отметке урока, практика пропорционально числу верных задач в блоке, доказательство по отдельной отметке, контроль по факту сдачи. Для короткой диагностики это 30 минут; остальные 70 засчитываются после отдельной отметки разбора. Для бумажной работы есть ручная отметка блока. Пропуски и просмотренные подсказки проверяй отдельно в журнале.</p></details>`)+
    card(`<h2>А если не хватает времени?</h2><p>${esc(forecast)}</p>
      ${s.over.length?`<div class="call trap"><strong>Тема заняла вдвое больше</strong><ul>${s.over.map(l=>'<li>'+lessonLink(l.id)+': '+fmtTime(+state.work[l.id].minutes)+' вместо '+fmtTime(l.minutes)+'</li>').join('')}</ul></div>`:''}
      <label for="scenario">Сценарий</label><select id="scenario"><option value="current">Мои незакрытые блоки</option><option value="week">Пропустил целую неделю</option><option value="double">Урок занял вдвое больше</option></select>
      <div id="scenario-select"></div><div id="recovery-result" aria-live="polite"></div>`)+
    card(`<div class="eyebrow">02 / память</div><h2>Что решается без подсказок</h2>
      <p>Из ${s.here.length} уроков, наступивших по плану, в ${s.skills.first} есть самостоятельный перенос. Исторически после паузы получилось в ${s.skills.retained} темах; свежих подтверждений ${s.skills.fresh}, требуют повтора ${s.skills.stale.length}. Письменных самопроверок: ${s.skills.self}.</p>
      <p class="tiny">Для переноса реши с первой попытки без подсказок задачу с отметкой «проверка переноса» или отдельную стартовую задачу. Просто знакомый ответ, недельная работа и отметка об изучении не засчитываются.</p>
      ${studyLink('review',s.allSkills.ready?'Готовы новые проверки: '+s.allSkills.ready:'Открыть повторения')}`)+
    card(`<div class="eyebrow">03 / экзамен</div><h2>Три незнакомых варианта на время</h2>
      <p>${esc(audit.text)}</p>
      <p>Зачётная серия отделена от внутренних тренировок. Согласованные оценки двух Астр — учебные, не официальные баллы. Работы с неоконченной или спорной проверкой не получают балл готовности.</p>
      ${studyLink('astra-review','Открыть независимую проверку')}${tileLink('mocks','Внутренние тренировочные пробники')}`);
  function select(){
    const mode=$('#scenario').value,v=mode==='week'?MODULES.map(w=>[w.n,'Неделя '+nn(w.n)+' · '+w.title]):mode==='double'?ALL.map(l=>[l.id,l.id+'. '+l.title]):[];
    const def=mode==='week'?Math.min(26,c.activeWeek+1):s.over[0]?.id||week.lessons[0]?.id;
    $('#scenario-select').innerHTML=v.length?`<label for="case-id">${mode==='week'?'Какую неделю?':'Какой урок?'}</label><select id="case-id">${v.map(([k,n])=>'<option value="'+esc(k)+'" '+(k===def?'selected':'')+'>'+esc(n)+'</option>').join('')}</select>`:'';
    const show=()=>{$('#recovery-result').innerHTML=recoveryPlan(mode,$('#case-id')?.value,s)};
    if($('#case-id'))$('#case-id').onchange=show;show()
  }
  $('#scenario').onchange=select;select()
}
const lessonKinds=['learn','practice'];
function timingEstimate(week,c=calendar()){
  const mandatory=blocksFor(week).filter(b=>b.kind!=='reserve');
  const base=mandatory.filter(b=>lessonKinds.includes(b.kind));
  const left=bs=>Math.round(sum(bs.map(debtLeft)));
  const logs=ALL.filter(l=>{
    const v=state.work[l.id],own=blocksFor(l.week).filter(b=>lessonKinds.includes(b.kind)&&b.lessonIds.includes(l.id));
    return v?.minutes>0&&Number.isFinite(Date.parse(v.loggedAt))&&own.length&&own.every(b=>credit(b)===1);
  }).sort((a,b)=>Date.parse(state.work[a.id].loggedAt)-Date.parse(state.work[b.id].loggedAt)).slice(-8);
  const scheduled=left(base),overhead=left(mandatory.filter(b=>!lessonKinds.includes(b.kind)));
  const ratio=logs.length<3?null:sum(logs.map(l=>state.work[l.id].minutes))/sum(logs.map(l=>l.minutes));
  const projected=ratio===null?scheduled:Math.ceil(scheduled*ratio);
  const extra=Math.max(0,projected-scheduled);
  const budget=Number(state.passport.hours)>0?60*Number(state.passport.hours):1680;
  const forecast=weighted(mandatory)+projected+overhead;
  return {scheduled,overhead,ratio,projected,extra,forecast,budget,n:logs.length};
}
function timingForecast(s){
  const d=timingEstimate(s.c.activeWeek,s.c);
  const estimate=d.ratio===null?'По исходному плану: ':'По сценарию твоих последних '+d.n+' замеров (×'+fmt(d.ratio)+'): ';
  return estimate+'осталось '+fmtTime(d.projected)+' уроков + '+fmtTime(d.overhead)+' повторений, контроля и разбора, всего '+fmtTime(d.projected+d.overhead)+
    '. С учётом отмеченного неделя составит '+fmtTime(d.forecast)+' при лимите '+fmtTime(d.budget)+
    (d.forecast>d.budget?' — превышение '+fmtTime(d.forecast-d.budget)+' ещё до старых долгов.':'.')+
    (d.ratio===null?' Для личной оценки нужны три датированных замера по полностью закрытым урокам; сейчас '+d.n+'.':
    ' Это сценарий по фактическому темпу, не прогноз для каждой темы. На геометрию или доказательства не переносим скорость арифметики как норматив; сначала измерь их отдельно.');
}
// A review slot is a timebox, not an ever-growing count of overdue cards.
// Training costs come from their own practice blocks. The two estimates for
// a new delayed problem are displayed to the learner, not treated as logs.
const reviewCosts=new Map();
for(const b of blockList)if(b.taskRange){
  const [a,z]=b.taskRange;
  for(let j=a;j<=z;j++)reviewCosts.set(qid(byId[b.lessonIds[0]],j-1),Math.ceil(b.minutes/(z-a+1)))
}
const recallMinutes=it=>reviewCosts.get(it.id)||5;
const delayedMinutes=l=>BAZA100.delayed[l.id]?.[0]?.kind==='written'?15:8;
const safeForMix=it=>it&&(!it.l||!!state.practice[it.id]||!transferIndices(it.l).includes(it.i));
function reviewPortion(day=isoToday()){
  const blocks=blockList.filter(b=>b.kind==='review'&&b.date===day),budget=blockTotal(blocks);
  let spent=0;
  for(const [id,p] of Object.entries(state.practice))if(p.reviewedOn===day)spent+=reviewCosts.get(id)||5;
  for(const r of Object.values(state.delays))if(r.date===day&&r.phase==='delay'&&byId[r.lesson])spent+=delayedMinutes(byId[r.lesson]);
  const remaining=day>=target()||startPending()?0:Math.max(0,Math.min(blockTotal(blocks.filter(b=>!state.blocks[b.id])),budget-spent));
  const rows=ALL.map(l=>({l,e:evidence(l)})),learned=new Set(rows.filter(x=>x.e.good||x.e.self).map(x=>x.l.id));
  const ready=rows.filter(x=>x.e.status==='ready').sort((a,b)=>Number(b.e.failed)-Number(a.e.failed)||a.e.due.localeCompare(b.e.due)).map(x=>x.l);
  const next=ready.find(l=>delayedMinutes(l)<=remaining);
  let available=remaining-(next?delayedMinutes(next):0);
  const items=[],chosen=new Set();
  const priority=id=>!state.practice[id].ok?0:!state.review[id]&&(state.practice[id].everWrong||state.practice[id].seen)?1:2;
  const due=[...taskBank.values()].filter(({id,l})=>{
    const p=state.practice[id];
    if(!p||p.reviewedOn===day||p.nextReview&&p.nextReview>day)return false;
    if(p.ok&&(p.reviewStep>=3||l&&learned.has(l.id)&&priority(id)===2))return false;
    return !!p.nextReview||priority(id)<2
  }).sort((a,b)=>priority(a.id)-priority(b.id)||
    String(state.practice[a.id].nextReview||'').localeCompare(String(state.practice[b.id].nextReview||'')));
  for(const it of due){
    if(items.length===4)break;
    const key=it.l?.id||'mix',cost=recallMinutes(it);
    if(chosen.has(key)||cost>available)continue;
    chosen.add(key);available-=cost;items.push(it)
  }
  return {budget,remaining,spent,items,next,ready,minutes:remaining-available,unseenError:due.some(it=>priority(it.id)===0&&!items.includes(it))}
}
function queueTasks(){return reviewPortion().items}
function mixFor(ls,limit){
  const seed=serialISO(isoToday());
  const pick=ls.map((l,i)=>{
    let items=l.tasks.map((q,j)=>taskBank.get(qid(l,j))).filter(safeForMix);
    if(!items.length)return null;
    const off=(seed+i*13)%items.length;
    items=items.slice(off).concat(items.slice(0,off));
    return items.find(it=>state.practice[it.id]?.ok===false&&state.practice[it.id].reviewedOn!==isoToday())||
      items.find(it=>!state.practice[it.id])||items.find(it=>state.practice[it.id]?.nextReview<=isoToday())||items[0]
  });
  return pick.filter(Boolean).sort((a,b)=>((+a.l.id*71+seed)%149)-((+b.l.id*71+seed)%149)).slice(0,limit)
}
function mixed(w,b){
  let items;
  if(b)items=mixFor([...new Set(b.lessonIds)].map(k=>byId[k]).filter(Boolean),6);
  else if(w.n===1)items=MIX.map((q,i)=>taskBank.get('mix-'+i));
  else if(w.n===2)items=w.lessons.flatMap(l=>l.tasks.slice(9).map((q,i)=>taskBank.get(qid(l,9+i)))).filter(safeForMix).sort((a,b)=>((a.i*23+ +a.l.id*19)%89)-((b.i*23+ +b.l.id*19)%89));
  else items=mixFor([...w.lessons,...MODULES[w.n-2].lessons.slice(-2),...MODULES[w.n-3].lessons.slice(0,1)],10);
  if(b){
    let available=b.date===isoToday()&&!startPending()?Math.min(b.minutes,reviewPortion().remaining):b.minutes;
    items=items.filter(it=>{
      if(!safeForMix(it)||recallMinutes(it)>available||state.practice[it.id]?.reviewedOn===isoToday())return false;
      available-=recallMinutes(it);return true
    })
  }
  if(!items.length&&!b)return review();
  main.innerHTML=hero('Неделя '+nn(w.n),'Смешанная практика','Сам выбери метод. Здесь нет заголовков тем. Задачи относятся к своим урокам, повтор не считается новым переносом.')+
    (b?card('<p>'+txtLines(b.action)+'</p><small>Порция входит во время повторения, не прибавляй её сверх плана.</small>'):'')+
    (items.length?card(items.map((it,i)=>taskHTML(it,i,{blind:true,revisit:true})).join('')):card('<p>Для оставшегося времени новых карточек нет. Если уже повторил материал на бумаге, отметь это ниже.</p>'))+
    card(`${b?`<div class="rowtitle"><strong>Повтор · ${fmtTime(b.minutes)}</strong><span id="mix-score" class="pill">0 / ${items.length}</span></div>
       <label class="checkrow"><input type="checkbox" id="mix-finish" ${state.blocks[b.id]?'checked':''}>Повторил без конспекта и проверил ход на бумаге. Это самоотчёт о блоке.</label>`:''}
    <p>Выбери задачу, где особенно легко ошибиться. В тетради объясни первый шаг и покажи, при каком изменении условия этот метод перестанет работать.</p>${tileLink(w.route+(b?'-d'+b.day:''),'К плану недели')}`);
  const ok=new Set();
  bindTasks(items,b?(id,success)=>{
    if(success)ok.add(id);else ok.delete(id);
    const score=$('#mix-score');score.textContent=ok.size+' / '+items.length+' верно';
    score.classList.toggle('good',ok.size===items.length)
  }:null);
  if($('#mix-finish'))$('#mix-finish').onchange=ev=>{
    state.blocks[b.id]=ev.target.checked;if(save())toast(ev.target.checked?'Повтор отмечен в плане':'Отметка повтора снята')
  }
}
function quick(){
  const s=calendar(),known=ALL.filter(l=>state.done[l.id]||dueISO(l.week,l.day)<=s.today),pool=(known.length?known:ALL.slice(0,3)).flatMap(l=>l.tasks.map((q,i)=>taskBank.get(qid(l,i))).filter(it=>safeForMix(it)&&it.q[1].length<130&&it.i<2));
  const backlog=queueTasks().filter(it=>it.l&&it.q[1].length<130&&it.i<2),p=pool.length?pool:[...taskBank.values()].slice(0,2);
  let cursor=serialISO(s.today)%p.length,used=new Set();
  const start=()=>{
    let it=backlog.find(it=>!used.has(it.id))||p.slice(cursor).concat(p.slice(0,cursor)).find(it=>!used.has(it.id)&&!state.practice[it.id])||p[cursor];
    used.add(it.id);cursor=(cursor+1)%p.length;
    main.innerHTML=hero('В метро · 2–5 минут','Одна короткая задача','Начни без подсказки. Устная разминка не заменяет письменный разбор и не закрывает урок.')+
      card(taskHTML(it,0,{blind:true,revisit:true})+`<div id="metro-after" hidden><div class="actions">${tileLink('lesson-'+it.l.id,'К объяснению')}<button id="next-metro">Ещё одну</button></div></div>`,'metro')+
      tileLink('review','К повторениям');
    bindTasks([it]);$('#next-metro').onclick=start
  };start()
}
function review(){
  const s=skillStats(ALL),portion=reviewPortion(),{ready,next,items:tasks}=portion;
  const soon=ALL.filter((l,i)=>s.rows[i].status==='first').sort((a,b)=>evidence(a).due.localeCompare(evidence(b).due));
  const failed=ALL.filter((l,i)=>['recover','waiting'].includes(s.rows[i].status));
  const trained=ALL.filter((l,i)=>['trained','seen'].includes(s.rows[i].status));
  const units=ls=>ls.map(l=>{
    const e=evidence(l);
    return `<a class="lesson-row" href="#delay-${l.id}"><span class="lesson-num">${l.id}</span><span><b>${esc(l.title)}</b><small>${esc(e.label)}${e.due?' · '+dateText(e.due):''}</small></span><span class="row-arrow">›</span></a>`
  }).join('');
  const later=ready.filter(l=>l!==next);
  const note=startPending()?'Пока идёт знакомство с курсом. Разминка не запускает календарь.':
    isoToday()>=target()?'Срок наступил. Повторять весь список не нужно.':
    !portion.budget?'Сегодня нет блока повторения. Список подождёт следующего окна.':
    !portion.remaining?'На сегодня достаточно. Оставшиеся задачи не становятся долгом.':
    'На повторение по плану '+fmtTime(portion.budget)+'. Осталось до '+fmtTime(portion.remaining)+'. '+(portion.minutes?'В этой подборке около '+fmtTime(portion.minutes)+'.':'Свободное время не нужно заполнять специально.');
  main.innerHTML=hero('Интервалы и новые задачи','Проверка памяти',note)+
    card(`<h2>После паузы</h2>
    ${next?'<p>Одна новая задача · около '+fmtTime(delayedMinutes(next))+'. Не открывай подсказки до записи ответа.</p>'+units([next]):'<p>Сейчас в плане нет новой проверки.</p>'}
    ${failed.length?'<details><summary>Разобрать ошибку или сверить запись · '+failed.length+'</summary>'+units(failed)+'</details>':''}
    ${later.length?'<details><summary>Остальные доступные темы · '+later.length+'</summary>'+units(later)+'</details>':''}
    ${s.stale.length?`<details><summary>Подтверждение состарилось · ${s.stale.length}</summary>
      <p>Старая запись не исчезает. Перепроверь ключевой навык через 14 дней, остальные через 30. Возьми отдельное незнакомое условие, не тот же ответ.</p>
      ${s.stale.slice(0,12).map(({l,checked,due})=>`<p>${lessonLink(l.id)} · было ${dateText(checked,true)} · повтор с ${dateText(due,true)}. ${tileLink('gate-'+nn(l.week),'Новая задача недели')}</p>`).join('')}
    </details>`:''}
    ${soon.length?'<details><summary>Скоро откроются · '+soon.length+'</summary>'+units(soon)+'</details>':''}
    ${trained.length?'<details><summary>Есть тренировка, ещё нет переноса · '+trained.length+'</summary>'+units(trained)+'</details>':''}
    <p class="tiny">Для старта реши незнакомую задачу на перенос с первой попытки без подсказок. Если знакомы все условия, открой отдельную задачу в проверке темы. Через три дня появится другое условие. Недельные работы и повторы сами по себе навык не подтверждают.</p>
    ${tileLink('home','К плану дня')}`)+
    card(`<h2>Короткая тренировка</h2>
    <p>Сначала ошибки, затем разные темы. За один подход не больше четырёх задач. Это тренировка, не доказательство освоения.</p>
    ${portion.unseenError?'<p class="tiny">Ещё есть ошибки для разбора. Не добавляй их сверх времени блока. <a href="#journal">Посмотреть журнал</a>.</p>':''}
    ${tasks.length?tasks.map((it,i)=>taskHTML(it,i,{revisit:true,blind:true})).join('')+'<button id="more-review">Проверить остаток времени</button>':'<p>Обязательных карточек нет.</p>'}
    <details><summary>Как подобраны задачи</summary><p>В пределах блока повторения сначала оставляем время на новую проверку: ориентир 8 минут для числа или 15 для обоснования. Для остальных задач делим плановые минуты их блока на число примеров и округляем вверх. Это оценка, не таймер.</p>
    <p>После верной попытки повтор возможен через 1, 3 и 7 дней. После ошибки вернись к методу. Когда есть три успешных повтора или навык уже проверен и нет открытой ошибки, знакомое число уходит из подборки. Все записи остаются в журнале.</p></details>`)+
    card(`<h2>Все уроки</h2>${MODULES.map(w=>`<details><summary>${nn(w.n)}. ${esc(w.title)}</summary>${w.lessons.map(l=>`<div class="proof-row">${lessonLink(l.id)}<small>${esc(evidence(l).label)}</small><a href="#delay-${l.id}">Проверить →</a></div>`).join('')}</details>`).join('')}`);
  bindTasks(tasks);if($('#more-review'))$('#more-review').onclick=()=>{review();window.scrollTo(0,0)}
}
function errorsList(){
  let bank=new Map();
  for(const [id,p] of Object.entries(state.practice))if(p.everWrong||p.seen||p.attempts&&!p.ok)bank.set(id,{source:'practice',date:p.last?.slice?.(0,10)||'',hint:p.seen});
  for(const [id,x] of Object.entries(state.errors))bank.set(id,{...bank.get(id),...x});
  return [...bank].map(([id,x])=>{
    const item=taskBank.get(id),p=x.paper&&papers.get(x.paper),t=p?.tasks?.[x.index]||writtenIndex.get(x.written),l=item?.l||byId[p?.mock&&t?paperReason(p,t)[0]:x.lessonId];
    const checks=[...(BAZA100.delayed[l?.id]||[]),...(BAZA100.pastDelayed?.[l?.id]||[]),BAZA100.starter?.[l?.id]].filter(Boolean);
    const name=item?.q?.[1]||t?.q||checks.find(y=>y.id===id)?.question||id;
    const dest=p?.mock&&t?p.id+'-q'+t.n:p?p.id:x.source==='delayed'&&l?'delay-'+l.id:x.written?'proof-'+x.written:l?'lesson-'+l.id+(item?'-q'+(item.i+1):''): 'practice';
    return {id,x,item,p,t,l,name,dest,fixed:!!state.review[id]}
  }).sort((a,b)=>Number(a.fixed)-Number(b.fixed)||String(b.x.date).localeCompare(String(a.x.date)))
}
function errorEntry({id,x,l,name,dest,fixed,p,t,item}){
  return `<details class="error-entry"><summary>${fixed?'✓ ':''}${esc(p?p.title+' · №'+t?.n:l?l.id+' · '+l.title:'Практика')} · ${esc(x.cause|| (x.hint?'Подсказка':'Причина не выбрана'))}</summary>
  <p>${txtLines(name)}</p>${item?'<small>Попыток: '+esc(state.practice[id]?.attempts||0)+' · Последний ответ: '+esc(state.practice[id]?.value||'нет')+'</small>':''}
  ${causeSelector(id,x.cause)}<label>Первый неверный шаг и что проверить в следующий раз<textarea rows="3" data-error-note="${esc(id)}">${esc(x.note||'')}</textarea></label>
  <div class="actions">${tileLink(dest,p?'Сверить работу':'Вернуться к заданию')}${l&&x.source!=='delayed'&&x.cause!=='Формат бланка'&&!(p?.mock&&t?.routeKind==='bridge')?tileLink('delay-'+l.id,'Проверить позже'):''}</div>
  <label class="checkrow"><input type="checkbox" data-review="${esc(id)}" ${fixed?'checked':''}>Решил аналог без подсказки, причину понял. Это самоотчёт.</label></details>`
}
function oldScore(n){
  let a=n===1?state.attestation:state.attestation02;
  return `<details class="legacy"><summary>Неделя ${nn(n)} · ${a.pass?'допуск отмечен':'нет отметки о допуске'}</summary>
    <p>У исходных работ 01 и 02 нет открытого ключа. Вводи только проверенный результат. Нужно от 27/30, минимум 2 из 3 за каждое из четырёх обоснований и закрытые пробелы.</p>
    <label>Проверенный результат из 30<input type="number" id="score-${n}" value="${esc(a.score??'')}" min="0" max="30" step="1"></label>
    <label class="checkrow"><input type="checkbox" id="proof-${n}" ${a.proof?'checked':''}>За каждое обоснование есть 2 или 3 балла</label>
    <label class="checkrow"><input type="checkbox" id="gap-${n}" ${a.gaps?'checked':''}>Системные пробелы устранены</label>
    <button data-legacy="${n}">Записать результат</button></details>`
}
function journal(){
  const entries=errorsList(),unresolved=entries.filter(e=>!e.fixed),fixed=entries.filter(e=>e.fixed);
  const stats=causes.map(c=>[c,unresolved.filter(e=>e.x.cause===c).length]).filter(([,n])=>n).sort((a,b)=>b[1]-a[1]);
  const rows=Object.entries(state.hours).sort().reverse(),notes=Object.entries(state.notes).filter(([,n])=>n);
  const proofs=Object.entries(state.work).filter(([,u])=>u.external);
  main.innerHTML=hero('Личный журнал','Время, ошибки и заметки','Данные хранятся на этом устройстве. Вход на другом телефоне не переносит их автоматически.')+
    card(`<h2>Резервная копия</h2><p>В JSON входят ответы, черновики, заметки и паспорт. Не клади личную копию в публичный репозиторий.</p>
    <div class="actions"><button id="backup">Экспорт JSON</button><button id="import">Импорт JSON</button><input hidden type="file" id="import-file" accept="application/json,.json"></div>`)+
    card(`<div class="grid">${stat(countsDone(ALL)+' / '+ALL.length,'изучено по отметкам')}${stat(Object.values(state.practice).filter(p=>p.ok).length,'верных задач')}${stat(Object.values(state.practice).filter(isClean).length,'сразу, без подсказки')}</div>
    <h2 class="stepspace">Часы за день</h2><p>Записывай общий итог за дату. Значение заменяет предыдущее за этот день, не прибавляется.</p>
    <div class="grid"><label>Дата<input type="date" id="date" max="${isoToday()}" value="${isoToday()}"></label><label>Часов, от 0 до 24<input type="text" inputmode="decimal" id="hours" value="${esc(state.hours[isoToday()]??'')}"></label></div>
    <div class="actions"><button id="log-hours">Сохранить часы</button>${tileLink('pace','Успеваю ли я?')}</div>
    <details ${rows.length?'':'hidden'}><summary>Дневник · ${fmtTime(sum(rows.map(x=>x[1]))*60)}</summary>${rows.map(([d,h])=>'<div class="rowtitle"><span>'+esc(d)+'</span><span>'+fmtTime(60*h)+'</span></div>').join('')}</details>
    <h3 class="stepspace">Замеры по темам</h3>
    <p class="tiny">Не суммируются с дневником. Время можно изменить в конце каждого урока.</p>${ALL.filter(l=>state.work[l.id]?.minutes!=null).map(l=>`<div class="rowtitle"><a href="#lesson-${l.id}-end">${esc(l.title)}</a><small>${fmtTime(state.work[l.id].minutes)} / план ${fmtTime(l.minutes)}</small></div>`).join('')||'<small>Замеров пока нет.</small>'}`)+
    card(`<h2>Где вернуться к решению · ${unresolved.length}</h2>
    ${stats.length?'<div class="band-labels">'+stats.map(([c,n])=>pill(c+': '+n)).join('')+'</div>':''}
    <p>Отметь самую раннюю ошибку, а не последнее неверное число. Исправление записи не заменяет новую задачу.</p>
    ${unresolved.map(errorEntry).join('')||'<small>Нет открытых записей.</small>'}
    ${fixed.length?'<details><summary>Повторено самостоятельно · '+fixed.length+'</summary>'+fixed.map(errorEntry).join('')+'</details>':''}
    <div class="actions">${tileLink('review','Пройти повторение')}</div>`)+
    card(`<h2>Работы и пересдачи</h2>${oldScore(1)}${oldScore(2)}
    ${[...papers.values()].filter(p=>paperState(p)?.start).map(paperBox).join('')}`)+
    card(`<h2>Заметки к урокам</h2>${notes.map(([id,n])=>'<details><summary>Урок '+esc(id)+'</summary><p>'+txtLines(n)+'</p>'+lessonLink(id)+'</details>').join('')||'<p>Записей пока нет.</p>'}
    ${proofs.map(([id,u])=>'<details><summary>Проверка навыка '+esc(id)+'</summary><p>'+txtLines(u.external)+'</p></details>').join('')}`);
  $('#backup').onclick=backup;$('#import').onclick=()=>$('#import-file').click();
  $('#import-file').onchange=ev=>importBackup(ev.target.files[0]);
  $('#date').onchange=()=>{$('#hours').value=state.hours[$('#date').value]??''};
  $('#log-hours').onclick=()=>{
    const day=$('#date').value,v=$('#hours').value.trim().replace(',','.'),hours=Number(v);
    if(!validDay(day)||day>isoToday()||!/^\d{1,2}(?:\.\d{1,3})?$/.test(v)||hours<0||hours>24){toast('Проверь дату и число часов от 0 до 24');return}
    state.hours[day]=hours;if(save())toast('Часы записаны');journal()
  };
  causeBind();
  els('[data-review]').forEach(el=>el.onchange=()=>{state.review[el.dataset.review]=el.checked;save();journal()});
  els('[data-error-note]').forEach(el=>el.oninput=()=>{let k=el.dataset.errorNote;state.errors[k]={...state.errors[k],note:el.value};save()});
  els('[data-legacy]').forEach(el=>el.onclick=()=>{
    const n=+el.dataset.legacy,v=$('#score-'+n).value,score=Number(v);
    if(v===''||!Number.isInteger(score)||score<0||score>30)return toast('Нужно целое число от 0 до 30');
    const proof=$('#proof-'+n).checked,gaps=$('#gap-'+n).checked;
    state[n===1?'attestation':'attestation02']={score,proof,gaps,pass:score>=27&&proof&&gaps};
    if(save())toast('Самоотчёт записан');journal()
  })
}
function passport(){
  const p=state.passport;
  main.innerHTML=hero('Настройки и планирование','Учебный паспорт','Выбери первый день. Остальные поля можно оставить пустыми. Данные остаются в браузере и добавляются в запрос к ИИ только по отдельной отметке.')+
    card(`<h2>Начало и конец маршрута</h2>
    <label for="start-date">Дата первого дня</label>
    <input type="date" id="start-date" required min="2000-01-01" max="2099-12-31" value="${weekStart(1)}">
    <p class="tiny"><span id="start-help">${startPending()?'Пока это пример. Нажми «Сохранить локально» для выбранной даты или начни диагностику в день старта. Разминка отсчёт не запускает.':'Сдвиг старта меняет даты всех 26 недель и расчёт темпа. Отметки, ответы и реальные даты занятий сохранятся.'}</span></p>
    <h3>Дата экзамена</h3><p>${dateText(BAZA100.map.examDate,true)}. ${esc(BAZA100.map.dateStatus)}</p>
    <label for="target-date">Дата из личного уведомления, если уже известна</label>
    <input type="date" id="target-date" value="${esc(state.settings.examDate||'')}" min="2000-01-02" max="2100-12-31">
    <p class="tiny">Пустое поле возвращает общий ориентир. Изменение даты экзамена не сдвигает начало курса, не сокращает уроки и не занимает дни отдыха.</p>
    <div class="call" id="date-preview" role="status"></div>
    <p><button id="use-anchor" type="button">Подставить крайний старт на все 26 недель</button></p>
    <p class="tiny">Получается от даты экзамена назад. Если день уже прошёл, эта кнопка не переписывает историю: рассмотри выпадающие блоки и защищённый запас в «Темпе».</p>
    <label for="pgoal">Цель</label><textarea id="pgoal" rows="2">${esc(p.goal||'')}</textarea>
    <label for="phours">Мой предел часов в неделю</label><input id="phours" type="number" min="1" max="80" value="${esc(+p.hours>0?+p.hours:30)}">
    <p class="tiny">Время сверх этого предела не попадёт в расчёт резерва. Лимит не уменьшает сам объём учебного плана. Если часы не указаны, действуют исходные объёмы недели.</p>
    <label for="ppref">Что помогает учиться</label><textarea id="ppref" rows="3">${esc(p.pref||'')}</textarea>
    <label for="pgaps">Что пока трудно</label><textarea id="pgaps" rows="3">${esc(p.gaps||'')}</textarea>
    <p id="schedule-preview" class="tiny" aria-live="polite"></p>
    <button id="psave" class="primary">Сохранить локально</button><p id="p-status" aria-live="polite"></p>
    <div class="actions">${tileLink('pace','Сверить нагрузку')}</div>`);
  const start=$('#start-date'),date=$('#target-date'),hours=$('#phours');
  const preview=()=>{
    const out=$('#date-preview'),limit=$('#schedule-preview'),exam=date.value||BAZA100.map.examDate;
    if(!start.checkValidity()||!validDay(start.value)||!date.checkValidity()||!validDay(exam)){
      out.textContent='Проверь дату начала и дату экзамена.';return
    }
    const warning=dateWarning(start.value,exam);
    out.classList.toggle('trap',!!warning);
    out.textContent='Начало: '+weekday(start.value).toLowerCase()+', '+dateText(start.value,true)+'. Последний день: '+dateText(addDate(start.value,181),true)+'. '+
      (warning||'Все 26 недель помещаются до выбранного срока.');
    $('#use-anchor').disabled=latestFullStart(exam)<isoToday();
    const h=hours.value?Number(hours.value):28;
    limit.textContent=!hours.checkValidity()?'Укажи целое число часов от 1 до 80.':
      h<25?'На обычной неделе не хватает '+fmtTime((25-h)*60)+' до обязательных 25 ч.':
      'В обычной неделе 25 ч обязательных. Резерв до '+fmtTime(Math.min(3,h-25)*60)+'. '+(h>28?fmtTime((h-28)*60)+' сверх календаря не распределено. ':'')+'Финальная неделя защищена от переноса.'
  };
  $('#use-anchor').onclick=()=>{const exam=date.value||target();if(validDay(exam)&&latestFullStart(exam)>=isoToday()){start.value=latestFullStart(exam);preview();start.focus()}};
  for(const field of [date,start,hours])field.oninput=preview;
  preview();
  $('#psave').onclick=()=>{
    if(!start.checkValidity()||!validDay(start.value)||!date.checkValidity()||date.value&&!validDay(date.value)||!hours.checkValidity())return toast('Проверь даты и часы (целое от 1 до 80)');
    if(start.value>=(date.value||BAZA100.map.examDate))return toast('Выбери дату экзамена позже старта.');
    if(hasCourseRecord(state)&&start.value!==weekStart(1)&&!confirm('Пересчитать даты всех недель от '+dateText(start.value,true)+'? Отметки и решения сохранятся.'))return;
    state.settings.startDate=start.value;state.settings.examDate=date.value;
    state.passport={...state.passport,goal:$('#pgoal').value,hours:hours.value,pref:$('#ppref').value,gaps:$('#pgaps').value};
    if(save()){nav();$('#start-help').textContent='Даты пересчитаны. Отметки и реальные даты занятий сохранены.';$('#p-status').textContent='Сохранено. Дата старта: '+dateText(weekStart(1),true)+'. '+dateWarning()}
  }
}
function coverage(){
  const m=BAZA100.map;
  main.innerHTML=hero('По документам ФИПИ · '+m.year,'Карта профильного ЕГЭ',m.status)+
    card(`<div class="grid">${stat(m.items.length,'позиций работы')}${stat(m.topics.length,'тем кодификатора')}${stat('32','первичных балла')}</div><p class="stepspace">Урок в календаре ещё не подтверждает владение темой. Раскрой номер: внутри связи, проверка и твоя самооценка.</p>
    <div class="actions">${tileLink('checkin','Короткая диагностика')}${tileLink('mocks','Полные варианты')}${tileLink('written','Письменные задачи 13–19')}${tileLink('sources','Источники')}</div>`)+
    card(`<h2>По номеру задания</h2>${m.items.map(u=>{
      const ls=u.lessonIds.filter(id=>byId[id]).map(id=>byId[id]),v=skillStats(ls);
      return `<details><summary><b>№${u.n} · ${esc(u.title)}</b> <small>${esc(u.level)} · до ${u.points} б.</small></summary>
        <p>Ориентир: ${u.minutes} мин. Коды содержания: ${esc(u.codes.join(', '))}.</p>
        <p class="lead">${esc(u.check)}</p><div class="call trap">${esc(u.pitfall)}</div>
        <p class="tiny">Есть самостоятельный перенос: ${v.first}/${ls.length} уроков. Подтверждено на новой числовой задаче после паузы: ${v.retained}. Не оценка задания целиком.</p>
        <ul>${ls.map(l=>'<li>Нед. '+nn(l.week)+': '+lessonLink(l.id)+'</li>').join('')}</ul>
        ${u.n>12?writtenLinks(BAZA100.written.filter(t=>t.n===u.n),'Решения и доказательства'):''}
        <label>Личная самооценка<select data-master="${u.n}" id="master-${u.n}">${['Не проверено','Есть пробелы','Решаю типовые','Решаю новые задачи с обоснованием'].map((t,i)=>'<option value="'+i+'" '+(Number(state.mastery[u.n]||0)===i?'selected':'')+'>'+t+'</option>').join('')}</select></label></details>`
    }).join('')}`)+
    card(`<h2>По содержанию · ${m.topics.length} тем</h2><p>Маршрут: код → урок → задача → сверка. Сначала запиши свой ответ и обоснование.</p>
      ${m.topics.map(t=>`<details><summary>${esc(t.code)} · ${esc(t.title)}</summary>
      ${t.code==='1.9'?'<p class="call"><strong>Введение, не полное покрытие.</strong> Разобраны мнимая единица и сопряжённые числа. Аргумент и тригонометрическую форму эта карточка не проверяет.</p>':t.code==='2.11'?'<p class="call"><strong>Введение, не полное покрытие.</strong> Здесь матрица 2 × 2 и связь с системой уравнений. Вычисление определителя 3 × 3 и его геометрический смысл требуют отдельной практики.</p>':''}
      <p class="tiny">${esc(t.scope)} · ${t.exam?.length?'№ '+esc(t.exam.join(', ')):'Связанные темы'}</p>
      <ul>${t.lessonIds.map(k=>'<li>'+lessonLink(k)+'</li>').join('')}</ul>
      <p>${txtLines(t.check)}</p><details class="answer"><summary>Сверить</summary><p>${txtLines(t.solution)}</p><p><b>Ответ: </b>${txtLines(t.a)}</p></details></details>`).join('')}`)+
    card(`<h2>Проверяемые умения</h2>${(m.requirements||[]).map(t=>'<p><b>'+esc(t.id)+'.</b> '+esc(t.title)+(t.exam?.length?' · № '+esc(t.exam.join(', ')):' · нет отдельно закреплённого номера')+'</p>').join('')}<p class="tiny">${esc(m.note)}</p>`);
  els('[data-master]').forEach(el=>el.onchange=()=>{state.mastery[el.dataset.master]=el.value;save()})
}
function sources(){
  const m=BAZA100.map;
  main.innerHTML=hero('Методика и источники','Почему маршрут устроен так','Сначала пример и рисунок, затем правило и его ограничения. После практики нужна задача с другим условием и отдельная проверка памяти.')+
    card(`<h2>Правила цвета</h2><div class="legend"><span class="data">Данные</span><span class="action">Действие</span><span class="unknown">Другая величина</span><span class="rule">Связь</span><span class="good">Результат</span><span class="bad">Ограничение или ошибка</span></div><p>Схемы показывают связи. Рисунок помогает заметить идею, но сам по себе её не доказывает. На графиках численные значения с символом ≈ округлены.</p>`)+
    card(`<h2>Экзамен и календарь</h2><p>${esc(m.status)}</p><p>${esc(m.dateStatus)}</p>
      <ul>${m.sources.filter(s=>/^https:\/\//.test(s.url)).map(s=>'<li><a target="_blank" rel="noopener noreferrer" href="'+esc(s.url)+'">'+esc(s.title)+'</a></li>').join('')}</ul>
      ${/^https:\/\//.test(m.dateSource)?'<a target="_blank" rel="noopener noreferrer" href="'+esc(m.dateSource)+'">Источник ориентира по дате</a>':''}
      <p>Курс и задачи авторские. Это не официальный продукт ФИПИ. Нормы времени являются планом, а не гарантией ста баллов.</p>
      <p class="tiny">Внутренние варианты используют для тренировки. Развёрнутые решения оценивают отдельно: ${tileLink('astra-review','Две проверки Астрой')}. Приложение не подключается к сайту экзамена и не отправляет ответы.</p>`)+
    card(`<h2>Как читать результат</h2><p>Учёт по блокам показывает продвижение, проверка через паузу помогает отличить понимание от запоминания. Пробники оцениваются отдельно. Если урок занимает больше времени, сначала ищи недостающий навык.</p>
      <div class="actions">${tileLink('pace','Пороги и расчёты')}${tileLink('coverage','Карта содержания')}</div>
      <p><a href="https://ies.ed.gov/ncee/wwc/PracticeGuide/1" target="_blank" rel="noopener noreferrer">IES: организация практики, повторения и связей схем с текстом</a></p>
      <p>В первый раз открой приложение с сетью. В защищённом контексте браузер может сохранить учебные материалы локально; копию личного прогресса экспортируй отдельно.</p>`)
}
