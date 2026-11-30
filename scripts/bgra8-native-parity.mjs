import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {AirMipSource} from "../web/air-mip-source.mjs";
import {trilinearHeldout} from "../web/bgra8-sampler.mjs";
import {cases} from "../web/bgra8-trilinear-fixtures.mjs";
import {setBinary16LE} from "../web/binary16.mjs";
const digest=values=>{
 const bytes=new ArrayBuffer(values.length*2),view=new DataView(bytes);
 values.forEach((v,i)=>setBinary16LE(view,i*2,v));
 return createHash("sha256").update(new Uint8Array(bytes)).digest("hex");
};
const input=[],expected=[];
for(const [k,w,h,n,hash] of cases){
 const {levels,points}=trilinearHeldout(w,h,k,n),source=AirMipSource.fromBGRA8Bytes(levels),values=[];
 input.push([0,w,h,k].join(" "));
 for(let j=0;j<n;j++){
  const p=[points[4*j],points[4*j+1],points[4*j+2]];
  input.push(p.join(" "));values.push(...source.sample(p.slice(0,2),p[2]));
 }
 assert.equal(digest(values),hash,"JS production source vs native "+k);
 expected.push({n,hash,k});
}
const run=spawnSync("cargo",["run","--quiet","--","--bgra8-sampler"],{input:input.join("\n")+"\n",encoding:"utf8",maxBuffer:16*1024*1024});
assert.equal(run.status,0,run.stderr);
const rows=run.stdout.trim().split("\n");let offset=0;
for(const {n,hash,k} of expected){
 const values=rows.slice(offset,offset+n).flatMap(row=>row.split(" ").map(Number));
 assert.equal(values.length,n*4);assert.equal(digest(values),hash,"Rust production source vs native "+k);offset+=n;
}
assert.equal(offset,rows.length);
console.log(JSON.stringify({nativeCases:cases.length,nativeHalfLanes:offset*4,backends:["Rust","JavaScript"],mismatches:0}));
