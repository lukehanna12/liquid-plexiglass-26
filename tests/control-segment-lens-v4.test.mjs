import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {NativeHalfTexture} from "../web/half-sampler.mjs";
import {binary16Bits} from "../web/binary16.mjs";
import {segmentLensWarpUniformsV1,segmentLensWarpSampleV1} from "../web/segment-lens-v1.mjs";
const dir=new URL("../evidence/qualification/control-segment-lens-v4/",import.meta.url);
const load=async p=>readFile(new URL(p,dir));
test("native lens displacement uniform bytes and two exact CPU replays",async()=>{
 const rows=JSON.parse(await load("uniforms.json"));
 for(const r of rows){
  const u=segmentLensWarpUniformsV1({sourceSize:r.source,validSize:r.valid,amount:r.amount}),b=Buffer.alloc(32);
  [...u.matrix,...u.clamp,...u.offset].forEach((v,i)=>b.writeFloatLE(v,i*4));assert.equal(b.toString("hex"),r.hex);
 }
 const words=async p=>{const b=await load(p);return Uint16Array.from({length:b.length/2},(_,i)=>b.readUInt16LE(i*2));};
 for(const c of JSON.parse(await load("cases.json"))){
  const texture=async d=>new NativeHalfTexture(d.width,d.height,await words(d.file)),source=await texture(c.source),field=await texture(c.field),exp=await words(c.expected);
  const uniforms=segmentLensWarpUniformsV1({sourceSize:[128,64],validSize:[116,56],amount:9});
  for(let y=0;y<56;y++)for(let x=0;x<116;x++){
   const uv=[(x+.5)/128,(y+.5)/64],out=segmentLensWarpSampleV1({source,field,sourceUV:uv,fieldUV:uv,uniforms});
   assert.deepEqual(out.map(binary16Bits),Array.from(exp.slice((y*128+x)*4,(y*128+x+1)*4)),c.enc+":"+x+","+y);
  }
 }
});
