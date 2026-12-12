import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "../../scripts/serve.mjs";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
const native=process.env.LP_NATIVE==="1",server=await startServer();
let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const prior=await readFile("benchmarks/baselines/control-lift-portal-optimization/web-native-controls.mjs.prior","utf8");
 const result=await page.evaluate(async prior=>{
  const now=await import("/web/native-controls.mjs"),{ContinuousScene}=await import("/web/index.mjs"),{createControlExecution,controlExecution}=await import("/web/control-execution.mjs"),{createControlSolidEvaluator}=await import("/web/control-gpu.mjs");
  const blob=URL.createObjectURL(new Blob([prior.replace(/from "\.\//g,'from "'+location.origin+'/web/')],{type:"text/javascript"}));
  const old=await import(blob);URL.revokeObjectURL(blob);
  const g=await createControlSolidEvaluator(),adapter=g.adapter;g.dispose();
  const scenes=[new ContinuousScene(3,2,[.1,.2,.3,1,.4,.2,.8,.75,.3,.7,.1,1,.8,.5,.1,.5,.2,.7,.9,1,.9,.2,.1,1],{origin:[-50,-20],step:[100,100]}),new ContinuousScene(1,1,[.7,.1,.4,1])];
  function layout(m,kind,w,scheme,value){
   let s=m.nativeControlState(kind,{scheme,count:3,value,selected:1,reduceMotion:true});
   if(kind!=="toolbar-segmented")s=m.advanceNativeControl(s,"down",0,{position:value,thumb:true});
   return m.nativeControlLayout(s,{rect:[.5,30,w,kind==="slider"?16:kind==="glass-toggle"?24:36],time:.5,windowActive:true});
  }
  const sessions=[createControlExecution(),createControlExecution()];
  let creates=0;const track={...sessions[1],get(kind,key,create){return sessions[1].get(kind,key,()=>{if(kind==="lift-capture")creates++;return create();});}};
  let words=0,oldMs=0,newMs=0;const timings=[];
  try{
   for(const [kind,w,scheme,value,si,repeats] of [["slider",180,"light",.5,0,3],["slider",180,"light",.5,1,2],["slider",180,"dark",.34375,1,2],["glass-toggle",54,"light",1,0,3],["toolbar-segmented",184.5,"light",0,0,2],["toolbar-segmented",318,"dark",0,1,2]]){
    const r=layout(now,kind,w,scheme,value),rect=r.glass[0]?.rect??r.backdrop.rect;
    const v=kind==="toolbar-segmented"?{origin:[rect[0]-1,rect[1]-.5],width:Math.ceil(w+2),height:4,samples:2}:{origin:[rect[0]-1,rect[1]-1],width:Math.ceil(rect[2]+2),height:Math.ceil(rect[3]+2),samples:1};
    for(let j=0;j<repeats;j++){
     let t=performance.now();const a=await sessions[0].frame(()=>old.renderNativeControlFrame(layout(old,kind,w,scheme,value),scenes[si],v,{backend:"gpu",[controlExecution]:sessions[0]}));const aa=performance.now()-t;
     t=performance.now();const b=await sessions[1].frame(()=>now.renderNativeControlFrame(layout(now,kind,w,scheme,value),scenes[si],v,{backend:"gpu",[controlExecution]:track}));const bb=performance.now()-t;
     const aw=new Uint32Array(a.buffer),bw=new Uint32Array(b.buffer);
     if(aw.length!==bw.length||aw.some((x,i)=>x!==bw[i]))throw Error("exact regression "+kind+"/"+scheme+"/"+j);
     words+=aw.length;oldMs+=aa;newMs+=bb;timings.push({kind,w,scheme,repeat:j,oldMs:aa,newMs:bb});
    }
   }
  }finally{sessions.forEach(s=>s.dispose());}
  return {adapter,words,creates,frames:timings.length,oldMs,newMs,timings};
 },prior);
 if(native){assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);}
 assert.equal(result.creates,4);assert.equal(result.frames,14);
 const paths=["web/native-controls.mjs","rust/native_controls.rs","native/control-lift-portal-v3/optimization-gpu.mjs","benchmarks/baselines/control-lift-portal-optimization/web-native-controls.mjs.prior"];
 const sourceSHA256=Object.fromEntries(await Promise.all(paths.map(async p=>[p,createHash("sha256").update(await readFile(p)).digest("hex")])));
 console.log(JSON.stringify({native,...result,sourceSHA256}));
}finally{await browser?.close();await server.close();}
