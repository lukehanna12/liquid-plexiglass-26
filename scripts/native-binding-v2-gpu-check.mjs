import assert from "node:assert/strict";
import {chromium} from "playwright";
import {readFile,writeFile} from "node:fs/promises";
import {startServer} from "./serve.mjs";
import {template,filterInputs} from "./resolved-filter-fixtures.mjs";
const native=process.env.LP_NATIVE==="1";
if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Apple silicon required");
const cases=JSON.parse(await readFile("evidence/qualification/native-binding-v2/cases.json","utf8"));
const prior=JSON.parse(await readFile("evidence/qualification/native-binding-v1/replay.json","utf8"));
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native||process.env.LP_NATIVE_HEADLESS==="1",args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async ({cases,prior,template,inputs})=>{
  const {createAirOpticsEvaluator,AirMipSource,resolveNativeAppKitBindingV2,resolveNativeFilter,decodeNativeBindingV1,unpackNativeBindingV1,evaluateAirBackground,evaluateAirForeground,Glass,glassEffect,render,renderResolvedFilterFrame,renderAirFrame}=await import("/web/index.mjs");
  const bytes=h=>Uint8Array.from(h.match(/../g),x=>parseInt(x,16));
  const source=new AirMipSource([8,4,2,1].map((n,j)=>({width:n,height:n,values:Array.from({length:n*n*4},(_,i)=>i%4===3?1:((i*17+j*23)%127)/128)})));
  const gpu=await createAirOpticsEvaluator(source);
  let maxCPU=0,maxNormalized=0,maxFrame=0,points=0,bindings=0,frames=0,invalidForeground=0,fallbackFrames=0;const programs=new Set(),groups={};
  const cmp=(a,b,kind,tolerance=2e-4)=>{if(a.length!==b.length)throw Error("Result length");for(let i=0;i<a.length;i++){const d=Math.abs(a[i]-b[i]);if(!Number.isFinite(d)||d>tolerance)throw Error(kind+" discrepancy "+JSON.stringify({a,b,i,d}));if(kind==="cpu")maxCPU=Math.max(maxCPU,d);else if(kind==="normalized")maxNormalized=Math.max(maxNormalized,d);else maxFrame=Math.max(maxFrame,d);}};
  const check=async (raw,route,group)=>{
   const a=decodeNativeBindingV1(unpackNativeBindingV1(raw,route.layout),route),fg=a.program.programId>=0x48;
   const ps=Array.from({length:17},(_,i)=>({uv:[.19+i*.031,.7-i*.019],normal:[Math.cos(i),Math.sin(i)],distance:(i-9)*.63,shadowDistance:(i-8)*.41,coverage:(i%5)/4,shadowShapeOpacity:(i%3)/2,fwidth:.8,fieldOpacity:(i%5)/4}));
   const actual=await gpu.evaluateBinding(ps,raw,route);
   const normalized=fg?await gpu.evaluateForeground(ps,a.foreground):await gpu.evaluate(ps,a.uniforms,route.bleedPositive?a.bleed:null);
   for(let i=0;i<ps.length;i++){
    const ref=fg?evaluateAirForeground(ps[i],a.foreground,(uv,lod)=>source.sample(uv,lod)):evaluateAirBackground(ps[i],a.uniforms,(uv,lod)=>source.sample(uv,lod),route.bleedPositive?a.bleed:null);
    cmp(actual[i].rgba,fg?ref:ref.rgba,"cpu");
    cmp(actual[i].rgba,fg?normalized[i]:normalized[i].rgba,"normalized");
    if(!fg&&actual[i].discarded!==normalized[i].discarded)throw Error("Discard mismatch");
   }
   points+=ps.length;bindings++;programs.add(a.program.programId);groups[group]=(groups[group]??0)+1;
  };
  try{
   for(const c of cases)await check(resolveNativeAppKitBindingV2(c).bytes,{layout:"sdf264",edrWord:15360,bleedPositive:false},"analytic-live");
   for(const r of prior.filter(r=>r.group==="owned-draw")){
    const raw=bytes(r.hex),positive=new DataView(raw.buffer).getUint16(180,true)!==0;
    await check(raw,{layout:r.layout,edrWord:r.edrWord,bleedPositive:positive},"sampled-live");
   }
   for(const i of [0,1,2]){
    const a=resolveNativeFilter(Uint8Array.from(template),inputs[i]);
    const positive=inputs[i].bleedOpacity>0;
    await check(a.bytes,{layout:"sdf272",edrWord:15360,bleedPositive:positive},"resolved-background");
    await check(a.bytes.slice(48),{layout:"base224",edrWord:15360,bleedPositive:positive},"resolved-background");
   }
   // The exact half EDR route and nonrepresentable EDR fallback must both
   // preserve the original normalized consumer. A tiny positive bleed
   // producer retains its branch even when opacity narrows to zero.
   for(const edr of [1,1.0001]){
    const q={...inputs[0],edr,bleedOpacity:1e-12,sourceDimensions:[8,8]};
    const a=resolveNativeFilter(Uint8Array.from(template),q);
    if(a.bleed.opacity!==0)throw Error("Expected zero narrowed bleed");
    const surface=glassEffect({rect:[0,0,32,24],glass:Glass.regular,shape:"capsule"});
    const view={width:8,height:8,origin:[0,0],samples:2,density:1,magnification:1},options={sourceRect:[0,0,32,24],backend:"gpu"};
    const expected=await renderAirFrame(surface,source,a.uniforms,view,{...options,bleed:a.bleed,shadowOffset:a.uniforms.shadowOffset});
    const actual=await renderResolvedFilterFrame(surface,source,Uint8Array.from(template),q,view,options);
    cmp(actual.rgba,expected.rgba,"frame",0);fallbackFrames++;
   }
   for(const r of prior.filter(r=>r.group==="retained-oracle-foreground")){
    const raw=bytes(r.hex),route={layout:"sdf128",edrWord:r.edrWord,bleedPositive:null};
    if(!r.case.endsWith(":2")){
     let rejected=false;try{decodeNativeBindingV1(unpackNativeBindingV1(raw,route.layout),route);}catch{rejected=true;}
     if(!rejected)throw Error("Invalid foreground controls accepted");invalidForeground++;continue;
    }
    await check(raw,route,"oracle-foreground");
    await check(raw.slice(48),{...route,layout:"base80"},"explicit-foreground");
   }
   for(const c of [cases[0],cases.find(c=>c.selectedSurfaceScale===.125),cases.find(c=>c.style==="clear"&&c.scheme==="light")]){
    const [x,y,w,h]=c.rect,[sw,sh]=c.sourceDimensions;
    const surface=glassEffect({rect:c.rect,shape:"rounded-rectangle",radii:Array(4).fill(c.cornerRadius),glass:new Glass({style:c.style,scheme:c.scheme}),windowActive:false});
    const s=AirMipSource.fromBGRA8Bytes([{width:sw,height:sh,values:Array.from({length:sw*sh*4},(_,i)=>[32,96,160,255][i%4])}]);
    const nativeCapture={readbackAffine:c.readbackAffine,selectedSurfaceScale:c.selectedSurfaceScale,edrWord:c.edrWord,clampWord:c.clampWord,appearance:c.appearance,shadowFillAlpha:c.shadowFillAlpha,sourceRect:c.rect,capturedSdf:{center:[x+w/2,y+h/2],unitsPerPoint:1,ySign:1,fwidth:1}};
    for(const density of [1,2]){
     const view={width:8,height:8,origin:[x+w/2-2,y+1],samples:2,density,magnification:1};
     const cpu=await render(surface,s,view,undefined,{backend:"cpu",nativeCapture});
     const out=await render(surface,s,view,undefined,{backend:"gpu",nativeCapture});
     cmp(cpu,out,"frame");if(!out.some(v=>v>0))throw Error("Vacuous rendered frame");frames++;
    }
   }
   return {adapter:gpu.adapter,bindings,groups,points,programs:[...programs].sort(),invalidForeground,frames,fallbackFrames,maxCPU,maxNormalized,maxFrame};
  }finally{gpu.dispose();}
 },{cases,prior,template:Array.from(template()),inputs:[0,1,2].map(filterInputs)});
 if(native)assert.ok(result.adapter.vendor==="apple"&&!result.adapter.isFallbackAdapter);
 assert.deepEqual(result.programs,[68,69,70,71,72,73]);
 assert.equal(result.invalidForeground,6);
 console.log(JSON.stringify({native,...result}));if(process.env.LP_BINDING_EVIDENCE)await writeFile(process.env.LP_BINDING_EVIDENCE,JSON.stringify({native,...result},null,2)+"\n");
}finally{await browser?.close();await server.close();}
