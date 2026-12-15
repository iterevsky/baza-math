'use strict';
const MIX=[['Смешанная','Вычисли 37 × 103 − 37 × 3.',3700,'37 × (103 − 3).'],['Смешанная','Сумма целых чисел от 21 до 40.',610,'20 × 61 : 2.'],['Смешанная','Вычисли 48 : 4 × (−2) + 9.',-15,'12 × (−2) + 9.'],['Смешанная','Сколько полных коробок по 9 и сколько остатка из 82 предметов? Введи только остаток.',1,'82 = 9 × 9 + 1.'],['Смешанная','Наименьшее положительное число, кратное 12 и 20.',60,'НОК.'],['Смешанная','3/8 + 5/12','19/24','9/24 + 10/24.'],['Смешанная','(4/7) : (8/21)','3/2','4/7 × 21/8.'],['Смешанная','Цена 600 выросла на 30%, затем упала на 10%. Итог?',702,'600 × 1,3 × 0,9.'],['Смешанная','Площадь треугольника при основании 13 и высоте 8.',52,'13 × 8 : 2.'],['Смешанная','4(x + 3) = 2x + 26',7,'2x = 14.'],['Смешанная','Остаток от 3⁵ при делении на 2?',1,'Степень нечётного нечётна.'],['Смешанная','Сумма первых 24 нечётных чисел.',576,'24².'],['Смешанная','Остаток от 1234 при делении на 9.',1,'Сумма цифр 10.'],['Смешанная','НОД(48,180).',12,'48 и 180 кратны 12.'],['Смешанная','Сумма двух чисел 94, разность 18. Большее?',56,'(94 + 18) : 2.']];
MIX.forEach((q,i)=>taskBank.set('mix-'+i,{q,id:'mix-'+i,i,l:null}));
const rec=(l,i)=>state.practice[qid(l,i)];
// A task may be useful practice without measuring transfer. Never infer skill from a title,
// a weekly paper's lessonId, an imported "ok", or a familiar item in the mixed queue.
const transferIndices=l=>l.tasks.flatMap((_,i)=>BAZA100.transferTasks[l.id]?.includes(qid(l,i))?[i]:[]);
const isClean=p=>!!(p?.origin==='lesson'&&p.firstOk===true&&p.attempts>0&&validDay(p.firstClean)&&p.firstClean<=isoToday());
function proofFor(l,i){
  const p=rec(l,i);
  return isClean(p)&&p.transferKey===qid(l,i)&&p.prompt===l.tasks[i][1]&&equal(p.firstValue,l.tasks[i][2]);
}
const freshIndex=l=>transferIndices(l).find(i=>!rec(l,i));
function evidence(l){
  const today=isoToday(), pool=BAZA100.delayed[l.id], starter=BAZA100.starter[l.id];
  const history=[...(BAZA100.pastDelayed[l.id]||[]),starter,...pool].filter(Boolean)
    .map(item=>({item,r:state.delays[item.id]})).filter(x=>x.r);
  const records=history.map(x=>x.r);
  const current=({item,r})=>r.task===item.id&&r.lesson===l.id&&r.question===item.question&&validDay(r.date)&&r.date<=today;
  const checked=({item,r})=>item.kind==='numeric'&&r.result==='ok'&&r.independent===true&&equal(r.value,item.answer);
  const attempts=history.filter(current).filter(x=>x.r.result&&!x.item.supersededForEvidence);
  const starts=attempts.filter(x=>x.r.phase==='start');
  const dates=transferIndices(l).filter(i=>proofFor(l,i)).map(i=>rec(l,i).firstClean)
    .concat(starts.filter(checked).map(x=>x.r.date)).sort();
  const first=dates[0], written=pool[0].kind==='written';
  // A written retry is available even after an unsuccessful starting task. Its
  // self-assessment never enters either numeric counter.
  const anchor=first||(written&&starts.at(-1)?.r.date)||null;
  const after=attempts.filter(x=>x.r.phase==='delay');
  let due=anchor?addDate(anchor,3):null,last=null,recovered=false;
  for(const x of after){
    if(!due||x.r.date<due||x.item.kind!==pool[0].kind)continue;
    if(x.r.result==='fail')due=addDate(x.r.date,1);
    if(last?.r.result==='fail'&&checked(x))recovered=true;
    last=x
  }
  const good=!!(first&&last&&checked(last)), self=!!(last&&written&&last.r.result==='self'&&last.r.value?.trim?.());
  const pending=!!(last&&written&&last.r.result==='waiting');
  const failed=last?.r.result==='fail'||(!first&&starts.at(-1)?.r.result==='fail');
  const untouched=t=>t&&!state.delays[t.id];
  const draft=history.find(x=>!x.r.result&&x.r.task===x.item.id&&x.r.phase===(anchor?'delay':'start'));
  const next=good||self||pending?null:draft?.item||(anchor?pool.find(untouched):
    freshIndex(l)!==undefined?null:untouched(starter)?starter:!written?[...pool].reverse().find(untouched):null);
  const exhausted=!next&&!pending&&!good&&!self&&(!!anchor||freshIndex(l)===undefined);
  const count=l.tasks.filter((_,i)=>rec(l,i)?.ok).length;
  const status=good?'retained':self?'written':pending?'waiting':exhausted?'recover':
    due&&due<=today?'ready':failed?'recover':due?'first':count?'trained':state.done[l.id]?'seen':'none';
  const label=exhausted?'Свежие задачи закончились · навык не подтверждён':{
    retained:'После паузы верный числовой ответ',written:'Письменное решение · самопроверка',
    waiting:'Сверь письменное решение с разбором',recover:'Нужен другой пример после ошибки',
    ready:failed?'Открылась новая попытка':'Доступна проверка после паузы',
    first:'Числовой перенос решён без помощи',trained:'Есть практика · нужен перенос',
    seen:'Теория отмечена',none:'Пока нет данных'}[status];
  return {status,label,count,independent:dates.length,first,due,recovered,good,self,pending,failed,
    records,history,exhausted,nextId:next?.id,next,anchor,written};
}
function wrongStep(item,v){
  const {q,id}=item;
  if(id==='l08-2'&&equal(v,14))return '14 делит оба числа, но 84 : 14 = 6 и 126 : 14 = 9. На что ещё делятся и 6, и 9?';
  if(id==='l08-5')return 'Учитываешь ли ты варианты без единой двойки и без единой тройки? Например, 1 тоже делитель.';
  if(id==='l03-0'&&equal(v,48))return 'Ты сложил 7 и 5 до умножения. Есть ли в условии скобки, которые это разрешают?';
  if(id==='l03-1'&&equal(v,27))return 'Здесь скобки объединяют 7 и 5. Что именно умножается на 4?';
  if(id==='l03-3'&&equal(v,16))return 'Второй минус относится только к 4. Скобок вокруг 6 − 4 нет.';
  if(id==='l03-5'&&equal(v,630))return 'Посмотри на множитель 7: он относится к скобке, а не ко всей разности с сотней.';
  if(!equal(q[2],0)&&numberPair(v)&&numberPair(q[2])){
    const [a,b]=numberPair(v),[c,d]=numberPair(q[2]);
    if(a*d===-b*c)return 'По модулю число совпало. Проверь знак перед скобками, множителями и степенью.';
  }
  return q[4]||'Отметь первое действие и проверь его обратным ходом.';
}
function skillLink(l){
  const e=evidence(l),i=freshIndex(l);
  if(!e.anchor&&!e.next?.id&&i!==undefined)return studyLink('lesson-'+l.id+'-q'+(i+1),'Задача '+(i+1)+' · проверить перенос');
  return tileLink('delay-'+l.id,e.good||e.self?'История проверки':e.pending?'Сверить обоснование':
    e.exhausted?'Записать внешнюю проверку':e.due&&e.due>isoToday()?'После паузы · '+dateText(e.due):
    e.due?'Открыть новую проверку':'Отдельная задача на перенос')
}
function workedBridge(l){
  if(l.id==='01')return '<details class="call"><summary>Откуда «+1» при подсчёте?</summary><p>Напиши 11, 12, 13. Чисел три, но переходов два: 11 → 12 → 13. Вычитание 13 − 11 считает переходы. Начальная точка уже была, поэтому добавляем одну. От 11 до 30 включительно так же: 19 переходов, 20 чисел.</p></details>';
  if(l.id==='08'||l.id==='17')return `<details class="call"><summary>Почему у 160 именно пять двоек?</summary>
    <p>Сначала дели на 2, пока делится без остатка. Под каждым числом считай, сколько раз получилось.</p>
    <ol><li>160 : 2 = 80</li><li>80 : 2 = 40</li><li>40 : 2 = 20</li><li>20 : 2 = 10</li><li>10 : 2 = 5</li></ol>
    <p>Пятёрка уже нечётная и простая. В обратном порядке: 5 × 2 × 2 × 2 × 2 × 2 = 160. Короткая запись той же цепочки: 2⁵ × 5.</p></details>
    <details class="call" data-example="divisors"><summary>Сколько делителей? И зачем «+1»?</summary>
    <p>Попробуй на 72 = 2³ × 3². В делителе может не быть ни одной двойки, так что вариантов не три, а четыре: 0, 1, 2, 3. Для троек есть 0, 1, 2. Выбираешь строку и столбец, перемножаешь.</p>
    <table style="width:100%;text-align:center"><caption>Числа на пересечениях — делители 72</caption>
    <thead><tr><th scope="col">×</th><th scope="col">3⁰</th><th scope="col">3¹</th><th scope="col">3²</th></tr></thead>
    <tbody>${[0,1,2,3].map((n,i)=>'<tr><th scope="row">2'+'⁰¹²³'[i]+'</th>'+[0,1,2].map(m=>'<td>'+2**n*3**m+'</td>').join('')+'</tr>').join('')}</tbody></table>
    <p>Сверху слева 2⁰ × 3⁰ = 1: не взяли ни одной двойки и ни одной тройки. Вся таблица: (3 + 1) × (2 + 1) = 12 разных делителей. Само число тоже входит.</p></details>`;
  if(l.id==='27')return '<details class="call"><summary>Два выбора: что меняется после первого?</summary><p>Две белые и одна чёрная фишка. Пометь белые А и Б, чёрную В. Если не возвращать, пары АБ, АВ, БА, БВ, ВА, ВБ равновозможны. Обе белые только в двух из шести случаев.</p><p>Тот же счёт по шагам: шанс белой сначала 2/3. Когда белую вынули, осталась одна белая среди двух фишек, шанс 1/2. Получаем 2/3 × 1/2 = 1/3. Если вернуть, шансы стали бы 2/3 × 2/3. Условие меняет и числитель, и знаменатель.</p></details>';
  return ''
}

