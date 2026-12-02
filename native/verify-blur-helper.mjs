import assert from "node:assert/strict";
import {execFileSync,spawnSync} from "node:child_process";
import {mkdtempSync,mkdirSync,rmSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {nativeMipCaptureBounds} from "../web/index.mjs";
import {bits,blurHelperCases,blurHelperDimensionFrontier} from "../scripts/blur-helper-cases.mjs";
const capture=(cmd,args)=>execFileSync(cmd,args,{encoding:"utf8",timeout:20000}).trim();
assert.equal(process.platform,"darwin");assert.equal(process.arch,"arm64");
assert.equal(capture("sw_vers",["-buildVersion"]),"25F80");assert.equal(capture("sysctl",["-n","machdep.cpu.brand_string"]),"Apple M2");
const temp=mkdtempSync(join(tmpdir(),"lp26-blur-native-"));
try{
 for(const k of ["home","cache","tmp"])mkdirSync(join(temp,k));
 const env={...process.env,HOME:join(temp,"home"),TMPDIR:join(temp,"tmp"),CLANG_MODULE_CACHE_PATH:join(temp,"cache")};
 const exe=join(temp,"probe");
 execFileSync("xcrun",["clang","-O2","-fno-builtin","-fobjc-arc","-fmodules","-fmodules-cache-path="+join(temp,"cache"),fileURLToPath(new URL("./BlurHelperProbe.m",import.meta.url)),"-framework","Foundation","-framework","QuartzCore","-o",exe],{env,timeout:90000,stdio:"inherit"});
 const frontier=process.argv.includes("--dimension-frontier");
 const cases=frontier?blurHelperDimensionFrontier():blurHelperCases();
 const input=cases.map(([w,h,r,o,...b])=>[w,h,bits(r),bits(o),...b.slice(0,4)].join(" ")).join("\n")+"\n";
 const result=spawnSync(exe,[],{env,input,encoding:"utf8",timeout:60000,maxBuffer:20*1024*1024});
 assert.equal(result.status,0,result.stderr);
 if(frontier){
  const witness=JSON.parse(readFileSync(new URL("../evidence/qualification/native-mip-dimension/witness.json",import.meta.url)));
  const {createHash}=await import("node:crypto");
  assert.equal(cases.length,witness.cases);
  assert.equal(createHash("sha256").update(result.stdout).digest("hex"),witness.stdoutSHA256);
 }
 const lines=result.stdout.trim().split("\n");assert.equal(lines.length,cases.length);
 let wide=0,zero=0,empty=0;
 cases.forEach(([w,h,r,o,x,y,bw,bh],i)=>{
  const m=nativeMipCaptureBounds(w,h,r,o,[x,y,bw,bh]);
  const want=[bits(m.product),bits(m.otherProduct),m.level,m.available,m.alignment,...m.paddedBounds,...m.paddedBounds];
  assert.deepEqual(lines[i].split(" ").map(v=>Number(v)===0?0:Number(v)),want.map(v=>v===0?0:v),"Native helper case "+i);
  wide+=Number(m.available>7);zero+=Number(o===0);empty+=Number(!bw||!bh);
 });
 console.log(JSON.stringify({target:"25F80/M2",cases:cases.length,wide,zero,empty,scope:"direct identity-checked native helper invocation; global gate and public operand producers not exercised"}));
}finally{rmSync(temp,{recursive:true,force:true});}
