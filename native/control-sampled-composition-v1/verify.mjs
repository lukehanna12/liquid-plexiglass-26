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
const root=fileURLToPath(new URL("../../",import.meta.url)),base="evidence/qualification/control-sampled-composition-v1";
const read=p=>JSON.parse(gunzipSync(fs.readFileSync(path.join(root,p)))),hash=b=>createHash("sha256").update(b).digest("hex"),f=Math.fround;
const previous="evidence/qualification/control-sampled-mip-foreground-v1/observations.json.gz",statePath="evidence/qualification/control-offscreen-state-lineage-v1/observations.json.gz";
const data=read(previous),states=read(statePath),rows=read(base+"/observations.json.gz");
assert.equal(rows.length,72);
const sources=new Map(Object.entries(data.sources).map(([k,v])=>[k,AirMipSource.fromHalfWords(v.map((words,i)=>({width:32>>i,height:32>>i,words})))]));
const cases=new Map(data.cases.map(r=>[r.case.name,r])),geom=new Map(),outputs=new Map(),destinations=new Map();
let words=0,fragmentWords=0,partial=0,details=[];
for(const row of rows){
 const r=cases.get(row.original),c=r.case,o=c.origin,w=c.width,h=c.height;assert.deepEqual([w,h],[row.width,row.height]);assert.equal(row.a,row.b);assert.equal(r.a,r.b);
 if(!geom.has(c.geometryHash)){
  const s=states.find(r=>r.kind===o.kind),ev=s.events.find(e=>e.seq===o.seq);assert.equal(ev.file,o.file);assert.equal(ev.texture.id,o.id);
  const raw=Buffer.from(s.words[o.file],"hex");assert.equal(hash(raw),o.sha256);
  const a=Array.from({length:w*h*4},(_,i)=>raw.readUInt16LE(i*2)),uv=Buffer.from(data.coordinates[c.geometryHash].uva,"hex");
  assert.equal(data.coordinates[c.geometryHash].uva,data.coordinates[c.geometryHash].uvb);
  geom.set(c.geometryHash,{a,uv,tex:new NativeHalfTexture(w,h,a)});
 }
 const g=geom.get(c.geometryHash),src=sources.get(c.sourceKey),sample=(uv,lod)=>src.sample(uv,lod);
 const u=c.foreground?decodeAirForegroundUniforms(Uint8Array.from(c.uniform),{layout:"base80",edr:c.edr}):decodeAirBackgroundUniforms(Uint8Array.from(c.uniform),{layout:"base224",edr:c.edr,nativeFiniteBackground:true});
 const expected=Buffer.from(r.a,"hex"),out=Buffer.from(row.a,"hex");assert.equal(out.length,w*h*8);
 const d=(x,y)=>dec(g.a[(y*w+x)*4]),stage=Number(row.name.slice(-1));assert.equal(stage,Number(c.foreground));
 const prior=destinations.get(row.group);assert.equal(Boolean(prior),stage===1);
 const next=new Uint16Array(w*h*4);let fragments=outputs.get(row.original);
 if(!fragments){
  fragments=new Uint16Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=y*w+x,fieldWords=g.a.slice(i*4,i*4+4),px=x&~1,py=y&~1,dx=d(px+1,y)-d(px,y),dy=d(x,py+1)-d(x,py),uv=[g.uv.readFloatLE(i*16),g.uv.readFloatLE(i*16+4)];
   let v;
   if(c.foreground)v=fg({uv,fieldWords,derivativeWidth:f(Math.abs(dx)+Math.abs(dy))},u,sample);
   else {
    const sh=[0,3].map(k=>g.tex.sampleBits(f(uv[0]+u.uniforms.shadowOffset[0]),f(uv[1]+u.uniforms.shadowOffset[1]),k));
    v=bg({uv,fieldWords,shadowWords:sh,derivativeWidthWord:bits(Math.abs(half(dx))+Math.abs(half(dy)))},u.uniforms,sample,c.bleed?u.bleed:null,u.finiteRefraction).rgba;
   }
   const p=v.map(bits);for(let k=0;k<4;k++)assert.equal(p[k],expected.readUInt16LE((i*4+k)*2),row.original);
   fragments.set(p,i*4);fragmentWords+=4;
  }
  outputs.set(row.original,fragments);
 }
 for(let i=0;i<w*h;i++){
  const x=i%w,y=Math.floor(i/w),initial=[(x%5+1)/16,(y%3+1)/16,((x+y)%7+1)/32,.75].map(bits);
  const dst=prior?prior.slice(i*4,i*4+4):initial,fragment=fragments.slice(i*4,i*4+4);
  const p=nativeFiniteBlend("over",fragment,dst,[0,0,0,0],true).color0;
  for(let k=0;k<4;k++)assert.equal(p[k],out.readUInt16LE((i*4+k)*2),row.name+" point "+i);
  next.set(p,i*4);words+=4;partial+=p[3]>0&&p[3]<0x3c00;
 }
 destinations.set(row.group,next);
 details.push({name:row.name,original:row.original,outputHash:hash(out)});
}
assert.equal(words,2949120);assert.equal(destinations.size,36);assert.ok(partial>0);
const files=[previous,statePath,base+"/observations.json.gz",base+"/Compose.swift","web/sampled-sdf-background-v1.mjs","web/sampled-sdf-foreground-v1.mjs","web/compositor.mjs","web/air-mip-source.mjs","web/half-sampler.mjs","rust/sampled_optics.rs","tests/control_sampled_composition_v1.rs","native/control-sampled-composition-v1/build_fixture.py"];
const receipt={cases:72,compositions:36,words,fragmentWords,partial,details,sourceHashes:Object.fromEntries(files.map(p=>[p,hash(fs.readFileSync(path.join(root,p==="web/air-mip-source.mjs"?"benchmarks/baselines/control-interactive-execution-successor/web-air-mip-source.mjs.prior":p)))]))};
const dest=path.join(root,base,"receipt.json");if(process.argv.includes("--record"))fs.writeFileSync(dest,JSON.stringify(receipt,null,2)+"\n");else assert.deepEqual(receipt,JSON.parse(fs.readFileSync(dest,"utf8")));
const {details:_,sourceHashes:__,...summary}=receipt;console.log(summary);
