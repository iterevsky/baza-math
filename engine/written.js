'use strict';
const writtenIndex=new Map(BAZA100.written.map(t=>[t.id,t]));
const writtenKey=t=>'written:'+t.id;
function writtenState(t){
  const s=state.written[t.id]||{},scored=Number.isInteger(s.grade)&&s.grade>=0&&s.grade<=t.points&&s.submitted;
  return {s,scored,full:!!(scored&&s.grade===t.points),label:scored?s.grade+' / '+t.points+(s.hint?' · с помощью':s.independent?' · без помощи':' · по критериям'):s.submitted?'Проверь запись':s.draft?'Есть черновик':s.hint?'Была подсказка':'Без попытки'}
}
function writtenRow(t){
  const v=writtenState(t);
  return `<a class="proof-link lesson-row" href="#proof-${t.id}">
    <span class="lesson-num">${t.n}</span>
    <span><b>${esc(t.title)}</b><small>${esc(t.stage)} · нед. ${nn(t.week)} · ${fmtTime(t.minutes)}</small><small class="${v.full&&!v.s.hint&&v.s.independent?'good':''}">${esc(v.label)}</small></span>
    <span class="row-arrow">›</span></a>`
}
function writtenLinks(a,title){
  if(!a.length)return '';
  return card(`<details><summary>${esc(title)} · ${a.length}</summary><p class="tiny">Выполняй в рамках письменного блока или резерва. Не добавляй эти минуты сверх плана.</p>${a.map(writtenRow).join('')}${tileLink('written','Все задачи №13–19')}</details>`,'written-links')
}
function written(){
  const done=BAZA100.written.map(writtenState);
  const clean=done.filter(v=>v.full&&!v.s.hint&&v.s.independent).length;
  main.innerHTML=hero('Вторая часть · №13–19','Практикум по обоснованиям','От первого письменного шага до экзаменационной задачи. Сначала решение, затем сверка с критериями. Эти задания не встречаются в твоей серии пробников.')+
  card(`<div class="grid">${stat(done.filter(v=>v.scored).length+' / '+done.length,'проверено по критериям')}${stat(clean,'без помощи на максимум · по отметке')}${stat(done.filter(v=>v.s.submitted&&!v.scored).length,'осталось сверить')}</div>
  <p class="tiny stepspace">Время на практику входит в неделю. Если выбрал задачу вместо письменной тренировки, закрой блок после проверки. Баллы здесь учебные и не складываются с баллами пробника.</p>
  <div class="grid"><label>Номер<select id="written-number"><option value="">Все номера</option>${[13,14,15,16,17,18,19].map(n=>'<option value="'+n+'">№'+n+' · '+esc(BAZA100.map.items.find(i=>i.n===n)?.title||'')+'</option>').join('')}</select></label>
  <label>Какие показывать<select id="written-state"><option value="all">Весь практикум</option><option value="now">До текущей недели</option><option value="todo">Без завершённого решения</option><option value="review">Сданы, но не оценены</option><option value="err">Потеря баллов или помощь</option></select></label></div>
  <div id="written-list"></div>`);
  const draw=()=>{
    const n=+$('#written-number').value,mode=$('#written-state').value,c=calendar();
    const a=BAZA100.written.filter(t=>(!n||n===t.n)&&(()=>{const v=writtenState(t);return mode==='now'?t.week<=c.week:mode==='todo'?!v.s.submitted:mode==='err'?v.s.hint||v.scored&&!v.full:mode==='review'?v.s.submitted&&!v.scored:true})()).sort((a,b)=>a.week-b.week||a.n-b.n);
    $('#written-list').innerHTML=a.length?a.map(writtenRow).join(''):'<p>По этим условиям задач нет.</p>'
  };
  $('#written-number').onchange=draw;$('#written-state').onchange=draw;draw()
}
function writtenTask(t){
  const {s,scored,full}=writtenState(t),k=writtenKey(t),w=MODULES[t.week-1];
  const next=BAZA100.written.filter(x=>x.id!==t.id&&x.n===t.n&&!state.written[x.id]?.submitted).sort((a,b)=>a.week-b.week)[0];
  main.innerHTML=hero('Практикум · №'+t.n+' · неделя '+nn(t.week),t.title,t.stage+' · '+fmtTime(t.minutes)+' · максимум '+t.points+' б. по учебным критериям')+
    card(`<p class="task-q">${txtLines(t.q)}</p>${t.svg||''}
    ${s.submitted?`<h3>Твоя запись</h3><p>${txtLines(s.draft)}</p>${pill(s.hint?'С подсказкой':s.independent?'Самостоятельно · по отметке':'Без отметки о самостоятельности')}`:
    `<label for="written-draft">Запиши ход решения. Если работаешь на бумаге, укажи здесь ключевые переходы.</label>
    <textarea id="written-draft" rows="7" maxlength="9000">${esc(s.draft||'')}</textarea>
    <div class="hintset">${(t.hints||[]).map((h,i)=>'<details data-hint><summary>Подсказка '+(i+1)+'</summary><p>'+txtLines(h)+'</p></details>').join('')}</div>
    <p class="tiny" id="hint-state">${s.hint?'Была подсказка. Это учебная попытка.':'Открытая подсказка пометит решение как тренировочное.'}</p>
    <label class="checkrow"><input type="checkbox" id="written-alone" ${s.hint?'disabled':''}>Решил без помощи</label>
    <button id="written-send" class="primary">Зафиксировать и сверить</button><p class="tiny">Ответ и доводы откроются после фиксации. Исходная запись останется для разбора.</p>`}`)+
    (s.submitted?card(`<h2 id="written-solution">Разбор по шагам</h2>
    <p>${txtLines(t.solution)}</p>
    ${t.a==null?'':'<p><b>Ответ:</b> '+txtLines(t.a)+'</p>'}
    ${t.pitfall?'<div class="call trap"><strong>Что проверить. </strong>'+txtLines(t.pitfall)+'</div>':''}
    <h3>Как выставить балл</h3><ul>${(t.rubric||[]).map(r=>'<li>'+txtLines(r)+'</li>').join('')}</ul>
    <p class="tiny">Совпадение ответа не доказывает правильность решения. Оцени каждое обоснование. Если сомневаешься, оставь без балла до проверки.</p>
    <label>Моя оценка по критериям<select id="written-grade"><option value="">Проверка не закончена</option>${Array.from({length:t.points+1},(_,j)=>'<option value="'+j+'" '+(scored&&s.grade===j?'selected':'')+'>'+j+' / '+t.points+'</option>').join('')}</select></label>
    <label class="checkrow"><input type="checkbox" id="written-confirmed" ${s.confirmed?'checked':''}>Оценка сверена с проверяющим</label>
    <div id="written-cause">${scored&&!full||s.hint?causeSelector(k,state.errors[k]?.cause):''}</div>
    <label>Какое место исправить? Как обосновать переход?<textarea rows="3" id="written-review">${esc(s.note||'')}</textarea></label>
    <button id="written-copy">Скопировать условие и свой ход для проверки</button>
    <p class="tiny">Копируются только условие и твоя запись. Проверь текст перед отправкой. Изображение в буфер не попадёт.</p>
    ${next?studyLink('proof-'+next.id,'Следующая задача №'+t.n):''}`):'')+
    card(`<h2>По теме</h2><ul>${(t.lessonIds||[]).map(k=>'<li>'+lessonLink(k)+'</li>').join('')}</ul>
    <div class="actions">${tileLink(w.route,'План недели')}${tileLink('written','Весь практикум')}</div>`);
  function persist(){state.written[t.id]=s;save()}
  function err(){
    if(s.hint||s.grade!=null&&s.grade<t.points){
      if(!state.errors[k])markError(k,{source:'written',written:t.id,lessonId:t.lessonIds?.[0],hint:s.hint})
    }else if(state.errors[k]&&!state.errors[k].note){delete state.errors[k];delete state.review[k]}
  }
  if(!s.submitted){
    $('#written-draft').oninput=e=>{s.draft=e.target.value;persist()};
    const hint=()=>{s.hint=true;$('#written-alone').checked=false;$('#written-alone').disabled=true;$('#hint-state').textContent='Была подсказка. Это учебная попытка.';err();persist()};
    els('[data-hint]').forEach(el=>el.ontoggle=()=>{if(el.open)hint()});
    $('#written-send').onclick=()=>{
      if(!$('#written-draft').value.trim())return toast('Сначала запиши свою попытку');
      if(els('[data-hint][open]').length)hint();
      s.draft=$('#written-draft').value;s.submitted=isoToday();s.independent=!s.hint&&$('#written-alone').checked;
      persist();render();focusAfter('written-solution')
    };return
  }
  $('#written-grade').onchange=e=>{
    if(e.target.value==='')delete s.grade;else s.grade=+e.target.value;
    s.confirmed=false;$('#written-confirmed').checked=false;
    err();persist();$('#written-cause').innerHTML=state.errors[k]?causeSelector(k,state.errors[k].cause):'';causeBind()
  };
  $('#written-review').oninput=e=>{s.note=e.target.value;persist()};
  $('#written-confirmed').onchange=e=>{if(e.target.checked&&!Number.isInteger(s.grade)){e.target.checked=false;return toast('Сначала внеси проверенную оценку')}s.confirmed=e.target.checked;persist()};
  $('#written-copy').onclick=()=>copy('Проверь письменное решение, укажи первый необоснованный шаг и объясни критерии.\n'+t.q+'\nМоя запись:\n'+s.draft);
  causeBind()
}
