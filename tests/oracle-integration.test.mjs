import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {gunzipSync} from "node:zlib";
import {AirMipSource,decodeAirBackgroundUniforms,decodeAirForegroundUniforms,evaluateAirForeground,evaluateAirBackground,evaluateAirNoBleed} from "../web/index.mjs";
import {controls} from "../demo/air-fixtures.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url));
const audit=JSON.parse(read("evidence/qualification/oracle-integration/coverage.json"));
test("all six reachable LPH graph identities are preserved",()=>{
 assert.equal(audit.oracleCommit,"9ba14d6e18442cd2b833a64a2983d9783f38d8aa");
 assert.equal(audit.graphs.length,6);
 for(const r of audit.graphs){
  const raw=read(r.path);assert.equal(createHash("sha256").update(raw).digest("hex"),r.sha256);
  assert.equal(createHash("sha1").update("blob "+raw.length+"\0").update(raw).digest("hex"),r.gitBlob);
  assert.ok(JSON.parse(gunzipSync(raw)).entrypoint.endsWith("_lph"));
 }
 assert.equal(new Set(audit.capabilities.map(c=>c.id)).size,audit.capabilities.length);
 const status=JSON.parse(read("evidence/oracle/model/STATUS.json"));
 assert.deepEqual(audit.capabilities.map(({id,evidence})=>({id,evidence})),status.verified_capabilities.map(({id,evidence})=>({id,evidence})));
 assert.deepEqual(audit.unresolvedProofIds,status.unresolved_proof_ids);
});
test("native half source preserves exact input words and rejects unsupported alpha",()=>{
 const words=[0x0001,0x8001,0x3800,0x3c00],s=AirMipSource.fromHalfWords([{width:1,height:1,words}]);
 assert.deepEqual([...s.transport().words],words);
 assert.deepEqual(s.sample([.5,.5],0),[2**-24,-(2**-24),.5,1]);
 assert.throws(()=>AirMipSource.fromHalfWords([{width:1,height:1,words:[0,0,0,0x4000]}]));
});
test("foreground ABI and seven-read sequence preserve explicit channel operands",()=>{
 const b=new Uint8Array(80),d=new DataView(b.buffer);
 const v=[1,0,0,1,0,1,0,1,0,0,1,0,-1,1,0,0,1,0];
 v.forEach((x,i)=>d.setFloat32(i*4,x,true));
 const u=decodeAirForegroundUniforms(b,{layout:"base80",edr:1});
 const p={uv:[.5,.5],normal:[1,0],distance:0,fwidth:1,fieldOpacity:1};
 const uv=[];const a=evaluateAirForeground(p,u,(q,z)=>{uv.push(q);assert.equal(z,0);return [.25,.5,.75,1]});
 assert.equal(uv.length,7);assert.ok(uv[0][1]>uv[2][1]&&uv[3][1]>uv[6][1]);
 assert.ok(a.every(Number.isFinite));assert.ok(Math.abs(a[3]-.5)<1e-7);
 assert.deepEqual(evaluateAirForeground({...p,fieldOpacity:0},u,()=>{throw Error("must not sample")}),[0,0,0,0]);
});
test("background decoder preserves captured ABI and active bleed adds a distinct sample",()=>{
 const path="evidence/oracle/model/primary_evidence/target_gpu/direct_samples/base_uniform.bin";
 const bytes=Uint8Array.from(read(path));const d=new DataView(bytes.buffer);
 d.setFloat32(48+48,2,true);d.setFloat32(48+52,.25,true);d.setFloat32(48+44,2,true);
 d.setUint16(48+176,0xbc00,true);d.setUint16(48+178,0,true);d.setUint16(48+180,0x3c00,true);
 const {uniforms,bleed}=decodeAirBackgroundUniforms(bytes,{layout:"sdf272",edr:1});
 assert.equal(bleed.amount,2);assert.equal(bleed.height,4);assert.equal(bleed.opacity,1);
 const p={uv:[.5,.5],normal:[1,0],distance:-.25,shadowDistance:0,coverage:1,shadowShapeOpacity:1};
 let a=0,b=0;const u=controls().uniforms[0];
 evaluateAirNoBleed(p,u,()=>{a++;return [.2,.3,.4,1]});
 evaluateAirBackground(p,u,()=>{b++;return [.2,.3,.4,1]},bleed);
 assert.equal(b,a+1);assert.equal(uniforms.faceOpacity,1);
});

test("captured clock material qualifies only its measured terminal ramp",()=>{
 const root="evidence/qualification/shell-supplements/";
 const oracle=JSON.parse(read(root+"clock-oracle.json")),bytes=read(root+"clock-binding.bin");
 assert.equal(bytes.length,256);
 assert.deepEqual(bytes,Buffer.from(oracle.binding.data_b64,"base64"));
 assert.equal(createHash("sha256").update(bytes).digest("hex"),oracle.binding.sha256);
 assert.ok(bytes.subarray(224).every(x=>x===0));
 const {uniforms:u,bleed}=decodeAirBackgroundUniforms(bytes.subarray(0,224),{layout:"base224",edr:1});
 assert.deepEqual(u.blurWeights,[.5,-.5,.5,-.5]);
 assert.deepEqual(u.blurDistances,[-24,-1,0,0]);
 assert.equal(u.shadowCoverageScale,0);assert.equal(u.shadowOpacity,0);
 assert.equal(u.innerAmount,-60);assert.equal(bleed.amount,64);assert.equal(bleed.height,8);
 const point={uv:[.5,.5],normal:[1,0],distance:60,shadowDistance:0,coverage:.5,shadowShapeOpacity:1};
 const sample=()=>[.2,.3,.4,1];
 for(const [distance,weight] of [[59.75,.625],[60,.5],[60.25,1]]){
  const r=evaluateAirBackground({...point,distance},u,sample,bleed);
  const expected=Math.max(0,Math.log2(1+.5*u.blurWord*weight));
  assert.ok(Math.abs(r.innerLOD-expected)<1e-12);assert.equal(r.shadowWeight,0);assert.ok(r.rgba.every(Number.isFinite));
 }
 const bad=Uint8Array.from(bytes.subarray(0,224));new DataView(bad.buffer).setUint16(190,0x3c00,true);
 assert.throws(()=>decodeAirBackgroundUniforms(bad,{layout:"base224",edr:1}));
 assert.throws(()=>evaluateAirBackground(point,{...u,blurWeights:[.6,-.5,.5,-.5]},sample,bleed));
});
