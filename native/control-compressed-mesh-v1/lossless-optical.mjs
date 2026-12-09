import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {evaluateSampledSdfBackgroundV1 as bg,evaluateSampledSdfForegroundV1 as fg,nativeFiniteBlend} from "../../web/index.mjs";
import {decodeAirBackgroundUniforms} from "../../web/air-uniforms.mjs";
import {decodeAirForegroundUniforms} from "../../web/air-foreground.mjs";
import {AirMipSource} from "../../web/air-mip-source.mjs";
import {NativeHalfTexture} from "../../web/half-sampler.mjs";
import {binary16Bits as bits,decodeBinary16 as dec} from "../../web/binary16.mjs";
import {half} from "../../web/native-field.mjs";
const root=fileURLToPath(new URL("../../",import.meta.url)),base="evidence/qualification/control-compressed-mesh-v1";
const read=p=>JSON.parse(gunzipSync(fs.readFileSync(path.join(root,p)))),hash=b=>createHash("sha256").update(b).digest("hex"),f=Math.fround;
const data=read("evidence/qualification/control-sampled-mip-foreground-v1/observations.json.gz"),comp=read("evidence/qualification/control-sampled-composition-v1/observations.json.gz"),uvData=read("evidence/qualification/control-uv-webgpu-v1/observations.json.gz"),asm=read(base+"/assembly.json.gz"),states=read("evidence/qualification/control-offscreen-state-lineage-v1/observations.json.gz");
const geo=new Map(),srcs=new Map(Object.entries(data.sources).map(([k,v])=>[k,AirMipSource.fromHalfWords(v.map((words,i)=>({width:32>>i,height:32>>i,words})))]));
let fieldResiduals=0,fieldWords=0;
for(const r of asm.filter(r=>r.case.origin)){
 const c=r.case,o=c.origin,w=c.width,h=c.height,raw=Buffer.from(r.a0,"hex");
 assert.equal(r.a0,r.b0);
 const s=states.find(s=>s.kind===o.kind),expected=Buffer.from(s.words[o.file],"hex");assert.equal(hash(expected),o.sha256);
 const uv=Buffer.from(uvData.find(r=>r.name===w+"x"+h+"-0-uv.bin").bytes,"hex");
 assert.equal(uv.toString("hex"),data.coordinates[o.sha256].uva);
 const words=Array.from({length:w*h*4},(_,i)=>raw.readUInt16LE(i*2)),diff=words.filter((v,i)=>v!==expected.readUInt16LE(i*2)).length;
 geo.set(o.sha256,{words,uv,tex:new NativeHalfTexture(w,h,words),diff});fieldResiduals+=diff;fieldWords+=words.length;
}
assert.equal(fieldWords,245760);assert.equal(fieldResiduals,19964);
let details=[],stats={bg:{words:0,residuals:0,exactGeometryWords:0,exactGeometryResiduals:0,maxAbsolute:0,squaredError:0},fg:{words:0,residuals:0,exactGeometryWords:0,exactGeometryResiduals:0,maxAbsolute:0,squaredError:0}},outputs=new Map();
for(const r of data.cases){
 const c=r.case,g=geo.get(c.geometryHash),w=c.width,h=c.height,expected=Buffer.from(r.a,"hex"),src=srcs.get(c.sourceKey),sample=(uv,lod)=>src.sample(uv,lod);
 const u=c.foreground?decodeAirForegroundUniforms(Uint8Array.from(c.uniform),{layout:"base80",edr:c.edr}):decodeAirBackgroundUniforms(Uint8Array.from(c.uniform),{layout:"base224",edr:c.edr,nativeFiniteBackground:true});
 const st=stats[c.foreground?"fg":"bg"],d=(x,y)=>dec(g.words[(y*w+x)*4]),out=new Uint16Array(w*h*4),residuals=[];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,fieldWords=g.words.slice(i*4,i*4+4),px=x&~1,py=y&~1,dx=d(px+1,y)-d(px,y),dy=d(x,py+1)-d(x,py),uv=[g.uv.readFloatLE(i*16),g.uv.readFloatLE(i*16+4)];
  let v;
  if(c.foreground)v=fg({uv,fieldWords,derivativeWidth:f(Math.abs(dx)+Math.abs(dy))},u,sample);
  else {const sh=[0,3].map(k=>g.tex.sampleBits(f(uv[0]+u.uniforms.shadowOffset[0]),f(uv[1]+u.uniforms.shadowOffset[1]),k));v=bg({uv,fieldWords,shadowWords:sh,derivativeWidthWord:bits(Math.abs(half(dx))+Math.abs(half(dy)))},u.uniforms,sample,c.bleed?u.bleed:null,u.finiteRefraction).rgba;}
  const p=v.map(bits);out.set(p,i*4);
  for(let k=0;k<4;k++){const j=i*4+k,ref=expected.readUInt16LE(j*2);st.words++;if(g.diff===0)st.exactGeometryWords++;if(p[k]!==ref){st.residuals++;const err=Math.abs(dec(p[k])-dec(ref));st.maxAbsolute=Math.max(st.maxAbsolute,err);st.squaredError+=err*err;if(g.diff===0)st.exactGeometryResiduals++;if(residuals.length<16)residuals.push([j,p[k],ref]);}}
 }
 outputs.set(c.name,{out,w,h,diff:g.diff});details.push({name:c.name,geometryHash:c.geometryHash,geometryResiduals:g.diff,residuals});
}
assert.equal(stats.bg.words,1474560);assert.equal(stats.fg.words,2211840);assert.equal(stats.bg.exactGeometryResiduals,0);assert.equal(stats.fg.exactGeometryResiduals,0);
const destinations=new Map(),composition={words:0,residuals:0,exactGeometryWords:0,exactGeometryResiduals:0,maxAbsolute:0,squaredError:0},compDetails=[];
for(const r of comp){
 const {out,w,h,diff}=outputs.get(r.original),expected=Buffer.from(r.a,"hex"),prior=destinations.get(r.group),next=new Uint16Array(w*h*4),residuals=[];
 for(let i=0;i<w*h;i++){
  const x=i%w,y=Math.floor(i/w),initial=[(x%5+1)/16,(y%3+1)/16,((x+y)%7+1)/32,.75].map(bits);
  const dst=prior?prior.slice(i*4,i*4+4):initial,p=nativeFiniteBlend("over",out.slice(i*4,i*4+4),dst,[0,0,0,0],true).color0;next.set(p,i*4);
  for(let k=0;k<4;k++){const j=i*4+k,v=expected.readUInt16LE(j*2);composition.words++;if(diff===0)composition.exactGeometryWords++;if(p[k]!==v){composition.residuals++;const err=Math.abs(dec(p[k])-dec(v));composition.maxAbsolute=Math.max(composition.maxAbsolute,err);composition.squaredError+=err*err;if(diff===0)composition.exactGeometryResiduals++;if(residuals.length<16)residuals.push([j,p[k],v]);}}
 }
 destinations.set(r.group,next);compDetails.push({name:r.name,geometryResiduals:diff,residuals});
}
assert.equal(composition.words,2949120);assert.equal(composition.exactGeometryResiduals,0);
for(const s of [...Object.values(stats),composition])s.rmse=Math.sqrt(s.squaredError/s.words);
const summary={fieldWords,fieldResiduals,stats,composition};
const sources=["web/sampled-control-mesh-v1.mjs","web/sampled-sdf-background-v1.mjs","web/sampled-sdf-foreground-v1.mjs","web/air-uniforms.mjs","web/air-foreground.mjs","web/half-sampler.mjs","web/compositor.mjs",base+"/assembly.json.gz","evidence/qualification/control-sampled-mip-foreground-v1/observations.json.gz","evidence/qualification/control-sampled-composition-v1/observations.json.gz","evidence/qualification/control-uv-webgpu-v1/observations.json.gz","evidence/qualification/control-offscreen-state-lineage-v1/observations.json.gz"];
const receipt={...summary,details,compDetails,sourceHashes:Object.fromEntries(sources.map(p=>[p,hash(fs.readFileSync(path.join(root,p)))]))};
const dest=path.join(root,base,"lossless-optical-receipt.json");if(process.argv.includes("--record"))fs.writeFileSync(dest,JSON.stringify(receipt,null,2)+"\n");else assert.deepEqual(receipt,JSON.parse(fs.readFileSync(dest,"utf8")));
console.log(JSON.stringify(summary,null,2));
