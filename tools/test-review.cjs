'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
require('../exams/review-core.js');
const C=globalThis.BazaExamReview;
const tasks=C.max.map((max,i)=>({n:i+1,max,statement:'Условие '+(i+1),criterionId:'R1-'+(i+1),criteria:'Оценить по точной рубрике задания.'}));
const f={schema:'baza100.form.v1',id:'B100-T1',title:'Проверочная форма',taskSource:{kind:'original',title:'Тест',url:'',criteriaVersion:'R1'},duration:235,tasks};
const start=Date.parse('2026-12-15T10:00:00Z');
const work={form:f,started:start,ended:start+234*60000,answers:['2',...Array(18).fill('')],attachments:[14],fresh:true,blind:true,timed:true};
const grade=(a,r)=>({schema:'baza100.astra-grade.v1',attemptId:a.attemptId,formId:a.form.id,role:r,items:C.max.map((p,i)=>({n:i+1,points:p,criterionId:'R1-'+(i+1),reason:'Обоснование проверено.'}))});
test('максимум официальной структуры: 32, профильные письменные 20',()=>{
 assert.equal(C.max.reduce((x,y)=>x+y,0),32);assert.equal(C.max.slice(12).reduce((x,y)=>x+y,0),20);assert.equal(C.form(f).tasks.length,19);
});
test('не принимает форму с лишними полями, ключом, неверной парой позиции и максимума',()=>{
 for(const bad of [{...f,tasks:tasks.slice(1)},{...f,key:'секрет'},{...f,duration:234},{...f,tasks:tasks.map((t,i)=>i===0?{...t,answer:'секрет'}:t)},{...f,tasks:tasks.map((t,i)=>i===17?{...t,max:3}:t)}])assert.throws(()=>C.form(bad));
});
test('чистовик воспроизводим, подмена ответа или условий нарушает контрольную сумму',async()=>{
 const a=await C.seal(work);
 assert.equal(a.attemptId.length,64);assert.deepEqual(await C.attempt(a),a);
 const changed=structuredClone(a);changed.work[0].text='3';await assert.rejects(C.attempt(changed));
 const changedTask=structuredClone(a);changedTask.form.tasks[0].statement='другое';await assert.rejects(C.attempt(changedTask));
});
test('срок строго 235 минут, пустой или чрезмерный ответ не принимается',async()=>{
 assert.equal((await C.seal({...work,ended:start+235*60000})).declaration.timed,true);
 assert.equal((await C.seal({...work,ended:start+235*60000+1})).declaration.timed,false);
 await assert.rejects(C.seal({...work,answers:Array(19).fill(''),attachments:[]}));
 await assert.rejects(C.seal({...work,answers:['x'.repeat(81),...work.answers.slice(1)]}));
 await assert.rejects(C.seal({...work,attachments:[12]}));
});
test('два пакета различаются лишь слотом и ничего не раскрывают об оценке или личности',async()=>{
 const a=await C.seal(work);
 const one=C.packet(a,'A'),two=C.packet(a,'B');
 assert.deepEqual({...one,role:'B'},two);
 assert.deepEqual(Object.keys(one).sort(),['schema','role','attemptId','formId','source','tasks','work','attachments'].sort());
});
test('32 только по точному совпадению оценок всех строк',async()=>{
 const a=await C.seal(work), A=grade(a,'A'), B=grade(a,'B');
 assert.equal(C.compare(a,A,null).gradeStatus,'pending');
 assert.equal(C.compare(a,A,B).strictScore,32);
 A.items[0].points=0;B.items[1].points=0;
 assert.deepEqual(C.compare(a,A,B),{gradeStatus:'disputed',strictScore:null,conflicts:[1,2]});
 B.items[0].points=null; A.items[0].points=null;
 assert.deepEqual(C.compare(a,A,B).conflicts,[1,2]);
});
test('не принимает оценки от другой попытки, роли или рубрики и невозможный балл',async()=>{
 const a=await C.seal(work), A=grade(a,'A');
 for(const [k,v] of [['attemptId','другая'],['formId','другая'],['role','B']])assert.throws(()=>C.verdict({...A,[k]:v},a,'A'));
 for(const [k,v] of [['points',5],['points',1.5],['criterionId','другая'],['reason','']]){
   const v2=structuredClone(A); v2.items[13][k]=v;assert.throws(()=>C.verdict(v2,a,'A'));
 }
});
