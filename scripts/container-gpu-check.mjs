import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {mkdir,writeFile} from "node:fs/promises";
const native=process.env.LP_NATIVE==="1";
const server=await startServer();let browser;
try{
 const executablePath=process.env.LP_BROWSER;
 browser=await chromium.launch({...(executablePath?{executablePath}:{channel:"chromium"}),headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async native=>{
  const {Glass,glassEffect,glassEffectUnion,GlassEffectContainer,ContinuousScene,renderContainer,renderContainerReference,prepareVectorPath,rebaseContainer}=await import("/web/index.mjs");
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
  return {max,count,adapter:info,deepZoom:1e6,scope:"portable container composition at final subsamples; not native compositor"};
 },native);
 assert.ok(result.max<.005,JSON.stringify(result));
 await mkdir("benchmark-output",{recursive:true});await writeFile("benchmark-output/container-gpu.json",JSON.stringify(result,null,2)+"\n");console.log(JSON.stringify(result));
}finally{await browser?.close();await server.close();}
