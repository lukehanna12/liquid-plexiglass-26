import assert from "node:assert/strict";
import {chromium} from "playwright";
import {readFile,writeFile} from "node:fs/promises";
import {startServer} from "./serve.mjs";
const native=process.env.LP_NATIVE==="1";
const controls=(await readFile("evidence/qualification/native-clear-half-face/center-rows.txt","utf8")).trim().split("\n").map(line=>{
 const [scheme,shape,w,h,r,g,b,R,G,B]=line.split(" ");
 return {scheme,shape:shape==="rounded"?"rounded-rectangle":shape,size:[+w,+h],source:[+r,+g,+b],expected:[+R,+G,+B,255]};
});
controls.push(...(await readFile("evidence/qualification/native-clear-half-face/gray-center-rows.txt","utf8")).trim().split("\n").map(line=>{
 const [scheme,v,c,R,G,B]=line.split(" ");
 return {scheme,shape:"capsule",size:[48,20],source:[+v,+v,+v],encoded:true,expected:[+R,+G,+B,255]};
}));
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async controls=>{
  const {Glass,glassEffect,ContinuousScene,createCanvasRenderer,decodeSRGB,renderReference}=await import("/web/index.mjs");
  const canvas=document.createElement("canvas");canvas.width=1;canvas.height=1;
  const makeSource=(c,encoded=false)=>new ContinuousScene(1,1,[...c.map(v=>decodeSRGB(encoded?v:v/255)),1]);
  const renderer=await createCanvasRenderer(canvas,makeSource([0,0,0]),{offscreen:true});
  let bytes=0,errors=0,max=0;const mismatches=[];
  try{
   for(const c of controls){
    const src=makeSource(c.source,c.encoded);renderer.updateScene(src);
    const s=glassEffect({rect:[0,0,...c.size],shape:c.shape,glass:Glass.clear.appearance(c.scheme)});
    const view={width:1,height:1,origin:[c.size[0]/2,c.size[1]/2],samples:1};
    renderer.draw(s,view);const a=await renderer.readPixels();
    for(let i=0;i<4;i++){const d=Math.abs(a[i]-c.expected[i]);bytes++;errors+=d;max=Math.max(max,d);if(d&&mismatches.length<10)mismatches.push({c,i,actual:a[i]});}
   }
   return {adapter:{vendor:renderer.adapter.vendor,architecture:renderer.adapter.architecture,isFallbackAdapter:renderer.adapter.isFallbackAdapter},controls:controls.length,bytes,errors,max,mismatches};
  }finally{renderer.dispose();}
 },controls);
 console.log(JSON.stringify({native,...result}));assert.equal(result.controls,1736);assert.equal(result.bytes,6944);assert.equal(result.errors,0);
 if(native){assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);}
 if(process.env.LP_CLEAR_EVIDENCE)await writeFile(process.env.LP_CLEAR_EVIDENCE,JSON.stringify({native,...result},null,2)+"\n");
}finally{await browser?.close();await server.close();}
