import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {evaluateSampledSdfBackgroundV1 as bg,evaluateSampledSdfForegroundV1 as fg} from "../../web/index.mjs";
import {evaluateSampledSdfForegroundV1 as subpath} from "../../web/api-optics-background.mjs";
import {evaluateSampledSdfForegroundV1 as initial} from "./initial.mjs";
import {decodeAirBackgroundUniforms} from "../../web/air-uniforms.mjs";
import {decodeAirForegroundUniforms} from "../../web/air-foreground.mjs";
import {AirMipSource} from "../../web/air-mip-source.mjs";
import {NativeHalfTexture} from "../../web/half-sampler.mjs";
import {binary16Bits as bits,decodeBinary16 as dec} from "../../web/binary16.mjs";
import {half,nativeFma32 as F} from "../../web/native-field.mjs";
const root=fileURLToPath(new URL("../../",import.meta.url)),base="evidence/qualification/control-sampled-mip-foreground-v1";
const read=p=>JSON.parse(gunzipSync(fs.readFileSync(path.join(root,p))));
const hash=b=>createHash("sha256").update(b).digest("hex"),f=Math.fround,sat=x=>Math.max(0,Math.min(1,x));
const data=read(base+"/observations.json.gz"),states=read("evidence/qualification/control-offscreen-state-lineage-v1/observations.json.gz");
assert.equal(fg,subpath);assert.equal(data.cases.length,90);assert.equal(Object.keys(data.coordinates).length,6);
const geom=new Map(),stats={},details=[],coordDetails=[];
let uvDifferences=0,coordPoints=0,covDirect=0,covFused=0,alphaDirect=0,alphaFused=0;
for(const r of data.cases){
 const c=r.case,o=c.origin;
 if(geom.has(o.sha256))continue;
 const s=states.find(r=>r.kind===o.kind),e=s.events.find(e=>e.seq===o.seq);
 assert.equal(e.event,"snapshot");assert.equal(e.kind,"attachment");assert.equal(e.file,o.file);assert.equal(e.texture.id,o.id);
 const raw=Buffer.from(s.words[o.file],"hex"),w=c.width,h=c.height;
 assert.equal(hash(raw),o.sha256);assert.equal(hash(raw),c.geometryHash);assert.equal(raw.length,w*h*8);
 const words=Array.from({length:w*h*4},(_,i)=>raw.readUInt16LE(i*2));
 const coord=data.coordinates[o.sha256];assert.equal(coord.uva,coord.uvb);assert.equal(coord.geoma,coord.geomb);assert.equal(coord.coveragea,coord.coverageb);
 const uv=Buffer.from(coord.uva,"hex"),gd=Buffer.from(coord.geoma,"hex"),cv=Buffer.from(coord.coveragea,"hex");
 for(const b of [uv,gd,cv])assert.equal(b.length,w*h*16);
 const distance=(x,y)=>dec(words[(y*w+x)*4]);
 let uvDiff=0,direct=0,fused=0,ad=0,af=0;
 for(let i=0;i<w*h;i++){
  const x=i%w,y=Math.floor(i/w),px=x&~1,py=y&~1,d=distance(x,y),dx=distance(px+1,y)-distance(px,y),dy=distance(x,py+1)-distance(x,py);
  const v=[0,4,8,12].map(j=>uv.readFloatLE(i*16+j));
  assert.deepEqual(v.slice(0,2),v.slice(2));uvDiff+=v[0]!==f((x+.5)/w)||v[1]!==f((y+.5)/h);
  assert.deepEqual([0,4,8,12].map(j=>gd.readFloatLE(i*16+j)),[d,dx,dy,Math.abs(dx)+Math.abs(dy)]);
  const width=Math.max(Math.abs(dx)+Math.abs(dy),f(.0001)),op=dec(words[i*4+3]),a=sat(f(.5-f(d/width))),b=sat(F(-d,f(1/width),.5));
  direct+=a!==cv.readFloatLE(i*16);fused+=b!==cv.readFloatLE(i*16);
  const aa=z=>half(f(f(f(op*f(1/7))*z)*7));
  ad+=aa(a)!==cv.readFloatLE(i*16+4);af+=aa(b)!==cv.readFloatLE(i*16+4);
 }
 coordPoints+=w*h;uvDifferences+=uvDiff;covDirect+=direct;covFused+=fused;alphaDirect+=ad;alphaFused+=af;
 coordDetails.push({geometryHash:o.sha256,width:w,height:h,uvDiff,direct,fused,ad,af,uvHash:hash(uv),geometryProbeHash:hash(gd),coverageProbeHash:hash(cv)});
 geom.set(o.sha256,{words,uv,tex:new NativeHalfTexture(w,h,words),w,h});
}
assert.equal(uvDifferences,2048);assert.equal(alphaDirect,1);assert.equal(alphaFused,0);
const mips=new Map(Object.entries(data.sources).map(([k,v])=>[k,AirMipSource.fromHalfWords(v.map((words,i)=>({width:32>>i,height:32>>i,words})))]));
let bgWords=0,fgWords=0,initialIdealResiduals=0,initialResolvedResiduals=0,finalIdealResiduals=0,finalResolvedResiduals=0,nonzero=0,partial=0;
for(const r of data.cases){
 const c=r.case,g=geom.get(c.geometryHash),w=c.width,h=c.height;assert.equal(g.w,w);assert.equal(g.h,h);
 assert.equal(r.a,r.b);const raw=Buffer.from(r.a,"hex");assert.equal(raw.length,w*h*8);
 const src=mips.get(c.sourceKey),sample=(uv,lod)=>src.sample(uv,lod);
 const u=c.foreground?decodeAirForegroundUniforms(Uint8Array.from(c.uniform),{layout:"base80",edr:c.edr}):decodeAirBackgroundUniforms(Uint8Array.from(c.uniform),{layout:"base224",edr:c.edr,nativeFiniteBackground:true});
 const at=(x,y)=>g.words.slice(4*(y*w+x),4*(y*w+x)+4),d=(x,y)=>dec(at(x,y)[0]);
 const key=c.name.split("-").filter((_,i)=>i!==1).join("-"),st=stats[key]??={cases:0,words:0,resolvedResiduals:0,idealResiduals:0,initialIdealResiduals:0,initialResolvedResiduals:0};st.cases++;
 const residuals=[],initialResiduals=[],idealResiduals=[],initialResolved=[];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,fieldWords=at(x,y),px=x&~1,py=y&~1,dx=d(px+1,y)-d(px,y),dy=d(x,py+1)-d(x,py),uv=[g.uv.readFloatLE(i*16),g.uv.readFloatLE(i*16+4)],ideal=[f((x+.5)/w),f((y+.5)/h)];
  const same=uv[0]===ideal[0]&&uv[1]===ideal[1];
  let v,m,a0,a1;
  if(c.foreground){
   const derivativeWidth=f(Math.abs(dx)+Math.abs(dy)),p={uv,fieldWords,derivativeWidth};
   v=fg(p,u,sample);a1=initial(p,u,sample);m=same?v:fg({...p,uv:ideal},u,sample);a0=same?a1:initial({...p,uv:ideal},u,sample);fgWords+=4;
  }else{
   const p=uv=>{const q=[0,3].map(k=>g.tex.sampleBits(f(uv[0]+u.uniforms.shadowOffset[0]),f(uv[1]+u.uniforms.shadowOffset[1]),k));return {uv,fieldWords,shadowWords:q,derivativeWidthWord:bits(Math.abs(half(dx))+Math.abs(half(dy)))};};
   v=bg(p(uv),u.uniforms,sample,c.bleed?u.bleed:null,u.finiteRefraction).rgba;m=same?v:bg(p(ideal),u.uniforms,sample,c.bleed?u.bleed:null,u.finiteRefraction).rgba;a0=m;a1=v;bgWords+=4;
  }
  nonzero+=v[3]>0;partial+=v[3]>0&&v[3]<1;
  for(let k=0;k<4;k++){
   const j=i*4+k,a=raw.readUInt16LE(j*2),p=bits(v[k]),q=bits(m[k]),r0=bits(a0[k]),r1=bits(a1[k]);st.words++;
   if(p!==a){st.resolvedResiduals++;finalResolvedResiduals++;residuals.push([j,p,a]);}
   if(q!==a){st.idealResiduals++;finalIdealResiduals++;idealResiduals.push([j,q,a]);}
   if(r0!==a){st.initialIdealResiduals++;initialIdealResiduals++;initialResiduals.push([j,r0,a]);}
   if(r1!==a){st.initialResolvedResiduals++;initialResolvedResiduals++;initialResolved.push([j,r1,a]);}
  }
 }
 details.push({name:c.name,geometryHash:c.geometryHash,outputHash:hash(raw),residuals,idealResiduals,initialResiduals,initialResolved});
}
assert.equal(bgWords,1474560);assert.equal(fgWords,2211840);assert.equal(initialIdealResiduals,107);assert.equal(initialResolvedResiduals,15);assert.equal(finalResolvedResiduals,0);assert.ok(nonzero>0&&partial>0);
const sources=["web/sampled-sdf-background-v1.mjs","web/sampled-sdf-foreground-v1.mjs","web/air-foreground.mjs","web/air-uniforms.mjs","web/air-mip-source.mjs","web/half-sampler.mjs","web/native-field.mjs","web/binary16.mjs","native/control-sampled-mip-foreground-v1/initial.mjs","evidence/qualification/control-offscreen-state-lineage-v1/observations.json.gz",...fs.readdirSync(path.join(root,base)).filter(p=>p!=="receipt.json").map(p=>base+"/"+p)];
const receipt={cases:data.cases.length,bgWords,fgWords,initialIdealResiduals,initialResolvedResiduals,finalIdealResiduals,finalResolvedResiduals,nonzero,partial,coordPoints,uvDifferences,covDirect,covFused,alphaDirect,alphaFused,stats,coordDetails,details,sourceHashes:Object.fromEntries(sources.map(p=>[p,hash(fs.readFileSync(path.join(root,p==="web/air-mip-source.mjs"?"benchmarks/baselines/control-interactive-execution-successor/web-air-mip-source.mjs.prior":p)))]))};
const dest=path.join(root,base,"receipt.json");if(process.argv.includes("--record"))fs.writeFileSync(dest,JSON.stringify(receipt,null,2)+"\n");else assert.deepEqual(receipt,JSON.parse(fs.readFileSync(dest,"utf8")));
const {details:_,sourceHashes:__,...summary}=receipt;console.log(JSON.stringify(summary));
