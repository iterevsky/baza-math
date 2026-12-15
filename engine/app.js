'use strict';
const link=(r,t)=>`<a href="#${r}" ${route===r?'aria-current="page"':''}>${esc(t)}</a>`;
const menu=$('#menu');
function closeMenu(){document.body.classList.remove('nav-open');menu.setAttribute('aria-expanded','false')}
function go(r){if(location.hash==='#'+r)render();else location.hash=r}
function focusAfter(id){const path=route;requestAnimationFrame(()=>{if(path===route)document.getElementById(id)?.scrollIntoView({block:'start'})})}
function nav(){
  const n=$('#nav'),opened=new Set(els('details[open]',n).map(e=>e.dataset.key));
  let active=/^(lesson|delay)-(\d+)/.exec(route),current=active?byId[active[2]]:null;
  n.innerHTML=`<div class="nav-heading">Мой маршрут</div>
    <div class="nav-tools">${[['home','Сегодня'],['pace','Успеваю ли я?'],['plan','26 недель'],['search','Найти тему'],['review','Проверка памяти'],['quick','В метро'],['journal','Журнал и копия'],['written','Задачи 13–19'],['mocks','Пробники'],['coverage','Карта ЕГЭ']].map(x=>link(...x)).join('')}</div>
    <div class="nav-caption">Занятия по неделям</div>
    ${MODULES.map(w=>{
      const k='w'+w.n,isActive=current?.week===w.n||[w.route,w.examRoute,w.retake,w.practice].includes(route)||route.startsWith(w.route+'-d');
      return `<details class="nav-week" data-key="${k}" ${opened.has(k)||isActive?'open':''}>
      <summary><span class="week-no">${nn(w.n)}</span><span>${esc(w.title)}<small>${countsDone(w.lessons)}/${w.lessons.length} отмечено</small></span></summary>
      <div class="nav-children">${link(w.route,'Неделя и все дни')}
      ${w.days.filter(d=>d.lessonIds?.length).map(d=>`<details data-key="${k}d${d.day}" ${opened.has(k+'d'+d.day)||isActive&&current?.day===d.day?'open':''}>
      <summary>День ${d.day} · ${weekday(dueISO(w.n,d.day))}</summary>
      ${d.lessonIds.filter(id=>byId[id]).map(id=>link('lesson-'+id,(state.done[id]?'✓ ':'')+id+'. '+byId[id].title)).join('')}</details>`).join('')}
      ${link(w.practice,'Смешанные задачи')}${link(w.examRoute,'Срез недели')}${link(w.retake,'Пересдача')}</div></details>`
    }).join('')}
    <div class="nav-caption">Настройки и помощь</div>
    ${link('checkin','Диагностика · 30 минут')}${(state.exam.diagnostic?.start?link('diagnostic','Архив входной работы'):'')}${link('passport','Учебный паспорт и дата')}${link('sources','Методика и источники')}`;
}
function search(){
  main.innerHTML=hero('Оглавление','Найти тему','Ищи по названию, формуле, термину или номеру урока. Для позиции экзамена введи, например, №17.')+
    card('<label for="query">Урок или навык</label><input type="search" id="query" autocomplete="off" placeholder="Например: хорда, проценты, №19"><p role="status" id="found"></p><div id="results"></div>');
  const norm=x=>String(x).toLowerCase().replace(/ё/g,'е').trim();
  const run=()=>{
    let q=norm($('#query').value),pos=/^№\s*(\d+)$/.exec(q);
    let ls=!q?[]:ALL.filter(l=>pos?(l.exam||[]).includes(+pos[1]):/^\d+$/.test(q)?+q===+l.id:q.split(/\s+/).every(v=>norm([l.title,l.intro,l.goal,l.formula,l.meaning,l.proof,l.trick,l.trap].join(' ')).includes(v)));
    $('#found').textContent=q?'Найдено уроков: '+ls.length:'Все темы доступны в календаре.';
    $('#results').innerHTML=ls.length?lessonRows(ls):tileLink('plan','Календарь на 26 недель')
  };
  function remember(anchor=''){
    try{history.replaceState({...history.state,bazaSearch:{text:$('#query').value,y:window.scrollY,anchor}},'')}catch{}
  }
  const prev=history.state?.bazaSearch,field=$('#query');
  if(typeof prev?.text==='string')field.value=prev.text;
  field.oninput=()=>{run();remember()};
  $('#results').addEventListener('click',ev=>{
    const a=ev.target.closest('a');if(a)remember(a.hash)
  });
  run();
  if(prev)requestAnimationFrame(()=>{
    if(route!=='search')return;
    const a=els('#results a').find(el=>el.hash===prev.anchor);
    if(a)a.focus({preventScroll:true});
    if(Number.isFinite(prev.y))window.scrollTo(0,prev.y)
  })
}
function render(){
  stopTimer();syncForRender();expirePapers();
  const r=location.hash.slice(1)||'home';
  if(history.state?.bazaNav===undefined){try{history.replaceState({bazaNav:lastRoute!==null},'')}catch{}}
  route=r;lastRoute=r;nav();closeMenu();
  const basic={'checkin-review':checkinReview,'astra-review':astraPage,'bridge-sine':bridgeSine,home,plan,pace,quick,review,journal,search,written,mocks,coverage,passport,sources};
  const w=/^week(\d\d)?(?:-d([1-7]))?$/.exec(r),l=/^lesson-(\d{2,3})(?:-(proof|practice|end|q\d+))?$/.exec(r);
  const p=/^practice(\d\d)?$/.exec(r),m=/^mix-(\d+\.[1-7]\.\d+)$/.exec(r),d=/^delay-(\d{2,3})$/.exec(r);
  const wn=+(w?.[1]||1),pn=+(p?.[1]||1);
  if(Object.prototype.hasOwnProperty.call(basic,r))basic[r]();
  else if(w&&MODULES[wn-1])week(MODULES[wn-1],+(w[2]||0));
  else if(l&&byId[l[1]])lesson(byId[l[1]],l[2]?.replace(/^q/,''));
  else if(p&&MODULES[pn-1])mixed(MODULES[pn-1]);
  else if(m&&blocksById[m[1]]){let b=blocksById[m[1]];mixed(MODULES[b.week-1],b)}
  else if(d&&byId[d[1]])delayed(byId[d[1]]);
  else if(/^gate-(0[1-9]|1[0-9]|2[0-6])$/.test(r))transferGate(+r.slice(5));
  else if(r.startsWith('proof-')&&writtenIndex.has(r.slice(6)))writtenTask(writtenIndex.get(r.slice(6)));
  else if(/^m0[1-6]-q([1-9]|1\d)$/.test(r)){
    const [id,q]=r.split('-q'),i=+q-1;
    assessment(id);
    if(paperState(papers.get(id))?.finish){
      const solution=$('#exam-task-'+i+' .answer');
      if(solution)solution.open=true;
      focusAfter('exam-task-'+i)
    }
  }
  else if(papers.has(r))assessment(r);
  else home();
  document.title=($('#main h1')?.textContent||'Вызов 100')+' · БАЗА. Математика';
  window.scrollTo(0,0);main.focus({preventScroll:true})
}
theme();
$('#theme').onclick=()=>{state.theme=state.theme==='dark'?'light':'dark';save();theme()};
$('#back').onclick=()=>{if(history.state?.bazaNav)history.back();else go('home')};
menu.onclick=()=>{let open=document.body.classList.toggle('nav-open');menu.setAttribute('aria-expanded',String(open));if(open)$('#nav a')?.focus()};
$('#nav').onclick=e=>{if(e.target.closest('a'))closeMenu()};
$('#nav-close').onclick=()=>{closeMenu();menu.focus()};
$('.skip').onclick=e=>{e.preventDefault();main.focus()};
document.addEventListener('keydown',e=>{
  if(!document.body.classList.contains('nav-open'))return;
  if(e.key==='Escape'){closeMenu();menu.focus()}
  if(e.key==='Tab'){
    const focusable=els('a,summary',$('#nav')).filter(el=>el.getClientRects().length);
    if(e.shiftKey&&document.activeElement===focusable[0]){e.preventDefault();focusable.at(-1).focus()}
    else if(!e.shiftKey&&document.activeElement===focusable.at(-1)){e.preventDefault();focusable[0].focus()}
  }
});
window.addEventListener('hashchange',render);
let lastDate=isoToday();
function refreshDay(){
  let now=isoToday();
  if(lastDate!==now){
    lastDate=now;
    if(['home','pace','plan','review'].includes(route)||route.startsWith('week'))render()
  }
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDay()});
setInterval(refreshDay,30000);
let installPrompt=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('#install').hidden=false});
$('#install').onclick=async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null;$('#install').hidden=true}};
window.addEventListener('appinstalled',()=>{$('#install').hidden=true});
if('serviceWorker'in navigator&&['https:','http:'].includes(location.protocol))navigator.serviceWorker.register('./sw.js').catch(()=>{toast('Офлайн-копия не создана. Проверь сеть и обнови страницу.')});
render();
