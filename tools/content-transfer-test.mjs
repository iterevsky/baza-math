import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const ctx=vm.createContext({BAZA100:{lessons:[],weeks:[]}});ctx.window=ctx;
const run=p=>vm.runInContext(readFileSync(new URL('../weeks/'+p+'.js',import.meta.url),'utf8'),ctx);
for(let i=1;i<=26;i++)run('week'+String(i).padStart(2,'0'));
run('delayed');run('transfer');
const {transfer,lessons,delayed,pastDelayed,starter,transferTasks}=ctx.BAZA100;
assert.equal(147,lessons.length);
assert.equal(26,transfer.length);
const normalize=s=>s.normalize('NFC').toLowerCase().replace(/\d+/g,'#').replace(/[^\p{L}#]/gu,'');
const seen=new Set(lessons.flatMap(l=>l.tasks.map(q=>normalize(q[1]))));
const ids=new Set();
for (const [i,q] of transfer.entries()) {
  assert.equal(q.week,i+1); assert(q.question.length>=40 && q.criteriaPublic.length===1);
  assert(!ids.has(q.id)); ids.add(q.id);
  assert(!('answer' in q || 'solution' in q)); assert(!seen.has(normalize(q.question)),q.id);
}
assert.equal(441,Object.values(delayed).flat().length);
for(const [id,arr] of Object.entries(pastDelayed))for(const t of arr.filter(q=>q.supersededForEvidence)) {
  assert(t.question && 'answer' in t);
  assert(delayed[id].some(q=>q.id===t.id+'-v3') || starter[id]?.id===t.id+'-v3');
}
assert(!transferTasks['46'].length && !transferTasks['71'].length);
assert(!lessons.find(l=>l.id==='17').steps[0].includes('48 : 2 = 24 : 2'));
assert(!lessons.find(l=>l.id==='51').trap.includes('только если'));
console.log('147 lessons; 26 distinct public tasks without keys; 441 retained active slots; preserved superseded provenance.');
