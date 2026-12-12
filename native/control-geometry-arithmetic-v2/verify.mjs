import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {explicitSdfImageCandidateV2 as image,explicitHalfDot2V2 as dot,explicitHalfMixV2 as mix} from "../../web/native-field-image-v2.mjs";
import {explicitSdfImageCandidateV1 as old,half} from "../../web/native-field.mjs";
import {sampledSdfCoverageWordV1 as cover} from "../../web/air-optics.mjs";
import {binary16Bits as bits,decodeBinary16 as decode} from "../../web/binary16.mjs";
const root=fileURLToPath(new URL("../../",import.meta.url)),base="evidence/qualification/control-geometry-arithmetic-v2",dir=path.join(root,base);
const read=p=>JSON.parse(gunzipSync(fs.readFileSync(p)));
const hash=b=>createHash("sha256").update(b).digest("hex");
const words=b=>Array.from({length:b.length/2},(_,i)=>b.readUInt16LE(i*2));
const zero=(a,b)=>(a&0x7fff)===0&&(b&0x7fff)===0;
const arithmetic=[];
for(const c of read(path.join(dir,"arithmetic.json.gz"))){
 assert.equal(c.a,c.b);
 const input=words(Buffer.from(c.input,"hex")),actual=words(Buffer.from(c.a,"hex"));assert.equal(input.length,actual.length);
 let diff=[0,0,0,0],signedZero=[0,0,0,0],alt={dotWide:0,dotSeparate:0,dotXFirstFused:0,mixDelta:0,mixSeparate:0,mixRoundedComplement:0};
 for(let i=0;i<input.length;i+=4){
  const [a,b,z,t]=input.slice(i,i+4).map(decode),l=dot(a,b),expected=[l,half(1/Math.sqrt(l)),mix(a,z,t),mix(b,z,t)];
  for(let j=0;j<4;j++){const v=bits(expected[j]),w=actual[i+j];if(v!==w){if(zero(v,w))signedZero[j]++;else diff[j]++;}}
  alt.dotWide+=bits(half(a*a+b*b))!==actual[i];
  alt.dotSeparate+=bits(half(half(a*a)+half(b*b)))!==actual[i];
  alt.dotXFirstFused+=bits(half(a*a+half(b*b)))!==actual[i];
  for(let j=0;j<2;j++){const v=[a,b][j],w=actual[i+2+j];
   alt.mixDelta+=bits(half(v+(z-v)*t))!==w;
   alt.mixSeparate+=bits(half(half(v*half(1-t))+half(z*t)))!==w;
   alt.mixRoundedComplement+=bits(half(half(v*half(1-t))+z*t))!==w;
  }
 }
 assert.deepEqual(diff,[0,0,0,0]);
 arithmetic.push({name:c.name,samples:input.length/4,words:input.length,diff,signedZero,alternatives:alt,outputHash:hash(Buffer.from(c.a,"hex"))});
}
const oldRows=read(path.join(root,"evidence/qualification/control-specialized-geometry-v1/observations.json.gz")).cases,held=read(path.join(dir,"heldout.json.gz")).cases;
function geom(rows){
 let n=0,errors=[0,0,0,0],signedZero=[0,0,0,0],oldErrors=[0,0,0,0],details=[];
 for(const c of rows){
  assert.equal(c.a,c.b);const b=Buffer.from(c.a,"hex"),w=c.width,h=c.height;
  assert.equal(b.length,w*h*8);
  let residuals=[],signResiduals=[];
  for(let i=0;i<w*h;i++){
   const p=[i%w-(w-1)/2,Math.floor(i/w)-(h-1)/2],v=image(c.op,p,c.halfExtents,c.shapeLanes,c.normalMatrix,c.normalBlend),prev=old(c.op,p,c.halfExtents,c.shapeLanes,c.normalBlend,c.normalMatrix);
   for(let j=0;j<4;j++){const a=b.readUInt16LE(i*8+j*2),v2=bits(v[j]),v1=bits(prev[j]);n++;
    if(v1!==a&&!zero(v1,a))oldErrors[j]++;
    if(v2!==a){if(zero(v2,a)){signedZero[j]++;signResiduals.push([i,j,v2,a]);}else{errors[j]++;residuals.push([i,j,v2,a]);}}
   }
  }
  details.push({op:c.op,variant:c.variant,outputHash:hash(b),residuals,signResiduals});
 }
 assert.deepEqual(errors.slice(1),[0,0,0]);
 return {cases:rows.length,words:n,errors,signedZero,oldErrors,details};
}
const discovery=geom(oldRows),heldout=geom(held);
assert.deepEqual(discovery.errors,[53,0,0,0]);assert.deepEqual(heldout.errors,[76,0,0,0]);
const cmap=new Map(held.map(c=>["op-"+c.op+"-"+c.variant,c])),prior=read(path.join(root,"evidence/qualification/control-sampled-sdf-consumer-v1/observations.json.gz"))[0].case.uniform;
const rows=read(path.join(dir,"consumer.json.gz"));assert.equal(rows.length,36);
let total=0,nativeResiduals=0,candidateResiduals=0,partial=0,details=[];
for(const r of rows){
 const c=r.case,k=c.name.slice(0,-2),g=cmap.get(k);assert.ok(g);
 assert.deepEqual(c.uniform,prior);assert.equal(r.a,r.b);
 const raw=Buffer.from(g.a,"hex"),w=g.width,h=g.height;assert.deepEqual([w,h],[c.width,c.height]);
 const original=[],model=[];
 for(let i=0;i<w*h;i++){
  original.push(raw.readUInt16LE(i*8));
  model.push(bits(image(g.op,[i%w-(w-1)/2,Math.floor(i/w)-(h-1)/2],g.halfExtents,g.shapeLanes,g.normalMatrix,g.normalBlend)[0]));
 }
 const coverage=(f,i)=>{const x=i%w,y=Math.floor(i/w),px=x&~1,py=y&~1;
  const dx=Math.abs(half(decode(f[y*w+px+1])-decode(f[y*w+px]))),dy=Math.abs(half(decode(f[(py+1)*w+x])-decode(f[py*w+x])));
  return decode(cover(f[i],bits(dx+dy),0x3c00));};
 const color=c.source.map(decode),b=Buffer.from(r.a,"hex"),residuals=[];
 for(let i=0;i<w*h;i++){
  const u=coverage(original,i),v=coverage(model,i);partial+=u>0&&u<1;
  for(let j=0;j<4;j++){
   const a=b.readUInt16LE(i*8+j*2),p=bits(color[j]*v);nativeResiduals+=bits(color[j]*u)!==a;
   if(p!==a){candidateResiduals++;residuals.push([i,j,p,a]);}total++;
  }
 }
 details.push({name:c.name,sourceHash:hash(raw),outputHash:hash(b),residuals});
}
assert.equal(total,110592);assert.equal(nativeResiduals,0);assert.equal(candidateResiduals,8);assert.ok(partial>0);
const consumer={cases:rows.length,words:total,nativeResiduals,candidateResiduals,partialSamples:partial,details};
const sources=["web/native-field-image-v2.mjs","web/native-field.mjs","web/air-optics.mjs","web/binary16.mjs","evidence/qualification/control-specialized-geometry-v1/observations.json.gz","evidence/qualification/control-sampled-sdf-consumer-v1/SampledConsumer.swift","evidence/qualification/control-sampled-sdf-consumer-v1/observations.json.gz",...fs.readdirSync(dir).filter(p=>p!=="receipt.json").map(p=>base+"/"+p)];
const receipt={arithmetic,discovery,heldout,consumer,sourceHashes:Object.fromEntries(sources.map(p=>[p,hash(fs.readFileSync(path.join(root,p==="web/air-optics.mjs"?"benchmarks/baselines/control-lift-portal-v1-successor/web-air-optics.mjs.prior":p)))]))};
const dest=path.join(dir,"receipt.json");if(process.argv.includes("--record"))fs.writeFileSync(dest,JSON.stringify(receipt,null,2)+"\n");else assert.deepEqual(receipt,JSON.parse(fs.readFileSync(dest,"utf8")));
const summary=({details,...r})=>r;console.log(JSON.stringify({arithmetic,discovery:summary(discovery),heldout:summary(heldout),consumer:summary(consumer)}));
