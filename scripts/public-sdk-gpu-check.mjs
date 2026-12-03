import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
const native=process.env.LP_NATIVE==="1";
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async()=>{
  const {glassEffectView,appKitGlassButtonEffect,toolbarBackgroundPlan,toolbarGlassBackground,sharedBackgroundVisibility,ContinuousScene,render}=await import("/web/index.mjs");
  const {createControlSolidEvaluator}=await import("/web/control-gpu.mjs");
  const e=await createControlSolidEvaluator(),adapter=e.adapter;e.dispose();
  const rect=[0,0,80,30],radii=[8,8,8,8],item=(id,appearance)=>({kind:"item",id,group:"a",eligible:true,automaticVisible:true,appearance});
  const groups=toolbarBackgroundPlan([item("a"),sharedBackgroundVisibility(item("b"),"hidden"),item("c",{style:"prominent",backgroundTintColor:[.2,.4,.9,.5]})]);
  const opts={rect,radii,scheme:"light"};
  if(toolbarGlassBackground(groups[1],opts)!==null)throw Error("hidden background rendered");
  const surfaces=[glassEffectView({rect}).surface,glassEffectView({rect,style:"clear",effectIsInteractive:true}).surface,appKitGlassButtonEffect(opts),toolbarGlassBackground(groups[0],opts),toolbarGlassBackground(groups[2],opts)];
  const scene=new ContinuousScene(2,2,[.2,.3,.4,1,.5,.3,.1,1,.7,.6,.5,1,.1,.2,.3,1],{step:[40,15]});
  const viewport={width:8,height:6,origin:[36,12],samples:2};
  let channels=0,max=0;
  for(const surface of surfaces){
   const a=await render(surface,scene,viewport,{}, {backend:"cpu"}),b=await render(surface,scene,viewport,{}, {backend:"gpu"});
   if(a.length!==b.length)throw Error("frame mismatch");
   for(let i=0;i<a.length;i++){const q=Math.abs(a[i]-b[i]);if(!Number.isFinite(q)||q>2e-4)throw Error("public SDK CPU/GPU mismatch "+q);max=Math.max(max,q);channels++;}
  }
  return {adapter,frames:surfaces.length,channels,maxAbsoluteError:max,scope:"Portable public descriptor rendering, not native toolbar visual equivalence"};
 });
 if(native)assert.ok(result.adapter.vendor==="apple"&&!result.adapter.isFallbackAdapter);
 assert.equal(result.frames,5);assert.equal(result.channels,960);
 console.log(JSON.stringify({native,...result}));
}finally{await browser?.close();await server.close();}
