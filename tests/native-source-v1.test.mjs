import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {AirMipSource,nativePublicBlitHalfDownsample,nativePublicBlitBGRA8Downsample,nativePublicBlitBGRA8SRGBDownsample,nativePublicBlitXRDownsample,NativeEncodedMipTexture} from "../web/index.mjs";
import {NativeHalfMipTexture,NativeHalfTexture} from "../web/half-sampler.mjs";
import {decodeBinary16,binary16Bits} from "../web/binary16.mjs";
const data=readFileSync(new URL("../evidence/qualification/native-source-v1/vectors.txt",import.meta.url),"utf8").trim().split("\n");
const bytes=s=>Buffer.from(s,"hex");
const words=b=>Uint16Array.from({length:b.length/2},(_,i)=>b.readUInt16LE(2*i));
test("actual owned native single-level mip words and direct native Float32 sampling",()=>{
 let b=0,s=0,halfZeroResiduals=0;
 for(const row of data){
  const [kind,split,format,width,height,...v]=row.split(" "),w=+width,h=+height,half=format==="115";
  if(kind==="B"){
   const source=bytes(v[0]),expected=bytes(v[1]);
   const result=half?nativePublicBlitHalfDownsample(words(source),w,h):nativePublicBlitBGRA8Downsample(source,w,h);
   assert.equal(result.width,Math.max(1,w>>1));assert.equal(result.height,Math.max(1,h>>1));
   const actual=half?result.words:result.values;
   assert.equal(actual.length,expected.length/(half?2:1));
   for(let i=0;i<actual.length;i++)assert.equal(actual[i],half?expected.readUInt16LE(2*i):expected[i],[split,format,w,h,i]);
   b+=actual.length;
  }else{
   const count=+v[0],ls=v.slice(1,1+count).map((raw,i)=>({width:Math.max(1,w>>i),height:Math.max(1,h>>i),values:bytes(raw)}));
   const source=half?new NativeHalfMipTexture(ls.map(l=>new NativeHalfTexture(l.width,l.height,words(l.values)))):AirMipSource.fromBGRA8Bytes(ls);
   const p=bytes(v[1+count]),out=bytes(v[2+count]);
   for(let j=0;j<p.length/16;j++){
    const u=p.readFloatLE(j*16),v=p.readFloatLE(j*16+4),z=p.readFloatLE(j*16+8);
    const vals=half?[0,1,2,3].map(c=>source.sample(u,v,z,c)):source.sampleBGRA8Float32([u,v],z);
    const narrow=half?vals:source.sample([u,v],z);
    for(let c=0;c<4;c++){
     const expected=out.readFloatLE(j*16+c*4);
     assert.ok(vals[c]===expected,[split,format,w,h,j,c,vals[c],expected]);
     if(!Object.is(vals[c],expected))halfZeroResiduals++;
     assert.ok(narrow[c]===decodeBinary16(binary16Bits(expected)),[split,format,w,h,j,c]);
     s++;
    }
   }
  }
 }
 assert.equal(b,63408);assert.equal(s,122880);assert.equal(halfZeroResiduals,0);
 console.log(JSON.stringify({nativeSingleStageChannels:b,nativeExplicitLodChannels:s,halfZeroResiduals}));
});
test("float return is explicit and does not alter the optical half path",()=>{
 const level={width:2,height:1,values:[62,63,64,255,75,76,77,255]};
 const source=AirMipSource.fromBGRA8Bytes([level]);
 const fp=source.sampleBGRA8Float32([.5,.5],0),hp=source.sample([.5,.5],0);
 assert.notDeepEqual(fp,hp);assert.deepEqual(hp,fp.map(x=>decodeBinary16(binary16Bits(x))));
 assert.deepEqual(nativePublicBlitBGRA8Downsample(Uint8Array.from(level.values),2,1).values,new Uint8Array([69,70,71,255]));
 assert.throws(()=>source.sampleBGRA8Float32([NaN,0],0));
 const continuous=new AirMipSource([{width:1,height:1,values:[0,0,0,1]}]);
 assert.throws(()=>continuous.sampleBGRA8Float32([.5,.5],0));
});

