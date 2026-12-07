import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolvedMaterialVectorCombine as combine,resolvedMaterialSpringZero as zero,resolvedMaterialSpringAdvance as advance} from "../web/index.mjs";
const D=x=>Buffer.from(x,"hex").readDoubleBE();
const W=x=>{const b=Buffer.alloc(8);b.writeDoubleBE(x);return b.toString("hex")};
test("owned interactive backdrop mixed residuals and pre-settling candidates",()=>{
 let n=0,mixed=0,residual=0,continuous=0,contexts=0,state;
 for(const line of readFileSync(new URL("../evidence/qualification/native-interactive-vector-v1/replay.tsv",import.meta.url),"utf8").trim().split("\n")){
  const [suite,stage,t,k,a,b,z,p,done,reset,seqDone]=line.split(" "),keys=k==="-"?[]:k.split(",");
  const vec=s=>{const v=s.split(",").map(D);return {scalar:v[0],pair:v.slice(1,3),styles:keys.map((key,i)=>[key,v[i+3]]).filter(e=>e[1]!==0),tints:[]}};
  const words=v=>[W(v.scalar),...v.pair.map(W),...keys.map(key=>W(new Map(v.styles).get(key)??0))].join(",");
  const lhs=vec(a),rhs=vec(b),order={styles:keys,tints:[]},orders={velocity:order,acceleration:order,residual:order,tolerance:order};
  assert.equal(words(combine(lhs,rhs,true)),z,line);
  const s=advance(zero(),{response:.5,dampingFraction:1,blendDuration:0},lhs,D(t),orders);
  assert.equal(words(s.position),p,line);assert.equal(s.finished,done==="1",line);
  if(reset==="1"){state=zero();contexts++;}
  state=advance(state,{response:.5,dampingFraction:1,blendDuration:0},lhs,D(t),orders);
  assert.equal(words(state.position),b,line);assert.equal(state.finished,seqDone==="1",line);continuous++;
  if(p!==b){assert.equal(suite,"trace");assert.equal(stage,"1005");assert.ok(D(t)>1);residual++;}
  mixed+=+(keys.length===2);n++;
 }
 assert.deepEqual([n,mixed,residual,continuous,contexts],[58,24,1,58,8]);
});
