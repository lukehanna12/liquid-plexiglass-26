import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {nativePublicBlitHalfDownsample,AirMipSource} from "../web/index.mjs";
import {binary16Bits,decodeBinary16} from "../web/binary16.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const evidence=JSON.parse(read("evidence/oracle/model/primary_evidence/target_gpu/public_blit_mipmap_finite.json"));
test("all public Metal blit source mip levels match original native witness",()=>{
 let count=0;const lines=[];
 for(const c of evidence.cases){
  let w=c.width,h=c.height,words=Uint16Array.from({length:w*h*4},(_,i)=>{
   const x=(i>>2)%w,y=Math.floor((i>>2)/w),b=Number(x===w-1&&y===h-1);
   return binary16Bits((c.variant?[(x-2*y)/32,-b,((7*x*x+5*y*y+3*x*y)%63-31)/32,-.375]:[(x+2*y)/32,b,((x*x+3*y*y+2*x*y)%31)/32,.375])[i%4]);
  });
  const raw=Buffer.alloc(words.length*2);words.forEach((v,i)=>raw.writeUInt16LE(v,i*2));
  assert.equal(createHash("sha256").update(raw).digest("hex"),c.input_sha256);
  lines.push([w,h,raw.toString("hex"),...c.levels].join(" "));
  for(const l of c.levels){
   const out=nativePublicBlitHalfDownsample(words,w,h),expected=Buffer.from(l,"hex");
   assert.equal(out.words.length*2,expected.length);
   for(let j=0;j<out.words.length;j++){
    assert.ok(decodeBinary16(out.words[j])===decodeBinary16(expected.readUInt16LE(j*2)),[c.width,c.height,j]);
    count++;
   }
   ({width:w,height:h,words}=out);
  }
 }
 assert.equal(count,252);
 assert.equal(lines.join("\n")+"\n",read("evidence/public-blit-half-fixtures.txt"));
});
test("explicit generated source is usable without output density or private diamond inference",()=>{
 const words=Uint16Array.from([0,0,0,0x3c00,0x3c00,0x3c00,0x3c00,0x3c00]);
 const level=nativePublicBlitHalfDownsample(words,2,1);
 assert.deepEqual([...level.words],[0x3800,0x3800,0x3800,0x3c00]);
 const source=AirMipSource.fromHalfWords([{width:2,height:1,words},level]);
 assert.deepEqual(source.sample([.5,.5],1),[.5,.5,.5,1]);
 assert.throws(()=>nativePublicBlitHalfDownsample([0,0,0,0],1,1));
 assert.throws(()=>nativePublicBlitHalfDownsample([0x7c00,0,0,0,0,0,0,0],2,1));
});
