import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeResolvedContainerTransfer,resolveNativeContainerTransferBinding,nativeResolvedContainerGroup,nativeResolvedContainerOwnership,unpackNativeBindingV1} from "../web/index.mjs";
import {binary16Bits} from "../web/binary16.mjs";
import {transferFixtures} from "../scripts/container-transfer-fixtures.mjs";
import {template,filterInputs} from "../scripts/resolved-filter-fixtures.mjs";
const fields=["blurRadius","innerAmount","innerHeight","outerAmount","outerHeight","bleedAmount","bleedHeight","bleedBlurRadius","bleedOpacity","shadowAmount","shadowHeight","shadowRadius","shadowBlurRadius","shadowOpacity","shadowVibrancyContribution","sdrShadowOpacity","blurDistance0","blurDistance4"];
const eq=(a,b,eps=1e-12)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);
const vec=(a,b,eps)=>{assert.equal(a.length,b.length);a.forEach((x,i)=>eq(x,b[i],eps));};
test("actual callback phase independently reproduces both transfer owners, geometry, and material scalar fields",()=>{
 let elements=0,scalars=0,bindings=0;
 for(const q of transferFixtures()){
  const a=nativeResolvedContainerTransfer(q);
  assert.equal(a.length,2);
  for(const [j,b] of a.entries()){
   const e=q.observed[j],owner=j===0?q.to:q.from;
   assert.equal(b.role,j===0?"incoming":"outgoing");assert.equal(b.parentId,owner.parentId);assert.equal(b.group.groupId,owner.groupId);assert.equal(b.group.sourceId,owner.sourceId);assert.equal(b.index,owner.index);
   assert.equal(b.faceOpacity,e.face);assert.deepEqual(b.refractionDistances,e.refraction);assert.deepEqual(b.bleedDistances,e.bleed);
   vec(b.group.bounds,e.bounds);vec(fields.map(k=>b.group.filter[k]),e.fields);scalars+=18;
   b.members.forEach((m,k)=>{assert.equal(m.logicalId,q.members[k].id);assert.equal(m.id,e.elements[k].id);vec(m.rect,e.elements[k].rect);assert.equal(m.cornerRadius,7);elements++;});
   const binding=resolveNativeContainerTransferBinding(b,unpackNativeBindingV1(template(),"sdf272"),filterInputs(0),e.blur.slice(0,4));
   const d=new DataView(binding.rawBytes.buffer,binding.rawBytes.byteOffset+48);
   for(const [off,value] of [[16,e.fields[1]],[20,1/e.fields[2]],[24,e.fields[3]],[28,1/e.fields[4]],[32,e.refraction[0]],[36,e.refraction[1]],[48,e.fields[5]],[52,1/e.fields[6]],[56,e.fields[9]],[60,1/e.fields[10]],[76,1/e.fields[11]],[152,e.fields[14]]]){
    assert.equal(d.getFloat32(off,true),Math.fround(value));
   }
   for(const [off,value] of [[160,e.blur[0]],[162,Math.fround(e.blur[0]-e.blur[1])],[164,Math.fround(e.blur[1]-e.blur[2])],[166,Math.fround(e.blur[2]-e.blur[3])],[176,e.bleed[0]],[178,e.bleed[1]],[182,e.face]]){
    assert.equal(d.getUint16(off,true),binary16Bits(Math.fround(value)));
   }
   bindings++;
  }
  assert.ok(Object.isFrozen(a)&&Object.isFrozen(a[0].members));eq(a[0].phase+a[1].phase,1);
 }
 assert.deepEqual([elements,scalars,bindings],[120,864,48]);
});
test("transfer endpoints, ordering, rejection and generation preservation",()=>{
 const q=transferFixtures()[0],a=nativeResolvedContainerTransfer({...q,phase:0}),b=nativeResolvedContainerTransfer({...q,phase:1});
 assert.deepEqual(a.map(x=>x.role),["outgoing"]);assert.deepEqual(b.map(x=>x.role),["incoming"]);
 for(const x of [...a,...b]){assert.equal(x.faceOpacity,1);x.members.forEach((m,i)=>assert.deepEqual(m.rect,q.members[i].rect));}
 assert.equal(nativeResolvedContainerTransfer({...q,from:{...q.from,index:0},to:{...q.to,index:1}})[0].role,"outgoing");
 assert.throws(()=>nativeResolvedContainerTransfer({...q,phase:NaN}),/Invalid/);
 assert.throws(()=>nativeResolvedContainerTransfer({...q,from:{...q.from,sourceId:q.to.sourceId}}),/Invalid/);
 assert.throws(()=>nativeResolvedContainerTransfer({...q,members:[q.members[0],q.members[0]]}),/Invalid/);
 assert.throws(()=>nativeResolvedContainerTransfer({...q,members:[{...q.members[0],cornerRadius:100}]}),/Invalid/);
 assert.throws(()=>resolveNativeContainerTransferBinding(b[0],unpackNativeBindingV1(template(),"sdf272"),filterInputs(0),[1,1,NaN,1]),/Invalid/);
});
test("all transition frames retain explicit named source and ordered generation ownership",()=>{
 const rows=readFileSync(new URL("../evidence/qualification/native-container-transfer-v1/ownership.tsv",import.meta.url),"utf8").trim().split("\n");
 let previous=[],last="",groups=0,elements=0,created=0,removed=0,retained=0;
 for(const line of rows){
  const a=line.split(" ");let i=0;const s=()=>a[i++],n=()=>Number(s()),v=k=>Array.from({length:k},n);
  const name=s();n();n();if(last!==name)previous=[];last=name;
  const current=Array.from({length:n()},()=>{const groupId=s(),sourceId=s(),spacing=n(),bounds=v(4),es=Array.from({length:n()},()=>({id:s(),rect:v(4)}));const g=nativeResolvedContainerGroup({groupId,sourceId,spacing,elements:es});vec(g.bounds,bounds,1e-6);groups++;elements+=es.length;return g;});
  assert.equal(i,a.length);
  const changes=nativeResolvedContainerOwnership(previous,current);
  for(const x of changes.elements){if(!x.previous)created++;else if(!x.current)removed++;else {retained++;assert.equal(x.previous.groupId,x.current.groupId);assert.equal(x.previous.sourceId,x.current.sourceId);assert.equal(x.previous.index,x.current.index);}}
  previous=current;
 }
 assert.deepEqual([rows.length,groups,elements,created,removed,retained],[420,945,1644,989,967,655]);
});

test("independent normalized transfer optics reproduce actual native collapsed ramp words",async()=>{
 const {fixtures}=await import("../scripts/background-v1-fixtures.mjs");
 const {AirMipSource,evaluateAirBackground,decodeNativeBindingV1}=await import("../web/index.mjs");
 let words=0;
 for(const c of fixtures("evidence/qualification/native-container-transfer-v1/optical-replay.tsv")){
  const source=AirMipSource.fromHalfWords(c.levels);
  const b=decodeNativeBindingV1(unpackNativeBindingV1(Buffer.from(c.hex,"hex"),"sdf272"),{edrWord:c.edrWord,bleedPositive:false,nativeFiniteBackground:true});
  for(let i=0;i<c.points.length;i++){
   assert.deepEqual(evaluateAirBackground(c.points[i],b.uniforms,(uv,z)=>source.sample(uv,z),b.bleed,b.finiteRefraction).rgba.map(binary16Bits),c.want[i],c.name+" "+i);
   words+=4;
  }
 }
 assert.equal(words,20480);
});
