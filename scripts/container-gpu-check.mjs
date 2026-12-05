import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {mkdir,writeFile} from "node:fs/promises";
import {template,filterInputs} from "./resolved-filter-fixtures.mjs";
const native=process.env.LP_NATIVE==="1";
const server=await startServer();let browser;
try{
 const executablePath=process.env.LP_BROWSER;
 browser=await chromium.launch({...(executablePath?{executablePath}:{channel:"chromium"}),headless:!native||process.env.LP_NATIVE_HEADLESS==="1",args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async ({native,t,q})=>{
  const {Glass,glassEffect,glassEffectUnion,GlassEffectContainer,ContinuousScene,renderContainer,renderContainerReference,prepareVectorPath,rebaseContainer,AirMipSource,renderResolvedContainerBatchFrame,renderAirFrame,resolveMaterializationFilter}=await import("/web/index.mjs");
  const adapter=await navigator.gpu.requestAdapter();if(!adapter)throw Error("No GPU");
  const info={vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter};
  if(native&&(info.isFallbackAdapter||!/apple/i.test(JSON.stringify(info))))throw Error("Not Apple GPU");
  const scene=new ContinuousScene(8,8,Float64Array.from({length:256},(_,i)=>i%4===3?1:(i*17%127)/127),{step:[8,8]});
  const a=glassEffect({id:"a",rect:[4,4,40,30],glass:Glass.clear,shape:"capsule"}),b=glassEffect({id:"b",rect:[38,7,24,30],glass:Glass.clear,shape:"capsule"}),c=glassEffect({id:"c",rect:[20,10,40,24],glass:Glass.regular,shape:"circle"});
  const x=new GlassEffectContainer({spacing:8}).add(a).add(b).add(c);
  const path=prepareVectorPath([[[[-10,-10],[10,-10]],[[10,-10],[10,10]],[[10,10],[-10,10]],[[-10,10],[-10,-10]]]],{tolerance:.001});
  const d=glassEffect({id:"d",rect:[3,3,40,40],glass:Glass.clear,shape:"path",path});
  const vector=new GlassEffectContainer().add(d);
  const u=new GlassEffectContainer({spacing:0}).add(glassEffectUnion(glassEffect({id:"u1",rect:[0,0,40,40],glass:Glass.regular,shape:"capsule"}),"u")).add(glassEffectUnion(glassEffect({id:"u2",rect:[100,0,64,64],glass:Glass.regular,shape:"capsule"}),"u"));
  const split=new GlassEffectContainer({spacing:16}).add(glassEffect({id:"s1",rect:[0,0,24,24],glass:Glass.clear,shape:"capsule"})).add(glassEffect({id:"s2",rect:[31,0,64,64],glass:Glass.clear,shape:"capsule"}));
  let max=0,count=0;
  for(const [container,v] of [[x,{width:15,height:8,origin:[5.17,7.31],samples:2}],[x,{width:12,height:8,origin:[16.17,12.31],samples:4,magnification:2}],[vector,{width:8,height:8,origin:[15.19,15.21],samples:2}],[u,{width:8,height:8,origin:[66,16],samples:2}],[split,{width:16,height:8,origin:[16,6],samples:2}]]){
   const cpu=renderContainerReference(container,scene,v),gpu=await renderContainer(container,scene,v,{}, {backend:"gpu"});
   for(let i=0;i<cpu.length;i++){max=Math.max(max,Math.abs(cpu[i]-gpu[i]));count++;}
  }
  const anchor=[1e14,1e14],far=new GlassEffectContainer({spacing:8});
  for(const s of x.surfaces)far.add(glassEffect({...s,rect:[s.rect[0]+anchor[0],s.rect[1]+anchor[1],...s.rect.slice(2)]}));
  const view={width:2,height:2,origin:[anchor[0]+24,anchor[1]+17],magnification:1e6,samples:2},r=rebaseContainer(far,scene.withOrigin(anchor),view,{}, {anchor,originOffset:[1e-6,-1e-6]});
  const deep=await renderContainer(r.container,r.scene,r.viewport,r.state);
  const near=renderContainerReference(x,scene,{...view,origin:[24+1e-6,17-1e-6]});
  if(deep.some((v,i)=>v!==near[i]))throw Error("Rebased deep container mismatch");
  const airSource=AirMipSource.fromHalfWords([{width:64,height:64,words:Array.from({length:4096},(_,i)=>[0x3000+(i%16)*32,0x3800,0x3a00,0x3c00]).flat()}]);
  const shared=new GlassEffectContainer({spacing:16}).add(glassEffect({rect:[0,0,24,24],shape:"capsule"})).add(glassEffect({rect:[31,0,80,80],shape:"capsule",glass:Glass.regular.tint([1,0,0,1])}));
  const legacy=shared.backdropBatches()[0],g=shared.backdropDescriptors()[0].elements.map(e=>e.surface),view2={width:16,height:8,origin:[17,7],samples:2},opts={sourceRect:[-8,-8,128,128]};
  const ac=await renderResolvedContainerBatchFrame(g,16,airSource,Uint8Array.from(t),q,view2,{...opts,backend:"cpu"});
  const prior=await renderResolvedContainerBatchFrame(legacy,16,airSource,Uint8Array.from(t),q,view2,{...opts,backend:"cpu"});
  if(prior.rgba.some((v,i)=>v!==ac.rgba[i]))throw Error("Descriptor handoff changed legacy CPU output");
  const ag=await renderResolvedContainerBatchFrame(g,16,airSource,Uint8Array.from(t),q,view2,{...opts,backend:"gpu"});
  let airMax=0;for(let i=0;i<ac.rgba.length;i++)airMax=Math.max(airMax,Math.abs(ac.rgba[i]-ag.rgba[i]));
  if(airMax>2e-4)throw Error("Shared AIR mismatch "+airMax);
  const tintView={...view2,origin:[45,20]};
  const tb=await renderResolvedContainerBatchFrame(g,16,airSource,Uint8Array.from(t),q,tintView,{...opts,backend:"cpu"});
  const tc=await renderResolvedContainerBatchFrame(g,16,airSource,Uint8Array.from(t),q,tintView,{...opts,backend:"cpu",tintProjection:true});
  const tg=await renderResolvedContainerBatchFrame(g,16,airSource,Uint8Array.from(t),q,tintView,{...opts,backend:"gpu",tintProjection:true});
  let tintMax=0;for(let i=0;i<tc.rgba.length;i++)tintMax=Math.max(tintMax,Math.abs(tc.rgba[i]-tg.rgba[i]));
  if(tintMax>2e-4||tc.rgba.every((v,i)=>v===tb.rgba[i]))throw Error("Tint projection mismatch "+tintMax);
  let phaseMax=0,phaseChannels=0;
  for(const style of ["regular","clear"])for(const [p,geometry] of [[.43,.43],[.88,.48]]){
   const s=glassEffect({rect:[20,20,100,64],radii:[18,18,18,18],shape:"rounded-rectangle",glass:Glass[style]});
   const {pose,binding}=resolveMaterializationFilter(s,p,Uint8Array.from(t),q,geometry),v={width:8,height:6,origin:[17,38],samples:2};
   const opts2={sourceRect:opts.sourceRect,bleed:binding.bleed,shadowOffset:binding.uniforms.shadowOffset};
   const a=await renderAirFrame(pose.surface,airSource,binding.uniforms,v,{...opts2,backend:"cpu"}),b=await renderAirFrame(pose.surface,airSource,binding.uniforms,v,{...opts2,backend:"gpu"});
   for(let i=0;i<a.rgba.length;i++){phaseMax=Math.max(phaseMax,Math.abs(a.rgba[i]-b.rgba[i]));phaseChannels++;}
  }
  if(!Number.isFinite(phaseMax)||phaseMax>2e-4)throw Error("Materialization AIR mismatch "+phaseMax);
  return {max,count,phaseMax,phaseChannels,airMax,airChannels:ac.rgba.length,tintMax,tintChannels:tc.rgba.length,adapter:info,deepZoom:1e6,scope:"portable container composition at final subsamples; not native compositor"};
 },{native,t:[...template()],q:filterInputs(0)});
 assert.ok(result.max<.005,JSON.stringify(result));
 await mkdir("benchmark-output",{recursive:true});await writeFile("benchmark-output/container-gpu.json",JSON.stringify(result,null,2)+"\n");console.log(JSON.stringify(result));
}finally{await browser?.close();await server.close();}
