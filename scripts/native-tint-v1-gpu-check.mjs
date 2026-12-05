import assert from "node:assert/strict";
import {chromium} from "playwright";
import {readFile,writeFile} from "node:fs/promises";
import {startServer} from "./serve.mjs";
const native=process.env.LP_NATIVE==="1";
if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Apple silicon required");
const root="evidence/qualification/native-tint-v1/";
const controls=(await readFile(root+"center-rows.txt","utf8")).trim().split("\n").map(l=>{
 const [style,scheme,...v]=l.split(" ");return {style,scheme,source:v.slice(0,3).map(Number),expected:[...v.slice(3).map(Number),255]};
});
const models=(await readFile(root+"model-rows.txt","utf8")).trim().split("\n").map(l=>{
 const [style,scheme,a,,,tint,vibrancy]=l.split(" ");return {style,scheme,alpha:a==="-"?null:Number(a),tint,vibrancy};
});
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native||process.env.LP_NATIVE_HEADLESS==="1",args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async({controls,models})=>{
  const {Glass,glassEffect,ContinuousScene,createCanvasRenderer,decodeSRGB,windowGlassForeground,windowGlassForegroundQuery,windowGlassForegroundLayer,createNativeAppearanceEvaluator}=await import("/web/index.mjs");
  const canvas=document.createElement("canvas");canvas.width=1;canvas.height=1;
  const makeSource=c=>new ContinuousScene(1,1,[...c.map(v=>decodeSRGB(v/255)),1]);
  const renderer=await createCanvasRenderer(canvas,makeSource([0,0,0]),{offscreen:true});
  let centerBytes=0,edgeBytes=0,foregroundCases=0,foregroundLanes=0,maximumAbsoluteError=0;
  let adapter;
  try{
   adapter={vendor:renderer.adapter.vendor,architecture:renderer.adapter.architecture,isFallbackAdapter:renderer.adapter.isFallbackAdapter};
   for(const c of controls){
    renderer.updateScene(makeSource(c.source));
    const s=glassEffect({rect:[0,0,128,84],shape:"capsule",glass:Glass[c.style].appearance(c.scheme)});
    const t=glassEffect({...s,glass:s.glass.tint([.25,.7,.125,0])});
    const v={width:1,height:1,origin:[64,42],samples:1};
    for(const surface of [s,t]){
     renderer.draw(surface,v);const p=await renderer.readPixels();
     if(p.some((b,i)=>b!==c.expected[i]))throw Error("Default center mismatch "+JSON.stringify({c,p:Array.from(p)}));
     centerBytes+=p.length;
    }
    for(const density of [1,2]){
     const edge={width:1,height:1,origin:[0,41],samples:1,density};
     renderer.draw(s,edge);const a=await renderer.readPixels();
     renderer.draw(t,edge);const b=await renderer.readPixels();
     if(a.some((x,i)=>x!==b[i]))throw Error("Zero-alpha edge mismatch");
     edgeBytes+=a.length;
    }
   }
  }finally{renderer.dispose();}
  const evaluator=await createNativeAppearanceEvaluator();
  try{
   const hex=a=>Array.from(new Uint8Array(Float32Array.from(a).buffer),b=>b.toString(16).padStart(2,"0")).join("");
   const queries=[],expected=[];
   for(const {style,scheme,alpha,tint,vibrancy} of models){
    const g=Glass[style].appearance(scheme),surface=glassEffect({rect:[0,0,128,84],shape:"capsule",glass:alpha===null?g:g.tint([.2,.7,.4,alpha])});
    const fg=windowGlassForeground({surface,active:false});
    if(hex(fg.vibrancy)!==vibrancy||(fg.tintMatrix===null?"-":hex(fg.tintMatrix))!==tint)throw Error("Native matrix mismatch");
    for(const operands of [{sourceAlpha:.75,sampled:[.13,.27,.39,.8],destination:[.31,.12,.2,.9],clampLimit:0,preserveHue:false},{sourceAlpha:.45,sampled:[-.23,.37,1.4,1],destination:[.71,.15,.1,1],clampLimit:0,preserveHue:false}]){
     const q=windowGlassForegroundQuery(fg,"tint",operands);
     if(windowGlassForegroundQuery(fg,"vibrancy",operands)!==null)throw Error("Inactive highlight visible");
     if(q!==null){queries.push(q);expected.push(windowGlassForegroundLayer(fg,"tint",operands));}
    }
   }
   const out=await evaluator.evaluate(queries);
   for(const [i,r] of out.entries()){
    for(let j=0;j<4;j++){
     const e=Math.abs(r.rgba[j]-expected[i][j]);
     if(!Number.isFinite(e)||e>2e-4)throw Error("Foreground parity mismatch "+e);
     maximumAbsoluteError=Math.max(maximumAbsoluteError,e);foregroundLanes++;
    }
    foregroundCases++;
   }
  }finally{evaluator.dispose();}
  return {adapter,centerBytes,edgeBytes,foregroundCases,foregroundLanes,maximumAbsoluteError,scope:"Automatic native center codes and zero-alpha optical identity on qualified source/geometry; independent portable explicit foreground consumer, not native positive tint compositor"};
 },{controls,models});
 if(native)assert.ok(result.adapter.vendor==="apple"&&!result.adapter.isFallbackAdapter);
 assert.equal(result.centerBytes,384);assert.equal(result.edgeBytes,384);assert.equal(result.foregroundCases,192);assert.equal(result.foregroundLanes,768);
 console.log(JSON.stringify({native,...result}));if(process.env.LP_TINT_EVIDENCE)await writeFile(process.env.LP_TINT_EVIDENCE,JSON.stringify({native,...result},null,2)+"\n");
}finally{await browser?.close();await server.close();}
