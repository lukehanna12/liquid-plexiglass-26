import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,mkdirSync,readFileSync,rmSync} from "node:fs";
import {createHash} from "node:crypto";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {nativeFaceMatrix} from "../web/index.mjs";
const root=new URL("../",import.meta.url),w=JSON.parse(readFileSync(new URL("evidence/qualification/native-colored-material/witness.json",root)));
assert.equal(process.platform,"darwin");assert.equal(process.arch,"arm64");
assert.equal(execFileSync("sw_vers",["-buildVersion"],{encoding:"utf8"}).trim(),"25F80");
assert.equal(execFileSync("sysctl",["-n","machdep.cpu.brand_string"],{encoding:"utf8"}).trim(),"Apple M2");
assert.equal(createHash("sha256").update(readFileSync(new URL(w.probe,root))).digest("hex"),w.probeSHA256);
const d=mkdtempSync(join(tmpdir(),"lp26-colored-native-"));
try{
 for(const name of ["home","tmp","cache","clang"])mkdirSync(join(d,name));
 const env={...process.env,HOME:join(d,"home"),TMPDIR:join(d,"tmp"),CLANG_MODULE_CACHE_PATH:join(d,"clang")};
 const exe=join(d,"probe");
 execFileSync("xcrun",["swiftc","-module-cache-path",join(d,"cache"),"-Xcc","-fmodules-cache-path="+join(d,"clang"),fileURLToPath(new URL(w.probe,root)),"-o",exe],{env,timeout:90000});
 for(const r of w.runs){
  const o=r.observations.at(-1);
  const rows=execFileSync(exe,[o.scheme,"64",String(o.gray),String(o.green),String(o.blue),"320"],{encoding:"utf8",env,timeout:20000}).trim().split("\n").map(JSON.parse);
  assert.equal(rows.length,3);const f=rows.at(-1).filters[0],a=Math.fround(f.fillRGBA[3]);
  assert.equal(nativeFaceMatrix({white:f.inputFaceColorMatrixWhite,black:f.inputFaceColorMatrixBlack,saturation:f.inputFaceColorMatrixSaturation,premultipliedFill:f.fillRGBA.slice(0,3).map(v=>Math.fround(v*a)).concat(a)}).nativeFaceBinding,r.halfRows);
 }
 console.log(JSON.stringify({target:w.target,runs:w.runs.length,mismatches:0}));
}finally{rmSync(d,{recursive:true,force:true});}
