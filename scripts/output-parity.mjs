import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {OUTPUT_FORMATS,encodeFixedOutput,standaloneDisplayConversion} from "../web/output-color.mjs";
import {airLPHComposite} from "../web/air-material.mjs";
const d=JSON.parse(readFileSync(new URL("../evidence/output-encoding-fixtures.json",import.meta.url)));
const cases=[],expected=[];
for(const r of d.rows){
 const b=Buffer.alloc(16);r.input_bits.forEach((x,i)=>b.writeUInt32LE(x,i*4));
 const a=[0,1,2,3].map(i=>b.readFloatLE(i*4));
 cases.push([OUTPUT_FORMATS.indexOf(r.format),...a]);expected.push(Buffer.from(encodeFixedOutput(a,r.format)).toString("hex"));
}
// Generated independent numerical parity domain, not native witness data.
for(let i=0;i<2048;i++){
 const a=[Math.fround(-.0063+i*.000006731),Math.fround(-.8+i*.001417),.001,Math.fround(i*.0004897)];
 cases.push([4,...a]);expected.push(Buffer.from(encodeFixedOutput(a,"bgra10XR_sRGB")).toString("hex"));
}
const fixedCount=cases.length;
for(const a of [[-1,.2,2,1],[0,0,0,.4],[.2,.5,.7,.8],[1.25,.5,2,1]]){
 cases.push([5,...a]);expected.push(standaloneDisplayConversion(a));
}
for(const coverage of [0,.25,.75,1])for(const distance of [-1,.25,1.5,3])for(const preserveHue of [false,true])for(const edr of [.5,1,2]){
 const s=[-.01,.2,.1,.4],f=[.5,1.2,.9,1],opts={distance,holdingOpacity:.75,holdingStart:0,holdingEnd:2,holdingWhite:.8,clampLimit:1,preserveHue,edr};
 cases.push([6,...s,...f,coverage,distance,.75,0,2,.8,1,Number(preserveHue),edr]);expected.push(airLPHComposite(s,f,coverage,opts));
}
const run=spawnSync("cargo",["run","--quiet","--","--output-contract"],{input:cases.map(x=>x.join(" ")).join("\n")+"\n",encoding:"utf8"});
assert.equal(run.status,0,run.stderr);const got=run.stdout.trim().split("\n");assert.equal(got.length,cases.length);
let max=0;
expected.forEach((x,i)=>{if(typeof x==="string")assert.equal(got[i],x);else got[i].split(" ").map(Number).forEach((v,k)=>{const e=Math.abs(v-x[k]);max=Math.max(e,max);assert.ok(e<1e-12);});});
console.log(JSON.stringify({cases:cases.length,fixedEncoding:fixedCount,continuousOutputAndComposite:cases.length-fixedCount,maxAbsoluteError:max,scope:"Rust/JS parity of explicit standalone operators; not native runtime display closure"}));
