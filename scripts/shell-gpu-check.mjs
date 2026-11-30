import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {mkdir,writeFile} from "node:fs/promises";
const native=process.env.LP_NATIVE==="1";
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const report=await page.evaluate(async()=>{
  const {desktopWidget,appsGallery,dockLayout,notificationState,advanceNotification,notificationLayout,renderShellFrame,ContinuousScene,shellSourceFromScene,prepareVectorPath,nativeShellCapturedBinding,AirMipSource,shellLayout,shellNativeLayer}=await import("/web/index.mjs");
  const adapter=await navigator.gpu.requestAdapter();if(!adapter)throw Error("WebGPU unavailable");
  const scene=new ContinuousScene(1,1,[.2,.4,.6,1]);
  let count=0,lanes=0,maxError=0;
  for(const scheme of ["light","dark"]){
   let n=notificationState("banner",1);for(const e of ["show","arrive","hover"])n=advanceNotification(n,e);
   for(const q of [desktopWidget({scheme,active:false}),desktopWidget({scheme,active:true}),appsGallery({scheme}),dockLayout({scheme,length:200,separatorFractions:[.5]}),dockLayout({scheme,length:200,orientation:"left",separatorFractions:[.5]}),notificationLayout(n,{scheme}),notificationLayout(n,{scheme,subdued:true})]){
    const [x,y,w,h]=q.rect,origin=q.kind==="apps"?[59,11]:q.kind==="notification"?[q.regions.close[0]+10,q.regions.close[1]+10]:[x+w/2-.5,y+h/2-.5];
    for(const pos of q.kind==="apps"?[origin,[29,26],[76,26],[813,26]]:[origin]){
    const v={width:2,height:2,origin:pos,samples:1};
    const a=await renderShellFrame(q,scene,v,{backend:"cpu"}),b=await renderShellFrame(q,scene,v,{backend:"gpu"});
    for(let i=0;i<a.length;i++){const e=Math.abs(a[i]-b[i]);if(!Number.isFinite(e)||e>2e-3)throw Error("Shell parity "+JSON.stringify({kind:q.kind,i,a:a[i],b:b[i],e}));maxError=Math.max(maxError,e);lanes++;}
    count++;
    }
    if(q.kind==="dock"&&q.rect[2]>q.rect[3]){
     const varied=new ContinuousScene(5,3,Array.from({length:60},(_,i)=>i%4===3?1:(i%17)/16),{step:[50,50]});
     const v={width:2,height:2,origin:[99,29],samples:1};
     const a=await renderShellFrame(q,varied,v,{backend:"cpu"}),b=await renderShellFrame(q,varied,v,{backend:"gpu"});
     for(let i=0;i<a.length;i++){const e=Math.abs(a[i]-b[i]);if(!Number.isFinite(e)||e>2e-3)throw Error("Varied shell parity "+e);maxError=Math.max(maxError,e);lanes++;}count++;
    }
   }
   const source=shellSourceFromScene(scene);
   const variants=[
    [appsGallery({scheme}),"apps-search-ring","apps"],
    [dockLayout({scheme,length:200,separatorFractions:[.5]}),"dock-separator-0","dock"],
    [notificationLayout(n,{scheme}),"notification-close-x1","notification"],
    [appsGallery({scheme}),"apps-selected-category","apps"],
   ];
   for(const [q,id,profile] of variants){
    const l=q.layers.find(l=>l.id===id),[x,y,w,h]=l.rect;
    // Test the actual shell geometry and, for the category, a host vector mask.
    const path=id==="apps-selected-category"?prepareVectorPath([[[[x,y],[x+w,y]],[[x+w,y],[x+w,y+h]],[[x+w,y+h],[x,y]]]]):null;
    const foreground={[id]:{profile,source:source.source,sourceRect:source.sourceRect,lod:0,opacity:.8,preserveHue:false,path}};
    const pos=id==="apps-selected-category"?[x+w*.75,y+h*.2]:id==="apps-search-ring"?[l.ring[0]+l.ring[2]-.5,l.ring[1]-.5]:[x+w/2-.5,y+h/2-.5];
    const v={width:2,height:2,origin:pos,samples:1};
    const a=await renderShellFrame(q,scene,v,{backend:"cpu",foreground}),b=await renderShellFrame(q,scene,v,{backend:"gpu",foreground}),plain=await renderShellFrame(q,scene,v,{backend:"cpu"});
    if(!a.some((c,i)=>Math.abs(c-plain[i])>1e-4))throw Error("Foreground test did not exercise binding "+id);
    for(let i=0;i<a.length;i++){const e=Math.abs(a[i]-b[i]);if(!Number.isFinite(e)||e>2e-3)throw Error("Foreground shell parity "+JSON.stringify({id,i,e}));maxError=Math.max(maxError,e);lanes++;}count++;
   }
  }
  for(const scheme of ["light","dark"])for(const profile of ["notification","notification-subdued","dock","apps","widget","widget-subdued"]){
   const rect=[0,0,16,16],capture=nativeShellCapturedBinding(profile,scheme);
   const sourceRect=[-8,-8,1/capture.uniforms.displacementMatrix[0],-1/capture.uniforms.displacementMatrix[3]];
   const source=scheme==="dark"?AirMipSource.fromBGRA8Bytes([{width:2,height:2,values:[16,64,128,255,64,128,192,255,192,64,32,255,32,192,64,255]}]):AirMipSource.fromHalfWords([{width:2,height:2,words:[0x3400,0x3800,0x3a00,0x3c00,0x3800,0x3a00,0x3400,0x3c00,0x3a00,0x3400,0x3800,0x3c00,0x3400,0x3a00,0x3800,0x3c00]}]);
   const q=shellLayout("capture-fixture",rect,[shellNativeLayer("base",rect,3,scheme,profile)],{}),v={width:2,height:2,origin:[4,4],samples:1};
   const nativeSource={source,sourceRect,mapping:"captured"};
   const a=await renderShellFrame(q,scene,v,{backend:"cpu",nativeSource}),b=await renderShellFrame(q,scene,v,{backend:"gpu",nativeSource});
   for(let i=0;i<a.length;i++){const e=Math.abs(a[i]-b[i]);if(!Number.isFinite(e)||e>2e-3)throw Error("Captured mapping shell parity "+JSON.stringify({profile,scheme,i,e}));maxError=Math.max(maxError,e);lanes++;}count++;
  }
  return {adapter:{vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter},cases:count,lanes,maxError,scope:"Captured native background and vibrancy operands, explicit original or host source mapping, half/BGRA8 controls and analytic host foreground coverage; not native shell framebuffer equivalence."};
 });
 assert.equal(report.cases,42);assert.equal(report.lanes,672);
 if(native)assert.ok(report.adapter.vendor==="apple"&&!report.adapter.isFallbackAdapter);
 await mkdir("benchmark-output",{recursive:true});
 await writeFile("benchmark-output/"+(native?"native-":"")+"shell-gpu.json",JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify(report));
}finally{await browser?.close();await server.close();}
