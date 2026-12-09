import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeReferenceWhiteToneMap,encodeFixedAttachment,OUTPUT_FORMATS} from "../web/index.mjs";
const root=new URL("../evidence/qualification/",import.meta.url);
const fixture=readFileSync(new URL("native-display-present-v1/fixture.bin",root));
const tone=readFileSync(new URL("native-display-edr-v1/consumer.bin",root));
test("owned drawable successor: independently compose retained resolved tone state and all five actual drawable formats",()=>{
 assert.equal(fixture.length,98304);assert.equal(tone.length,768*92);
 const v=new DataView(tone.buffer,tone.byteOffset,tone.byteLength);let words=0,toneWords=0;
 for(let seed=0;seed<2;seed++)for(let phase=0;phase<2;phase++){
  const start=(seed*2+phase)*24576,original=fixture.subarray(start,start+8192);
  const src=Uint8Array.from(original),s=new DataView(src.buffer);
  for(let k=12;k<16;k++){
   const offset=((seed*383+phase*71+k*13)%768)*92;
   const a=Array.from({length:20},(_,j)=>v.getFloat32(offset+j*4,true));
   const rgb=nativeReferenceWhiteToneMap(a.slice(0,3),a.slice(3));
   for(let y=0;y<4;y++)for(let x=k*4;x<k*4+4;x++){
    const p=(y*64+x)*16;rgb.forEach((c,j)=>s.setFloat32(p+j*4,c,true));s.setFloat32(p+12,1,true);
   }
   toneWords+=3;
  }
  assert.deepEqual(Buffer.from(src),original);
  let p=start+8192;
  for(const fmt of OUTPUT_FORMATS){
   const out=encodeFixedAttachment(src,"rgba32Float",fmt);
   assert.deepEqual(Buffer.from(out),fixture.subarray(p,p+out.length),fmt+" "+seed+"/"+phase);
   p+=out.length;words+=2048;
  }
  assert.equal(p,start+24576);
 }
 assert.equal(toneWords,48);assert.equal(words,40960);
});
