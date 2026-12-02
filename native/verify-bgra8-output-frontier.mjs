import assert from "node:assert/strict";
import {execFileSync,spawnSync} from "node:child_process";
import {mkdtempSync,mkdirSync,readFileSync,rmSync} from "node:fs";
import {createHash} from "node:crypto";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {bgra8OutputFrontierCases} from "../scripts/bgra8-output-frontier-cases.mjs";
const call=(cmd,args)=>execFileSync(cmd,args,{encoding:"utf8",timeout:20000}).trim();
assert.equal(process.platform,"darwin");assert.equal(process.arch,"arm64");
assert.equal(call("sw_vers",["-buildVersion"]),"25F80");assert.equal(call("sysctl",["-n","machdep.cpu.brand_string"]),"Apple M2");
const root=new URL("../evidence/qualification/native-bgra8-output-frontier/",import.meta.url);
const witness=JSON.parse(readFileSync(new URL("witness.json",root)));
const {rows,grayscale}=bgra8OutputFrontierCases(witness.thresholds);
assert.equal(rows.length,witness.rows);assert.equal(grayscale,witness.grayscale);
const input=rows.map(r=>r.join(" ")).join("\n")+"\n";
const hash=b=>createHash("sha256").update(b).digest("hex");
const temp=mkdtempSync(join(tmpdir(),"lp26-bgra8-output-frontier-"));
try{
 for(const k of ["home","cache","tmp"])mkdirSync(join(temp,k));
 const env={...process.env,HOME:join(temp,"home"),TMPDIR:join(temp,"tmp"),CLANG_MODULE_CACHE_PATH:join(temp,"cache")};
 const exe=join(temp,"probe");
 execFileSync("xcrun",["swiftc","-module-cache-path",join(temp,"cache"),fileURLToPath(new URL("./BGRA8OutputProbe.swift",import.meta.url)),"-o",exe],{env,timeout:90000,stdio:"inherit"});
 for(let repeat=0;repeat<witness.replicates;repeat++){
  const r=spawnSync(exe,["--thresholds"],{encoding:"utf8",env,timeout:90000,maxBuffer:1024*1024});
  assert.equal(r.status,0,r.stderr);assert.equal(hash(r.stdout),witness.thresholdSHA256);
  const lines=r.stdout.trim().split("\n").map(l=>l.split(" ").slice(1).map(Number));
  assert.equal(lines.length,510);
  for(let i=0;i<255;i++){
   const t=witness.thresholds[i],lo=lines[2*i],hi=lines[2*i+1];
   assert.deepEqual(lo,[t-1,t-1,t-1,0x3f800000,i,i,i,255]);
   assert.deepEqual(hi,[t,t,t,0x3f800000,i+1,i+1,i+1,255]);
  }
 }
 for(const [format,record] of [["bgra8Unorm_sRGB",witness]]){
  const args=["--word-frontier"];
  for(let repeat=0;repeat<witness.replicates;repeat++){
   const r=spawnSync(exe,args,{input,encoding:"utf8",env,timeout:90000,maxBuffer:40*1024*1024});
   assert.equal(r.status,0,r.stderr);assert.equal(hash(r.stdout),record.stdoutSHA256);
   const lines=r.stdout.trim().split("\n"),codes=Buffer.alloc(rows.length*4);
   assert.equal(lines.length,rows.length);
   lines.forEach((line,i)=>{const [, ...words]=line.split(" "),v=words.map(Number);assert.deepEqual(v.slice(0,4),rows[i]);v.slice(4).forEach((c,j)=>codes.writeUInt8(c,i*4+j));});
   assert.equal(hash(codes),record.codeSHA256);
  }
  console.log(JSON.stringify({format,rows:rows.length,replicates:witness.replicates,mismatches:0,target:"25F80/M2"}));
 }
}finally{rmSync(temp,{recursive:true,force:true});}
