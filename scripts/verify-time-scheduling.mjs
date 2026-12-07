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
// Retain the historical feedback qualification and explicitly verify the
// independently repeated byte-identical reports for the reviewed sources.
const priorDir="evidence/qualification/native-time-scheduling-v1/";
const feedbackDir="evidence/qualification/native-feedback-v1/";
const json=p=>JSON.parse(readFileSync(new URL("../"+p,import.meta.url)));
const old=json(priorDir+"feedback-gpu-prior.json"),current=json(feedbackDir+"gpu-receipt.json");
assert.deepEqual(old.reports,current.reports);
for(const [p,h] of Object.entries(old.sourceSHA256)){
 const changed=p==="web/backdrop-feedback.mjs"||p==="rust/backdrop_feedback.rs";
 const prior=changed?"benchmarks/baselines/native-time-scheduling/"+p.replaceAll("/","-")+".prior":p;
 assert.equal(hash(prior),h);
 assert.equal(hash(p),current.sourceSHA256[p]);
}
for(const [oldName,newName] of [["apple-webgpu.json","feedback-reducer-requalified.json"],["optics-apple-webgpu.json","feedback-optics-requalified.json"]]){
 assert.equal(hash(feedbackDir+oldName),old.reports[oldName]);
 assert.equal(hash(priorDir+newName),old.reports[oldName]);
}
console.log(JSON.stringify({resolvedPositionAttachmentWords:35448,physicalAndHostedParity:true,sourceBound:true,feedbackReducerWords:4096,feedbackOpticalChannels:4608}));
