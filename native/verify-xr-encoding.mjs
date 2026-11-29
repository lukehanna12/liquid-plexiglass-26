import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,mkdirSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {encodeFixedOutput,encodeSRGB} from "../web/output-color.mjs";

const capture=(cmd,args)=>execFileSync(cmd,args,{encoding:"utf8",timeout:20000}).trim();
assert.equal(process.platform,"darwin");assert.equal(process.arch,"arm64");
assert.equal(capture("sw_vers",["-buildVersion"]),"25F80");
assert.equal(capture("sysctl",["-n","machdep.cpu.brand_string"]),"Apple M2");
const temp=mkdtempSync(join(tmpdir(),"lp26-xr-"));
let raw;
try{
 for(const k of ["home","cache","tmp"])mkdirSync(join(temp,k));
 raw=execFileSync("xcrun",["swift","-module-cache-path",join(temp,"cache"),fileURLToPath(new URL("./OutputEncodingProbe.swift",import.meta.url))],{
  encoding:"utf8",timeout:120000,maxBuffer:4*1024*1024,env:{...process.env,HOME:join(temp,"home"),TMPDIR:join(temp,"tmp")}
 });
}finally{rmSync(temp,{recursive:true,force:true});}
const even=x=>{const i=Math.floor(x),f=x-i;return i+(f>.5||(f===.5&&i%2!==0)?1:0);};
const code=x=>Math.max(0,Math.min(1023,even(384+510*x)));
const groups={};
for(const line of raw.trim().split("\n")){
 const [group,...tokens]=line.split(" ");const nums=tokens.map(Number);
 assert.equal(nums.length,8);assert.ok(nums.every(Number.isSafeInteger));
 const b=Buffer.alloc(16);nums.slice(0,4).forEach((v,i)=>b.writeUInt32LE(v,i*4));
 const rgba=Array.from({length:4},(_,i)=>b.readFloatLE(i*4)),want=nums.slice(4);
 const old=[rgba[2],rgba[1],rgba[0],rgba[3]].map((x,i)=>code(i===3||group==="alphaLinear"?x:encodeSRGB(x)));
 const out=Buffer.from(encodeFixedOutput(rgba,group==="alphaLinear"?"bgra10XR":"bgra10XR_sRGB"));
 const got=Array.from({length:4},(_,i)=>out.readUInt16LE(i*2)>>6);
 const g=groups[group]??={rows:0,baselineRgbMismatch:0,rgbMismatch:0,nearBlackRgbMismatch:0,baselineAlphaMismatch:0,alphaMismatch:0,maxCodeError:0,residualExamples:[]};
 const idx=g.rows++,rgb=got.slice(0,3).some((x,i)=>x!==want[i]);
 g.baselineRgbMismatch+=Number(old.slice(0,3).some((x,i)=>x!==want[i]));
 g.rgbMismatch+=Number(rgb);g.nearBlackRgbMismatch+=Number(group==="heldout"&&idx<2052&&rgb);
 g.baselineAlphaMismatch+=Number(old[3]!==want[3]);g.alphaMismatch+=Number(got[3]!==want[3]);
 g.maxCodeError=Math.max(g.maxCodeError,...got.map((x,i)=>Math.abs(x-want[i])));
 if((rgb||got[3]!==want[3])&&g.residualExamples.length<12)g.residualExamples.push({rgba,native:want,candidate:got});
}
assert.deepEqual(Object.keys(groups).sort(),["alpha","alphaExtended","alphaLinear","grid","heldout"]);
assert.equal(groups.grid.rows,2052);assert.equal(groups.heldout.rows,4100);assert.equal(groups.alpha.rows,2048);
assert.equal(groups.grid.rgbMismatch,5);assert.equal(groups.grid.baselineRgbMismatch,190);
assert.equal(groups.heldout.rgbMismatch,5);assert.equal(groups.heldout.nearBlackRgbMismatch,0);
assert.equal(groups.alpha.alphaMismatch,0);
for(const name of ["alphaExtended","alphaLinear"]){assert.equal(groups[name].rows,4096);assert.equal(groups[name].alphaMismatch,0);assert.equal(groups[name].rgbMismatch,0);}
assert.ok(Object.values(groups).every(g=>g.maxCodeError<=1));
console.log(JSON.stringify({target:"25F80 / M2",scope:"standalone offscreen Metal XR sRGB target, not native Glass compositor",groups},null,2));
