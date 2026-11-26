import test from "node:test";import assert from "node:assert/strict";
import {readFileSync} from "node:fs";import {gunzipSync} from "node:zlib";import {createHash} from "node:crypto";
import {airLPHFace,airLPHComposite,airLPHBackground,AIR_LPH_EPSILON} from "../web/air-material.mjs";
import {Glass,glassEffect,sample,ContinuousScene} from "../web/index.mjs";
const identity=[1,0,0,0,0,1,0,0,0,0,1,0];
test("pinned AIR LPH face and post-composite stage provenance",()=>{
 const raw=readFileSync(new URL("../evidence/oracle/model/foundation/canonical_evidence/records/glass_background_sdf_no_bleed_lph.ssa.json.gz",import.meta.url));assert.equal(createHash("sha256").update(raw).digest("hex"),"1c038958ce291c58caef6e7d43d7518d92bccf840cd61639e8ebff1e989aba4d");
 const d=JSON.parse(gunzipSync(raw));const i=new Map(d.functions[2].blocks.flatMap(b=>b.instructions.map(x=>[x.source_line,x.ir])));
 for(const n of [457,466,591,641,675]){if(n===675)continue;assert.match(i.get(n),/0xH068E/);}
 assert.match(i.get(482),/air.dot.v3f16/);assert.match(i.get(500),/fadd fast/);assert.match(i.get(682),/0xHBA00/);assert.match(i.get(695),/fmul fast/);
});
test("LPH alpha threshold, matrix face, signed clamp and holding tone",()=>{
 const e=AIR_LPH_EPSILON;assert.equal(e,0.00010001659393310547);
 assert.deepEqual(airLPHFace([e*.5,e,e*2,e*2],identity),[0,.5,1,1]);
 assert.deepEqual(airLPHBackground([-1,2,.2,1],identity),[-.75,1,.2,1]);
 assert.deepEqual(airLPHComposite([0,0,0,0],[.2,.4,.6,1],.5,{distance:-1,holdingOpacity:1,holdingStart:0,holdingEnd:1,holdingWhite:.5,edr:2}),[.1,.2,.3,.5]);
 const hue=airLPHComposite([0,0,0,0],[2,1,-1,1],1,{clampLimit:1,preserveHue:true});assert.deepEqual(hue,[1,.5,-.5,1]);
});
test("explicit static AIR background bypasses invented presentation lighting",()=>{
 const s=glassEffect({id:"air",rect:[0,0,20,20],shape:"rectangle",glass:Glass.clear,projection:"air-background"});
 const scene=new ContinuousScene(1,1,[.2,.3,.4,1]);
 assert.equal(sample(s,scene,10,.1)[3],1);
 assert.notDeepEqual(sample(s,scene,10,.1),sample(glassEffect({...s,projection:"presentation"}),scene,10,.1));
 assert.throws(()=>glassEffect({...s,glass:Glass.clear.interactive()}),/static, untinted/);
});
