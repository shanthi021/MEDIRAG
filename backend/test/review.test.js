import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {analyze} from "../reasoning.js";
import {openStore} from "../database.js";
test("rank teaching references and retain denied observations",()=>{
 const r=analyze([{kind:"Text",text:"Throbbing headache with nausea. No fever or cough."}]);
 assert.equal(r.evidence[0].id,"migraine");assert.equal(r.observations.find(o=>o.key==="cough").status,"denied");
 assert.ok(!r.questions.some(q=>q.includes("fever")));
});
test("conflicting sources cannot affirm a disputed feature",()=>{
 const r=analyze([{kind:"Text",text:"No fever."},{kind:"Speech",text:"Fever."}]);
 assert.deepEqual(r.conflicts,["fever"]);assert.equal(r.evidence.length,0);assert.match(r.questions[0],/disagree/);
});
test("unknown, historical, family and uncertain input produce no positive match",()=>{
 for(const text of ["ankle discomfort","history of fever","mother has nausea","possible cough"])assert.equal(analyze([{kind:"Text",text}]).evidence.length,0);
});
test("case and support records persist and samples seed once",()=>{
 const dir=mkdtempSync(join(tmpdir(),"caseatlas-test-"));const file=join(dir,"store.sqlite");let store=openStore(file);
 try{assert.equal(store.list().length,3);const src=[{kind:"Image",text:"headache"}];const saved=store.save("Teaching test",src,analyze(src));assert.ok(store.ticket("test@example.org","Synthetic feedback"));store.close();store=openStore(file);assert.equal(store.list().length,4);assert.equal(store.get(saved.id).sources[0].kind,"Image");}
 finally{store.close();rmSync(dir,{recursive:true,force:true});}
});
