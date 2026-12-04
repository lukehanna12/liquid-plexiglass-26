import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeResolvedRadiusInterpolation as interpolate} from "../web/index.mjs";
const base={coordinate:2.5,domain:[0,10],values:[2,6],flags:[0,1,1],tail:[10,10]};
test("retained interpolation branch boundaries and explicit fragment exits",()=>{
 assert.equal(interpolate(base),3);
 assert.equal(interpolate({...base,flags:[1,1,1]}),5);
 assert.equal(interpolate({...base,coordinate:15,flags:[0,0,0]}),8);
 assert.equal(interpolate({...base,coordinate:10,flags:[0,0,0]}),6);
 assert.equal(interpolate({...base,coordinate:20,flags:[0,0,0]}),10);
 assert.equal(interpolate({...base,domain:[0,0]}),2);
 for(const q of [{tail:[-1,10]},{tail:[0,10]},{tail:[10,5]},{flags:[1,0,0]},{tail:null}])
  assert.throws(()=>interpolate({...base,coordinate:15,flags:[0,0,0],...q}),/Unretained/);
 assert.throws(()=>interpolate({...base,coordinate:1e308}),/exhausted/);
});
test("independent compiled finite branch witness",{skip:!process.env.LP_RADIUS_BRANCH_CASES},()=>{
 const d=Buffer.alloc(8);let n=0;
 for(const line of readFileSync(process.env.LP_RADIUS_BRANCH_CASES,"utf8").trim().split("\n")){
  const a=line.split(" "),v=a.slice(0,10).map(Number);
  const r=interpolate({coordinate:v[0],domain:v.slice(1,3),values:v.slice(3,5),flags:v.slice(5,8),tail:v.slice(8,10)});
  d.writeDoubleBE(r);assert.equal(d.toString("hex"),a[10],line);n++;
 }
 assert.equal(n,40000);
});
