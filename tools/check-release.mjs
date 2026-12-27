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
console.log('Проверены ресурсы, 14 глав, 178 параграфов, 1313 задач и 178 новых условий. Версия '+release.version);
