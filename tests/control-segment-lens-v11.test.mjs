import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {NativeHalfTexture} from "../web/half-sampler.mjs";
import {binary16Bits,decodeBinary16} from "../web/binary16.mjs";
import {segmentLensWarpSampleV1} from "../web/index.mjs";
const root=new URL("../evidence/qualification/control-segment-lens-v11/",import.meta.url);
const read=n=>readFileSync(new URL(n,root));
const half=x=>decodeBinary16(binary16Bits(x));
test("positive and negative lens warp consumers match native raster coordinates",()=>{
 let n=0,excluded=0;
 for(const c of JSON.parse(read("cases.json"))){
  const tex=d=>new NativeHalfTexture(d.width,d.height,Uint16Array.from({length:d.width*d.height*4},(_,i)=>readTex.get(d.file).readUInt16LE(2*i)));
  const readTex=new Map([c.source,c.field].map(d=>[d.file,read(d.file)]));
  const source=tex(c.source),field=tex(c.field),b=Buffer.from(c["fragment/1"],"base64"),u=Array.from({length:8},(_,i)=>b.readFloatLE(i*4)),uniforms={matrix:u.slice(0,4),clamp:u.slice(4,6),offset:u.slice(6)};
  const rows=read(c.records);assert.equal(rows.length,c.activeSamples*24);
  for(let i=0;i<rows.length;i+=24){
   const v=Array.from({length:4},(_,k)=>rows.readFloatLE(i+4*k)),expected=Array.from({length:4},(_,k)=>rows.readUInt16LE(i+16+2*k));
   const actual=segmentLensWarpSampleV1({source,field,sourceUV:v.slice(0,2),fieldUV:v.slice(2),uniforms}).map(binary16Bits);
   assert.deepEqual(actual,expected,c.name+" "+i/24);n+=4;
  }
  excluded+=c.source.excludedNonfiniteWords+c.field.excludedNonfiniteWords;
 }
 assert.equal(n,290536);assert.equal(excluded,6144);
});
test("fixed function source-over adverse witnesses remain explicit",()=>{
 const a=JSON.parse(read("blend-adverse.json"));assert.equal(a.length,5);
 for(const [name,x,y,k,src,alpha,dst,got,expected] of a){
  assert.equal(binary16Bits(decodeBinary16(src)+half(1-decodeBinary16(alpha))*decodeBinary16(dst)),got);
  assert.notEqual(got,expected,name+" "+x+","+y+" "+k);
 }
 const cases=JSON.parse(read("cases.json"));
 assert.equal(cases.reduce((s,c)=>s+c.scissorWords,0),365352);
 assert.equal(cases.reduce((s,c)=>s+c.blendMatch,0),365347);
});
