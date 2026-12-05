import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeResolvedBackdropReduction as reduce,nativeBackdropObserverTarget as target,resolvedBackdropDelivery as deliver,nativeRegularBackdropFeedback,nativeLumaNotification} from "../web/index.mjs";
const f=x=>Buffer.from(x,"hex").readFloatBE();
const word=x=>{const b=Buffer.alloc(4);b.writeFloatBE(x);return b.toString("hex");};
const read=name=>readFileSync(new URL("../evidence/qualification/native-feedback-v1/"+name,import.meta.url),"utf8");
test("signed retained reduction and partial group arithmetic against independent ARM witness",()=>{
 let total=0,tail=0;
 for(const split of [0,1])for(const line of read("reducer-"+split+".tsv").trim().split("\n")){
  const [kind,...v]=line.split(" "),e=v.pop();
  let a;
  if(kind==="r")a={kind:"rgba-sums",rgba:v.slice(0,4).map(f),scale:f(v[4])};
  else{
   const n=+v[1],len=+v[2];a={kind:"luma-alpha-tiles",count:n,scale:f(v[0]),tiles:Array.from({length:len},(_,i)=>v.slice(3+2*i,5+2*i).map(f))};
   const b={...a,tiles:a.tiles.slice(0,n-n%8),count:n-n%8};
   assert.equal(word(reduce(a)),word(reduce(b)));tail++;
  }
  assert.equal(word(reduce(a)),e,line.slice(0,100));total++;
 }
 console.log({total,tail});assert.ok(total>=12000);assert.ok(tail>=4000);
});
test("explicit delivery gates and target lattice, not native scheduling",()=>{
 for(let i=0;i<=64;i++)assert.equal(target(i/64),Math.ceil(i/2)/32);
 const a={kind:"rgba-sums",rgba:[.828125,.828125,.828125,1],scale:1};
 const out=deliver(a,"accepted");assert.equal(out.notification,nativeLumaNotification(out.raw));assert.equal(out.target,27/32);
 assert.equal(nativeRegularBackdropFeedback(1,out.notification,"light",1).target,out.target);
 for(const d of ["stale","cancelled"])assert.deepEqual(deliver(null,d),{delivery:d,raw:null,notification:null,target:null});
 const bad=deliver({...a,rgba:[1,1,1,-1]},"accepted");assert.equal(bad.raw,-1);assert.equal(bad.target,null);
 assert.equal(deliver({...a,rgba:[2,2,2,1]},"accepted").notification,null);
 assert.throws(()=>reduce({kind:"luma-alpha-tiles",tiles:[],count:1,scale:1}));
});

test("actual first delegate-to-observer and settled descriptor transport",async()=>{
 const {nativeBackdropFace}=await import("../web/index.mjs");
 const r=JSON.parse(read("receipt.json"));
 assert.equal(r.targets.length,6);
 for(const a of r.targets){
  const d=Buffer.from(a.delegate,"hex").readFloatLE(),t=Buffer.from(a.observer,"hex").readFloatLE();
  assert.equal(target(d),t);
  const v=Buffer.from(a.descriptor,"hex"),f=nativeBackdropFace(t,a.branch);
  assert.equal(f.black,v.readFloatLE(4));assert.equal(f.white,v.readFloatLE(8));assert.equal(f.fill[3],v.readFloatLE(28));
 }
});
