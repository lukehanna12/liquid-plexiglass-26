import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const hash=p=>createHash("sha256").update(readFileSync(new URL("../"+p,import.meta.url))).digest("hex");
const archived="benchmarks/baselines/native-material-vector-v2/";
const oldRuntime=p=>p==="web/backdrop-feedback.mjs"||p==="rust/backdrop_feedback.rs"?archived+p.replaceAll("/","-")+".prior":p;
const pass31Prior=p=>p==="web/backdrop-feedback.mjs"||p==="rust/backdrop_feedback.rs"?"benchmarks/baselines/native-output-producer-v1/"+p.replaceAll("/","-")+".prior":p;
const performancePrior=p=>p==="web/control-gpu.mjs"?"benchmarks/baselines/package-performance/web-control-gpu.mjs.prior":pass31Prior(p);
const pass23=p=>["web/backdrop-feedback.mjs","rust/backdrop_feedback.rs","web/index.mjs"].includes(p)?"benchmarks/baselines/native-mixed-spring-v1/"+p.replaceAll("/","-")+".prior":performancePrior(p);
const check=(r,native,historical=false)=>{
 assert.equal(r.native,native);
 if(native)assert.ok(r.adapter.vendor==="apple"&&!r.adapter.isFallbackAdapter);
 assert.deepEqual(r.counts,{N:448,S:12762,R:384,A:8123,T:171,V:2161,Q:148,W:1404,D:680});
 assert.equal(r.rows,4431);assert.equal(r.words,35448);assert.deepEqual(r.residuals,[]);
 assert.equal(r.fixtureSHA256,hash("evidence/qualification/native-time-scheduling-v1/replay.tsv"));
 assert.equal(r.reducerSHA256,hash(historical==="pass23"?pass23("web/backdrop-feedback.mjs"):historical?oldRuntime("web/backdrop-feedback.mjs"):native?pass31Prior("web/backdrop-feedback.mjs"):"web/backdrop-feedback.mjs"));
 assert.equal(r.shaderSHA256,hash("web/native-compositor.wgsl"));
};
check(JSON.parse(readFileSync(new URL("../evidence/qualification/native-time-scheduling-v1/physical-gpu.json",import.meta.url))),true,true);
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
 assert.equal(hash(oldRuntime(p)),current.sourceSHA256[p]);
}
for(const [oldName,newName] of [["apple-webgpu.json","feedback-reducer-requalified.json"],["optics-apple-webgpu.json","feedback-optics-requalified.json"]]){
 assert.equal(hash(feedbackDir+oldName),old.reports[oldName]);
 assert.equal(hash(priorDir+newName),old.reports[oldName]);
}
const newDir="evidence/qualification/native-material-vector-v2/";
const receipt=json(newDir+"receipt.json");
const fresh=receipt.physical["physical-time-scheduling"];
assert.equal(hash(newDir+fresh.path),fresh.sha256);
check(json(newDir+fresh.path),true,"pass23");
for(const [name,words,channels] of [["reducer",4096,0],["optics",0,4608],["backdrop",0,1536]]){
 const f=receipt.physical["physical-feedback-"+name];
 assert.equal(hash(newDir+f.path),f.sha256);
 const r=json(newDir+f.path);
 assert.equal(r.adapter.vendor,"apple");assert.equal(r.adapter.isFallbackAdapter,false);
 if(words){assert.equal(r.words,words);assert.deepEqual(r.residuals,[]);}
 else {assert.equal(r.channels,channels);assert.equal(r.frames,r.changed);assert.ok(r.maxAbsoluteError>=0&&r.maxAbsoluteError<=2e-4);}
 for(const [p,h] of Object.entries(r.sourceSHA256))assert.equal(hash(pass23(p)),h,p);
}
const latestDir="evidence/qualification/native-mixed-spring-v1/";
const latest=json(latestDir+"receipt.json").physical;
const q=latest["physical-time-scheduling"];
assert.equal(hash(latestDir+q.path),q.sha256);check(json(latestDir+q.path),true);
for(const [name,words,channels] of [["reducer",4096,0],["optics",0,4608],["backdrop",0,1536]]){
 const f=latest["physical-feedback-"+name];assert.equal(hash(latestDir+f.path),f.sha256);
 const r=json(latestDir+f.path);assert.equal(r.adapter.vendor,"apple");assert.equal(r.adapter.isFallbackAdapter,false);
 if(words){assert.equal(r.words,words);assert.deepEqual(r.residuals,[]);}
 else {assert.equal(r.channels,channels);assert.equal(r.frames,r.changed);assert.ok(r.maxAbsoluteError>=0&&r.maxAbsoluteError<=2e-4);}
 // The Pass 24 retained feedback receipts predate the additive Pass 26 root exports.
// Preserve their exact historical source binding; current hosted attachment above
// remains bound to the current reducer and shader.
 for(const [p,h] of Object.entries(r.sourceSHA256)){
  const prior=p==="web/index.mjs"?"benchmarks/baselines/native-owned-event-v1/web-index.mjs.prior":performancePrior(p);
  assert.equal(hash(prior),h,p);
 }
}
console.log(JSON.stringify({resolvedPositionAttachmentWords:35448,physicalAndHostedParity:true,sourceBound:true,feedbackReducerWords:4096,feedbackOpticalChannels:4608}));
