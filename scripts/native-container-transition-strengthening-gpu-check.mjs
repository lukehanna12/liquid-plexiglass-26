import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {fixtures} from "./background-v1-fixtures.mjs";
import {orderedTransferFixtures,morphFixtures} from "./container-transition-strengthening-fixtures.mjs";
import {template,filterInputs} from "./resolved-filter-fixtures.mjs";
import {createHash} from "node:crypto";
import {readFileSync,writeFileSync} from "node:fs";
const native=process.env.LP_NATIVE==="1";
if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Apple silicon required");
const server=await startServer();let browser;
const path="evidence/qualification/native-container-transition-strengthening-v1/";
try{
 browser=await chromium.launch({channel:"chromium",headless:true,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const groups=new Map();
 for(const r of fixtures(path+"optical-replay.tsv")){if(!groups.has(r.key))groups.set(r.key,[]);groups.get(r.key).push(r);}
 let words=0,cases=0,residuals=[],adapter;
 for(const rs of groups.values()){
  const r=await page.evaluate(async({levels,rows})=>{
   const {AirMipSource,createAirOpticsEvaluator,decodeNativeBindingV1,unpackNativeBindingV1}=await import("/web/index.mjs");
   const {binary16Bits}=await import("/web/binary16.mjs");
   const gpu=await createAirOpticsEvaluator(AirMipSource.fromHalfWords(levels));let words=0,residuals=[];
   try{
    for(const c of rows){
     const bytes=Uint8Array.from(c.hex.match(/../g),x=>parseInt(x,16)),route={layout:"sdf272",edrWord:c.edrWord,bleedPositive:false,nativeFiniteBackground:true};
     const b=decodeNativeBindingV1(unpackNativeBindingV1(bytes,route.layout),route);
     const raw=await gpu.evaluateBinding(c.points,bytes,route),norm=await gpu.evaluate(c.points,b.uniforms,b.bleed,b.finiteRefraction);
     for(let i=0;i<raw.length;i++)for(let j=0;j<4;j++){
      const a=binary16Bits(raw[i].rgba[j]),b=binary16Bits(norm[i].rgba[j]),w=c.want[i][j];
      if(a!==w||b!==w)residuals.push([c.name,i,j,a,b,w]);words++;
     }
    }
    return {words,residuals,adapter:gpu.adapter};
   }finally{gpu.dispose();}
  },{levels:rs[0].levels,rows:rs.map(({levels,...r})=>r)});
  words+=r.words;residuals.push(...r.residuals);cases+=rs.length;adapter=r.adapter;
 }
 const transfer=await page.evaluate(async ({rows,morphs,bytes,inputs})=>{
  const {nativeResolvedContainerTransfer,nativeResolvedContainerMorph,resolveNativeContainerTransferBinding,unpackNativeBindingV1,AirMipSource,Glass,glassEffect,renderAirUnionFrame}=await import("/web/index.mjs");
  const src=AirMipSource.fromHalfWords([{width:64,height:64,words:Array.from({length:4096},(_,i)=>[0x3000+(i%16)*32,0x3800,0x3a00,0x3c00]).flat()}]);
  let channels=0,maxAbsoluteError=0,branches=0,nonzero=0,changed=0,morphFrames=0;const hashes=new Set();
  const render=async(b,q)=>{
   const binding=resolveNativeContainerTransferBinding(b,unpackNativeBindingV1(Uint8Array.from(bytes),"sdf272"),inputs).normalized;
   const geometry=b.members.map(m=>glassEffect({id:m.id,rect:m.rect,shape:"rounded-rectangle",radii:Array(4).fill(m.cornerRadius),glass:Glass[q.style??"regular"].appearance(q.scheme)}));
   const v={width:8,height:4,origin:[b.members[0].rect[0]-3,b.members[0].rect[1]+10],samples:2};
   const opts={sourceRect:[0,0,480,320],bleed:binding.bleed,shadowOffset:binding.uniforms.shadowOffset};
   const cpu=await renderAirUnionFrame(geometry,q.spacing,src,binding.uniforms,v,{...opts,backend:"cpu"});
   const gpu=await renderAirUnionFrame(geometry,q.spacing,src,binding.uniforms,v,{...opts,backend:"gpu"});
   for(let i=0;i<cpu.rgba.length;i++){if(!Number.isFinite(cpu.rgba[i])||!Number.isFinite(gpu.rgba[i]))throw Error("Nonfinite transition output");maxAbsoluteError=Math.max(maxAbsoluteError,Math.abs(cpu.rgba[i]-gpu.rgba[i]));channels++;}
   if(cpu.rgba.some(x=>x!==0))nonzero++;
   const h=JSON.stringify(Array.from(cpu.rgba));hashes.add(h);branches++;return h;
  };
  for(const q of rows){
   const outputs=[];
   for(const b of nativeResolvedContainerTransfer(q))outputs.push(await render(b,q));
   if(outputs[0]!==outputs[1])changed++;
  }
  for(const q of morphs){await render(nativeResolvedContainerMorph(q),q);morphFrames++;}
  return {channels,maxAbsoluteError,branches,nonzero,distinct:hashes.size,changed,frames:rows.length,morphFrames};
 },{rows:[0,15,30,60].map(i=>orderedTransferFixtures()[i]),morphs:morphFixtures().filter(q=>q.frame===2&&((q.name==="discovery-dark"||q.name==="held-light")&&[3,12].includes(q.stage)||q.name==="grid-light"&&[1,5].includes(q.stage)||q.name==="prior-discovery-dark"||q.name==="prior-held-light")),bytes:Array.from(template()),inputs:filterInputs(0)});
 if(native)assert.ok(adapter.vendor==="apple"&&!adapter.isFallbackAdapter);
 const hash=p=>createHash("sha256").update(readFileSync(new URL("../"+p,import.meta.url))).digest("hex");
 const result={native,adapter,cases,words,exact:words-residuals.length,residuals,transfer,sourceSHA256:Object.fromEntries(["web/api-core.mjs","web/native-filter.mjs","web/air-optics.wgsl","web/air-optics.mjs","rust/public.rs",path+"transfer.tsv",path+"morph.tsv",path+"optical-replay.tsv"].map(p=>[p,hash(p)])),scope:"Owned normalized dead-ramp finite raw/normalized WGSL comparison to native raw direct readback from automatically derived geometry and blur operands; separately rendered actual morph and ordered transfer geometry, explicit owned source and matrix inputs, no original compositor output claim."};
 console.log(JSON.stringify({...result,residuals:residuals.slice(0,10)}));
 assert.equal(cases,54);assert.equal(words,55296);assert.deepEqual(residuals,[]);
 assert.equal(transfer.frames,4);assert.equal(transfer.morphFrames,8);assert.equal(transfer.branches,16);assert.equal(transfer.channels,2048);assert.equal(transfer.nonzero,16);assert.equal(transfer.changed,4);assert.ok(transfer.maxAbsoluteError<=2e-4);
 if(process.env.LP_TRANSITION_EVIDENCE)writeFileSync(process.env.LP_TRANSITION_EVIDENCE,JSON.stringify(result,null,2)+"\n");
}finally{await browser?.close();await server.close();}
