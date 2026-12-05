import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
const native=process.env.LP_NATIVE==="1";
if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Apple silicon required");
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const report=await page.evaluate(async()=>{
  const {nativeCaptureDescriptor,Glass,glassEffect,ContinuousScene,createEvaluator,makeQuery,sample}=await import("/web/index.mjs");
  const scene=new ContinuousScene(64,64,Float32Array.from({length:64*64*4},(_,i)=>i%4===3?1:((i*29)%257)/256),{step:[3,3]});
  const gpu=await createEvaluator(scene,{kernel:"diamond"});
  try{
   const rows=[];
   for(const rawLayerScale of [.25,.5])for(const globalMipGate of [0,1])for(const readbackAffine of [[1,0,0,1],[1,0,1,1]]){
    const surfaceFlags=globalMipGate===1||rawLayerScale===.25&&readbackAffine[2]===0?2:130;
    const flags=surfaceFlags;
    const capture=nativeCaptureDescriptor({rawLayerScale,helperWidth:512,helperHeight:256,bounds:[13,-7,85,31],radius:4,otherRadius:12,readbackAffine,globalMipGate,surfaceFlags:flags});
    const surface=glassEffect({rect:[8,8,160,160],glass:Glass.regular,blurContext:{readbackAffine,preMipmapScale:capture.captureScale,surfaceFlags:capture.surfaceFlags}});
    for(const point of [[10.2,80.3],[16.5,11.2],[80.6,80.1]])rows.push({surface,point});
   }
   const actual=await gpu.evaluate(rows.map(({surface,point})=>makeQuery(surface,...point)));
   let max=0;
   rows.forEach(({surface,point},i)=>{
    const expected=sample(surface,scene,...point);
    for(let k=0;k<4;k++){
     const v=k<3&&actual[i*16+11]===0?0:actual[i*16+8+k];
     max=Math.max(max,Math.abs(v-expected[k]));
    }
   });
   return {queries:rows.length,maxAbsoluteError:max,adapter:gpu.adapter};
  }finally{gpu.dispose();}
 });
 assert.equal(report.queries,24);assert.ok(report.maxAbsoluteError<.005,JSON.stringify(report));
 if(native)assert.ok(!report.adapter.isFallbackAdapter&&/apple/i.test(JSON.stringify(report.adapter)),JSON.stringify(report.adapter));
 console.log(JSON.stringify({...report,native,scope:"resolved CPU capture scale to existing logical optical consumer; no native source texture claim"}));
}finally{await browser?.close();await server.close();}
