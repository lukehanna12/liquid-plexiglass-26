import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {nativeBlurContext} from "../web/public-scalars.mjs";
const cases=[];for(const style of [0,1])for(const dims of [[40,90],[112,85],[320,240]])for(const helper of [[1,1],[4,8],[128,256]])for(const other of [1,4,12])for(const t of [.5,1,2])for(const gate of [0,1,2,255])cases.push([style,...dims,...helper,other,t,gate]);
const run=spawnSync("cargo",["run","--quiet","--","--mip"],{input:cases.map(v=>v.join(" ")).join("\n")+"\n",encoding:"utf8"});assert.equal(run.status,0,run.stderr);const lines=run.stdout.trim().split("\n");assert.equal(lines.length,cases.length);
const bits=v=>new Uint32Array(Float32Array.of(v).buffer)[0];
cases.forEach(([s,w,h,helperWidth,helperHeight,otherRadius,transformScale,globalMipGate],i)=>{const m=nativeBlurContext(s===0?"regular":"clear",w,h,{helperWidth,helperHeight,otherRadius,transformScale,globalMipGate});assert.deepEqual(lines[i].split(" ").map(Number),[m.available,m.maximum,m.level,bits(m.product),bits(m.otherProduct),m.selectedSurfaceScale,bits(m.blurWord)]);});console.log(JSON.stringify({cases:cases.length,scope:"explicit helper context parity, not universal public producer"}));
