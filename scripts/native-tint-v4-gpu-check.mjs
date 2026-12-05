import assert from "node:assert/strict";
import {chromium} from "playwright";
import {readFile,writeFile} from "node:fs/promises";
import {startServer} from "./serve.mjs";
const native=process.env.LP_NATIVE==="1";
if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Apple silicon required");
const rows=JSON.parse(await readFile("evidence/qualification/native-tint-v4/replay.json","utf8"));
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native||process.env.LP_NATIVE_HEADLESS==="1",args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async rows=>{
  const {createNativeCompositorEvaluator,resolvedMaterialColor,Glass,glassEffect,ContinuousScene,decodeSRGB,render,createCanvasRenderer,renderReference}=await import("/web/index.mjs");
  const e=await createNativeCompositorEvaluator();
  try{
   const query=r=>({kind:r.format==="byte"?"inactiveUniformTintBytes":"inactiveUniformTint",...r.options});
   const out=await e.evaluate(rows.map(query));let nativeWords=0,composedWords=0,temporalWords=0;
   for(const [i,r] of rows.entries()){
    if(out[i].color0.some((w,j)=>w!==r.expected[j])||out[i].color1.some(w=>w!==0))throw Error("exact native v4 word mismatch "+r.case+" "+JSON.stringify(out[i])+" expected "+r.expected);
    nativeWords+=4;if(r.options.resolvedFace)temporalWords+=4;
   }
   const composed=rows.filter(r=>r.input).map(r=>{
    const i=r.input,color=resolvedMaterialColor(i.space,i.rgba,i.factors,i.headroom??null);
    return {query:{...query(r),color},expected:r.expected};
   });
   const joined=await e.evaluate(composed.map(r=>r.query));
   for(const [i,r] of composed.entries()){
    if(joined[i].color0.some((w,j)=>w!==r.expected[j]))throw Error("composed public color join mismatch "+i);
    composedWords+=4;
   }
   // Independent ordinary GPU rendering path, not the compositor query.
   // Representative all geometry/style/scheme cases, including source mutation.
   const seen=new Set(),controls=[];
   for(const r of rows){
    const o=r.options,key=[o.style,o.scheme,o.shape,...o.size].join(":");
    if(r.format!=="byte"||!o.color||seen.has(key))continue;seen.add(key);controls.push(r);
   }
   let publicWords=0,canvasBytes=0;const canvas={width:1,height:1};
   const toScene=r=>new ContinuousScene(1,1,[...r.options.source.slice(0,3).map(x=>decodeSRGB(x/255)),1]);
   const c=await createCanvasRenderer(canvas,toScene(controls[0]),{offscreen:true});
   try{
    for(const r of controls){
     const o=r.options,[w,h]=o.size,scene=toScene(r),surface=glassEffect({rect:[20,30,w,h],shape:o.shape,glass:new Glass({style:o.style,scheme:o.scheme,tint:[.2,.7,.4,o.color.linearRGBA[3]]}),windowActive:false});
     const view={width:1,height:1,origin:[20+w/2-.5,30+h/2-.5],samples:1};
     const expected=[...r.expected.slice(0,3).map(x=>Math.fround(decodeSRGB(x/255))),1];
     const cpu=renderReference(surface,scene,view),gpu=await render(surface,scene,view,{}, {backend:"gpu"});
     if(cpu.some((x,i)=>x!==expected[i])||gpu.some((x,i)=>x!==expected[i]))throw Error("ordinary linear output mismatch "+r.case+" "+[...gpu]+" expected "+expected);
     publicWords+=4;
     c.updateScene(scene);c.draw(surface,view);const bytes=await c.readPixels();
     if(bytes.some((x,i)=>x!==r.expected[i]))throw Error("ordinary canvas byte mismatch "+r.case+" "+[...bytes]+" expected "+r.expected);
     canvasBytes+=4;
    }
   }finally{c.dispose();}
   return {adapter:e.adapter,cases:rows.length,nativeWords,composedWords,temporalWords,publicWords,canvasBytes,publicCases:controls.length};
  }finally{e.dispose()}
 },rows);
 if(native)assert.ok(result.adapter.vendor==="apple"&&!result.adapter.isFallbackAdapter);
 assert.equal(result.nativeWords,rows.length*4);assert.equal(result.temporalWords,399*4*4);assert.equal(result.publicCases,36);
 console.log(JSON.stringify({native,...result}));if(process.env.LP_TINT_EVIDENCE)await writeFile(process.env.LP_TINT_EVIDENCE,JSON.stringify({native,...result},null,2)+"\n");
}finally{await browser?.close();await server.close();}
