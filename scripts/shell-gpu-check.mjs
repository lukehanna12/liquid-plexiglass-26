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
  const {desktopWidget,appsGallery,dockLayout,notificationState,advanceNotification,notificationLayout,renderShellFrame,ContinuousScene}=await import("/web/index.mjs");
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
  }
  return {adapter:{vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter},cases:count,lanes,maxError,scope:"Existing WebGPU glass path and analytic host foreground coverage. Captured native background operands with host-resolved geometry and source mapping; not native shell framebuffer equivalence."};
 });
 assert.equal(report.cases,22);assert.equal(report.lanes,352);
 if(native)assert.ok(report.adapter.vendor==="apple"&&!report.adapter.isFallbackAdapter);
 await mkdir("benchmark-output",{recursive:true});
 await writeFile("benchmark-output/"+(native?"native-":"")+"shell-gpu.json",JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify(report));
}finally{await browser?.close();await server.close();}
