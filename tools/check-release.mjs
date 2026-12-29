// Локальная проверка структуры. Не оценивает качество объяснений.
import assert from 'node:assert/strict';
import {assets,read} from './refresh-assets.mjs';
const plan=assets(),release=JSON.parse(read('release.json')),manifest=JSON.parse(read('manifest.webmanifest'));
assert.equal(plan.stale,false,'Пересчитай кэш');
assert.equal(release.project,'baza-math');assert.equal(manifest.scope,'./');assert.equal(manifest.start_url,'./index.html#home');
for(const icon of manifest.icons)assert.ok(plan.sums[icon.src]);
const html=read('index.html').toString();
assert.ok(html.includes('Фундаментальное издание '+release.version));
const data=html.split('\n').find(s=>s.startsWith('const BOOK='));
const book=JSON.parse(data.slice(11,data.indexOf(', PARTS=')));
const parts=JSON.parse(data.split(', PARTS=')[1].split(', ARCHIVE=')[0]);
const exam=JSON.parse(data.split(', ARCHIVE=')[1].slice(0,-1));
assert.ok(exam.includes('__ENTRY__'));
const ids=parts.flatMap(p=>p.ids);
assert.equal(parts.length,14);assert.equal(new Set(ids).size,178);assert.equal(ids.length,178);
let count=0;const questions=new Set,examSet=new Set;
for(const [j,id] of ids.entries()){
 const l=book[id];assert.equal(l.num,j+1);assert.equal(l.id,id);
 assert.ok(parts[l.chapter].ids.includes(id));assert.ok(l.prereq.every(i=>book[i]?.num<l.num));
 for(const k of ['heading','q','hint','solution','focus'])assert.ok(l.ed[k].trim().length,id+' '+k);
 assert.ok(l.ed.text.length&&l.ed.text.every(s=>s.trim().length));
 questions.add(l.ed.q);l.exam.forEach(n=>examSet.add(n));
 assert.ok(l.tasks.every(r=>r[1]&&r[3]));count+=l.tasks.length
}
assert.equal(count,1313);assert.equal(questions.size,178);for(let i=1;i<=19;i++)assert.ok(examSet.has(i));

const calendar=JSON.parse(html.split('\n').find(s=>s.startsWith('const PLAN51=')).slice(13,-1));
// Сохраняем прежнюю последовательность переходов между темами.
assert.equal(release.pace,'self-paced');
assert.ok(!Object.hasOwn(release,'week'));
assert.ok(html.includes('<h1>Мой темп</h1>')&&html.includes('около года'));
assert.doesNotMatch(html+' '+manifest.description,/26\s*недел|28 часов в неделю|id="(?:hours|begin|end)51"|Осталось до экзамена/i);
const order=calendar.flatMap(row=>row.ns);
assert.deepEqual(order.slice().sort((a,b)=>a-b),Array.from({length:161},(_,i)=>i<156?i+1:i+5));
for(const [i,n] of order.entries()){
 for(const dep of book[ids[n-1]].prereq)assert.ok(order.slice(0,i).includes(book[dep].num),'Опора §'+n);
}
assert.deepEqual(calendar.map(w=>w.mock).filter(Boolean),[1,2,3,4,5,6]);
assert.equal(book.lim.delayed[1].answer,'-6');
assert.ok(exam.includes('bazaCalendar')&&exam.includes('bazaExam51'));
assert.equal((html.match(/const BOOK=/g)||[]).length,1);
assert.ok(ids.every(id=>book[id].look39?.q&&book[id].look39?.why));
const canon=t=>t.toLowerCase().replace(/\s+/g,'');
for(const id of ids){
 const l=book[id],main=l.tasks.map(row=>canon(row[1]));
 assert.ok(l.delayed.length>=2);
 for(const q of l.delayed){
  assert.ok(q.question&&q.solution);
  assert.ok(!main.includes(canon(q.question)),'Дословный повтор §'+l.num);
 }
}
console.log('Сверены ресурсы, 14 глав, 178 параграфов и моделей, 1313 задач, свободный темп и 6 пробных вариантов. Версия '+release.version);

// Нарушение локального контракта останавливает проверку до браузерного прогона.
assert.ok(read('AGENTS.md').toString().includes('СТАНДАРТ 001'));
assert.ok(html.includes("b('undo53'") && html.includes('id="scope53"') && html.includes('00.8'));
for(const marker of ['data-guess','pendingForecast','sampleReady53','save()','change53','writePin52(n)','checkExtra53','Базыч','Базье'])assert.ok(html.includes(marker),marker);
for(const key of ['baza100.astra-draft.v1','baza100.astra-seen.v1','baza100.astra-reviews.v1'])assert.ok(exam.includes(key));
for(const key of ['const STORAGE=','localStorage.setItem(STORAGE,raw)','frame.srcdoc=docs[path]',"const tabKey=C.draftKey+'.this-tab'",'const save=(k,o)=>{try{localStorage.setItem','localStorage.removeItem(C.draftKey)','function storeProfile(previous,profile,local){'])assert.equal(exam.split(key).length,2,key);
