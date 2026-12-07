import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const read=p=>readFileSync(new URL("../"+p,import.meta.url));
const hash=p=>createHash("sha256").update(read(p)).digest("hex");
const root="evidence/qualification/native-temporal-frame-v1/";
const physical=JSON.parse(read(root+"physical-gpu.json")),hosted=JSON.parse(readFileSync(process.argv[2]));
const stats={sequences:8,frames:56,words:229376,sourceChanges:24,currentCaptures:56,positionChanges:38,finished:8,logical:24};
assert.equal(physical.native,true);assert.equal(hosted.native,false);
assert.equal(physical.adapter.vendor,"apple");assert.equal(physical.adapter.isFallbackAdapter,false);
const expected=["web/api-rendering-frame.mjs","web/api-core.mjs","web/backdrop-feedback.mjs","web/native-compositor-gpu.mjs","web/native-compositor.wgsl","web/air-optics.wgsl","web/native-appearance.wgsl",root+"fixture.json"];
for(const r of [physical,hosted]){
 assert.deepEqual(r.stats,stats);assert.deepEqual(r.residuals,[]);
 assert.deepEqual(Object.keys(r.sourceSHA256).sort(),expected.sort());
 for(const [p,h] of Object.entries(r.sourceSHA256))assert.equal(hash(p),h,p);
}
console.log(JSON.stringify({temporalFrames:stats.frames,attachmentWords:stats.words,sourceBound:true,physicalAndHostedParity:true}));