function taskHTML(item,i,opts={}){
  const {q,id,l}=item,p=state.practice[id]||{},rev=opts.revisit||false;
  const hint=q[4]||l?.recall||'Выдели известные числа и искомое. Какое действие связывает их?';
  const h2=q[5]||l?.formula||'Проверь действие обратной операцией или вторым способом.';
  return `<article class="question" data-q="${esc(id)}" data-origin="${rev||opts.blind?'repeat':'lesson'}" id="q-${esc(id)}">
  <div class="level">${opts.blind?'Задача '+(i+1):esc(q[0])+' · '+(i+1)+(l&&transferIndices(l).includes(item.i)&&!state.practice[id]?' · проверка переноса':'')}</div>
  <p class="task-q">${txtLines(q[1])}</p>
  <label class="muted" for="ans-${esc(id)}">Число или дробь, например 0,75 или 3/4</label>
  <div class="actions"><input id="ans-${esc(id)}" autocomplete="off" inputmode="text" maxlength="100" value="${esc(!rev?p.value||'':'')}"><button class="verify">Проверить</button></div>
  <div class="feedback ${p.ok?'good':p.attempts?'bad':''}" aria-live="polite">${rev?'':p.ok?'Верно. '+txtLines(q[3]):p.attempts?'Пока не совпало. '+esc(wrongStep(item,p.value)):''}</div>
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
      if(route==='review'||route.startsWith('mix-'))p.reviewedOn=now;
      if(first){
        p.origin=el.dataset.origin;
        p.firstOk=ok&&!old.seen&&!old.everWrong&&!old.ok&&!old.value;
        if(p.firstOk){
          p.firstClean=now;
          if(l&&p.origin==='lesson'&&transferIndices(l).includes(it.i)){
            p.transferKey=id;p.firstValue=v;p.prompt=q[1]
          }
        }
      }
      if(!ok){
        markError(id,{lessonId:l?.id||'',source:'practice'});
        why.innerHTML=causeSelector(id,state.errors[id].cause);causeBind(why)
      }
      save();fb.className='feedback '+(ok?'good':'bad');
      fb.textContent=ok?'Верно. '+q[3]+(first&&l&&proofFor(l,it.i)?' Перенос засчитан.':p.origin==='repeat'||!isClean(p)?' Это тренировка.':''):'Пока не совпало. '+wrongStep(it,v);
      if(l&&$('#skill-next'))$('#skill-next').innerHTML=skillLink(l);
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
      if(l&&$('#skill-next'))$('#skill-next').innerHTML=skillLink(l);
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
  ${workedBridge(l)}<button id="hide-steps">Закрыть шаги и повторить самому</button>`)+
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
  card(`<div class="eyebrow">05 / задачи</div><h2 id="practice-part">Самостоятельная практика</h2><p>Решай на бумаге. Подсказка или ошибка оставляет задачу тренировочной. Если узнаёшь условие проверки переноса, открой подсказку и выбери другой пример в итоге урока.</p>
  ${items.map((it,i)=>taskHTML(it,i)).join('')}`)+writtenLinks(BAZA100.written.filter(t=>t.lessonIds?.includes(l.id)),'Практикум по этой теме')+aiBlock(l)+
  card(`<div class="eyebrow">06 / итог</div><h2 id="finish-part">Что осталось в памяти?</h2><p id="skill-now" class="rule">${esc(e.label)}</p>
  <p>Сначала реши задачу на перенос с первой попытки без подсказок. Через три дня проверь себя на другом условии. Повторы, недельные работы и записи старой версии остаются в журнале, но не заменяют эту проверку.</p>
  <label class="checkrow"><input type="checkbox" id="done" ${state.done[id]?'checked':''}>Изучил разбор, могу объяснить его своими словами. Отметка не заменяет проверку.</label>
  <label for="lesson-time">Фактически на урок, минут суммарно (без общего повторения)</label>
  <div class="actions"><input id="lesson-time" type="number" min="0" max="6000" step="1" value="${esc(work.minutes??'')}"><button id="log-lesson">Сохранить время</button></div>
  <small>Время темы сравнивается с её планом. В дневной журнал не добавляется повторно.</small>
  <div class="actions"><span id="skill-next">${skillLink(l)}</span>${tileLink(w.route+'-d'+l.day,'План дня')}</div>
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
    if(changeWork({minutes:+v,loggedAt:new Date().toISOString()}))toast(+v>=2*l.minutes?'Тема заняла вдвое больше. В разделе «Успеваю ли я?» есть план резерва.':'Время темы сохранено')
  };
  if(jump)focusAfter(jump==='proof'?'proof':jump==='practice'?'practice-part':jump==='end'?'finish-part':'q-l'+id+'-'+(+jump-1))
}
function delayed(l){
  const e=evidence(l),item=e.next, phase=e.anchor?'delay':'start';
  const t=`<div class="actions">${tileLink('lesson-'+l.id+'-end','К итогу урока')}${tileLink('review','К повторениям')}</div>`;
  const list=e.history.slice().sort((a,b)=>String(a.r.date||'').localeCompare(String(b.r.date||'')));
  let history='';
  for(const {item:d,r} of list){
    if(d===item&&!r.result)continue;
    const mine=r.task===d.id&&r.question===d.question&&r.lesson===l.id;
    const waiting=mine&&r.result==='waiting'&&e.pending;
    const title=!mine?'Прежняя запись · не засчитывается заново':waiting?'Сверь каждый переход':
      r.result==='self'?'Письменно · самопроверка':r.result==='ok'?'Верный числовой ответ':
      r.result==='fail'?'Ошибка или ответ с помощью':'Черновик';
    const body=`<p>${txtLines(d.question)}</p><p>Твоя запись: ${txtLines(r.value)}</p>
      ${r.work?'<p>Обоснование: '+txtLines(r.work)+'</p>':''}
      ${r.result?'<div class="call proof"><strong>Разбор. </strong>'+txtLines(d.solution)+'</div>':''}
      ${r.result&&d.answer!=null?'<p>Ответ: '+esc(d.answer)+'.</p>':''}
      ${d.kind==='written'?'<p>Проверь ограничения, каждый переход и вывод. Это самопроверка, не независимая оценка доказательства.</p>':''}
      ${mine&&r.result&&!r.alone?'<p>Ответ с помощью не даёт самостоятельного зачёта.</p>':''}
      ${waiting?'<div class="actions"><button id="d-good">Сверил, всё обосновано</button><button id="d-bad">Нашёл пробел</button></div>':''}
      ${mine&&r.result==='fail'?causeSelector(d.id,state.errors[d.id]?.cause):''}`;
    const summary=esc(title)+(validDay(r.date)?' · '+dateText(r.date,true):'');
    history=`<details${waiting||r===list.at(-1)?.r&&mine&&(!e.due||e.due>isoToday()||!e.next)?' open':''}><summary>${summary}</summary>${body}</details>`+history;
  }
  main.innerHTML=hero('Проверка памяти · урок '+l.id,l.title,e.label);
  let panel='';
  if(e.due&&e.due>=target())panel+='<p>Эта проверка откроется в день экзамена или позже. Она не обязательна для подготовки. Не сдвигай её накануне.</p>';
  if(e.good||e.self)panel+=e.good?'<p>Совпал числовой ответ. Это не проверка всего решения или готовности к экзамену.</p>':'<p>Запись сверена тобой. Оценить обоснование независимо сможет преподаватель.</p>';
  else if(e.pending)panel+='<p>Сверь свою запись с разбором ниже. Укажи, верно ли обоснован каждый переход.</p>';
  else if(e.exhausted)panel+=externalPath(l);
  else if(e.due&&e.due>isoToday()){
    panel+='<h2>Следующая задача '+dateText(e.due,true)+'</h2><p>'+(e.failed?
      'Разбери ошибку ниже. В следующий раз условие будет другим.':'Три дня без этого примера помогут проверить память, а не узнавание ответа.')+'</p>';
  }else if(!item){
    panel+='<p>Начни с первой незнакомой задачи в уроке. Нужен верный ответ с первой попытки без подсказок.</p>'+skillLink(l);
  }else{
    const written=item.kind==='written', work=l.id==='138', draft=state.delays[item.id];
    panel+=`<h2>${phase==='start'?'Проверка переноса':e.failed?'Другая задача после ошибки':'Новая задача после паузы'}</h2>
    <p class="task-q">${txtLines(item.question)}</p>
    <label for="d-answer">${written?'Запиши рассуждение и вывод':'Число или дробь'}</label>
    ${written?'<textarea rows="7" id="d-answer"></textarea>':'<input id="d-answer" autocomplete="off" maxlength="100">'}
    ${work?'<label for="d-work">Как восстановил ставку? Запиши проверку платежами.</label><textarea id="d-work" rows="4"></textarea><small>Автоматически сверяется только ставка. Ход расчёта сравни с разбором сам.</small>':''}
    <label class="checkrow"><input type="checkbox" id="d-alone">Решаю без помощи, это условие раньше не видел.</label>
    <button class="primary" id="d-submit">Зафиксировать ответ и сверить</button><p class="tiny">После фиксации исправлять эту попытку нельзя. ${written?'Доказательство сверяешь сам, оно не попадает в числовой зачёт.':'Без отметки о самостоятельности попытка останется тренировкой.'}</p>`;
  }
  main.innerHTML+=card(panel+t)+(history?card('<h2>История и разборы</h2>'+history):'');
  bindExternal(l);causeBind();
  if(e.pending){
    const waiting=list.find(x=>x.r.result==='waiting'&&x.r.task===x.item.id&&x.r.question===x.item.question&&x.r.lesson===l.id);
    if(waiting)for(const ok of [true,false])$(ok?'#d-good':'#d-bad').onclick=()=>{
      const d=waiting.item,r=state.delays[d.id];
      if(r?.result!=='waiting')return render();
      r.result=ok&&r.alone?'self':'fail';
      if(r.result==='fail')markError(d.id,{lessonId:l.id,source:'delayed'});
      if(save())render()
    }
    return
  }
  if(!item||!$('#d-submit'))return;
  const draft=state.delays[item.id],input=$('#d-answer'),work=$('#d-work'),written=item.kind==='written';
  input.value=draft?.value||'';if(work)work.value=draft?.work||'';
  const snapshot=()=>({task:item.id,lesson:l.id,question:item.question,phase,value:input.value,work:work?.value||''});
  input.oninput=()=>{
    if(state.delays[item.id]?.result)return render();
    state.delays[item.id]=snapshot();save()
  };
  if(work)work.oninput=input.oninput;
  $('#d-submit').onclick=()=>{
    if(evidence(l).nextId!==item.id||state.delays[item.id]?.result)return render();
    const v=input.value.trim(),alone=$('#d-alone').checked;
    if(!v||!written&&!numberPair(v)){toast(written?'Сначала запиши решение':'Введи одно число или дробь');return}
    if(work&&!work.value.trim()){toast('Запиши, как проверил ставку по платежам');return}
    const result=written?'waiting':equal(v,item.answer)&&alone?'ok':'fail';
    state.delays[item.id]={...snapshot(),value:v,alone,independent:alone&&!written,result,date:isoToday()};
    if(result==='fail')markError(item.id,{lessonId:l.id,source:'delayed'});
    if(save())render()
  }
}
const recFor=rec;
function externalPath(l){
  return `<div class="call"><strong>Все новые задания этой темы уже использованы.</strong>
    <p>Сохрани собственную задачу и разбор с преподавателем. Эта запись не меняет автоматический счётчик. Повтор прежнего примера остаётся тренировкой.</p>
    ${tileLink('coverage','Карточки по кодификатору')}
    <label for="extra-proof">Задача, дата, проверяющий и итог</label><textarea id="extra-proof" rows="4">${esc(state.work[l.id]?.external||'')}</textarea><button id="external-btn">Сохранить разбор</button></div>`
}
function bindExternal(l){if($('#external-btn'))$('#external-btn').onclick=()=>{state.work[l.id]={...state.work[l.id],external:$('#extra-proof').value};if(save())toast('Запись сохранена')}}
