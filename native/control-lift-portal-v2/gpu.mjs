import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "../../scripts/serve.mjs";
import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
const native=process.env.LP_NATIVE==="1",server=await startServer();
let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async()=>{
  const m=await import("/web/index.mjs"),{createControlSolidEvaluator}=await import("/web/control-gpu.mjs"),{createControlExecution,controlExecution}=await import("/web/control-execution.mjs");
  const g=await createControlSolidEvaluator(),adapter=g.adapter;g.dispose();
  const scene=new m.ContinuousScene(3,2,[.1,.2,.3,1,.4,.2,.8,.75,.3,.7,.1,1,.8,.5,.1,.5,.2,.7,.9,1,.9,.2,.1,1],{origin:[-50,-20],step:[100,100]});
  const sess=createControlExecution(),cases=[];
  try{
   for(const scheme of ["light","dark"]){
    for(const value of [.5,.503125,.34375,.74375]){
     const s=m.advanceNativeControl(m.nativeControlState("slider",{scheme,value,reduceMotion:true}),"down",0,{position:value,thumb:true});
     const l=m.nativeControlLayout(s,{rect:[0,30,180,16],time:.5,windowActive:true});
     cases.push(l);
    }
    for(const value of [0,1]){
     const s=m.advanceNativeControl(m.nativeControlState("glass-toggle",{scheme,value,reduceMotion:true}),"down",0,{position:value,thumb:true});
     cases.push(m.nativeControlLayout(s,{rect:[0,30,54,24],time:.5,windowActive:true}));
    }
    for(const width of [184.5,280.5,318]){
     const s=m.nativeControlState("toolbar-segmented",{scheme,count:3,selected:1});
     cases.push(m.nativeControlLayout(s,{rect:[0,30,width,36],windowActive:true}));
    }
   }
   let max=0,words=0,warmWords=0;
   for(const l of cases){
    const r=l.glass[0]?.rect??l.backdrop.rect;
    const v={origin:[r[0]-.5,r[1]+r[3]/2-3],width:8,height:6,samples:2};
    const a=await m.renderNativeControlFrame(l,scene,v,{backend:"cpu"}),b=await m.renderNativeControlFrame(l,scene,v,{backend:"gpu"}),c=await sess.frame(()=>m.renderNativeControlFrame(l,scene,v,{backend:"gpu",[controlExecution]:sess}));
    const bw=new Uint32Array(b.buffer),cw=new Uint32Array(c.buffer);
    for(let j=0;j<a.length;j++){
     const err=Math.abs(a[j]-b[j]);if(!Number.isFinite(err)||err>2e-4)throw Error(JSON.stringify({kind:l.kind,scheme:l.scheme,rect:r,index:j,cpu:a[j],gpu:b[j],err}));
     if(bw[j]!==cw[j])throw Error("cold/warm mismatch "+l.kind+" "+j);
     max=Math.max(max,err);words++;warmWords++;
    }
   }
   return {adapter,cases:cases.length,channels:words,exactColdWarmWords:warmWords,maxAbsoluteError:max,scope:"Portable CPU/WGSL composition, not native final framebuffer parity"};
  }finally{sess.dispose();}
 });
 if(native){assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);}
 assert.equal(result.cases,18);assert.equal(result.channels,3456);
 const paths=["web/native-controls.mjs","rust/native_controls.rs","web/air-optics.wgsl","native/control-lift-portal-v2/gpu.mjs"];
 const sourceSHA256=Object.fromEntries(await Promise.all(paths.map(async p=>[p,createHash("sha256").update(await readFile(p)).digest("hex")])));
 console.log(JSON.stringify({native,...result,sourceSHA256}));
}finally{await browser?.close();await server.close();}