test("explicit owned encoded format return is exact for both precision paths",()=>{
 const formats={80:"bgra8Unorm",81:"bgra8Unorm_sRGB",552:"bgra10XR",553:"bgra10XR_sRGB"};
 let lanes=0;
 for(const row of readFileSync(new URL("../evidence/qualification/native-source-v1/encoded-vectors.txt",import.meta.url),"utf8").trim().split("\n")){
  const [kind,split,fmt,w,h,count,...v]=row.split(" "),n=+count;
  assert.equal(kind,"E");
  const ls=v.slice(0,n).map((raw,i)=>({width:Math.max(1,+w>>i),height:Math.max(1,+h>>i),values:bytes(raw)}));
  const half=fmt==="115";
  const tex=half?new NativeHalfTexture(+w,+h,words(ls[0].values)):new NativeEncodedMipTexture(formats[fmt],ls);
  const p=bytes(v[n]),f=bytes(v[n+1]),hbits=bytes(v[n+2]);
  for(let j=0;j<p.length/16;j++){
   const u=p.readFloatLE(j*16),v=p.readFloatLE(j*16+4),z=p.readFloatLE(j*16+8);
   const a=half?[0,1,2,3].map(c=>tex.sample(u,v,c)):tex.sampleFloat32(u,v,z);
   const b=half?a:tex.sampleHalf(u,v,z);
   for(let c=0;c<4;c++){
    assert.ok(Object.is(a[c],f.readFloatLE(j*16+c*4)),[split,fmt,w,h,j,c,a[c],f.readFloatLE(j*16+c*4)]);
    assert.equal(binary16Bits(b[c]),hbits.readUInt16LE(j*8+c*2),[split,fmt,w,h,j,c]);
    lanes++;
   }
  }
 }
 assert.equal(lanes,205096);
 console.log(JSON.stringify({floatLanes:lanes,halfLanes:lanes,exact:true}));
});
test("encoded sampling preserves raw colors and validates finite explicit transport",()=>{
 const values=Uint8Array.from([255,128,64,0]);
 const texture=new NativeEncodedMipTexture("bgra8Unorm",[{width:1,height:1,values}]);
 values.fill(0);
 assert.deepEqual(texture.sampleFloat32(.5,.5,0),[Math.fround(64/255),Math.fround(128/255),1,0]);
 assert.throws(()=>texture.sampleFloat32(NaN,.5,0));
 assert.throws(()=>new NativeEncodedMipTexture("bogus",[]));
 assert.throws(()=>new NativeEncodedMipTexture("bgra10XR",[{width:1,height:1,values:Uint8Array.from([1,0,0,0,0,0,0,0])}]));
});

test("sRGB public mip stage and direct generated-mip source samples",()=>{
 let b=0,s=0;
 for(const row of readFileSync(new URL("../evidence/qualification/native-source-v1/srgb-vectors.txt",import.meta.url),"utf8").trim().split("\n")){
  const [kind,split,format,w,h,...v]=row.split(" ");
  if(kind==="B"){
   const src=bytes(v[0]),expected=bytes(v[1]),q=nativePublicBlitBGRA8SRGBDownsample(src,+w,+h);
   assert.deepEqual(q.values,Uint8Array.from(expected));b+=expected.length;
   const t=new NativeEncodedMipTexture("bgra8Unorm_sRGB",[{width:+w,height:+h,values:src}]),f=bytes(v[2]);
   for(let y=0;y<q.height;y++)for(let x=0;x<q.width;x++){
    const a=t.sampleFloat32(Math.fround((x+.5)/q.width),Math.fround((y+.5)/q.height),0);
    for(let c=0;c<4;c++)assert.equal(a[c],f.readFloatLE((y*q.width+x)*16+4*c));
   }
  }else{
   const n=+v[0],ls=v.slice(1,1+n).map((l,i)=>({width:Math.max(1,+w>>i),height:Math.max(1,+h>>i),values:bytes(l)}));
   const t=new NativeEncodedMipTexture("bgra8Unorm_sRGB",ls),p=bytes(v[n+1]),f=bytes(v[n+2]);
   for(let j=0;j<p.length/16;j++){
    const a=t.sampleFloat32(p.readFloatLE(j*16),p.readFloatLE(j*16+4),p.readFloatLE(j*16+8));
    for(let c=0;c<4;c++){assert.equal(a[c],f.readFloatLE(j*16+c*4));s++;}
   }
  }
 }
 assert.equal(b,31704);assert.equal(s,61440);
});

test("XR public blit stages and direct generated mip samples",()=>{
 let b=0,s=0;
 for(const row of readFileSync(new URL("../evidence/qualification/native-source-v1/xr-vectors.txt",import.meta.url),"utf8").trim().split("\n")){
  const [kind,split,fmt,w,h,...v]=row.split(" "),format=fmt==="552"?"bgra10XR":"bgra10XR_sRGB";
  if(kind==="B"){
   const src=bytes(v[0]),expected=bytes(v[1]),q=nativePublicBlitXRDownsample(src,+w,+h,format);
   assert.deepEqual(q.values,Uint8Array.from(expected));b+=expected.length/2;
   const t=new NativeEncodedMipTexture(format,[{width:+w,height:+h,values:src}]),f=bytes(v[2]);
   for(let y=0;y<q.height;y++)for(let x=0;x<q.width;x++){
    const a=t.sampleFloat32(Math.fround((x+.5)/q.width),Math.fround((y+.5)/q.height),0);
    for(let c=0;c<4;c++)assert.equal(a[c],f.readFloatLE((y*q.width+x)*16+4*c));
   }
  }else{
   const n=+v[0],ls=v.slice(1,1+n).map((l,i)=>({width:Math.max(1,+w>>i),height:Math.max(1,+h>>i),values:bytes(l)}));
   const t=new NativeEncodedMipTexture(format,ls),p=bytes(v[n+1]),f=bytes(v[n+2]);
   for(let j=0;j<p.length/16;j++){
    const a=t.sampleFloat32(p.readFloatLE(j*16),p.readFloatLE(j*16+4),p.readFloatLE(j*16+8));
    for(let c=0;c<4;c++){assert.equal(a[c],f.readFloatLE(j*16+c*4));s++;}
   }
  }
 }
 assert.equal(b,10184);assert.equal(s,10240);
});
