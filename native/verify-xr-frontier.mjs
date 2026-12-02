import assert from "node:assert/strict";
import {execFileSync,spawnSync} from "node:child_process";
import {mkdtempSync,mkdirSync,readFileSync,rmSync} from "node:fs";
import {createHash} from "node:crypto";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {xrFrontierCases} from "../scripts/xr-frontier-cases.mjs";
const call=(cmd,args)=>execFileSync(cmd,args,{encoding:"utf8",timeout:20000}).trim();
assert.equal(process.platform,"darwin");assert.equal(process.arch,"arm64");
assert.equal(call("sw_vers",["-buildVersion"]),"25F80");assert.equal(call("sysctl",["-n","machdep.cpu.brand_string"]),"Apple M2");
const root=new URL("../evidence/qualification/native-xr-frontier/",import.meta.url);
const witness=JSON.parse(readFileSync(new URL("witness.json",root)));
const {rows,grayscale}=xrFrontierCases();
assert.equal(rows.length,witness.rows);assert.equal(grayscale,witness.grayscale);
const input=rows.map(r=>r.join(" ")).join("\n")+"\n";
const hash=b=>createHash("sha256").update(b).digest("hex");
const temp=mkdtempSync(join(tmpdir(),"lp26-xr-frontier-"));
try{
 for(const k of ["home","cache","tmp"])mkdirSync(join(temp,k));
 const env={...process.env,HOME:join(temp,"home"),TMPDIR:join(temp,"tmp"),CLANG_MODULE_CACHE_PATH:join(temp,"cache")};
 const exe=join(temp,"probe");
 execFileSync("xcrun",["swiftc","-module-cache-path",join(temp,"cache"),fileURLToPath(new URL("./OutputEncodingProbe.swift",import.meta.url)),"-o",exe],{env,timeout:90000,stdio:"inherit"});
 for(const [format,record] of Object.entries(witness.formats)){
  const args=["--word-frontier",...(format==="bgra10XR"?["--linear"]:[])];
  for(let repeat=0;repeat<witness.replicates;repeat++){
   const r=spawnSync(exe,args,{input,encoding:"utf8",env,timeout:90000,maxBuffer:40*1024*1024});
   assert.equal(r.status,0,r.stderr);assert.equal(hash(r.stdout),record.stdoutSHA256);
   const lines=r.stdout.trim().split("\n"),codes=Buffer.alloc(rows.length*8);
   assert.equal(lines.length,rows.length);
   lines.forEach((line,i)=>{const [, ...words]=line.split(" "),v=words.map(Number);assert.deepEqual(v.slice(0,4),rows[i]);v.slice(4).forEach((c,j)=>codes.writeUInt16LE(c,i*8+j*2));});
   assert.equal(hash(codes),record.codeSHA256);
  }
  console.log(JSON.stringify({format,rows:rows.length,replicates:witness.replicates,mismatches:0,target:"25F80/M2"}));
 }
}finally{rmSync(temp,{recursive:true,force:true});}
