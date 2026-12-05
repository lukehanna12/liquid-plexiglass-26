import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {half} from "../web/native-field.mjs";
import {decodeBinary16} from "../web/binary16.mjs";
import {specializeHalfRound} from "../benchmarks/half-round-specialization.mjs";
const root=new URL("../",import.meta.url);
const source=readFileSync(new URL("benchmarks/baselines/pre-half-round.mjs",root),"utf8");
const current=readFileSync(new URL("web/native-field.mjs",root),"utf8");
const load=s=>import("data:text/javascript;base64,"+Buffer.from(s.replace(/from "\.\/([^"]+)"/g,(_,n)=>'from "'+new URL("web/"+n,root).href+'"')).toString("base64"));
const {half:old}=await load(source);
const {half:fallback}=await load(current.replace('typeof Math.f16round==="function"?Math.f16round:null','null'));
test("platform binary16 rounding and fallback preserve all midpoint and adjacent controls",()=>{
 const reviewed=readFileSync(new URL("benchmarks/baselines/native-sdf-prefix/web-native-field.mjs.prior",root),"utf8");
 assert.equal(specializeHalfRound(source),reviewed);
 const prior=readFileSync(new URL("benchmarks/baselines/native-cpu-precision/web-native-field.mjs.prior",root),"utf8");
 assert.ok(prior.startsWith(reviewed)); // Current source is bound by the subsequent reviewed precision layer.
 const b=new DataView(new ArrayBuffer(8));
 const neighbor=(x,d)=>{b.setFloat64(0,x);b.setBigUint64(0,b.getBigUint64(0)+BigInt(d));return b.getFloat64(0)};
 let count=0;
 for(let i=0;i<0x7c00;i++){
  const a=decodeBinary16(i),z=i===0x7bff?65536:decodeBinary16(i+1),m=(a+z)/2;
  for(const x of [a,m,neighbor(m,-1),neighbor(m,1)])for(const sign of [1,-1]){
   const v=x*sign,expected=old(v);assert.ok(Object.is(half(v),expected));assert.ok(Object.is(fallback(v),expected));count++;
  }
 }
 assert.equal(count,253952);
 for(const x of [NaN,Infinity,-Infinity,0,-0,Number.MIN_VALUE,-Number.MIN_VALUE,Number.MAX_VALUE,-Number.MAX_VALUE,undefined,null,"1"]){assert.ok(Object.is(old(x),half(x)));assert.ok(Object.is(old(x),fallback(x)));}
});
