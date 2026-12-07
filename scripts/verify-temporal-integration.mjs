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
function check(r){
 assert.deepEqual(r.residuals,[]);
 assert.deepEqual(Object.keys(r.sourceSHA256).sort(),expected.sort());
 for(const [p,h] of Object.entries(r.sourceSHA256))assert.equal(hash(p),h,p);
}
check(physical);assert.deepEqual(physical.stats,stats);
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
