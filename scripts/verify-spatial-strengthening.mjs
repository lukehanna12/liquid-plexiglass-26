import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {createHash} from "node:crypto";
import {spatialFrameFixtures,feedbackFrameFixtures} from "./spatial-frame-fixtures.mjs";
const root=process.argv[2];if(!root)throw Error("Qualification directory required");
const cases=[...spatialFrameFixtures(),...feedbackFrameFixtures(),...feedbackFrameFixtures(true)];
const names=["api-core.mjs","native-compositor-gpu.mjs","native-compositor.wgsl","air-optics.wgsl","native-appearance.wgsl","native-appearance.mjs"];
const hash=n=>createHash("sha256").update(readFileSync(new URL("../web/"+n,import.meta.url))).digest("hex");
const sourceSHA256=Object.fromEntries(names.map(n=>[n,hash(n)]));
const historicalCompositorHash=createHash("sha256").update(readFileSync(new URL("../benchmarks/baselines/ci-execution-session/web-native-compositor-gpu.mjs.prior",import.meta.url))).digest("hex");
const historicalAppearanceHash=createHash("sha256").update(readFileSync(new URL("../benchmarks/baselines/package-performance/web-native-appearance.mjs.prior",import.meta.url))).digest("hex");
const count=c=>c.stages.length*(c.width??64)*(c.height??4)*4;
function check(r,expected,native,hashes=sourceSHA256){
 assert.equal(r.native,native);assert.deepEqual(r.cases,expected.map(c=>c.name));assert.equal(r.frames,expected.length);
 assert.equal(r.words,expected.reduce((n,c)=>n+count(c),0));assert.deepEqual(r.residuals,[]);assert.deepEqual(r.sourceSHA256,native?{...hashes,"native-compositor-gpu.mjs":historicalCompositorHash,"native-appearance.mjs":historicalAppearanceHash}:hashes);
 if(native){assert.equal(r.adapter.vendor,"apple");assert.equal(r.adapter.isFallbackAdapter,false);}
}
const evidence=p=>JSON.parse(readFileSync(new URL("../evidence/qualification/"+p,import.meta.url),"utf8"));
const priorCoreHash=createHash("sha256").update(readFileSync(new URL("../benchmarks/baselines/native-container-transfer-v1/web-api-core.mjs.prior",import.meta.url))).digest("hex");
check(evidence("native-spatial-frame-v1/webgpu-apple.json"),cases,true,{...sourceSHA256,"api-core.mjs":priorCoreHash});
const transferDir="native-container-transfer-v1/";
const receipt=evidence(transferDir+"receipt.json").physical.spatial;
const raw=readFileSync(new URL("../evidence/qualification/"+transferDir+receipt.path,import.meta.url));
assert.equal(createHash("sha256").update(raw).digest("hex"),receipt.sha256);
const pass25CoreHash=createHash("sha256").update(readFileSync(new URL("../benchmarks/baselines/native-container-transition-strengthening-v1/web-api-core.mjs.prior",import.meta.url))).digest("hex");
check(JSON.parse(raw),cases,true,{...sourceSHA256,"api-core.mjs":pass25CoreHash});
const transitionDir="native-container-transition-strengthening-v1/";
const transitionReceipt=evidence(transitionDir+"receipt.json").physical.spatial;
const transitionRaw=readFileSync(new URL("../evidence/qualification/"+transitionDir+transitionReceipt.path,import.meta.url));
assert.equal(createHash("sha256").update(transitionRaw).digest("hex"),transitionReceipt.sha256);
const preOutputCoreHash=createHash("sha256").update(readFileSync(new URL("../benchmarks/baselines/native-output-boundary-v1/web-api-core.mjs.prior",import.meta.url))).digest("hex");
check(JSON.parse(transitionRaw),cases,true,{...sourceSHA256,"api-core.mjs":preOutputCoreHash});
let words=0,frames=0;
for(let s=0;s<8;s++){
 const r=JSON.parse(readFileSync(join(root,"spatial-frame-webgpu-"+s,"spatial.json"),"utf8"));
 assert.equal(r.shard,s);assert.equal(r.shards,8);check(r,cases.filter((_,i)=>i%8===s),false);words+=r.words;frames+=r.frames;
}
assert.equal(words,334848);assert.equal(frames,53);
const h=JSON.parse(readFileSync(join(root,"spatial-highlight-webgpu","highlight.json"),"utf8"));
for(const [r,native] of [[h,false],[evidence("native-spatial-highlight-gate-v1/webgpu-apple.json"),true]]){
 assert.equal(r.native,native);assert.equal(r.points,31744);assert.equal(r.words,126976);assert.equal(r.discarded,20208);assert.deepEqual(r.residuals,[]);assert.equal(r.shaderSHA256,hash("native-appearance.wgsl"));
 if(native){assert.equal(r.adapter.vendor,"apple");assert.equal(r.adapter.isFallbackAdapter,false);}
}
const old=evidence("native-spatial-highlight-gate-v1/webgpu-prior-regression-apple.json");
assert.equal(old.native,true);assert.equal(old.adapter.vendor,"apple");assert.equal(old.words,200704);assert.equal(old.points,50176);assert.deepEqual(old.residuals,[]);assert.equal(old.shaderSHA256,hash("native-appearance.wgsl"));
console.log(JSON.stringify({qualified:true,frames,spatialWords:words,highlightWords:h.words,priorAppearanceRegressionWords:old.words}));
