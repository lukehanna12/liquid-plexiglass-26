import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {nativeMipCaptureBounds,nativeMipSurfaceFlags} from "../web/index.mjs";
import {bits,blurHelperCases,blurHelperDimensionFrontier} from "./blur-helper-cases.mjs";
export function output(row){
 const [w,h,r,o,x,y,bw,bh,gate]=row,m=nativeMipCaptureBounds(w,h,r,o,[x,y,bw,bh]);
 return [bits(m.product),bits(m.otherProduct),m.level,m.available,m.alignment,m.logLevel,...m.paddedBounds,nativeMipSurfaceFlags(m.level,gate)].join(" ");
}
const cases=process.argv.includes("--dimension-frontier")?blurHelperDimensionFrontier():blurHelperCases(),want=cases.map(output);
const result=spawnSync("cargo",["run","--quiet","--","--blur-helper"],{input:cases.map(r=>r.join(" ")).join("\n")+"\n",encoding:"utf8",maxBuffer:20*1024*1024});
assert.equal(result.status,0,result.stderr);assert.deepEqual(result.stdout.trim().split("\n"),want);
console.log(JSON.stringify({cases:cases.length,scope:"independent explicit helper scalar, bounds and gate parity"}));
