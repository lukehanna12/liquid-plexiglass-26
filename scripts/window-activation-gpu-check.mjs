import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {mkdir,writeFile} from "node:fs/promises";
const native=process.env.LP_NATIVE==="1";
if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Apple silicon required");
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async()=>{
  const {Glass,glassEffect,AirMipSource,prepareVectorPath,nativeWindowCapturedBinding,renderWindowGlassFrame,renderInactiveWindowFrame,windowGlassForeground,windowGlassForegroundQuery,windowGlassForegroundLayer,createNativeAppearanceEvaluator,createAirOpticsEvaluator}=await import("/web/index.mjs");
  const {makeSource}=await import("/demo/air-fixtures.mjs");
  const source=makeSource(),sourceRect=[-16,-16,320,160];
  const gpu=await createAirOpticsEvaluator(source);const adapter=gpu.adapter;gpu.dispose();
  let max=0,frames=0,channels=0,foregroundCases=0;
  const compare=(a,b)=>{if(a.length!==b.length)throw Error("window channel count");for(let i=0;i<a.length;i++){const e=Math.abs(a[i]-b[i]);if(!Number.isFinite(e)||e>2e-4)throw Error("Window mismatch "+JSON.stringify({i,e,a:a[i],b:b[i]}));max=Math.max(max,e);channels++;}};
  const view={width:5,height:4,origin:[1,22],samples:2};
  for(const style of ["regular","clear"])for(const scheme of ["dark","light"]){
   const glass=new Glass({style,scheme}),s=glassEffect({rect:[0,0,240,48],glass,shape:"capsule"});
   const a=nativeWindowCapturedBinding({style,scheme,active:true,sourceRect}),b=nativeWindowCapturedBinding({style,scheme,active:false,sourceRect});
   for(const inactiveWeight of [0,.4,1]){
    const opts={sourceRect,active:a.uniforms,inactive:b.uniforms,activeBleed:a.bleed,inactiveBleed:b.bleed,inactiveWeight};
    const cpu=await renderWindowGlassFrame(s,source,view,{...opts,backend:"cpu"}),g=await renderWindowGlassFrame(s,source,view,{...opts,backend:"gpu"});
    if(g.backend!=="gpu")throw Error("Window GPU route not exercised");
    compare(cpu.rgba,g.rgba);frames++;
   }
   const large=glassEffect({rect:[0,0,100,100],glass,shape:"circle"});
   const v={width:3,height:3,origin:[2,49],samples:2};
   for(const src of [source,AirMipSource.fromHalfWords([{width:1,height:1,words:[0x3400,0x3800,0x3a00,0x3c00]}]),AirMipSource.fromBGRA8Bytes([{width:1,height:1,values:[24,68,123,240]}])]){
    const cpu=await renderInactiveWindowFrame(large,src,v,{sourceRect,backend:"cpu"}),g=await renderInactiveWindowFrame(large,src,v,{sourceRect,backend:"gpu"});
    compare(cpu.rgba,g.rgba);frames++;
   }
  }
  const path=prepareVectorPath([[[[-20,-20],[20,-20]],[[20,-20],[20,20]],[[20,20],[-20,20]],[[-20,20],[-20,-20]]]],{tolerance:.002});
  const vector=glassEffect({rect:[0,0,40,40],shape:"path",path,glass:Glass.regular.tint([1,0,0,.4]).interactive()});
  const v={width:2,height:2,origin:[20,20],samples:2};
  compare((await renderInactiveWindowFrame(vector,source,v,{sourceRect,backend:"cpu"})).rgba,(await renderInactiveWindowFrame(vector,source,v,{sourceRect,backend:"gpu"})).rgba);frames++;
  const evaluator=await createNativeAppearanceEvaluator();
  try{
   for(const style of ["regular","clear"])for(const scheme of ["dark","light"])for(const active of [true,false]){
    const fg=windowGlassForeground({style,scheme,active,tintOpacity:.4});
    const operands={sampled:[.2,.3,.4,1],destination:[.4,.3,.2,1],sourceAlpha:.6,clampLimit:1};
    for(const layer of ["tint","vibrancy"]){
     const q=windowGlassForegroundQuery(fg,layer,operands);if(q===null){if(active||layer!=="vibrancy")throw Error("unexpected hidden layer");continue;}
     const out=(await evaluator.evaluate([q]))[0];compare(windowGlassForegroundLayer(fg,layer,operands),out.rgba);foregroundCases++;
    }
   }
  }finally{evaluator.dispose();}
  return {adapter,frames,channels,foregroundCases,maxAbsoluteError:max,scope:"Independent WGSL and CPU native endpoint replay and portable transition/foreground arithmetic; not native WindowServer framebuffer timing"};
 });
 if(native)assert.ok(!result.adapter.isFallbackAdapter&&/apple/i.test(JSON.stringify(result.adapter)));
 result.native=native;await mkdir("benchmark-output",{recursive:true});await writeFile("benchmark-output/"+(native?"native-":"")+"window-activation-gpu.json",JSON.stringify(result,null,2)+"\n");console.log(JSON.stringify(result));
}finally{await browser?.close();await server.close();}
