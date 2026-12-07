import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolvedMaterialSpringZero as zero,resolvedMaterialSpringAdvance as advance,resolvedMaterialSpringRetarget as retarget,resolvedMaterialSpringFromSample as fromSample,resolvedMaterialVectorNorm as norm,nativeRegularBackdropFeedback as feedback} from "../web/index.mjs";
const D=x=>Buffer.from(x,"hex").readDoubleBE();
const W=x=>{const b=Buffer.alloc(8);b.writeDoubleBE(x);return b.toString("hex")};
const k1="01"+"00".repeat(30),k2="03"+"00".repeat(30),keys=[k1,k2],tints=[1,2],order={styles:keys,tints},orders={velocity:order,acceleration:order,residual:order,tolerance:order};
function vector(s){
 const w=s.split(",");
 assert.equal(w.length,15);
 return {scalar:D(w[0]),pair:w.slice(1,3).map(D),styles:keys.map((k,i)=>[k,D(w[3+i])]).filter(e=>e[1]!==0),tints:tints.flatMap((k,i)=>w[5+i*5]==="-"?[]:[[k,w.slice(5+i*5,10+i*5).map(D)]])};
}
function words(v){
 const styles=new Map(v.styles),colors=new Map(v.tints);
 return [W(v.scalar),...v.pair.map(W),...keys.map(k=>W(styles.get(k)??0)),...tints.flatMap(k=>colors.has(k)?colors.get(k).map(W):Array(5).fill("-"))].join(",");
}
const params=a=>({response:D(a[0]),dampingFraction:D(a[1]),blendDuration:D(a[2])});
test("mixed native public generic spring sequences including merges and normal completion",()=>{
 let state,old,target,counts={Z:0,R:0,A:0};
 for(const line of readFileSync(new URL("../evidence/qualification/native-mixed-spring-v1/replay.tsv",import.meta.url),"utf8").trim().split("\n")){
  const [op,...a]=line.split(" ");counts[op]++;
  if(op==="Z"){state=zero();continue}
  if(op==="R"){state=retarget(state,old,target,params(a),D(a[3]),orders);continue}
  old=params(a);target=vector(a[3]);state=advance(state,old,target,D(a[4]),orders);
  assert.equal(state.finished,a[5]==="1",line);assert.equal(state.logicalComplete,a[6]==="1",line);
  if(!state.finished)assert.equal(words(state.position),a[7],line);
  assert.equal(words(state.velocity),a[8],line);
 }
 assert.deepEqual(counts,{Z:150,R:180,A:1651});
});
test("explicit prior position and separate norm order guards",()=>{
 const x={scalar:1,pair:[0.25,-0.5],styles:[[k1,1]],tints:[[1,[0.5,0.25,0.125,0.75,3]]]};
 const s=fromSample(x,0.125,true);
 assert.equal(words(s.position),words(x));assert.equal(s.logicalComplete,true);assert.equal(norm(s.velocity,[],[]).total,0);
 const p={response:0.5,dampingFraction:1,blendDuration:0.1};
 const q=advance(s,p,x,0.125,orders);assert.equal(q.finished,true);
 assert.throws(()=>advance(zero(),p,x,0,{...orders,tolerance:{styles:[],tints:[]}}));
 assert.throws(()=>advance(zero(),p,x,0.1,{...orders,velocity:{styles:[k1,k1],tints:[1]}}));
 assert.throws(()=>advance(zero(),{...p,dampingFraction:0},x,0.1,orders));
 assert.throws(()=>advance(s,p,x,0.05,orders));
 assert.ok(Object.isFrozen(q.position));assert.ok(Object.isFrozen(q.velocity));
});

test("mixed cross-family continuations from independently evaluated prior samples",()=>{
 let state,contexts=0,samples=0;
 for(const line of readFileSync(new URL("../evidence/qualification/native-mixed-spring-v1/cross-replay.tsv",import.meta.url),"utf8").trim().split("\n")){
  const [op,...a]=line.split(" ");
  if(op==="I"){state=fromSample(vector(a[0]),D(a[1]),a[2]==="1");contexts++;continue;}
  assert.equal(op,"A");
  state=advance(state,params(a),vector(a[3]),D(a[4]),orders);
  assert.equal(state.finished,a[5]==="1");assert.equal(state.logicalComplete,a[6]==="1");
  if(!state.finished)assert.equal(words(state.position),a[7]);
  assert.equal(words(state.velocity),a[8]);samples++;
 }
 assert.equal(contexts,360);assert.equal(samples,2430);
});
test("direct spring position to face descriptor joins",()=>{
 const float=x=>Buffer.from(x,"hex").readFloatLE();
 let n=0,black=0,alpha=0;
 for(const line of readFileSync(new URL("../evidence/qualification/native-mixed-spring-v1/face-replay.tsv",import.meta.url),"utf8").trim().split("\n")){
  const [scheme,base,target,time,q,finished,b,w,a]=line.split(" ");
  const r=feedback(+base,+target,scheme,+time);
  assert.equal(r.luminance,float(q));assert.equal(r.settled,finished==="1");
  assert.equal(r.face.white,float(w));
  black+=+(r.face.black!==float(b));alpha+=+(r.face.fill[3]!==float(a));n++;
 }
 assert.deepEqual([n,black,alpha],[53,9,19]);
});
