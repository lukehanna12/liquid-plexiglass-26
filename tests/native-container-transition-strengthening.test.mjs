import test from "node:test";
import assert from "node:assert/strict";
import {nativeInactiveContainerMaterialDimensions,nativeInactiveContainerBlurAlphas,nativeInactiveContainerFilterScalars,nativeResolvedContainerRegistrations,nativeResolvedContainerMorph,nativeResolvedContainerTransfer,resolveNativeContainerTransferBinding,unpackNativeBindingV1} from "../web/index.mjs";
import {binary16Bits} from "../web/binary16.mjs";
import {morphFixtures,orderedTransferFixtures,registrationFixtures,materialFixtures,alphaFixtures} from "../scripts/container-transition-strengthening-fixtures.mjs";
import {template,filterInputs} from "../scripts/resolved-filter-fixtures.mjs";
const fields=["blurRadius","innerAmount","innerHeight","outerAmount","outerHeight","bleedAmount","bleedHeight","bleedBlurRadius","bleedOpacity","shadowAmount","shadowHeight","shadowRadius","shadowBlurRadius","shadowOpacity","shadowVibrancyContribution","sdrShadowOpacity","blurDistance0","blurDistance4"];
const eq=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);
const vec=(a,b,eps)=>{assert.equal(a.length,b.length);a.forEach((x,i)=>eq(x,b[i],eps));};
test("inactive material selector independently resolves 80 retained field residuals and new area controls",()=>{
 let residuals=0,groups=0,correct=0;
 for(const q of materialFixtures()){
  const d=nativeInactiveContainerMaterialDimensions(q.rects);vec(d,q.dimensions);
  const f=nativeInactiveContainerFilterScalars(q.style,d[0],d[1],"dark");
  const r=fields.reduce((n,k,i)=>n+(Math.abs(f[k]*q.phase-q.fields[i])>=1e-6),0);
  assert.equal(r,q.residuals,q.name);residuals+=r;groups++;correct+=r===0;
 }
 assert.deepEqual([groups,correct,residuals],[1197,1191,10]);
 assert.deepEqual(nativeInactiveContainerMaterialDimensions([[0,0,100,25],[0,0,50,50]]),[25,25]);
 assert.deepEqual(nativeInactiveContainerMaterialDimensions([[0,0,50,50],[0,0,100,25]]),[25,50]);
 assert.throws(()=>nativeInactiveContainerMaterialDimensions([[0,0,1e308,1e308]]),/Invalid/);
});
test("independent Float32 phase and complement produce every actual native blur alpha",()=>{
 let words=0;
 for(const q of alphaFixtures()){assert.deepEqual(nativeInactiveContainerBlurAlphas(q.phase),q.alphas,q.name);words+=4;}
 assert.equal(words,824);
 assert.deepEqual(nativeInactiveContainerBlurAlphas(0),[0,0,0,0]);assert.deepEqual(nativeInactiveContainerBlurAlphas(1),[1,1,1,1]);
 assert.throws(()=>nativeInactiveContainerBlurAlphas(NaN),/Invalid/);
});
test("logical registration retains view/effect/namespace, not recycled physical slots",()=>{
 for(const q of registrationFixtures()){
  const r=nativeResolvedContainerRegistrations(q.previous,q.current);
  assert.deepEqual(r.ordered.map(x=>q.current[x.currentIndex]),q.expected,`${q.name}:${q.stage}`);
  for(const x of r.ordered){
   const current=q.current[x.currentIndex],prior=x.priorIndex===null?null:q.previous[x.priorIndex];
   if(x.kind==="retained")assert.deepEqual(current,prior);
   else if(x.kind==="replacement"){assert.equal(current.effectId,prior.effectId);assert.equal(current.namespace,prior.namespace);assert.notDeepEqual(current,prior);}
   else assert.equal(prior,null);
  }
 }
 const a={viewId:"a",effectId:"same",namespace:"ns"},b={...a,viewId:"b"},c={...a,namespace:"other"};
 assert.equal(nativeResolvedContainerRegistrations([a],[b]).ordered[0].kind,"replacement");
 assert.equal(nativeResolvedContainerRegistrations([a],[c]).ordered[0].kind,"new");
 assert.throws(()=>nativeResolvedContainerRegistrations([a,b],[]),/Ambiguous/);
});
function assertBinding(b,explicit){
 const w=unpackNativeBindingV1(template(),"sdf272"),q=filterInputs(0);
 const a=resolveNativeContainerTransferBinding(b,w,q),e=resolveNativeContainerTransferBinding(b,w,q,explicit);
 assert.deepEqual(a.rawBytes,e.rawBytes);assert.deepEqual(a.normalized.bytes,e.normalized.bytes);
 const d=new DataView(a.rawBytes.buffer,a.rawBytes.byteOffset+48);
 for(let i=0;i<4;i++){
  assert.equal(d.getUint16(160+2*i,true),binary16Bits(Math.fround(i===0?explicit[0]:explicit[i-1]-explicit[i])));
  assert.equal(d.getUint16(168+2*i,true),0);
 }
}
test("actual old and new callback phases generate independently snapped morphs and automatic binding",()=>{
 let frames=0,elements=0,interrupted=0;
 for(const q of morphFixtures()){
  // Reverse target declaration to discriminate retained registration order.
  const a=nativeResolvedContainerMorph({...q,target:[...q.target].reverse()});
  assert.equal(a.role,"stable");assert.equal(a.faceOpacity,1);vec(a.group.bounds,q.bounds);
  vec(fields.map(k=>a.group.filter[k]),q.fields);
  a.members.forEach((x,i)=>{assert.equal(x.id,q.observed[i].id);assert.equal(x.logicalId,q.previous[i].viewId);vec(x.rect,q.observed[i].rect);assert.equal(x.cornerRadius,7);elements++;});
  assertBinding(a,[1,1,1,1]);frames++;if(q.name!=="grid-light"&&q.stage===12)interrupted+=a.members.length;
 }
 assert.deepEqual([frames,elements,interrupted],[123,246,36]);
 const q=morphFixtures()[0];
 assert.throws(()=>nativeResolvedContainerMorph({...q,edgeScale:1}),/Invalid/);
 assert.throws(()=>nativeResolvedContainerMorph({...q,target:q.target.slice(1)}),/Unresolved/);
 assert.throws(()=>nativeResolvedContainerMorph({...q,target:[{...q.target[0],rect:[-1,1,40,40]},...q.target.slice(1)]}),/Invalid/);
});
test("independent incoming/outgoing registration orders and automatic blur binding reproduce native full transfer",()=>{
 let branches=0,elements=0,fieldsCount=0,changed=0;
 for(const q of orderedTransferFixtures()){
  const a=nativeResolvedContainerTransfer(q);assert.equal(a.length,2);
  for(const [j,b] of a.entries()){
   const e=q.observed[j],owner=j===0?q.from:q.to;
   assert.equal(b.role,j===0?"outgoing":"incoming");assert.equal(b.parentId,owner.parentId);assert.equal(b.group.groupId,owner.groupId);assert.equal(b.group.sourceId,owner.sourceId);assert.equal(b.index,owner.index);
   assert.equal(b.faceOpacity,e.face);assert.deepEqual(b.refractionDistances,e.refraction);assert.deepEqual(b.bleedDistances,e.bleed);
   vec(b.group.bounds,e.bounds);vec(fields.map(k=>b.group.filter[k]),e.fields);fieldsCount+=18;
   b.members.forEach((m,k)=>{assert.equal(m.id,e.elements[k].id);vec(m.rect,e.elements[k].rect);elements++;});
   assertBinding(b,e.blur.slice(0,4));branches++;
  }
  changed+=a[0].members.some((m,i)=>m.logicalId!==a[1].members[i].logicalId);
 }
 assert.deepEqual([branches,elements,fieldsCount,changed],[158,414,2844,60]);
 const q=orderedTransferFixtures()[0];
 assert.throws(()=>nativeResolvedContainerTransfer({...q,targetOrder:[q.targetOrder[0],q.targetOrder[0]]}),/Invalid/);
});

test("independent automatic transfer optical controls reproduce native raw shader readback",async()=>{
 const {fixtures}=await import("../scripts/background-v1-fixtures.mjs");
 const {AirMipSource,evaluateAirBackground,decodeNativeBindingV1}=await import("../web/index.mjs");
 let words=0;
 for(const c of fixtures("evidence/qualification/native-container-transition-strengthening-v1/optical-replay.tsv")){
  const source=AirMipSource.fromHalfWords(c.levels);
  const b=decodeNativeBindingV1(unpackNativeBindingV1(Buffer.from(c.hex,"hex"),"sdf272"),{edrWord:c.edrWord,bleedPositive:false,nativeFiniteBackground:true});
  for(let i=0;i<c.points.length;i++){
   assert.deepEqual(evaluateAirBackground(c.points[i],b.uniforms,(uv,z)=>source.sample(uv,z),b.bleed,b.finiteRefraction).rgba.map(binary16Bits),c.want[i],c.name+" "+i);
   words+=4;
  }
 }
 assert.equal(words,55296);
});
