import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const root=new URL("../",import.meta.url);
const read=p=>JSON.parse(readFileSync(new URL(p,root)));
const sha=p=>createHash("sha256").update(readFileSync(new URL(p,root))).digest("hex");
test("native model and presentation button states match pinned controls in paired runs",()=>{
 const r=read("evidence/qualification/button-presentation/receipt.json"),f=read("evidence/button-appearance.json");
 assert.equal(r.sourceSHA256,sha("native/InteractionTimingProbe.swift"));
 assert.equal(r.runs.length,4);
 assert.equal(new Set(r.runs.map(x=>x.scheme+":"+x.control)).size,4);
 let count=0;
 for(const run of r.runs){
  const m=f.schemes[run.scheme];assert.equal(run.rows.length,53);
  assert.equal(run.clicks,+(run.control==="events"));
  assert.deepEqual(run.rows[0].textMatrices,[m.idle]);
  assert.equal(run.changedBackdropObservations,0);
  for(const stage of ["hover","down","drag","up"]){
   const rows=run.rows.slice(1).filter(x=>x.stage===stage);
   assert.equal(rows.length,13);
   let last=-1;
   for(const x of rows){
    assert.ok(x.observedElapsed>=last);last=x.observedElapsed;
    const pressed=run.control==="events"&&["down","drag"].includes(stage);
    const text=x.modelPresentation.filter(v=>v.class.includes("CGDrawingLayer"));
    const overlay=x.modelPresentation.filter(v=>v.isAdded&&v.class==="CALayer");
    assert.equal(text.length,1);assert.equal(overlay.length,+pressed);
    for(const [v,expected] of [...text.map(v=>[v,m[pressed?"pressed":"idle"]]),...overlay.map(v=>[v,m.overlay])]){
     assert.equal(v.modelMatrix,expected);assert.equal(v.presentationMatrix,expected);
     assert.equal(v.modelOpacity,1);assert.equal(v.presentationOpacity,1);
     assert.deepEqual(v.animations,[]);
    }
    assert.equal(x.unchangedBackdropScalars,true);
    count++;
   }
  }
 }
 assert.equal(count,208);
});
test("strict native interaction verifier passes without relaxing its scalar assertion",()=>{
 const r=read("evidence/qualification/button-presentation/strict-retest.json");
 assert.equal(r.probeSHA256,sha("native/InteractionProbe.swift"));
 assert.equal(r.verifierSHA256,sha("native/verify_interaction.py"));
 assert.equal(r.exitCode,0);assert.equal(r.cases,7);assert.equal(r.observations,36);
});
