import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {segmentTrackBindingV1,segmentRestPlanV1} from "../web/segment-track-v1.mjs";
const fixture=name=>JSON.parse(fs.readFileSync(new URL("../evidence/qualification/control-segment-lens-v19/"+name,import.meta.url)));
test("UIKit track: all fifteen native 264-byte uniforms",()=>{
 const cases=fixture("track-bindings.json");assert.equal(cases.length,15);
 for(const c of cases)assert.equal(Buffer.from(segmentTrackBindingV1(c).bytes).toString("hex"),c.expected,c.case+" "+c.part);
 assert.throws(()=>segmentTrackBindingV1({...cases[0],sourceSize:[0,64]}),RangeError);
});
test("UIKit resting selection: native geometry and material",()=>{
 const cases=fixture("rest.json");assert.equal(cases.length,12);
 for(const c of cases){const p=segmentRestPlanV1(c);assert.deepEqual(p.thumbRect,c.thumbRect,c.case+" "+c.stage);assert.equal(p.material.radius,c.radius);assert.equal(p.material.blurRadius,c.blurRadius);assert.equal(p.material.shadowOpacity,c.shadowOpacity);assert.deepEqual(p.material.matrix,c.matrix);}
});
