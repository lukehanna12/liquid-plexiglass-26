import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const hash=p=>createHash("sha256").update(readFileSync(new URL("../"+p,import.meta.url))).digest("hex");
const check=(r,native)=>{
 assert.equal(r.native,native);
 if(native)assert.ok(r.adapter.vendor==="apple"&&!r.adapter.isFallbackAdapter);
 assert.deepEqual(r.counts,{N:448,S:12762,R:384,A:8123,T:171,V:2161,Q:148,W:1404,D:680});
 assert.equal(r.rows,4431);assert.equal(r.words,35448);assert.deepEqual(r.residuals,[]);
 assert.equal(r.fixtureSHA256,hash("evidence/qualification/native-time-scheduling-v1/replay.tsv"));
 assert.equal(r.reducerSHA256,hash("web/backdrop-feedback.mjs"));
 assert.equal(r.shaderSHA256,hash("web/native-compositor.wgsl"));
};
check(JSON.parse(readFileSync(new URL("../evidence/qualification/native-time-scheduling-v1/physical-gpu.json",import.meta.url))),true);
check(JSON.parse(readFileSync(process.argv[2])),false);
console.log(JSON.stringify({resolvedPositionAttachmentWords:35448,physicalAndHostedParity:true,sourceBound:true}));
