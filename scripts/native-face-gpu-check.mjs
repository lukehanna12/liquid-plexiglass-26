import assert from "node:assert/strict";
import {chromium} from "playwright";
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {startServer} from "./serve.mjs";
const native=process.env.LP_NATIVE==="1";
const receipt=JSON.parse(await readFile("evidence/qualification/adaptive-face-binding/receipt.json","utf8"));
const bindings=receipt.runs.filter(x=>x.trace.rows.length).map(x=>({scheme:x.scheme,hex:x.trace.rows[0].faceHalfLE,gray:x.gray}));
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();
 await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async bindings=>{
  const {Glass,glassEffect,ContinuousScene,createEvaluator,createCanvasRenderer,makeQuery,renderReference,resolveSceneMaterial,decodeSRGB,render}=await import("/web/index.mjs");
  const {decodeFaceHalfRows}=await import("/web/dashboard-glass-material.js");
  const {pointReference}=await import("/web/gpu-evaluator.mjs");
  const canvas=document.createElement("canvas");canvas.width=16;canvas.height=16;
  let adapter,controls=0,words=0,mismatches=0,maxReferenceError=0,canvasBytes=0,maxCanvasCodeError=0,changedDefaultBytes=0;
  for(const {scheme,hex,gray} of bindings){
   const source=new ContinuousScene(1,1,[gray,gray,gray,1]);
   const compute=await createEvaluator(source,{kernel:"diamond",integrator:"direct"});
   const renderer=await createCanvasRenderer(canvas,source,{offscreen:true});
   try{
    adapter={vendor:renderer.adapter.vendor,architecture:renderer.adapter.architecture,isFallbackAdapter:renderer.adapter.isFallbackAdapter};
    for(const projection of ["presentation","air-background"]){
     const options={rect:[0,0,320,64],shape:"rectangle",glass:Glass.regular.appearance(scheme),projection};
     const base=glassEffect(options),surface=glassEffect({...options,nativeFaceBinding:hex});
     const explicit=[],direct=[],rows=decodeFaceHalfRows(hex);
     for(let i=0;i<121;i++){
      const x=150+(i%11),y=25+Math.floor(i/11);
      explicit.push(makeQuery(surface,x,y));const q=makeQuery(base,x,y);
      q.set(rows,28);q.logical.lanes.set(rows,28);direct.push(q);
     }
     const a=await compute.evaluate(explicit),b=await compute.evaluate(direct);
     const u=new Uint32Array(a.buffer,a.byteOffset,a.length),v=new Uint32Array(b.buffer,b.byteOffset,b.length);
     for(let i=0;i<u.length;i++){words++;if(u[i]!==v[i])mismatches++;}
     for(let i=0;i<explicit.length;i++){
      const expected=pointReference(explicit[i],source,{kernel:"diamond"});
      for(let k=8;k<12;k++)maxReferenceError=Math.max(maxReferenceError,Math.abs(expected[k]-a[i*16+k]));
     }
     const view={width:16,height:16,origin:[152,24],samples:1};
     renderer.draw(surface,view);const pixels=await renderer.readPixels();
     renderer.draw(base,view);const defaultPixels=await renderer.readPixels();
     const ref=renderReference(surface,source,view);
     const srgb=x=>{x=Math.max(0,Math.min(1,x));return x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;};
     if(pixels.length!==16*16*4)throw Error("Invalid frame");
     for(let i=0;i<pixels.length;i++){
      const code=Math.round((i%4===3?ref[i]:srgb(ref[i]))*255);
      canvasBytes++;maxCanvasCodeError=Math.max(maxCanvasCodeError,Math.abs(code-pixels[i]));
      if(pixels[i]!==defaultPixels[i])changedDefaultBytes++;
     }
     controls++;
    }
   }finally{renderer.dispose();compute.dispose();}
  }
  let automaticCases=0,automaticCanvasBytes=0,automaticMaxError=0;
  const makeSource=k=>{const v=decodeSRGB(k/32);return new ContinuousScene(2,2,Array.from({length:4},()=>[v,v,v,1]).flat());};
  const autoCanvas=await createCanvasRenderer(canvas,makeSource(0),{offscreen:true});
  try{
   for(const scheme of ["light","dark"])for(const k of [0,12,32]){
    const source=makeSource(k);
    autoCanvas.updateScene(source);
    const surface=glassEffect({rect:[0,0,320,64],shape:"capsule",glass:Glass.regular.appearance(scheme)});
    const explicit=resolveSceneMaterial(surface,source);
    if(explicit===surface)throw Error("Missing automatic binding");
    const view={width:16,height:16,origin:[152,24],samples:1};
    autoCanvas.draw(surface,view);const a=await autoCanvas.readPixels();
    autoCanvas.draw(explicit,view);const b=await autoCanvas.readPixels();
    for(let i=0;i<a.length;i++){if(a[i]!==b[i])throw Error("Automatic canvas binding mismatch");automaticCanvasBytes++;}
    const gpu=await render(surface,source,view,{}, {backend:"gpu"});
    const ref=renderReference(explicit,source,view);
    for(let i=0;i<gpu.length;i++)automaticMaxError=Math.max(automaticMaxError,Math.abs(gpu[i]-ref[i]));
    automaticCases++;
   }
  }finally{autoCanvas.dispose();}
  return {adapter,controls,words,mismatches,maxReferenceError,canvasBytes,maxCanvasCodeError,changedDefaultBytes,automaticCases,automaticCanvasBytes,automaticMaxError};
 },bindings);
 if(native)assert.ok(result.adapter.vendor==="apple"&&!result.adapter.isFallbackAdapter);
 assert.equal(result.controls,6);assert.equal(result.words,11616);assert.equal(result.mismatches,0);
 assert.equal(result.canvasBytes,6144);assert.ok(result.changedDefaultBytes>0);
 assert.ok(result.maxReferenceError<=.001,JSON.stringify(result));assert.ok(result.maxCanvasCodeError<=1,JSON.stringify(result));
 assert.equal(result.automaticCases,6);assert.equal(result.automaticCanvasBytes,6144);assert.ok(result.automaticMaxError<=.001,JSON.stringify(result));
 const report={native,...result,scope:"Explicit native half-row transport compared with direct query injection, CPU and offscreen canvas. Automatic finite grayscale lattice selection also checked. Not unrestricted material selection or whole-native-output equivalence."};
 await mkdir("benchmark-output",{recursive:true});
 await writeFile("benchmark-output/native-face-binding-"+(native?"apple":"swiftshader")+".json",JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify(report));
}finally{await browser?.close();await server.close();}
