import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {evaluateSampledSdfBackgroundV1 as evaluate} from "../../web/index.mjs";
import {evaluateSampledSdfBackgroundV1 as subpath} from "../../web/api-optics-background.mjs";
import {decodeAirBackgroundUniforms} from "../../web/air-uniforms.mjs";
import {explicitSdfImageCandidateV2 as image} from "../../web/native-field-image-v2.mjs";
import {binary16Bits as bits,decodeBinary16 as decode} from "../../web/binary16.mjs";
import {half} from "../../web/native-field.mjs";
const root=fileURLToPath(new URL("../../",import.meta.url)),base="evidence/qualification/control-sampled-optical-v1",dir=path.join(root,base);
const read=p=>JSON.parse(gunzipSync(fs.readFileSync(path.join(root,p))));
const hash=b=>createHash("sha256").update(b).digest("hex");
const words=b=>Array.from({length:b.length/2},(_,i)=>b.readUInt16LE(i*2));
const gs=read("evidence/qualification/control-geometry-arithmetic-v2/heldout.json.gz").cases,states=read("evidence/qualification/control-offscreen-state-lineage-v1/observations.json.gz");
const rows=read(base+"/observations.json.gz");assert.equal(rows.length,212);assert.equal(evaluate,subpath);
const stats={},details=[];let nativeResiduals=0,candidateResiduals=0,total=0,modelTotal=0,partial=0,nonUnitShadow=0,overNormal=0;
for(const r of rows){
 const c=r.case,w=c.width,h=c.height;
 assert.equal(r.a,r.b);const raw=Buffer.from(r.a,"hex");assert.equal(raw.length,w*h*8);
 let gw,model=null,group;
 if(c.origin){
  const o=c.origin,s=states.find(x=>x.kind===o.kind),e=s.events.find(x=>x.seq===o.seq);
  assert.equal(e.event,"snapshot");assert.equal(e.kind,"attachment");assert.equal(e.file,o.file);assert.equal(e.texture.id,o.id);assert.equal(e.texture.label,"com.apple.coreanimation.surface");
  const b=Buffer.from(s.words[o.file],"hex");assert.equal(hash(b),o.sha256);assert.equal(hash(b),c.geometryHash);gw=words(b);group="actual";
 }else if(c.geometry!==null){
  const g=gs[c.geometry],b=Buffer.from(g.a,"hex");assert.equal(hash(b),c.geometryHash);gw=words(b);group="generated";
  model=Array.from({length:w*h},(_,i)=>image(g.op,[i%w-(w-1)/2,Math.floor(i/w)-(h-1)/2],g.halfExtents,g.shapeLanes,g.normalMatrix,g.normalBlend).map(bits)).flat();
 }else{gw=c.words;group="spatial";}
 assert.equal(gw.length,w*h*4);
 const u=decodeAirBackgroundUniforms(Uint8Array.from(c.uniform),{layout:"base224",edr:c.edr,nativeFiniteBackground:true}),s=c.source.map(decode);
 const clamp=(x,m)=>Math.min(m-1,Math.max(0,x));
 function sample(uv,lod){
  if(c.sourceWidth===1)return s;
  const x=uv[0]*c.sourceWidth-.5,y=uv[1]*c.sourceHeight-.5,ix=Math.floor(x),iy=Math.floor(y),tx=x-ix,ty=y-iy;
  const get=(x,y,k)=>s[4*(clamp(y,c.sourceHeight)*c.sourceWidth+clamp(x,c.sourceWidth))+k];
  // Only the explicit single-level integer-texel shift experiment is claimed.
  return [0,1,2,3].map(k=>half((1-ty)*((1-tx)*get(ix,iy,k)+tx*get(ix+1,iy,k))+ty*((1-tx)*get(ix,iy+1,k)+tx*get(ix+1,iy+1,k))));
 }
 const at=(g,x,y)=>g.slice((y*w+x)*4,(y*w+x+1)*4);
 function point(g,x,y){
  const f=at(g,x,y),px=x&~1,py=y&~1,d=(x,y)=>decode(at(g,x,y)[0]);
  const dx=Math.abs(half(d(px+1,y)-d(px,y))),dy=Math.abs(half(d(x,py+1)-d(x,py)));
  const shadow=at(g,clamp(x+(group==="spatial"?0:1),w),y);
  return {uv:[Math.fround((x+.5)/w),Math.fround((y+.5)/h)],fieldWords:f,shadowWords:[shadow[0],shadow[3]],derivativeWidthWord:bits(dx+dy)};
 }
 const family=group==="spatial"?"refraction":c.name.split("-")[2],key=group+"/"+family,st=stats[key]??={cases:0,words:0,residuals:0,generatedWords:0,generatedResiduals:0};st.cases++;
 let residuals=[],generatedResiduals=[];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const p=point(gw,x,y),v=evaluate(p,u.uniforms,sample,c.bleed?u.bleed:null,u.finiteRefraction).rgba;
  const m=model?evaluate(point(model,x,y),u.uniforms,sample,c.bleed?u.bleed:null,u.finiteRefraction).rgba:null;
  partial+=v[3]>0&&v[3]<1;
  if(group==="actual"){nonUnitShadow+=p.shadowWords[1]!==0x3c00;overNormal+=p.fieldWords.slice(1,3).some(a=>Math.abs(decode(a))>1);}
  for(let k=0;k<4;k++){
   const i=(y*w+x)*4+k,a=raw.readUInt16LE(i*2),b=bits(v[k]);st.words++;total++;
   if(a!==b){st.residuals++;nativeResiduals++;residuals.push([i,b,a]);}
   if(m){const z=bits(m[k]);st.generatedWords++;modelTotal++;if(z!==a){st.generatedResiduals++;candidateResiduals++;generatedResiduals.push([i,z,a]);}}
  }
 }
 details.push({name:c.name,outputHash:hash(raw),residuals,generatedResiduals});
}
assert.equal(nativeResiduals,0);assert.equal(total,1982464);assert.equal(modelTotal,491520);
assert.ok(nonUnitShadow>0&&overNormal>0&&partial>0);
// Fail-closed explicit input test using real uniforms.
const r=rows[0].case,u=decodeAirBackgroundUniforms(Uint8Array.from(r.uniform),{layout:"base224",edr:r.edr,nativeFiniteBackground:true});
assert.throws(()=>evaluate({uv:[0,0],fieldWords:[0,0,0,0x3c00],shadowWords:[0,0x3d00],derivativeWidthWord:0},u.uniforms,()=>[0,0,0,1],null,u.finiteRefraction),RangeError);
const sources=["web/sampled-sdf-background-v1.mjs","web/air-optics.mjs","web/air-uniforms.mjs","web/native-field-image-v2.mjs","web/native-field.mjs","web/binary16.mjs","evidence/qualification/control-geometry-arithmetic-v2/heldout.json.gz","evidence/qualification/control-offscreen-state-lineage-v1/observations.json.gz",base+"/Optical.swift",base+"/observations.json.gz"];
const receipt={cases:rows.length,total,nativeResiduals,modelTotal,candidateResiduals,partial,nonUnitShadow,overNormal,stats,details,sourceHashes:Object.fromEntries(sources.map(p=>[p,hash(fs.readFileSync(path.join(root,p==="web/air-optics.mjs"?"benchmarks/baselines/control-lift-portal-v1-successor/web-air-optics.mjs.prior":p)))]))};
const dest=path.join(dir,"receipt.json");if(process.argv.includes("--record"))fs.writeFileSync(dest,JSON.stringify(receipt,null,2)+"\n");else assert.deepEqual(receipt,JSON.parse(fs.readFileSync(dest,"utf8")));
const {details:_,sourceHashes:__,...summary}=receipt;console.log(JSON.stringify(summary));
