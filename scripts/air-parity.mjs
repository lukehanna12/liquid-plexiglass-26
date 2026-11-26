import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {airLPHBackground,AIR_LPH_EPSILON} from "../web/air-material.mjs";
import {resolveRegularMaterial,resolveClearFace} from "../web/dashboard-glass-material.js";
const cases=[];
for(const scheme of ["dark","light"])for(const rows of [resolveRegularMaterial({width:220,height:95,scheme}).faceRows,resolveClearFace(scheme)])
for(const a of [0,AIR_LPH_EPSILON/2,AIR_LPH_EPSILON,2*AIR_LPH_EPSILON,.01,.5,1])for(const k of [-1,.1,.5,1,2,4])cases.push([[a*k,a*.7,a*.2,a],rows]);
const run=spawnSync("cargo",["run","--quiet","--","--air-face"],{input:cases.map(([src,rows])=>[...src,...rows].join(" ")).join("\n")+"\n",encoding:"utf8"});
assert.equal(run.status,0,run.stderr);const output=run.stdout.trim().split("\n").map(x=>x.split(" ").map(Number));assert.equal(output.length,cases.length);
let max=0;cases.forEach(([src,rows],i)=>{const expected=airLPHBackground(src,rows);expected.forEach((v,j)=>{const e=Math.abs(v-output[i][j]);assert.ok(e<1e-12);max=Math.max(max,e)});});
console.log(JSON.stringify({cases:cases.length,channels:cases.length*4,maxAbsoluteError:max,scope:"continuous AIR operator parity; native half arithmetic not claimed"}));
