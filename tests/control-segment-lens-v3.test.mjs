import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {segmentLensModelStateV1,advanceSegmentLensModelV1} from "../web/segment-lens-v1.mjs";
const receipt=JSON.parse(await readFile(new URL("../evidence/qualification/control-segment-lens-v3/lifecycle.json",import.meta.url)));
test("native explicit-hit lens lifecycle including retained timers, outside release and reversal",()=>{
 for(const c of receipt.scenarios){
  let s=segmentLensModelStateV1(c);const actions=[];
  for(const r of c.rows){
   s=advanceSegmentLensModelV1(s,r.event,r.time,r);
   if(s.activate)actions.push(s.selected);
   s=advanceSegmentLensModelV1(s,"tick",r.sampleTime);
   for(const [key,value] of Object.entries(r.expected))assert.equal(s[key],value,c.name+" "+r.stage+" "+key);
  }
  assert.deepEqual(actions,c.actions,c.name);
 }
});
