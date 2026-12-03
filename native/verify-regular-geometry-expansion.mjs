// Fresh-process reproducer for the owned 25F80/M2 static Regular grids.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {createHash} from "node:crypto";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
const root=new URL("../evidence/qualification/native-regular-geometry-expansion/",import.meta.url);
const read=p=>readFileSync(new URL(p,root)),w=JSON.parse(read("witness.json"));
const hash=b=>createHash("sha256").update(b).digest("hex");
assert.equal(process.platform,"darwin");assert.equal(process.arch,"arm64");
assert.equal(execFileSync("sw_vers",["-buildVersion"],{encoding:"utf8"}).trim(),"25F80");
assert.equal(execFileSync("sysctl",["-n","machdep.cpu.brand_string"],{encoding:"utf8"}).trim(),"Apple M2");
const d=mkdtempSync(join(tmpdir(),"lp26-regular-geometry-"));
try{
 for(const n of ["home","tmp","cache","clang"])mkdirSync(join(d,n));
 const env={...process.env,HOME:join(d,"home"),TMPDIR:join(d,"tmp"),CLANG_MODULE_CACHE_PATH:join(d,"clang")};
 const build=(src,name)=>{const exe=join(d,name);execFileSync("xcrun",["swiftc","-module-cache-path",join(d,"cache"),"-Xcc","-fmodules-cache-path="+join(d,"clang"),fileURLToPath(new URL(src,root)),"-o",exe],{env,timeout:90000});return exe;};
 assert.equal(hash(read("../native-clear-half-face/GridProbe.swift")),w.probeSHA256);
 const exe=build("../native-clear-half-face/GridProbe.swift","grid");
 let lanes=0;
 for(const run of w.runs){
  const config=join(d,"case.json"),frame=join(d,"frame.bgra");writeFileSync(config,JSON.stringify(run.config));
  const result=JSON.parse(execFileSync(exe,[config,frame],{env,encoding:"utf8",timeout:30000}));
  assert.deepEqual(result.rows,run.record.rows);assert.deepEqual(result.filters,run.record.filters);
  lanes+=result.rows.length*3;
 }
 assert.equal(lanes,432);
 console.log(JSON.stringify({target:w.target,nativeCenterLanes:lanes,codeMismatches:0}));
}finally{rmSync(d,{recursive:true,force:true});}
