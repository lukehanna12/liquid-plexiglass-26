import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,mkdirSync,readFileSync,rmSync} from "node:fs";
import {createHash} from "node:crypto";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {nativeFaceMatrix} from "../web/index.mjs";
const base=new URL("../evidence/qualification/",import.meta.url);
const first=new URL("native-uniform-working-space/",base),gray=new URL("native-gray-working-space/",base);
const w=JSON.parse(readFileSync(new URL("witness.json",first))),g=JSON.parse(readFileSync(new URL("witness.json",gray)));
const hash=b=>createHash("sha256").update(b).digest("hex");
assert.equal(process.platform,"darwin");assert.equal(process.arch,"arm64");
assert.equal(execFileSync("sw_vers",["-buildVersion"],{encoding:"utf8"}).trim(),"25F80");
assert.equal(execFileSync("sysctl",["-n","machdep.cpu.brand_string"],{encoding:"utf8"}).trim(),"Apple M2");
const d=mkdtempSync(join(tmpdir(),"lp26-uniform-native-"));
try{
 for(const name of ["home","tmp","cache","clang"])mkdirSync(join(d,name));
 const env={...process.env,HOME:join(d,"home"),TMPDIR:join(d,"tmp"),CLANG_MODULE_CACHE_PATH:join(d,"clang")};
 const build=(src,expected,name)=>{
  assert.equal(hash(readFileSync(src)),expected);
  const exe=join(d,name);
  execFileSync("xcrun",["swiftc","-module-cache-path",join(d,"cache"),"-Xcc","-fmodules-cache-path="+join(d,"clang"),fileURLToPath(src),"-o",exe],{env,timeout:90000});
  return exe;
 };
 const source=build(new URL("GraySourceProbe.swift",gray),g.sourceProbeSHA256,"source");
 const values=new URL("source-values.txt",gray),expected=readFileSync(new URL("source-codes.txt",gray));
 assert.equal(hash(expected),g.sourceCodeSHA256);assert.equal(hash(readFileSync(values)),g.sourceValuesSHA256);
 for(let i=0;i<g.sourceReplicates;i++)assert.deepEqual(execFileSync(source,[fileURLToPath(values)],{env,timeout:20000}),expected);
 const probes={clear:build(new URL("ClearPixelProbe.swift",first),w.probeSHA256["ClearPixelProbe.swift"],"clear"),regular:build(new URL("RegularPixelProbe.swift",first),w.probeSHA256["RegularPixelProbe.swift"],"regular")};
 assert.equal(g.glassProbeSHA256,w.probeSHA256["RegularPixelProbe.swift"]);
 const cases=[...w.runs,...g.runs.map(r=>({...r,style:"regular",source:[r.gray,r.gray,r.gray]}))];
 for(const r of cases){
  const raw=join(d,"frame.bgra"),[width,height]=r.size;
  const records=execFileSync(probes[r.style],[r.scheme,String(height),...r.source.map(String),String(width),raw],{encoding:"utf8",env,timeout:20000}).trim().split("\n").map(JSON.parse);
  assert.equal(records.length,3);const f=records.at(-1).filters[0],a=Math.fround(f.fillRGBA[3]);
  assert.equal(nativeFaceMatrix({white:f.inputFaceColorMatrixWhite,black:f.inputFaceColorMatrixBlack,saturation:f.inputFaceColorMatrixSaturation,premultipliedFill:f.fillRGBA.slice(0,3).map(v=>Math.fround(v*a)).concat(a)}).nativeFaceBinding,r.halfRows);
  const pixels=readFileSync(raw);assert.equal(pixels.length,512*384*4);
  const pix=(x,y)=>{const b=pixels.subarray((y*512+x)*4,(y*512+x)*4+4);return [b[2],b[1],b[0],b[3]];};
  assert.deepEqual(pix(0,192),r.sourceRGBA);assert.deepEqual(pix(256,192),r.centerRGBA);
 }
 console.log(JSON.stringify({target:"25F80/M2",sourceRows:g.sourceRows,sourceReplicates:g.sourceReplicates,glassFrames:cases.length,centerCodeMismatches:0}));
}finally{rmSync(d,{recursive:true,force:true});}
