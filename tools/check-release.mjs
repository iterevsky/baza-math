/**
 * Offline, read-only shape and integrity checks. No browser, Git, API or extra packages.
 * This validates structure, not the mathematical proof of an answer.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {assets} from './refresh-assets.mjs';
const text=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const plan=assets();
assert.equal(plan.stale,false,'Update content hashes and offline snapshot');
const release=JSON.parse(text('release.json'));
assert.equal(release.project,'baza-math');assert.equal(release.week,26);
const manifest=JSON.parse(text('manifest.webmanifest'));
assert.equal(manifest.id,'/baza-math/');assert.equal(manifest.scope,'./');
const parse=(p,re)=>{
  const match=re.exec(text(p));assert.ok(match,'Data boundary: '+p);return JSON.parse(match[1])
};
const map=parse('weeks/coverage.js',/^BAZA100\.map=(.*);$/m);
const banks=parse('weeks/delayed.js',/^BAZA100\.delayed=(.*);$/m);
const mocks=parse('exams/profile.js',/^BAZA100\.mocks=(\[[\s\S]*?\]);$/m);
const checkin=parse('exams/profile.js',/^BAZA100\.diagnosis=(.*);$/m);
const written=parse('exams/written.js',/^BAZA100\.written=(\[[\s\S]*?\]);$/m);
assert.equal(map.items.length,19);assert.equal(map.topics.length,41);assert.equal(checkin.length,14);
const weeks=[],lessons=[];
for(let n=1;n<=26;n++){
  const file='weeks/week'+String(n).padStart(2,'0')+'.js';
  assert.ok(plan.files.some(s=>s.startsWith('./'+file+'?v=')),file+' missing offline');
  const w=parse(file,/^BAZA100\.weeks\.push\((.*)\);$/m);
  const ls=parse(file,/^window\.WEEK\d+=(\[[\s\S]*?\]);$/m);
  assert.equal(w.week,n);assert.equal(w.days.length,7);assert.ok(w.control.length&&w.retake.length,'week controls: '+n);
  assert.ok(ls.every(l=>l.week===n));weeks.push(w);lessons.push(...ls)
}
const byId=new Map(lessons.map(l=>[l.id,l]));
assert.equal(byId.size,147);assert.equal(byId.size,lessons.length);
const ids=a=>{for(const id of a)assert.ok(byId.has(id),'No lesson '+id)};
const numeric=x=>/^[+−-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:\/[+−-]?\d+)?$/.test(String(x).trim())&&!/\/0+$/.test(String(x));
const points=[1,1,1,1,1,1,1,1,1,1,1,1,2,3,2,2,3,4,4];
const slots=new Map();let all=0,must=0,count=0;
const units=new Set(),delays=new Set(),tests=new Set();let reviewTime=0;
for(const w of weeks){
  let total=0,required=0;
  for(const [j,d] of w.days.entries()){
    assert.equal(d.day,j+1);assert.ok(d.blocks.length>0);ids(d.lessonIds);
    for(const b of d.blocks){
      assert.ok(['learn','review','practice','control','audit','reserve'].includes(b.kind));
      assert.ok(Number.isInteger(b.minutes)&&b.minutes>0);assert.ok(b.action);
      total+=b.minutes;if(b.kind!=='reserve')required+=b.minutes;ids(b.lessonIds);
      if(b.kind==='review')reviewTime+=b.minutes;
      if(b.kind==='learn'){assert.equal(b.lessonIds.length,1);assert.ok(!units.has(b.lessonIds[0]));units.add(b.lessonIds[0])}
      if(b.taskRange){const [lo,hi]=b.taskRange;assert.ok(lo>0&&lo<=hi&&hi<=byId.get(b.lessonIds[0]).tasks.length)}
      if(b.mockId){assert.ok(!slots.has(b.mockId));slots.set(b.mockId,[w.week,d.day,b.minutes])}
    }
  }
  assert.equal(total,1680);assert.equal(required,w.week===26?1150:1500);all+=total;must+=required;
  for(const t of [...w.control,...w.retake]){
    assert.ok(t.q&&t.solution&&t.points>=1);ids([t.lessonId]);
    if(t.points>1)assert.ok(t.rubric?.length);else assert.ok(numeric(t.a),'control answer '+t.q)
  }
}
assert.equal(units.size,lessons.length);
assert.equal(lessons.reduce((s,l)=>s+l.reviewMin,0),reviewTime);
assert.ok(lessons.every(l=>l.reviewMin>0&&l.theoryMin+l.practiceMin===l.minutes));
for(const lesson of lessons){
  const expected=lesson.exam.slice().sort((a,b)=>a-b);
  const fromMap=map.items.filter(t=>t.lessonIds.includes(lesson.id)).map(t=>t.n).sort((a,b)=>a-b);
  assert.deepEqual(fromMap,expected,'exam map mismatch '+lesson.id);
  assert.ok(map.topics.some(t=>t.lessonIds.includes(lesson.id)),'no code '+lesson.id)
}
for(const l of lessons){
  assert.ok(l.steps.length&&l.formula&&l.proof&&l.proofSolution&&l.lab&&l.tasks.length,'lesson: '+l.id);
  ids(l.prereq||[]);
  for(const id of l.prereq||[])assert.ok(+id<+l.id,'Dependency '+id+' → '+l.id);
  for(const q of l.tasks){count++;assert.ok(q[1]&&numeric(q[2])&&q[3]&&q[4],'task: '+l.id)}
  assert.ok(banks[l.id]?.length);
  for(const t of banks[l.id]){
    assert.ok(t.question&&t.solution&&!delays.has(t.id));delays.add(t.id);
    assert.ok(t.kind==='written'&&t.answer==null||t.kind==='numeric'&&numeric(t.answer))
  }
}
for(const t of [...map.items,...map.topics,...checkin,...written])ids(t.lessonIds);
assert.equal(mocks.length,6);assert.equal(slots.size,6);
for(const m of mocks){
  assert.deepEqual(slots.get(m.id),[m.week,m.day,235]);assert.equal(m.minutes,235);assert.equal(m.total,32);
  assert.deepEqual(m.tasks.map(t=>t.points),points);
  for(const [i,t] of m.tasks.entries()){
    assert.equal(t.n,i+1);assert.ok(t.q&&t.solution&&!tests.has(t.q));tests.add(t.q);
    assert.ok(i<12?numeric(t.a):t.rubric?.length)
  }
}
for(const t of [...mocks.flatMap(m=>m.tasks),...written]){
  if(t.svg)assert.ok(/^<svg\s/.test(t.svg)&&/aria-label=/.test(t.svg)&&!/<(?:script|iframe|image|foreignObject)|\son[a-z]+=|(?:href|src)\s*=|url\(/i.test(t.svg),'Unsafe or untitled SVG')
}
assert.equal(written.length,42);assert.equal(new Set(written.map(t=>t.id)).size,written.length);
for(const t of written){
  assert.ok(t.title&&t.hints?.length&&t.rubric?.length&&t.solution&&t.q&&!tests.has(t.q),'written: '+t.id);tests.add(t.q)
}
console.log('OK',JSON.stringify({version:release.version,cache:plan.stamp,assets:plan.files.length,weeks:weeks.length,days:weeks.length*7,totalMinutes:all,requiredMinutes:must,reviewTime,lessons:lessons.length,practice:count,delayed:delays.size,written:written.length,mocks:mocks.length}));
