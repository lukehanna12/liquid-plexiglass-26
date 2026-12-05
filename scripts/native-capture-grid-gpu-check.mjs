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
  const {nativeCaptureSurfaceDescriptor,nativeCaptureGridRect,Glass,glassEffect,ContinuousScene,createEvaluator,makeQuery,sample,renderAirFrame}=await import("/web/index.mjs");
  const {makeSource,controls}=await import("/demo/air-fixtures.mjs");
  const scene=new ContinuousScene(64,64,Float32Array.from({length:64*64*4},(_,i)=>i%4===3?1:((i*29)%257)/256),{step:[3,3]});
  const gpu=await createEvaluator(scene,{kernel:"diamond"});
  try{
   const rows=[];
   for(const rawLayerScale of [.25,.5])for(const globalMipGate of [0,1])for(const readbackAffine of [[1,0,0,1],[1,0,1,1]]){
    const surfaceFlags=globalMipGate===1||rawLayerScale===.25&&readbackAffine[2]===0?2:130;
    const capture=nativeCaptureSurfaceDescriptor({surface:{gateWords:[3,1],bounds:[13,-7,85,31],heightWord:31},rawLayerScale,preMipmapScale:globalMipGate===1?1:rawLayerScale,radius:4,otherRadius:12,readbackAffine,globalMipGate,surfaceFlags});
    if(!capture)throw Error("Unexpected Surface bypass");
    const surface=glassEffect({rect:[8,8,160,160],glass:Glass.regular,blurContext:{readbackAffine,preMipmapScale:capture.preMipmapScale,surfaceFlags:capture.surfaceFlags}});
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
   // Synthetic explicitly resolved sourceRect inputs. No assertion that the
   // native rectangle stage is the actual texture coordinate mapping.
   const rects=[2.5,1.3].map(step=>nativeCaptureGridRect([-8.3,-8.1,64.2,48.3],step));
   if(JSON.stringify(rects[0])===JSON.stringify(rects[1]))throw Error("Vacuous grid controls");
   const air=glassEffect({rect:[0,0,32,24],shape:"capsule"});
   const source=makeSource(),uniform=controls().uniforms[0];
   let frames=0,channels=0,gridError=0,changed=0;
   for(const density of [1,2]){
    const results=[];
    for(const sourceRect of rects){
     const viewport={width:16,height:12,origin:[-4,4],density,samples:2};
     const cpu=await renderAirFrame(air,source,uniform,viewport,{sourceRect,backend:"cpu"});
     const actual=await renderAirFrame(air,source,uniform,viewport,{sourceRect,backend:"gpu"});
     if(actual.backend!=="gpu"||cpu.rgba.length!==actual.rgba.length)throw Error("Unexpected grid GPU dispatch");
     for(let i=0;i<cpu.rgba.length;i++)gridError=Math.max(gridError,Math.abs(cpu.rgba[i]-actual.rgba[i]));
     if(!cpu.rgba.some(v=>v!==0))throw Error("Vacuous grid frame");
     results.push(cpu.rgba);frames++;channels+=cpu.rgba.length;
    }
    if(results[0].some((v,i)=>v!==results[1][i]))changed++;
   }
   return {queries:rows.length,maxAbsoluteError:max,gridFrames:frames,gridChannels:channels,gridMaxAbsoluteError:gridError,changedGridFrames:changed,adapter:gpu.adapter};
  }finally{gpu.dispose();}
 });
 assert.equal(report.queries,24);assert.ok(report.maxAbsoluteError<.005,JSON.stringify(report));
 assert.equal(report.gridFrames,4);assert.equal(report.changedGridFrames,2);assert.ok(report.gridMaxAbsoluteError<2e-4,JSON.stringify(report));
 if(native)assert.ok(!report.adapter.isFallbackAdapter&&/apple/i.test(JSON.stringify(report.adapter)),JSON.stringify(report.adapter));
 console.log(JSON.stringify({...report,native,scope:"explicit resolved Surface and synthetic grid sourceRect to portable optical consumer; no native source texture claim"}));
}finally{await browser?.close();await server.close();}
