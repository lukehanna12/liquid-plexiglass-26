import assert from "node:assert/strict";
import {readFile,mkdir,writeFile} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
const sourcePaths=["evidence/qualification/native-owned-active-v2/frames.tsv","tests/native_owned_active_v2.rs","scripts/native-owned-active-v2-parity.mjs","rust/native_interaction.rs","web/native-interaction.mjs"];
const rows=(await readFile(sourcePaths[0],"utf8")).trim().split("\n").map(x=>x.split("\t"));
const r=spawnSync("cargo",["test","--locked","--test","native_owned_active_v2","active_owned_frame_sequence","--","--nocapture"],{encoding:"utf8",maxBuffer:4*1024*1024});
assert.equal(r.status,0,r.stderr);
const expected=Object.fromEntries(r.stdout.split("\n").filter(x=>x.startsWith("ACTIVE_FRAME ")).map(x=>{const [,id,values]=x.split(" ");return [id,values.split(",").map(Number)];}));
assert.equal(Object.keys(expected).length,64);
// This function runs in both Node and Chromium, with independent runtime
// state advancement and no use of the observed pressed flag as a renderer input.
async function qualify({rows,expected,gpu,path}){
 const {AirMipSource,nativeControlState:state,advanceNativeControl:advance,nativeControlLayout:layout,nativeActiveButtonOperands:operands,nativeControlOptics:optics,renderNativeControlFrame:render,nativeControlForegroundQuery:foreground,vibrantColorMatrix:vibrant,createNativeAppearanceEvaluator}=await import(path);
 const appearance=gpu?await createNativeAppearanceEvaluator():null;
 let suite0,s,frames=0,channels=0,maxCpu=0,maxGpu=0,changedText=0,previousSource;
 const distinct=new Set(),changedSources=new Set();
 try{
  for(const [suite,scheme,style,i,event,inside,press,activate,g,bias,alpha] of rows){
   if(suite!==suite0){suite0=suite;s=state("button",{scheme,style});previousSource=undefined;}
   s=advance(s,event,+i,{inside:inside==="1"});
   if(s.pressed!==(press==="1")||s.activate!==(activate==="1"))throw Error("State replay "+suite+" "+i);
   const id=suite+":"+i;if(!(id in expected))continue;
   const small=style==="clear",rect=small?[0,0,68.5,20]:[0,0,94,24],sr=[-16,-16,320,160],gray=+g;
   const resolved=operands(+bias),l=layout(s,{rect,resolvedButtonAppearance:resolved}),inactive=layout(s,{rect,resolvedButtonAppearance:{bias:+bias,textAlpha:s.pressed?+alpha:Math.fround(scheme==="dark"?.28:.3)}});
   if(l.appearance.text.matrix[18]!==+alpha)throw Error("Text alpha "+id);
   const source={source:new AirMipSource([{width:1,height:1,values:[gray,gray,gray,1]}]),sourceRect:sr};
   const face=scheme==="dark"?{white:Math.fround(.45),black:Math.fround(.1),saturation:1,fill:[0,0,0,.25]}:null;
   const bindings={button:optics(style,scheme,{sourceRect:sr,size:rect.slice(2),pressed:s.pressed,face})};
   const view={width:4,height:3,origin:+i%2===0?[2.125,5.125]:[30.125,8.125],density:small?1:2,magnification:1,samples:1};
   const a=await render(l,null,view,{backend:"cpu",source,bindings});
   const q=foreground(l,"text",{sourceAlpha:+i%2===0?.4:.8,sampled:[gray,gray,gray,1],destination:[...a.subarray(0,4)]});
   const text=vibrant(q),baseText=vibrant(foreground(inactive,"text",{sourceAlpha:q.sourceAlpha,sampled:q.sampled,destination:q.destination}));
   if(text.some((x,j)=>x!==baseText[j]))changedText++;
   const combined=[...a,...text],ref=expected[id];
   if(combined.length!==ref.length)throw Error("Channel count "+id);
   distinct.add(combined.join(","));
   for(let j=0;j<combined.length;j++){
    const e=Math.abs(combined[j]-ref[j]);if(!Number.isFinite(e)||e>2e-6)throw Error(JSON.stringify({id,j,e,js:combined[j],rust:ref[j]}));
    maxCpu=Math.max(maxCpu,e);channels++;
   }
   if(gpu){
    const b=await render(l,null,view,{backend:"gpu",source,bindings});
    const qg=foreground(l,"text",{sourceAlpha:q.sourceAlpha,sampled:q.sampled,destination:[...b.subarray(0,4)]});
    const t=(await appearance.evaluate([qg]))[0].rgba;
    const v=[...b,...t];
    for(let j=0;j<v.length;j++){const e=Math.abs(v[j]-ref[j]);if(!Number.isFinite(e)||e>2e-4)throw Error(JSON.stringify({id,j,e,gpu:v[j],rust:ref[j]}));maxGpu=Math.max(maxGpu,e);}
   }
   if(previousSource!==undefined&&gray!==previousSource)changedSources.add(id);
   previousSource=gray;frames++;
  }
  if(frames!==64||channels!==3328||changedText===0||distinct.size<5||changedSources.size!==6)throw Error(JSON.stringify({frames,channels,changedText,distinct:distinct.size,changedSources:[...changedSources]}));
  return {frames,channels,distinctFrames:distinct.size,changedText,sourceInterventions:changedSources.size,maxCpuError:maxCpu,maxGpuError:gpu?maxGpu:null,adapter:appearance?.adapter??null};
 }finally{appearance?.dispose();}
}
const mode=process.argv.includes("--gpu")?"gpu":"cpu",native=process.env.LP_NATIVE==="1";
let result;
if(mode==="gpu"){
 if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Apple silicon required");
 const {chromium}=await import("playwright"),{startServer}=await import("./serve.mjs");
 const server=await startServer();let browser;
 try{
  browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
  const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
  result=await page.evaluate(qualify,{rows,expected,gpu:true,path:"/web/index.mjs"});
  if(native){assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);}
 }finally{await browser?.close();await server.close();}
}else result=await qualify({rows,expected,gpu:false,path:new URL("../web/index.mjs",import.meta.url).href});
const hashes=Object.fromEntries(await Promise.all(sourcePaths.map(async p=>[p,createHash("sha256").update(await readFile(p)).digest("hex")])));
const report={mode,native,...result,hashes,scope:"Actual direct event identities and independent button state replay; explicit active bias endpoints, prior optical template (dark face patched), authored source and glyph coverage, no native draw/physical input/private vector claim."};
await mkdir("benchmark-output",{recursive:true});await writeFile("benchmark-output/native-owned-active-v2-"+mode+".json",JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify(report));
