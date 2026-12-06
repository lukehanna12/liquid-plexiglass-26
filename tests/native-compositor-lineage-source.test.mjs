import {test} from "node:test";
import assert from "node:assert/strict";
import {sampleFixtures,mipFixtures} from "../scripts/compositor-lineage-source-fixtures.mjs";
import {NativeHalfTexture,NativeHalfMipTexture} from "../web/half-sampler.mjs";
import {nativeCopyBase,nativeHalfDownsample} from "../web/native-diamond.mjs";
import {binary16Bits,decodeBinary16} from "../web/binary16.mjs";
test("captured mip chain exact sampling",()=>{
 let n=0,cs=sampleFixtures();for(const c of cs){const t=new NativeHalfMipTexture(c.levels.map(l=>new NativeHalfTexture(l.width,l.height,l.words)));
 for(const p of c.points)for(let k=0;k<4;k++){assert.equal(t.sampleBits(...p.uv,k),p.want[k],c.name);n++;}}
 assert.equal(cs.length,108);assert.equal(n,41472);
});
test("native copy and diamond on finite captured clamp rectangles",()=>{
 let n=0,cs=mipFixtures();for(const c of cs){
 const got=nativeCopyBase(c.src.map(decodeBinary16),c.w,c.h,{base:[c.x,c.y],limits:[0,0,c.w-1,c.h-1],baseSize:[2*c.dw,2*c.dh],mipSize:[c.dw,c.dh],noBaseMip:c.noBase,unorm:false});
 got.push(nativeHalfDownsample(got.at(-1).values,c.dw,c.dh));
 for(let i=0;i<got.length;i++){assert.deepEqual(Array.from(got[i].values,binary16Bits),c.levels[i].words,c.name+" level "+i);n+=got[i].values.length;}
 }
 assert.equal(cs.length,36);assert.equal(n,142848);
});
