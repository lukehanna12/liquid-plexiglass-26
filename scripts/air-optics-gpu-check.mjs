import assert from "node:assert/strict";
import {chromium} from "playwright";
import {execFileSync} from "node:child_process";
const sdfRows=JSON.parse(execFileSync("python3",["scripts/check-native-sdf-joins.py","--prefixes"],{encoding:"utf8"}));
import {startServer} from "./serve.mjs";
import {mkdir,writeFile,readFile} from "node:fs/promises";
import {bleedCases,foregroundControls} from "./air-recovered-fixtures.mjs";
import {template,filterInputs} from "./resolved-filter-fixtures.mjs";
import {makeHalfLevels} from "./air-half-fixtures.mjs";
const clockBinding=[...await readFile(new URL("../evidence/qualification/shell-supplements/clock-binding.bin",import.meta.url))];
const native=process.env.LP_NATIVE==="1";if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Apple silicon required");
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async ({halfLevels,bleedCases,foreground,resolvedTemplate,resolvedInputs,clockBinding,sdfRows})=>{
  const {makeSource,controls}=await import("/demo/air-fixtures.mjs");
  const {AirMipSource,evaluateAirNoBleed,evaluateAirBackground,evaluateAirForeground,createAirOpticsEvaluator,renderAirFrame,renderResolvedFilterFrame,glassEffect,Glass,decodeAirBackgroundUniforms,decodeNativeSdfPrefix,nativeSdfAirPoint,nativeSdfPrepare}=await import("/web/index.mjs");
  const source=makeSource(),{uniforms,points}=controls(),gpu=await createAirOpticsEvaluator(source);
  let maxColor=0,maxDiagnostic=0,cases=0,discarded=0;
  try{
   for(const u of uniforms){
    const a=await gpu.evaluate(points,u);
    for(let i=0;i<a.length;i++){
     const b=evaluateAirNoBleed(points[i],u,(uv,lod)=>source.sample(uv,lod)),v=a[i];
     if(b.discarded!==v.discarded)throw Error("Discard mismatch");
     if(b.discarded)discarded++;
     for(let k=0;k<4;k++){const e=Math.abs(v.rgba[k]-b.rgba[k]);maxColor=Math.max(maxColor,e);if(e>2e-4)throw Error("Color mismatch "+e);}
     for(const k of ["innerLOD","outerLOD","shadowLOD","shadowWeight"]){if((b[k]===null)!==(v[k]===null))throw Error("Diagnostic branch mismatch");if(b[k]!==null){const e=Math.abs(b[k]-v[k]);maxDiagnostic=Math.max(maxDiagnostic,e);if(e>2e-4)throw Error("Diagnostic mismatch "+e);}}
     cases++;
    }
   }
   const surface=glassEffect({id:"air",rect:[0,0,32,24],shape:"capsule"}),view={width:16,height:12,origin:[-4,4],samples:2},options={sourceRect:[-8,-8,64,48]};
   const cpu=await renderAirFrame(surface,source,uniforms[0],view,{...options,backend:"cpu"});
   const frame=await renderAirFrame(surface,source,uniforms[0],view,{...options,backend:"gpu"});
   let maxFrame=0;for(let i=0;i<cpu.rgba.length;i++){maxFrame=Math.max(maxFrame,Math.abs(cpu.rgba[i]-frame.rgba[i]));}if(maxFrame>2e-4)throw Error("Frame mismatch "+maxFrame);
   const half=AirMipSource.fromHalfWords(halfLevels),halfGPU=await createAirOpticsEvaluator(half);
   let halfCases=0,maxHalfColor=0,maxHalfFrame=0,bleedCount=0,foregroundCount=0,maxBleed=0,maxForeground=0,maxBleedFrame=0;
   try{
    for(const u of uniforms){
     const values=await halfGPU.evaluate(points,u);
     values.forEach((v,i)=>{
      const b=evaluateAirNoBleed(points[i],u,(uv,lod)=>half.sample(uv,lod));
      if(v.discarded!==b.discarded)throw Error("Half discard mismatch");
      for(let c=0;c<4;c++){const e=Math.abs(v.rgba[c]-b.rgba[c]);maxHalfColor=Math.max(maxHalfColor,e);if(e>2e-4)throw Error("Half color mismatch "+JSON.stringify({i,c,e,v,b}));}
      halfCases++;
     });
    }
    const reference=await renderAirFrame(surface,half,uniforms[0],view,{...options,backend:"cpu"});
    const actual=await renderAirFrame(surface,half,uniforms[0],view,{...options,backend:"gpu"});
    for(let i=0;i<actual.rgba.length;i++)maxHalfFrame=Math.max(maxHalfFrame,Math.abs(actual.rgba[i]-reference.rgba[i]));
    if(maxHalfFrame>2e-4)throw Error("Half frame mismatch "+maxHalfFrame);
    for(const [src,device] of [[source,gpu],[half,halfGPU]]){
     for(const b of bleedCases)for(const u of uniforms){
      const values=await device.evaluate(points,u,b);
      values.forEach((v,i)=>{
       const r=evaluateAirBackground(points[i],u,(uv,lod)=>src.sample(uv,lod),b);
       if(v.discarded!==r.discarded)throw Error("Bleed discard mismatch");
       for(let c=0;c<4;c++){const e=Math.abs(v.rgba[c]-r.rgba[c]);maxBleed=Math.max(maxBleed,e);if(e>2e-4)throw Error("Bleed mismatch "+JSON.stringify({i,c,e,v,r}));}
       bleedCount++;
      });
     }
     for(const u of foreground.uniforms){
      const values=await device.evaluateForeground(foreground.points,u);
      values.forEach((v,i)=>{
       const r=evaluateAirForeground(foreground.points[i],u,(uv,lod)=>src.sample(uv,lod));
       for(let c=0;c<4;c++){const e=Math.abs(v[c]-r[c]);maxForeground=Math.max(maxForeground,e);if(e>2e-4)throw Error("Foreground mismatch "+JSON.stringify({i,c,e,v,r}));}
       foregroundCount++;
      });
     }
     const b=bleedCases[0];
     const reference=await renderAirFrame(surface,src,uniforms[0],view,{...options,backend:"cpu",bleed:b});
     const actual=await renderAirFrame(surface,src,uniforms[0],view,{...options,backend:"gpu",bleed:b});
     for(let i=0;i<actual.rgba.length;i++)maxBleedFrame=Math.max(maxBleedFrame,Math.abs(actual.rgba[i]-reference.rgba[i]));
     if(maxBleedFrame>2e-4)throw Error("Bleed frame mismatch "+maxBleedFrame);
    }
   }finally{halfGPU.dispose();}
   // A uniform non-gray BGRA8 source isolates production format dispatch and
   // optical composition from coordinate-boundary quantization. The separate
   // native hash replay covers nonuniform mip/coordinate sampler arithmetic.
   const bgra=AirMipSource.fromBGRA8Bytes([{width:1,height:1,values:[24,68,123,240]}]);
   const bgraGPU=await createAirOpticsEvaluator(bgra);
   let bgraCases=0,maxBGRA=0,bgraFrames=0;
   const compare=(a,b)=>{for(let c=0;c<a.length;c++){const e=Math.abs(a[c]-b[c]);maxBGRA=Math.max(maxBGRA,e);if(e>2e-4)throw Error("BGRA8 optical route mismatch "+JSON.stringify({c,e,a,b}));}};
   try{
    for(const u of uniforms)for(const b of [undefined,...bleedCases]){
     const actual=await bgraGPU.evaluate(points,u,b);
     actual.forEach((v,i)=>{const expected=b?evaluateAirBackground(points[i],u,(uv,lod)=>bgra.sample(uv,lod),b):evaluateAirNoBleed(points[i],u,(uv,lod)=>bgra.sample(uv,lod));if(v.discarded!==expected.discarded)throw Error("BGRA8 discard mismatch");compare(v.rgba,expected.rgba);bgraCases++;});
    }
    for(const u of foreground.uniforms){
     const actual=await bgraGPU.evaluateForeground(foreground.points,u);
     actual.forEach((v,i)=>{compare(v,evaluateAirForeground(foreground.points[i],u,(uv,lod)=>bgra.sample(uv,lod)));bgraCases++;});
    }
    for(const bleed of [undefined,bleedCases[0]]){
     const a=await renderAirFrame(surface,bgra,uniforms[0],view,{...options,backend:"cpu",bleed});
     const b=await renderAirFrame(surface,bgra,uniforms[0],view,{...options,backend:"gpu",bleed});
     compare(a.rgba,b.rgba);bgraFrames++;
    }
   }finally{bgraGPU.dispose();}
   let resolvedFrames=0,maxResolved=0,capturedFrames=0,maxCapturedFrame=0;
   for(const q of resolvedInputs){
    const [width,height]=q.sourceDimensions;
    const src=AirMipSource.fromHalfWords([{width,height,words:Array.from({length:width*height},(_,i)=>[0x3400+(i%8),0x3800,0x3a00,0x3c00]).flat()}]);
    const target=glassEffect({rect:[0,0,32,24],shape:"capsule",glass:Glass.regular.interactive().tint([.2,.4,.6,.5])});
    const a=await renderResolvedFilterFrame(target,src,Uint8Array.from(resolvedTemplate),q,view,{...options,backend:"cpu"});
    const b=await renderResolvedFilterFrame(target,src,Uint8Array.from(resolvedTemplate),q,view,{...options,backend:"gpu"});
    for(let i=0;i<a.rgba.length;i++)maxResolved=Math.max(maxResolved,Math.abs(a.rgba[i]-b.rgba[i]));
    resolvedFrames++;
    if(q.sourceDimensions[0]===64)for(const row of sdfRows){
     const t=Uint8Array.from(resolvedTemplate);t.set(row.bytes);
     const mapping={center:[16,12],unitsPerPoint:2,ySign:-1,fwidth:.5};
     const c=await renderResolvedFilterFrame(target,src,t,q,view,{...options,backend:"cpu",capturedSdf:mapping});
     const d=await renderResolvedFilterFrame(target,src,t,q,view,{...options,backend:"gpu",capturedSdf:mapping});
     for(let k=0;k<c.rgba.length;k++){const e=Math.abs(c.rgba[k]-d.rgba[k]);if(!Number.isFinite(e)||e>2e-4)throw Error("Captured frame parity "+e);maxCapturedFrame=Math.max(maxCapturedFrame,e);}
     capturedFrames++;
    }
    const encoded=AirMipSource.fromBGRA8Bytes([{width,height,values:Array.from({length:width*height},()=>[24,68,123,240]).flat()}]);
    const c=await renderResolvedFilterFrame(target,encoded,Uint8Array.from(resolvedTemplate),q,view,{...options,backend:"cpu"});
    const d=await renderResolvedFilterFrame(target,encoded,Uint8Array.from(resolvedTemplate),q,view,{...options,backend:"gpu"});
    compare(c.rgba,d.rgba);bgraFrames++;
   }
   let preparedFrames=0,maxPreparedFrame=0;
   {
    const q=resolvedInputs[0],t=Uint8Array.from(resolvedTemplate);
    const src=AirMipSource.fromHalfWords([{width:64,height:64,words:Array.from({length:4096},(_,i)=>[0x3400+(i%8),0x3800,0x3a00,0x3c00]).flat()}]);
    const target=glassEffect({rect:[0,0,32,24],glass:Glass.regular,shape:"capsule"});
    const base={layerFlagsHigh:0,layerFlagsByte:0,shapeFlagsWord:1,descriptorBounds:[0,0,32,24],offset:[0,1],faceOutset:0,shiftedOutset:1,clipAccepted:true,clippedBounds:[0,0,40,32],surfacePresent:true,radiusBits:0x40000000,normalBlend:0};
    for(const geometry of [nativeSdfPrepare(base),nativeSdfPrepare({...base,layerFlagsByte:2,cachedRadii:[2,3,4,5],transform:[1.25,.25,-.125,.75]})]){
     for(const passIndex of [0,1]){
      const options={sourceRect:[0,0,64,48],capturedSdf:{center:[16,12],unitsPerPoint:1,ySign:1,fwidth:1},preparedSdf:{geometry,passIndex}};
      const view={width:3,height:4,origin:[29,10],samples:1};
      const a=await renderResolvedFilterFrame(target,src,t,q,view,{...options,backend:"cpu"});
      const b=await renderResolvedFilterFrame(target,src,t,q,view,{...options,backend:"gpu"});
      for(let i=0;i<a.rgba.length;i++){
       const e=Math.abs(a.rgba[i]-b.rgba[i]);if(!Number.isFinite(e)||e>2e-4)throw Error("Prepared SDF parity "+e);maxPreparedFrame=Math.max(maxPreparedFrame,e);
      }
      preparedFrames++;
     }
    }
   }
   if(maxResolved>2e-4)throw Error("Resolved filter frame mismatch "+maxResolved);
   // Real captured clock material, evaluated over host-owned logical points.
   const clock=decodeAirBackgroundUniforms(Uint8Array.from(clockBinding.slice(0,224)),{layout:"base224",edr:1});
   const clockPoints=[-24,-1,0,59.75,60,60.25].flatMap(distance=>[.5,1].map(coverage=>({uv:[.5,.5],normal:[1,0],distance,shadowDistance:0,coverage,shadowShapeOpacity:1})));
   const clockActual=await gpu.evaluate(clockPoints,clock.uniforms,clock.bleed);
   let clockCases=0,maxClock=0;
   clockActual.forEach((v,i)=>{
    const r=evaluateAirBackground(clockPoints[i],clock.uniforms,(uv,lod)=>source.sample(uv,lod),clock.bleed);
    for(const [a,b] of [...v.rgba.map((x,j)=>[x,r.rgba[j]]),[v.innerLOD,r.innerLOD]]){
     const e=Math.abs(a-b);maxClock=Math.max(maxClock,e);if(e>2e-4)throw Error("Clock binding parity "+JSON.stringify({i,e,a,b}));
    }
    clockCases++;
   });
   const sdfPoints=sdfRows.flatMap(r=>{
    const p=decodeNativeSdfPrefix(Uint8Array.from(r.bytes)),[x,y]=p.halfExtents;
    return [[x*.7,y*.3],[x*1.1,y*.2],[-x*.9,-y*.75]].map(position=>nativeSdfAirPoint(p,{position,uv:[.5,.5],fwidth:.5,shadowOffset:[0,-1]}));
   });
   const sdfActual=await gpu.evaluate(sdfPoints,uniforms[0]);let maxSdf=0;
   for(let i=0;i<sdfActual.length;i++){
    const a=sdfActual[i],b=evaluateAirNoBleed(sdfPoints[i],uniforms[0],(uv,lod)=>source.sample(uv,lod));
    assertSdf(a.discarded===b.discarded,"discard");
    for(let c=0;c<4;c++){const e=Math.abs(a.rgba[c]-b.rgba[c]);maxSdf=Math.max(maxSdf,e);assertSdf(e<=2e-4,"color "+e);}
   }
   function assertSdf(ok,label){if(!ok)throw Error("Captured SDF "+label);}
   return {preparedFrames,maxPreparedFrame,capturedFrames,maxCapturedFrame,sdfCases:sdfPoints.length,maxSdf,clockCases,maxClock,adapter:gpu.adapter,bgraCases,bgraFrames,maxBGRA,resolvedFrames,maxResolved,cases,discarded,maxColor,maxDiagnostic,framePixels:192,maxFrame,halfCases,maxHalfColor,maxHalfFrame,bleedCount,foregroundCount,maxBleed,maxForeground,maxBleedFrame,scope:"explicit LPH background/bleed and foreground continuous algebra, with optional retained half or BGRA8 sampling; not executed native Glass"};
  }finally{gpu.dispose();}
 },{halfLevels:makeHalfLevels(),bleedCases,foreground:foregroundControls(),resolvedTemplate:[...template()],resolvedInputs:[0,1,2].map(filterInputs),clockBinding,sdfRows});
 if(native)assert.ok(!result.adapter.isFallbackAdapter&&/apple/i.test(JSON.stringify(result.adapter)));
 await mkdir("benchmark-output",{recursive:true});await writeFile("benchmark-output/"+(native?"native-":"")+"air-optics-gpu.json",JSON.stringify(result,null,2)+"\n");console.log(JSON.stringify(result));
}finally{await browser?.close();await server.close();}
