import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {temporalFrameFixture} from "./temporal-frame-fixtures.mjs";
import {createHash} from "node:crypto";
const read=p=>readFileSync(new URL("../"+p,import.meta.url));
const hash=p=>createHash("sha256").update(read(p)).digest("hex");
function verify(strengthening,stats){
const root=strengthening?"evidence/qualification/native-animation-strengthening-v1/":"evidence/qualification/native-temporal-frame-v1/";
const physical=JSON.parse(read(root+(strengthening?"physical-frames.json":"physical-gpu.json")));
assert.equal(physical.native,true);
assert.equal(physical.adapter.vendor,"apple");assert.equal(physical.adapter.isFallbackAdapter,false);
const expected=["web/api-rendering-frame.mjs","web/api-core.mjs","web/backdrop-feedback.mjs","web/native-compositor-gpu.mjs","web/native-compositor.wgsl","web/air-optics.wgsl","web/native-appearance.wgsl",root+(strengthening?"frames.json":"fixture.json")];
const pass31Reducer="benchmarks/baselines/native-output-producer-v1/web-backdrop-feedback.mjs.prior";
const priorReducer="benchmarks/baselines/native-material-vector-v2/web-backdrop-feedback.mjs.prior";
const pass23Reducer="benchmarks/baselines/native-mixed-spring-v1/web-backdrop-feedback.mjs.prior";
const priorCore="benchmarks/baselines/native-container-transfer-v1/web-api-core.mjs.prior";
const pass25Core="benchmarks/baselines/native-container-transition-strengthening-v1/web-api-core.mjs.prior";
const preOutputCore="benchmarks/baselines/native-output-boundary-v1/web-api-core.mjs.prior";
const preSessionCompositor="benchmarks/baselines/ci-execution-session/web-native-compositor-gpu.mjs.prior";
function check(r,historical=false){
 assert.deepEqual(r.residuals,[]);
 assert.deepEqual(Object.keys(r.sourceSHA256).sort(),expected.sort());
 for(const [p,h] of Object.entries(r.sourceSHA256))assert.equal(hash(r.native&&p==="web/native-compositor-gpu.mjs"?preSessionCompositor:historical&&p==="web/api-core.mjs"?(historical==="pass25b"?preOutputCore:historical==="pass25"?pass25Core:priorCore):p==="web/backdrop-feedback.mjs"&&historical===true?priorReducer:p==="web/backdrop-feedback.mjs"&&historical==="pass23"?pass23Reducer:r.native&&p==="web/backdrop-feedback.mjs"?pass31Reducer:p),h,p);
}
check(physical,true);assert.deepEqual(physical.stats,stats);
const newDir="evidence/qualification/native-material-vector-v2/";
const qualification=JSON.parse(read(newDir+"receipt.json"));
const fresh=qualification.physical[strengthening?"physical-strengthening":"physical-baseline"];
assert.equal(hash(newDir+fresh.path),fresh.sha256);
const current=JSON.parse(read(newDir+fresh.path));
assert.equal(current.native,true);assert.equal(current.adapter.vendor,"apple");assert.equal(current.adapter.isFallbackAdapter,false);
check(current,"pass23");assert.deepEqual(current.stats,stats);
const newestDir="evidence/qualification/native-mixed-spring-v1/";
const newest=JSON.parse(read(newestDir+"receipt.json")).physical[strengthening?"physical-strengthening":"physical-baseline"];
assert.equal(hash(newestDir+newest.path),newest.sha256);
const repeat=JSON.parse(read(newestDir+newest.path));
assert.equal(repeat.native,true);assert.equal(repeat.adapter.vendor,"apple");assert.equal(repeat.adapter.isFallbackAdapter,false);
check(repeat,"pass24");assert.deepEqual(repeat.stats,stats);
const latestDir="evidence/qualification/native-container-transfer-v1/";
const latest=JSON.parse(read(latestDir+"receipt.json")).physical[strengthening?"strengthening":"baseline"];
assert.equal(hash(latestDir+latest.path),latest.sha256);
const r25=JSON.parse(read(latestDir+latest.path));
assert.equal(r25.native,true);assert.equal(r25.adapter.vendor,"apple");assert.equal(r25.adapter.isFallbackAdapter,false);
check(r25,"pass25");assert.deepEqual(r25.stats,stats);
const transitionDir="evidence/qualification/native-container-transition-strengthening-v1/";
const transition=JSON.parse(read(transitionDir+"receipt.json")).physical[strengthening?"strengthening":"baseline"];
assert.equal(hash(transitionDir+transition.path),transition.sha256);
const r25b=JSON.parse(read(transitionDir+transition.path));
assert.equal(r25b.native,true);assert.equal(r25b.adapter.vendor,"apple");assert.equal(r25b.adapter.isFallbackAdapter,false);
check(r25b,"pass25b");assert.deepEqual(r25b.stats,stats);
const fixture=temporalFrameFixture(strengthening),combined=Object.fromEntries(Object.keys(stats).map(k=>[k,0]));
for(let i=0;i<8;i++){
 const r=JSON.parse(readFileSync(join(process.argv[2],"temporal-integration-webgpu-"+(strengthening?"strengthening":"baseline")+"-"+i,"attachment.json")));
 const seq=fixture.sequences[i];
 assert.equal(r.native,false);assert.equal(r.shard,i);assert.equal(r.shards,8);assert.deepEqual(r.sequences,[seq.name]);check(r);
 assert.equal(r.stats.sequences,1);assert.equal(r.stats.frames,seq.frames.length);assert.equal(r.stats.words,seq.frames.length*4096);
 assert.deepEqual(Object.keys(r.stats).sort(),Object.keys(stats).sort());
 for(const k of Object.keys(stats)){assert.ok(Number.isSafeInteger(r.stats[k])&&r.stats[k]>=0);combined[k]+=r.stats[k];}
}
assert.deepEqual(combined,stats);
console.log(JSON.stringify({temporalFrames:stats.frames,attachmentWords:stats.words,sourceBound:true,physicalAndHostedParity:true,shards:8}));
}
verify(false,{sequences:8,frames:56,words:229376,sourceChanges:24,currentCaptures:56,positionChanges:38,finished:8,logical:24});
verify(true,{sequences:8,frames:73,words:299008,sourceChanges:27,currentCaptures:73,positionChanges:62,finished:8,logical:26});
