import test from "node:test";
import assert from "node:assert/strict";
import {AirMipSource,evaluateAirNoBleed,airCoverage,continuousAirLOD,airLPHBackground} from "../web/index.mjs";
import {makeSource,controls} from "../demo/air-fixtures.mjs";
const u=controls().uniforms[0],p={uv:[.5,.5],normal:[.6,.8],distance:-1,shadowDistance:0,coverage:1,shadowShapeOpacity:1};
test("unrefracted opaque face reduces to existing AIR face and clamp",()=>{
 const src=[.12,.22,.35,.5],a={...u,complex:false,faceOpacity:1,holdingOpacity:0,clampLimit:1,edr:1};
 assert.deepEqual(evaluateAirNoBleed(p,a,()=>src).rgba,airLPHBackground(src,a.faceRows));
});
test("explicit mip reconstruction is continuous at integer LOD and immutable",()=>{
 const values=[1,0,0,1,0,1,0,1,0,0,1,1,1,1,1,1],s=new AirMipSource([{width:2,height:2,values},{width:1,height:1,values:[.2,.3,.4,1]}]);
 assert.deepEqual(s.sample([.5,.5],0),[.5,.5,.5,1]);values.fill(0);assert.deepEqual(s.sample([.5,.5],0),[.5,.5,.5,1]);
 assert.deepEqual(s.sample([.5,.5],1),[.2,.3,.4,1]);
 assert.ok(s.sample([.5,.5],1-1e-8).every((v,i)=>Math.abs(v-s.sample([.5,.5],1)[i])<1e-7));
});
test("fully outside with zero shadow opacity does not read the backdrop",()=>{
 const out=evaluateAirNoBleed({...p,coverage:0},{...u,shadowOpacity:0},()=>{throw Error("unexpected sample");});
 assert.equal(out.discarded,true);assert.deepEqual(out.rgba,[0,0,0,0]);
});
test("explicit nonzero distribution and outer refraction issue independent samples",()=>{
 const s=makeSource(),reads=[];const o=evaluateAirNoBleed({...p,coverage:.5},u,(uv,lod)=>{reads.push({uv,lod});return s.sample(uv,lod);});
 assert.equal(reads.length,3);assert.notDeepEqual(reads[1].uv,reads[2].uv);assert.ok(o.rgba.every(Number.isFinite));assert.ok(o.outerLOD!==null);
});
test("coverage law and degenerate active intervals fail closed",()=>{
 assert.equal(airCoverage(0,1),.5);assert.equal(airCoverage(-.5,1),1);assert.equal(airCoverage(.5,1),0);
 assert.equal(continuousAirLOD(2),1);assert.throws(()=>continuousAirLOD(-2));
 assert.throws(()=>evaluateAirNoBleed(p,{...u,blurDistances:[0,0,0,0]},()=>[0,0,0,1]));
 assert.doesNotThrow(()=>evaluateAirNoBleed(p,{...u,blurWeights:[1,0,0,0],blurDistances:[0,0,0,0]},()=>[0,0,0,1]));
});

test("pinned LPH uniform buffers decode with exact half and float word placement",async()=>{
 const {readFileSync,readdirSync}=await import("node:fs");
 const {decodeAirNoBleedUniforms}=await import("../web/index.mjs");
 const {createHash}=await import("node:crypto");
 const root=new URL("../evidence/oracle/model/primary_evidence/target_gpu/direct_samples/",import.meta.url);
 const metadata=JSON.parse(readFileSync(new URL("metadata.json",root)));
 const names=readdirSync(root).filter(x=>x.endsWith("uniform.bin"));assert.equal(names.length,5);
 for(const name of names){
  const bytes=readFileSync(new URL(name,root)),record=metadata.rows.find(r=>r.uniform_path===name);
  assert.equal(createHash("sha256").update(bytes).digest("hex"),record.uniform_sha256);
  const u=decodeAirNoBleedUniforms(bytes,{layout:"sdf272",edr:1});assert.equal(u.faceOpacity,1);
  assert.deepEqual(decodeAirNoBleedUniforms(bytes.subarray(0,264),{layout:"sdf264",edr:1}),u);
  assert.deepEqual(decodeAirNoBleedUniforms(bytes.subarray(48),{layout:"base224",edr:1}),u);
  const o=evaluateAirNoBleed(p,u,()=>[.2,.3,.4,1]);assert.ok(o.rgba.every(Number.isFinite));
  const bad=Uint8Array.from(bytes);new DataView(bad.buffer).setUint16(48+180,0x3c00,true);
  assert.throws(()=>decodeAirNoBleedUniforms(bad,{layout:"sdf272",edr:1}),/no-bleed/);
 }
});

test("explicit AIR frame preserves premultiplication and deep zoom geometry",async()=>{
 const {renderAirFrame,glassEffect}=await import("../web/index.mjs");
 const surface=glassEffect({id:"air",rect:[0,0,32,24],shape:"capsule"}),source=makeSource(),options={sourceRect:[0,0,64,48],backend:"cpu"};
 const v={width:3,height:2,origin:[3,9],samples:1};
 const a=await renderAirFrame(surface,source,u,v,options);
 const b=await renderAirFrame(surface,source,u,{width:1,height:1,origin:[3.5-.5e-6,9.5-.5e-6],magnification:1e6,samples:1},{...options,backend:"auto"});
 assert.equal(b.backend,"cpu");assert.equal(a.rgba.length,24);
 a.rgba.slice(0,4).forEach((x,i)=>assert.ok(Math.abs(x-b.rgba[i])<1e-6));
 await assert.rejects(renderAirFrame(surface,source,u,{...v,magnification:1e9},{...options,backend:"gpu"}),/precision/);
});
