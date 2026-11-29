import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {nativeHalfBlendBits,nativeHalfTrilinearBits,nativeHalfAxis} from "../web/half-sampler.mjs";
import {halfCases,mipCases} from "./half-sampler-cases.mjs";
const rows=halfCases(),input=rows.map(r=>[0,...r.taps,r.kx,r.ky].join(" ")),want=rows.map(r=>String(nativeHalfBlendBits(r.taps,r.kx,r.ky)));
for(const n of [1,4,9,17,63,4096])for(let k=0;k<768;k++){
 const u=Math.fround((k+.5)/256/n+.5/n);input.push([1,u,n].join(" "));want.push(nativeHalfAxis(u,n).join(" "));
}
for(const r of mipCases()){input.push([2,...r.taps,...r.tapsB,r.kx,r.ky,r.bx,r.by,r.r].join(" "));want.push(String(nativeHalfTrilinearBits(r.taps,r.tapsB,r.kx,r.ky,r.bx,r.by,r.r)));}
const r=spawnSync("cargo",["run","--quiet","--","--half-sampler"],{input:input.join("\n")+"\n",encoding:"utf8",maxBuffer:4*1024*1024});
assert.equal(r.status,0,r.stderr);assert.deepEqual(r.stdout.trim().split("\n"),want);
console.log(JSON.stringify({cases:want.length,scope:"independent finite half sampler integer arithmetic and coordinate parity"}));
