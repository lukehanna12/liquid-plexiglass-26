import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeAffineMatrix,nativeFaceMatrix} from "../web/index.mjs";
const originalSource=readFileSync(new URL("../benchmarks/native-face-matrix-web.txt",import.meta.url),"utf8");
const {nativeFaceMatrix:original}=await import("data:text/javascript;base64,"+Buffer.from(originalSource).toString("base64"));
test("sparse affine constructor retains exact general matrix and half words",()=>{
 let seed=0xf1368add;const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32};
 const buffer=new DataView(new ArrayBuffer(4));
 const unitBits=()=>{buffer.setUint32(0,(next()*0x3f800001)>>>0,true);return buffer.getFloat32(0,true);};
 const vals=[0,-0,1,2**-149,2**-126,2**-24,.1,.25,.5,.75,1-2**-24];
 let count=0,bindings=0;
 function check(white,black,saturation,premultipliedFill){
  const input={white,black,saturation,premultipliedFill},a=nativeFaceMatrix(input),b=original(input);
  for(let i=0;i<20;i++){assert.ok(Object.is(a.matrix[i],b.matrix[i]),JSON.stringify({input,i,a:a.matrix[i],b:b.matrix[i]}));count++;}
  assert.equal(a.nativeFaceBinding,b.nativeFaceBinding);bindings++;
 }
 for(const w of vals)for(const b of vals)for(const s of [...vals,2])for(const a of [0,-0,.5,1,2**-149])check(w,b,s,[a,a,a,a]);
 for(let i=0;i<100000;i++){const n=i%2?next:unitBits,a=n();check(n(),n(),2*n(),[a*n(),a*n(),a*n(),a]);}
 assert.equal(count,2145200);assert.equal(bindings,107260);
 assert.throws(()=>nativeAffineMatrix(NaN,0,1));
 assert.throws(()=>nativeAffineMatrix(1,0,3));
 assert.throws(()=>nativeAffineMatrix("1",0,1));
});
