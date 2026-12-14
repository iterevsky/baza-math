'use strict';
const MIX=[['Смешанная','Вычисли 37 × 103 − 37 × 3.',3700,'37 × (103 − 3).'],['Смешанная','Сумма целых чисел от 21 до 40.',610,'20 × 61 : 2.'],['Смешанная','Вычисли 48 : 4 × (−2) + 9.',-15,'12 × (−2) + 9.'],['Смешанная','Сколько полных коробок по 9 и сколько остатка из 82 предметов? Введи только остаток.',1,'82 = 9 × 9 + 1.'],['Смешанная','Наименьшее положительное число, кратное 12 и 20.',60,'НОК.'],['Смешанная','3/8 + 5/12','19/24','9/24 + 10/24.'],['Смешанная','(4/7) : (8/21)','3/2','4/7 × 21/8.'],['Смешанная','Цена 600 выросла на 30%, затем упала на 10%. Итог?',702,'600 × 1,3 × 0,9.'],['Смешанная','Площадь треугольника при основании 13 и высоте 8.',52,'13 × 8 : 2.'],['Смешанная','4(x + 3) = 2x + 26',7,'2x = 14.'],['Смешанная','Остаток от 3⁵ при делении на 2?',1,'Степень нечётного нечётна.'],['Смешанная','Сумма первых 24 нечётных чисел.',576,'24².'],['Смешанная','Остаток от 1234 при делении на 9.',1,'Сумма цифр 10.'],['Смешанная','НОД(48,180).',12,'48 и 180 кратны 12.'],['Смешанная','Сумма двух чисел 94, разность 18. Большее?',56,'(94 + 18) : 2.']];
MIX.forEach((q,i)=>taskBank.set('mix-'+i,{q,id:'mix-'+i,i,l:null}));
const rec=(l,i)=>state.practice[qid(l,i)];
const transferIndices=l=>{let a=l.tasks.map((q,i)=>/перенос|вызов|исслед|новый|экзамен|доказат|обоснован/i.test(q[0])?i:-1).filter(i=>i>=0);return a.length?a:[l.tasks.length-1]};
const isClean=p=>!!(p?.ok&&!p.seen&&!p.everWrong&&p.attempts>0&&(p.firstOk===true||p.attempts===1));
function evidence(l){
  const independent=transferIndices(l).map(i=>rec(l,i)).filter(p=>isClean(p)||p?.firstOk&&validDay(p.firstClean));
  const extra=weeklyTransfers(l);
  const dated=independent.map(p=>p.firstClean||(Number.isFinite(Date.parse(p.last))?localISO(new Date(p.last)):null)).concat(extra).filter(validDay).sort();
  const first=dated[0], due=first?addDate(first,3):null;
  const records=(BAZA100.delayed[l.id]||[]).map(d=>state.delays[d.id]).filter(Boolean);
  const recovered=due&&records.some(d=>d.result==='fail')&&BAZA100.delayed[l.id]?.[0]?.kind==='numeric'&&extra.some(date=>date>=due&&records.every(d=>d.date<date));
  const good=recovered||records.find(d=>d.result==='ok'&&d.independent&&due&&d.date>=due);
  const self=records.find(d=>d.result==='self'&&d.independent&&due&&d.date>=due);
  const failed=!good&&!self&&records.some(d=>d.result==='fail');
  const pending=records.some(d=>d.result==='waiting');
  const count=l.tasks.filter((_,i)=>rec(l,i)?.ok).length;
  const status=good?'retained':self?'written':pending?'waiting':failed?'recover':due&&due<=isoToday()?'ready':due?'first':count?'trained':state.done[l.id]?'seen':'none';
  const label={retained:'Новая задача решена после паузы',written:'Письменное решение · самопроверка',waiting:'Нужна проверка записи',recover:'Повторная проверка не пройдена',ready:'Новая проверка уже доступна',first:'Перенос решён без помощи',trained:'Есть практика, нужен перенос',seen:'Теория отмечена',none:'Пока нет данных'}[status];
  return {status,label,count,independent:independent.length+extra.length,first,due,recovered,good:!!good,self:!!self,pending,failed,records}
}
function taskHTML(item,i,opts={}){
  const {q,id,l}=item,p=state.practice[id]||{},rev=opts.revisit||false;
  const hint=q[4]||l?.recall||'Выдели известные числа и искомое. Какое действие связывает их?';
  const h2=q[5]||l?.formula||'Проверь действие обратной операцией или вторым способом.';
  return `<article class="question" data-q="${esc(id)}" id="q-${esc(id)}">
  <div class="level">${opts.blind?'Задача '+(i+1):esc(q[0])+' · '+(i+1)}</div>
  <p class="task-q">${txtLines(q[1])}</p>
  <label class="muted" for="ans-${esc(id)}">Число или дробь, например 0,75 или 3/4</label>
  <div class="actions"><input id="ans-${esc(id)}" autocomplete="off" inputmode="text" maxlength="100" value="${esc(!rev?p.value||'':'')}"><button class="verify">Проверить</button></div>
  <div class="feedback ${p.ok?'good':p.attempts?'bad':''}" aria-live="polite">${rev?'':p.ok?'Верно. '+txtLines(q[3]):p.attempts?'Пока не совпало. Найди первый неверный шаг.':''}</div>
  <div data-error>${!rev&&p.everWrong?causeSelector(id,state.errors[id]?.cause):''}</div>
  <div class="hintset"><details><summary>1. С чего начать</summary><p>${txtLines(hint)}</p></details>
  <details><summary>2. Правило для проверки</summary><p>${txtLines(h2)}</p></details>
  <details><summary>Решение и ответ</summary><p>${txtLines(q[3])}</p><p><b>Ответ:</b> ${esc(q[2])}.</p></details></div>
  <small class="assisted">${p.seen?'Была подсказка. Для проверки возьми новую задачу.':''}</small></article>`
}
function bindTasks(items,onAttempt){
  for(const it of items){
    const {id,q,l}=it,el=main.querySelector('[data-q="'+id+'"]');if(!el)continue;
    const inp=el.querySelector('input'),fb=el.querySelector('.feedback'),why=el.querySelector('[data-error]');
    function record(){
      const v=inp.value.trim(),now=isoToday(),old=state.practice[id]||{};
      if(!numberPair(v)){fb.className='feedback bad';fb.textContent='Введи одно число, например −2,5 или 3/4. Знаменатель не равен нулю.';return}
      if(!old.ok&&els('details[open]',el).length)old.seen=true;
      const ok=equal(v,q[2]),first=!old.attempts,stepped=old.ok&&old.nextReview<=now;
      const step=ok?(stepped?Math.min(4,(old.reviewStep||0)+1):old.reviewStep||0):0;
      const p=state.practice[id]={...old,value:v,ok,attempts:(old.attempts||0)+1,everWrong:!!old.everWrong||!ok,last:new Date().toISOString(),reviewStep:step,nextReview:ok?(old.ok&&old.nextReview>now?old.nextReview:addDate(now,[1,3,7,14,30][step])):now};
      if(first){p.firstOk=ok&&!old.seen;if(p.firstOk)p.firstClean=now}
      if(!ok){
        markError(id,{lessonId:l?.id||'',source:'practice'});
        why.innerHTML=causeSelector(id,state.errors[id].cause);causeBind(why)
      }
      save();fb.className='feedback '+(ok?'good':'bad');
      fb.textContent=ok?'Верно. '+q[3]+(isClean(p)?' Без подсказки.':' Для проверки переноса нужна новая задача.'):'Ответ пока не совпал. Сверь знак, данные и порядок действий.';
      if(l&&$('#skill-now'))$('#skill-now').textContent=evidence(l).label;
      if(el.closest('.metro'))$('#metro-after').hidden=false;
      if(onAttempt)onAttempt(id,ok);
    }
    el.querySelector('.verify').onclick=record;
    inp.onkeydown=e=>{if(e.key==='Enter')record()};
    els('details',el).forEach(d=>d.addEventListener('toggle',()=>{
      if(!d.open)return;
      const old=state.practice[id]||{};
      if(old.ok)return;
      state.practice[id]={...old,seen:true,nextReview:addDate(isoToday(),1)};
      markError(id,{lessonId:l?.id||'',source:'practice',hint:true});save();
      el.querySelector('.assisted').textContent='Подсказка учтена. Для самостоятельной проверки реши другой пример.'
    }));
  }
  causeBind()
}
function lessonRows(ls){
  return `<div class="lesson-list">${ls.map(l=>{
    const e=evidence(l);
    return `<a class="lesson-row" href="#lesson-${l.id}"><span class="lesson-num ${state.done[l.id]?'complete':''}">${l.id}</span><span><strong>${esc(l.title)}</strong><small>${fmtTime(l.minutes)} · ${esc(l.goal)}</small><small class="lesson-status">${state.done[l.id]?'✓ Отмечен · ':''}${esc(e.label)}</small></span><span aria-hidden="true" class="row-arrow">›</span></a>`
  }).join('')}</div>`
}
function aiBlock(l){
  const modes=['Объясни иначе','Хочу понять глубже','Покажи хитрости','А что, если?','Дай задачу сложнее','Найди мою ошибку','Режим Сократа','Персональный тренер'];
  return card(`<details id="ai-part"><summary>Углубление с ИИ · по желанию</summary>
  <p>По кнопке копируется только общая тема, выбранное условие и вопрос. Ответ задачи и журнал не добавляются. Приложение ничего не отправляет. Сверь текст перед передачей.</p>
  <label for="ai-case">Что разобрать?</label>
  <select id="ai-case"><option value="">Пример из урока</option><option value="proof">Письменное обоснование</option>
  ${l.tasks.map((q,i)=>'<option value="'+i+'">Задача '+(i+1)+' · '+esc(q[0])+'</option>').join('')}</select>
  <label for="ai-note">Мой вопрос или решение (необязательно)</label><textarea id="ai-note" rows="3"></textarea>
  <label class="checkrow"><input id="ai-include-note" type="checkbox">Включить текст из поля выше</label>
  <label class="checkrow"><input id="ai-include-passport" type="checkbox">Включить учебный паспорт из этого браузера</label>
  <div class="actions">${modes.map((m,i)=>`<button data-ai="${i}">${m}</button>`).join('')}</div>
  <small>ИИ может ошибаться. На контрольной работай самостоятельно.</small></details>`)
}
function bindAI(l){
  const prompts=['Объясни иначе, с конкретных чисел.','Выведи и докажи правило, укажи границы.','Покажи короткий путь и контрпример.','Измени условие и спроси меня, что изменилось.','Дай более трудную задачу без ответа.','Назови только первый неверный переход.','Задавай вопросы по одному.','Начни с выбора метода и жди моего ответа.'];
  const chosen=()=>{const k=$('#ai-case').value;return k==='proof'?l.proof:k===''?l.intro:l.tasks[Number(k)][1]};
  els('[data-ai]').forEach(b=>b.onclick=()=>copy(['БАЗА. Математика. Профильный ЕГЭ. Неделя '+nn(l.week)+', урок '+l.id+': '+l.title+'.',l.goal,'Задание: '+chosen(),prompts[+b.dataset.ai],'Сначала числа и рисунок, потом формула и ограничения. Не выдавай решение до моей попытки.',$('#ai-include-note').checked?'Моя запись: '+$('#ai-note').value:'',$('#ai-include-passport').checked?'Учебный паспорт: '+JSON.stringify(state.passport):''].filter(Boolean).join('\n')))
}
function lesson(l,jump){
  const w=moduleOf(l),id=l.id,items=l.tasks.map((q,i)=>taskBank.get(qid(l,i))),work=state.work[id]||{};
  const e=evidence(l),prev=ALL[ALL.indexOf(l)-1],next=ALL[ALL.indexOf(l)+1];
  const prep=(l.prereq||[]).filter(k=>byId[k]),ex=(l.exam||[]).map(x=>'№'+x).join(' · ');
  main.innerHTML=hero('Неделя '+nn(l.week)+' / день '+l.day+' / урок '+id,l.title,l.goal)+
  card(`<div class="eyebrow">${fmtTime(l.minutes)} · ориентир ${ex?' / '+esc(ex):''}</div>
  <div class="lesson-index">${[['theory','Пример'],['lab','Модель'],['rules','Формула'],['proof','Доказательство'],['practice-part','Практика'],['finish-part','Самопроверка']].map(([k,t])=>`<button data-section="${k}">${t}</button>`).join('')}</div>
  <p class="tiny">${l.theoryMin?'Разбор '+fmtTime(l.theoryMin)+' · решение '+fmtTime(l.practiceMin)+(l.reviewMin?' · повторение '+fmtTime(l.reviewMin)+' в общих блоках курса.':' · без отдельной квоты на повтор. Пользуйся очередью повторений.'):''}</p>
  ${prep.length?`<details><summary>Что пригодится из прошлого</summary><ul>${prep.map(k=>'<li>'+lessonLink(k)+(evidence(byId[k]).independent?' · решал сам':' · проверь опору')+'</li>').join('')}</ul></details>`:''}
  <div class="actions">${tileLink(w.route+'-d'+l.day,'Вернуться к плану дня')}</div>`)+
  card(`<div class="eyebrow">01 / от чисел к правилу</div><h2 id="theory">Разберём пример</h2>
  ${l.why?`<p><strong>${esc(l.why)}</strong></p>`:''}${l.recall?`<div class="call recall"><strong>Вспомни. </strong>${txtLines(l.recall)}</div>`:''}
  <p class="lead">${txtLines(l.intro)}</p>
  <div class="steps">${l.steps.map((s,i)=>`<div class="step"><b>${i+1}</b><p>${txtLines(s)}</p></div>`).join('')}</div>
  <button id="hide-steps">Закрыть шаги и повторить самому</button>`)+
  '<section class="lab" id="lab"></section>'+
  card(`<div class="eyebrow">03 / правило</div><h2 id="rules">Как это записать</h2>
  <div class="formula">${txtLines(l.formula)}</div><p>${txtLines(l.meaning)}</p>
  <div class="call"><strong>Короткий путь. </strong>${txtLines(l.trick)}</div>
  <div class="call trap"><strong>Ловушка. </strong>${txtLines(l.trap)}</div>`)+
  card(`<div class="eyebrow">04 / письменная часть</div><h2 id="proof">Докажи сам</h2><p class="lead">${txtLines(l.proof)}</p>
  ${l.challenge?`<div class="call proof"><strong>Исследование. </strong>${txtLines(l.challenge)}</div>`:''}
  <label for="proof-note">Свой ход решения или заметка</label><textarea id="proof-note" rows="4">${esc(state.notes[id]||'')}</textarea>
  <button id="save-note">Сохранить заметку</button>
  ${l.proofSolution?`<details class="answer"><summary>Сверить обоснование после попытки</summary><p>${txtLines(l.proofSolution)}</p><p>Где впервые понадобилось объяснение? Подчеркни это место в записи.</p></details>`:''}
  <label class="checkrow"><input id="proof-done" type="checkbox" ${work.proof?'checked':''}>Записал доказательство и проверил переходы. Это самоотчёт.</label>`)+
  card(`<div class="eyebrow">05 / задачи</div><h2 id="practice-part">Самостоятельная практика</h2><p>Решай на бумаге. Открытая до верного ответа подсказка исключает эту задачу из проверки самостоятельности.</p>
  ${items.map((it,i)=>taskHTML(it,i)).join('')}`)+writtenLinks(BAZA100.written.filter(t=>t.lessonIds?.includes(l.id)),'Практикум по этой теме')+aiBlock(l)+
  card(`<div class="eyebrow">06 / итог</div><h2 id="finish-part">Что осталось в памяти?</h2><p id="skill-now" class="rule">${esc(e.label)}</p>
  <p>Проверь перенос на новой задаче без подсказок. Через три дня откроется отдельная проверка по этой теме. Для письменных задач нужен разбор аргументов.</p>
  <label class="checkrow"><input type="checkbox" id="done" ${state.done[id]?'checked':''}>Изучил разбор, могу объяснить его своими словами. Отметка не заменяет проверку.</label>
  <label for="lesson-time">Фактически на урок, минут суммарно (без общего повторения)</label>
  <div class="actions"><input id="lesson-time" type="number" min="0" max="6000" step="1" value="${esc(work.minutes??'')}"><button id="log-lesson">Сохранить время</button></div>
  <small>Время темы сравнивается с её планом. В дневной журнал не добавляется повторно.</small>
  <div class="actions">${tileLink('delay-'+id,'Проверка после паузы')}${tileLink(w.route+'-d'+l.day,'План дня')}</div>
  <div class="actions">${tileLink(prev?'lesson-'+prev.id:w.route,'← Назад')}${tileLink(next&&next.week===l.week?'lesson-'+next.id:w.practice,next&&next.week===l.week?'Дальше: '+next.title+' →':'Смешанная практика →')}</div>`);
  const key=modelFor(l);
  mountLab($('#lab'),key);$('#lab .eyebrow').textContent='02 / интерактивная модель';
  els('[data-section]').forEach(b=>b.onclick=()=>document.getElementById(b.dataset.section)?.scrollIntoView({block:'start'}));
  $('#hide-steps').onclick=()=>{let s=$('.steps');s.hidden=!s.hidden;$('#hide-steps').textContent=s.hidden?'Показать весь разбор':'Закрыть шаги и повторить самому'};
  bindTasks(items);bindAI(l);
  function changeWork(p){state.work[id]={...state.work[id],...p};return save()}
  $('#save-note').onclick=()=>{state.notes[id]=$('#proof-note').value;if(save())toast('Заметка сохранена')};
  $('#proof-note').oninput=()=>{state.notes[id]=$('#proof-note').value;save()};
  $('#proof-done').onchange=e=>changeWork({proof:e.target.checked});
  $('#done').onchange=ev=>{state.done[id]=ev.target.checked;save();nav();$('#skill-now').textContent=evidence(l).label};
  $('#log-lesson').onclick=()=>{
    const v=$('#lesson-time').value;
    if(!v||!Number.isInteger(+v)||+v<0||+v>6000){toast('Введи целое число от 0 до 6000');return}
    if(changeWork({minutes:+v}))toast(+v>=2*l.minutes?'Тема заняла вдвое больше. В разделе «Успеваю ли я?» есть план резерва.':'Время темы сохранено')
  };
  if(jump)focusAfter(jump==='proof'?'proof':jump==='practice'?'practice-part':jump==='end'?'finish-part':'q-l'+id+'-'+(+jump-1))
}
function delayed(l){
  const e=evidence(l),pool=BAZA100.delayed[l.id]||[],item=pool.find(t=>!state.delays[t.id]?.result)||pool.at(-1),rec=state.delays[item?.id];
  const t=`<div class="actions">${tileLink('lesson-'+l.id,'К уроку')}${tileLink('review','К повторениям')}</div>`;
  main.innerHTML=hero('Проверка памяти · урок '+l.id,l.title,'Задача отличается от практики. Не открывай разбор или учебник до ответа.');
  if(e.due&&e.due>=target())main.innerHTML+=card('<p>Срок этой проверки попадает на дату экзамена или позже. Для подготовки она необязательна: не занимай ею день экзамена и не сдвигай проверку накануне.</p>');
  if(!e.due||e.due>isoToday()){
    const i=transferIndices(l).find(i=>!recFor(l,i)?.attempts&&!recFor(l,i)?.seen);
    main.innerHTML+=card(`<h2>${e.due?'Новая задача откроется '+dateText(e.due,true):'Сначала нужен самостоятельный перенос'}</h2><p>${e.due?'Первая чистая попытка: '+dateText(e.first)+'. Пауза нужна для проверки памяти, а не узнавания примера.':'Нужен верный ответ с первой попытки без подсказки в задаче на перенос или вызов.'}</p>
    ${!e.due&&i!==undefined?studyLink('lesson-'+l.id+'-q'+(i+1),'Решить задачу '+(i+1)):!e.due?externalPath(l):''}${t}`);
    bindExternal(l);return
  }
  if(e.recovered)main.innerHTML+=card('<h2>Навык подтверждён заново</h2><p>После неудачной проверки ты самостоятельно решил другую числовую задачу на тот же навык в недельной работе. Ниже осталась первая запись.</p>');
  if(!item){main.innerHTML+=card(externalPath(l)+t);bindExternal(l);return}
  const written=item.kind==='written'||item.answer==null;
  if(!rec?.result){
    main.innerHTML+=card(`<p class="task-q">${txtLines(item.question)}</p>
    <label for="d-answer">${written?'Запиши ход рассуждений':'Число или дробь'}</label>
    ${written?'<textarea rows="7" id="d-answer"></textarea>':'<input id="d-answer" maxlength="100">'}
    <label class="checkrow"><input type="checkbox" id="d-alone">Решаю без помощи, условие раньше не видел.</label>
    <button class="primary" id="d-submit">Зафиксировать ответ и сверить</button><p class="tiny">После фиксации исправлять этот ответ нельзя.</p>${t}`);
    $('#d-answer').value=rec?.value||'';
    $('#d-answer').oninput=ev=>{state.delays[item.id]={value:ev.target.value};save()};
    $('#d-submit').onclick=()=>{
      const v=$('#d-answer').value.trim(),alone=$('#d-alone').checked;
      if(!v||!written&&!numberPair(v)){toast(written?'Сначала запиши решение':'Введи одно число или дробь');return}
      const result=written?'waiting':equal(v,item.answer)&&alone?'ok':'fail';
      state.delays[item.id]={value:v,independent:alone,result,date:isoToday()};
      if(result==='fail')markError(item.id,{lessonId:l.id,source:'delayed'});
      save();render()
    };return
  }
  main.innerHTML+=card(`<h2>${e.recovered?'Первая попытка':rec.result==='ok'?'Задача решена самостоятельно':rec.result==='waiting'?'Сверь каждый переход':rec.result==='self'?'Самопроверка зафиксирована':'Нужен новый пример'}</h2>
    <p class="task-q">${txtLines(item.question)}</p><p>Твоя запись: ${txtLines(rec.value)}</p>
    <div class="call proof"><strong>Ход решения. </strong>${txtLines(item.solution)}</div>
    ${item.answer!=null?'<p>Ответ: '+esc(item.answer)+'.</p>':''}
    ${written?'<p>Письменное доказательство не проверяется машиной. Сверь ограничения, обоснование каждого шага и вывод. Самопроверка отмечается отдельно.</p>':''}
    ${!rec.independent?'<p class="action">Самостоятельность не подтверждена. Этот ответ не будет засчитан как перенос.</p>':''}
    ${rec.result==='waiting'?'<div class="actions"><button id="d-good">Все шаги обоснованы</button><button id="d-bad">Нашёл пробел</button></div>':''}
    ${rec.result==='fail'&&!e.recovered?causeSelector(item.id,state.errors[item.id]?.cause)+externalPath(l):''}${t}`);
  if(rec.result==='waiting')for(let ok of [true,false])$(ok?'#d-good':'#d-bad').onclick=()=>{
    rec.result=ok&&rec.independent?'self':'fail';if(rec.result==='fail')markError(item.id,{lessonId:l.id,source:'delayed'});save();render()
  };
  bindExternal(l);causeBind()
}
const recFor=rec;
function externalPath(l){
  const exams=[...new Set((weeklyBySkill.get(l.id)||[]).map(a=>a.p))].filter(p=>!paperState(p)?.start);
  const bank=BAZA100.written.filter(t=>t.lessonIds?.includes(l.id)&&!state.written[t.id]?.submitted);
  return `<div class="call"><strong>Как вернуться к теме.</strong> Восстанови неверный шаг и реши другую задачу, а не ту же с известным ответом.
    ${exams.length?`<p>В недельной работе есть ещё числовая проверка по теме. Сохрани её для дня контроля. Верный ответ на ранее незнакомую задачу без помощи может заменить первый перенос. На следующий день после неудачной числовой проверки или позже можно подтвердить навык другой работой.</p><div class="actions">${exams.map(p=>tileLink(p.id,p.title)).join('')}</div>`:''}
    ${bank.length?tileLink('proof-'+bank[0].id,'Другое письменное задание'):''}
    <p>Для дополнительной проверки возьми другой вариант из карты ЕГЭ или у преподавателя. Самоотчёт не увеличивает автоматический счётчик.</p>${tileLink('coverage','Карточки по кодификатору')}
  <label for="extra-proof">Новая задача, дата, проверяющий и итог</label><textarea id="extra-proof" rows="3">${esc(state.work[l.id]?.external||'')}</textarea><button id="external-btn">Сохранить разбор</button></div>`
}
function bindExternal(l){if($('#external-btn'))$('#external-btn').onclick=()=>{state.work[l.id]={...state.work[l.id],external:$('#extra-proof').value};if(save())toast('Запись сохранена')}}
