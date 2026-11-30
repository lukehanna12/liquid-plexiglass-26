import assert from "node:assert/strict";
import {execFileSync,spawnSync} from "node:child_process";
import {mkdtempSync,mkdirSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {compositorCases,compositorExpected} from "../scripts/compositor-cases.mjs";
const capture=(cmd,args)=>execFileSync(cmd,args,{encoding:"utf8",timeout:20000}).trim();
assert.equal(process.platform,"darwin");assert.equal(process.arch,"arm64");
assert.equal(capture("sw_vers",["-buildVersion"]),"25F80");assert.equal(capture("sysctl",["-n","machdep.cpu.brand_string"]),"Apple M2");
const temp=mkdtempSync(join(tmpdir(),"lp26-compositor-native-"));
try{
 for(const k of ["home","cache","tmp"])mkdirSync(join(temp,k));
 const env={...process.env,HOME:join(temp,"home"),TMPDIR:join(temp,"tmp"),CLANG_MODULE_CACHE_PATH:join(temp,"cache")};
 const exe=join(temp,"probe");
 execFileSync("xcrun",["swiftc","-module-cache-path",join(temp,"cache"),"-Xcc","-fmodules-cache-path="+join(temp,"cache"),fileURLToPath(new URL("./CompositorProbe.swift",import.meta.url)),"-o",exe],{env,timeout:90000,stdio:"inherit"});
 const rows=compositorCases(),input=Buffer.alloc(rows.length*30);
 rows.forEach((v,i)=>v.forEach((w,j)=>input.writeUInt16LE(w,i*30+j*2)));
 const r=spawnSync(exe,[],{env,input,timeout:60000,maxBuffer:2*1024*1024});
 assert.equal(r.status,0,r.stderr?.toString());assert.equal(r.stdout.length,rows.length*16);
 let exact=[0,0],diff=[0,0],zeroSign=[0,0],samples=[];
 rows.forEach((v,i)=>{
  const got=Array.from({length:8},(_,j)=>r.stdout.readUInt16LE(i*16+j*2)),want=compositorExpected(v),mode=v[0];
  if(got.every((x,j)=>x===want[j]))exact[mode]++;
  else {diff[mode]++;if(got.every((x,j)=>x===want[j]||((x&0x7fff)===0&&(want[j]&0x7fff)===0)))zeroSign[mode]++;else if(samples.length<8)samples.push({i,mode,got,want,v});}
 });
 console.log(JSON.stringify({target:"25F80/M2",cases:rows.length,exact,diff,zeroSign,samples,scope:"owned precise Metal compute kernel, explicit mask; not native raster or live compositor"}));
 assert.deepEqual(diff,[0,0]);
}finally{rmSync(temp,{recursive:true,force:true});}
