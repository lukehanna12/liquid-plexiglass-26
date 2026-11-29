import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,mkdirSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {nativeHalfAxis,NativeHalfTexture,NativeHalfMipTexture} from "../web/half-sampler.mjs";
const command=(cmd,args)=>execFileSync(cmd,args,{encoding:"utf8",timeout:20000}).trim();
assert.equal(process.platform,"darwin");assert.equal(process.arch,"arm64");
assert.equal(command("sw_vers",["-buildVersion"]),"25F80");
assert.equal(command("sysctl",["-n","machdep.cpu.brand_string"]),"Apple M2");
const temp=mkdtempSync(join(tmpdir(),"lp26-half-native-"));
try{
 for(const k of ["home","cache","tmp"])mkdirSync(join(temp,k));
 const env={...process.env,HOME:join(temp,"home"),TMPDIR:join(temp,"tmp"),XDG_CACHE_HOME:join(temp,"cache")};
 const executable=join(temp,"probe");
 execFileSync("xcrun",["swiftc","-module-cache-path",join(temp,"cache"),fileURLToPath(new URL("./HalfSamplerProbe.swift",import.meta.url)),"-o",executable],{env,timeout:120000,stdio:"inherit"});
 const run=mode=>execFileSync(executable,[temp,mode],{env,timeout:60000,stdio:"inherit"});
 run("linear");run("axis");run("mip");run("mip-heldout");
 const read=n=>readFileSync(join(temp,n));
 const points=read("linear-points.bin");let samples=0,axisCases=0;
 for(let k=0;k<12;k++){
  const source=read("linear-source-"+k+".bin"),out=read("linear-result-"+k+".bin");
  assert.equal(source.length,128);assert.equal(out.length,4096*16);
  const tex=new NativeHalfTexture(4,4,Array.from({length:64},(_,i)=>source.readUInt16LE(i*2)));
  for(let i=0;i<4096;i++)for(let c=0;c<4;c++){
   const actual=out.readFloatLE(i*16+c*4),pred=tex.sample(points.readFloatLE(i*16),points.readFloatLE(i*16+4),c);
   assert.ok(pred===actual,"Native sampler mismatch "+[k,i,c,pred,actual].join("/"));samples++;
  }
 }
 for(const n of [4,9,17,63]){
  const xy=read("axis-"+n+"-points.bin"),out=read("axis-"+n+"-results.bin");
  assert.equal(xy.length,2304*16);assert.equal(out.length,xy.length);
  for(let i=0;i<2304;i++){
   const [a,,k]=nativeHalfAxis(xy.readFloatLE(i*16),n),pred=(a%2?256-k:k)/256;
   assert.equal(pred,out.readFloatLE(i*16));axisCases++;
  }
 }
 let mipCases=0,heldoutMipCases=0;
 for(const [mode,sizes] of [["mip",Array.from({length:4},()=>[4,4])],["mip-heldout",[[9,7],[17,11],[63,31],[1,9],[11,1],[16,8]]]]){
  const xy=read(mode+"-points.bin");
  for(let k=0;k<sizes.length;k++){
   const source=read(mode+"-source-"+k+".bin"),out=read(mode+"-result-"+k+".bin"),[w,h]=sizes[k],levels=[];
   let offset=0;
   for(let l=0;l<=Math.floor(Math.log2(Math.max(w,h)));l++){
    const width=Math.max(1,w>>l),height=Math.max(1,h>>l),length=width*height*4;
    levels.push(new NativeHalfTexture(width,height,Array.from({length},(_,i)=>source.readUInt16LE(offset+2*i))));
    offset+=length*2;
   }
   assert.equal(offset,source.length);
   const texture=new NativeHalfMipTexture(levels);
   for(let i=0;i<4096;i++)for(let c=0;c<4;c++){
    const actual=out.readFloatLE(i*16+c*4),pred=texture.sample(xy.readFloatLE(i*16),xy.readFloatLE(i*16+4),xy.readFloatLE(i*16+8),c);
    assert.ok(pred===actual,"Native mip mismatch "+[mode,k,i,c,pred,actual].join("/"));
    if(mode==="mip")mipCases++;else heldoutMipCases++;
   }
  }
 }
 console.log(JSON.stringify({target:"25F80/M2",samples,axisCases,mipCases,heldoutMipCases,scope:"standalone native half texture interpolation and coordinate rounding"}));
 if(process.argv.includes("--capture-mip")){
  // Research capture is stored only when requested and only in the caller's selected directory.
  const dest=process.argv[process.argv.indexOf("--capture-mip")+1];
  if(!dest)throw Error("Output directory required");
  mkdirSync(dest,{recursive:true});
  const {copyFileSync}=await import("node:fs");
  for(const name of ["mip-points.bin",...Array.from({length:4},(_,i)=>["mip-source-"+i+".bin","mip-result-"+i+".bin"]).flat()])copyFileSync(join(temp,name),join(dest,name));
 }
}finally{rmSync(temp,{recursive:true,force:true});}
