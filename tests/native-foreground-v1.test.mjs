import assert from "node:assert/strict";
import {test} from "node:test";
import {AirMipSource,evaluateAirForeground,decodeNativeBindingV1,unpackNativeBindingV1} from "../web/index.mjs";
import {binary16Bits} from "../web/binary16.mjs";
import {fixtures,raw} from "../scripts/foreground-v1-fixtures.mjs";
test("Pass 19 explicit finite foreground matches retained native half words",()=>{
 let words=0,points=0;
 const sources=new Map();
 for(const c of fixtures()){
  let source=sources.get(c.key);
  if(!source){source=AirMipSource.fromHalfWords(c.levels);sources.set(c.key,source);}
  const {foreground:u}=decodeNativeBindingV1(unpackNativeBindingV1(raw(c.hex),"sdf128"),{layout:"sdf128",bleedPositive:null,edrWord:c.edrWord,nativeFiniteForeground:true});
  for(let i=0;i<c.points.length;i++){
   const got=evaluateAirForeground(c.points[i],u,(uv,z)=>source.sample(uv,z)).map(binary16Bits);
   assert.deepEqual(got,c.want[i],c.name+" point "+i);points++;words+=4;
  }
 }
 assert.equal(points,25784);assert.equal(words,103136);
});
test("explicit finite foreground rejects unresolved point/source state",()=>{
 const c=fixtures().find(r=>r.name==="spatial/combined-0");
 const {foreground:u}=decodeNativeBindingV1(unpackNativeBindingV1(raw(c.hex),"sdf128"),{bleedPositive:null,edrWord:c.edrWord,nativeFiniteForeground:true});
 const p=c.points[0];
 assert.throws(()=>evaluateAirForeground({...p,distance:-1.00001},u,()=>[1,1,1,1]),/finite foreground/);
 assert.throws(()=>evaluateAirForeground(p,u,()=>[.123456,1,1,1]),/Finite half/);
 const ordinary=decodeNativeBindingV1(unpackNativeBindingV1(raw(c.hex),"sdf128"),{bleedPositive:null,edrWord:c.edrWord}).foreground;
 assert.equal(ordinary.nativeFiniteForeground,undefined);
});
