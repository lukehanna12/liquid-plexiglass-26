import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "../../scripts/serve.mjs";
import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
const native=process.env.LP_NATIVE==="1";
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async()=>{
  const {AirMipSource}=await import("/web/index.mjs"),{sliderThumbOptics}=await import("/web/native-controls.mjs");
  const {evaluateAirNoBleed}=await import("/web/air-optics.mjs"),{createAirOpticsEvaluator}=await import("/web/air-optics-gpu.mjs");
  const source=new AirMipSource([{width:2,height:2,values:[.1,.2,.3,1,.4,.2,.8,1,.3,.7,.1,1,.8,.5,.1,1]},{width:1,height:1,values:[.4,.4,.325,1]}]);
  const g=await createAirOpticsEvaluator(source,{reuse:true});let max=0,n=0;
  try{
   for(const d of [17.5,20,31])for(const scheme of ["light","dark"]){
    const u=sliderThumbOptics(scheme,[d*1.6,d],[0,0,64,64]).uniforms;
    const points=[];
    for(const distance of [-12,-10,-5,-1,-.01,0,.01,1,5])for(const coverage of [0,.25,1])for(const normal of [[1,0],[.6,.8]]){
     points.push({uv:[.4,.6],normal,distance,shadowDistance:distance,coverage,shadowShapeOpacity:1});
    }
    const out=await g.evaluate(points,u);
    points.forEach((p,i)=>{
     const a=evaluateAirNoBleed(p,u,(uv,lod)=>source.sample(uv,lod)).rgba;
     a.forEach((x,k)=>{const e=Math.abs(x-out[i].rgba[k]);if(!Number.isFinite(e)||e>2e-4)throw Error(JSON.stringify({d,scheme,p,k,x,y:out[i].rgba[k],e}));max=Math.max(max,e);n++;});
    });
   }
   return {adapter:g.adapter,channels:n,maxAbsoluteError:max,scope:"Portable CPU versus WGSL, not native framebuffer equivalence"};
  }finally{g.dispose();}
 });
 if(native){assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);}
 assert.equal(result.channels,1296);
 const paths=["web/native-controls.mjs","web/air-optics.mjs","web/air-optics-gpu.mjs","web/air-optics.wgsl","native/control-lift-portal-v1/gpu.mjs"];
 const sourceSHA256=Object.fromEntries(await Promise.all(paths.map(async p=>[p,createHash("sha256").update(await readFile(p)).digest("hex")])));
 console.log(JSON.stringify({native,...result,sourceSHA256}));
}finally{await browser?.close();await server.close();}
