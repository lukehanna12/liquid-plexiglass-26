import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {segmentLensHitTestV1,segmentLensHostStateV1,segmentLensHostPoseV1,segmentLensHostPendingV1,advanceSegmentLensHostV1} from "../web/segment-lens-v1.mjs";
test("all 2098 native hit grid witnesses reproduce exact logical indices and margin",async()=>{
 const rows=JSON.parse(await readFile(new URL("../evidence/qualification/control-segment-lens-v6/hits.json",import.meta.url)));
 assert.equal(rows.length,2098);
 for(const r of rows){const h=segmentLensHitTestV1({widths:[76,132,92],rtl:r.rtl,point:r.point});assert.equal(h.index,r.closest,JSON.stringify(r));assert.equal(h.inside,r.inside,JSON.stringify(r));}
});
test("host spring follows moving target, carries velocity, commits only on release",()=>{
 let s=segmentLensHostStateV1({widths:[76,132,92]});
 assert.equal(segmentLensHostPendingV1(s),false);
 const step=(event,time,x)=>{s=advanceSegmentLensHostV1(s,event,time,x===undefined?{}:segmentLensHitTestV1({widths:s.model.widths,point:[x,24]}));};
 step("down",.1,38);step("move",.3,142);
 assert.equal(s.model.selected,0);assert.equal(s.model.center,142);
 const p=segmentLensHostPoseV1(s,.35);assert.ok(p.center>38&&p.center<142);assert.ok(p.progress>.9);
 step("move",.35,80);assert.equal(segmentLensHostPoseV1(s,.35).center,p.center);assert.ok(s.tracks.center.velocity>0);
 step("up",.4,80);assert.equal(s.model.selected,1);assert.ok(s.model.activate);
 step("tick",2);assert.equal(segmentLensHostPendingV1(s,2),false);assert.deepEqual(segmentLensHostPoseV1(s,2),{center:142,width:124,height:40,progress:0});
});
