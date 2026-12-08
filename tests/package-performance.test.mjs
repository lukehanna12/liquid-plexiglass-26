import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {performance} from "node:perf_hooks";
import * as appearance from "../web/native-appearance.mjs";
import * as optics from "../web/air-optics.mjs";
import * as sampler from "../web/bgra8-sampler.mjs";
const prior=async name=>{
 const source=readFileSync(new URL("../benchmarks/baselines/package-performance/web-"+name+".mjs.prior",import.meta.url),"utf8").replace(/from "(\.\/[^"]+)"/g,(_,rel)=>"from "+JSON.stringify(new URL("../web/"+rel.slice(2),import.meta.url).href));
 return import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
};
let seed=0x3f731de2;
const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
const r=()=>rng()*2-1;
const randomArray=n=>Array.from({length:n},r);
function benchmark(old,now,args){
 let a=0;const t=[[],[]],f=[old,now];
 for(let j=0;j<6;j++)for(const i of j%2?[1,0]:[0,1]){
  const start=performance.now();for(const x of args){const out=f[i](...x);a+=(Array.isArray(out)?out:out.rgba??out.values)[0];}
  if(j>0)t[i].push(performance.now()-start);
 }
 assert.ok(Number.isFinite(a));
 const median=x=>x.sort((a,b)=>a-b)[2];
 return t.map(median);
}
test("continuous appearance and AIR CPU arithmetic: exact old/new comparison across deterministic held-out inputs",async()=>{
 const oldAppearance=await prior("native-appearance"),oldOptics=await prior("air-optics");
 const aa=[],oo=[];
 for(let i=0;i<16384;i++){
  const a={sourceAlpha:i%5===0?0:rng(),sampled:[r(),r(),r(),rng()],destination:[r(),r(),r(),rng()],matrix:randomArray(20),clampLimit:i%3===0?0:rng()*2,preserveHue:i%2===0};
  if(i%17===0)a.matrix[3]=-0;
  aa.push([a]);assert.deepEqual(appearance.vibrantColorMatrix(a),oldAppearance.vibrantColorMatrix(a));
  const p={uv:[rng(),rng()],normal:randomArray(2),distance:r()*20,shadowDistance:r()*4,coverage:i%4===0?0:i%4===1?1:rng(),shadowShapeOpacity:rng()};
  const u={displacementMatrix:randomArray(4),faceRows:randomArray(12),shadowRows:randomArray(12),blurWeights:[1,.2,.15,.1],blurDistances:[-25,-5,0,10],innerAmount:-20,innerHeight:12,outerAmount:15,outerHeight:6,blurWord:3,shadowAmount:-4,shadowHeight:2,shadowDistanceOffset:0,shadowCoverageScale:2,shadowBlurWord:2,holdingStart:-2,holdingEnd:1,holdingWhite:.7,clampLimit:i%2?1:0,edr:1,outerStart:-3,outerEnd:0,faceOpacity:rng(),shadowOpacity:rng(),shadowFaceOpacity:rng(),shadowBaseAlpha:rng(),outerOpacity:i%3?0:rng(),holdingOpacity:rng(),complex:i%2===0,preserveHue:i%3===0};
  if(i%7===0)u.blurWeights[2]=0;
  const sample=(uv,z)=>[uv[0]*.1,uv[1]*.1,z*.1,.75];
  const bleed=i%4===0?{rows:randomArray(12),darken:[-.5,1],amount:-4,height:2,blurWord:2,start:1,end:-1,opacity:.7}:null;
  const args=[p,u,sample,bleed];oo.push(args);assert.deepEqual(optics.evaluateAirBackground(...args),oldOptics.evaluateAirBackground(...args));
 }
 if(process.env.LP_BENCH==="1")console.log(JSON.stringify({appearanceMS:benchmark(oldAppearance.vibrantColorMatrix,appearance.vibrantColorMatrix,aa),airMS:benchmark(oldOptics.evaluateAirBackground,optics.evaluateAirBackground,oo),rows:aa.length}));
});
test("single-level native BGRA8 mip generation retains every output byte",async()=>{
 const old=await prior("bgra8-sampler");
 let pixels=0;
 for(const [w,h] of [[1,2],[2,1],[3,5],[5,3],[16,17],[37,25],[255,129],[640,480],[1920,1080]]){
  const src=Uint8Array.from({length:w*h*4},()=>Math.floor(rng()*256));
  const args=[src,w,h],a=old.nativePublicBlitBGRA8Downsample(...args),b=sampler.nativePublicBlitBGRA8Downsample(...args);
  assert.deepEqual(a,b);pixels+=b.values.length;
  if(process.env.LP_BENCH==="1"&&w>=640)console.log(JSON.stringify({size:[w,h],mipMS:benchmark(old.nativePublicBlitBGRA8Downsample,sampler.nativePublicBlitBGRA8Downsample,[args])}));
 }
 assert.ok(pixels>2_000_000);
});

test("encoded mip sampling shares per-pixel operands without changing any format or return word",async()=>{
 const old=await prior("bgra8-sampler");
 for(const format of ["bgra8Unorm","bgra8Unorm_sRGB","bgra10XR","bgra10XR_sRGB"]){
  const xr=format.includes("10XR"),levels=[];
  for(const [width,height] of [[63,47],[31,23],[15,11],[7,5],[3,2],[1,1]]){
   const values=new Uint8Array(width*height*(xr?8:4));
   if(xr){const d=new DataView(values.buffer);for(let i=0;i<values.length;i+=2)d.setUint16(i,Math.floor(rng()*1024)<<6,true);}
   else for(let i=0;i<values.length;i++)values[i]=Math.floor(rng()*256);
   levels.push({width,height,values});
  }
  const a=new old.NativeEncodedMipTexture(format,levels),b=new sampler.NativeEncodedMipTexture(format,levels),args=[];
  for(let j=0;j<8192;j++){
   const q=[r()*1.5+.5,r()*1.5+.5,r()*4+2];args.push(q);
   assert.deepEqual(b.sampleFloat32(...q),a.sampleFloat32(...q));
   assert.deepEqual(b.sampleHalf(...q),a.sampleHalf(...q));
  }
  if(process.env.LP_BENCH==="1")console.log(JSON.stringify({format,encodedMS:benchmark(a.sampleFloat32.bind(a),b.sampleFloat32.bind(b),args),rows:args.length}));
 }
});

test("every remaining native GPU factory overlaps shader retrieval and device acquisition; failures remain owned",async()=>{
 const {createCanvasRenderer}=await import("../web/canvas.mjs");
 const {createControlSolidEvaluator}=await import("../web/control-gpu.mjs");
 const {createNativeBindingEvaluatorV1}=await import("../web/native-compositor-gpu.mjs");
 const {createFixedAttachmentEncoder}=await import("../web/output-color.mjs");
 const {ContinuousScene}=await import("../web/sampling.mjs");
 const saved=Object.getOwnPropertyDescriptor(globalThis,"navigator"),fetchBefore=globalThis.fetch;
 const scene=new ContinuousScene(1,1,[.2,.4,.6,1]);
 const factories=[
  [()=>createCanvasRenderer({width:1,height:1},scene,{offscreen:true}),3],
  [createControlSolidEvaluator,1],[createNativeBindingEvaluatorV1,1],[createFixedAttachmentEncoder,1]
 ];
 try{
  for(const [make,count] of factories){
   let deviceRequested=false,releaseDevice,releaseFetch=[],destroyed=0,registered=0;
   const device={lost:new Promise(()=>{}),destroy(){destroyed++;},
    addEventListener(){registered++;},removeEventListener(){registered--;},
    createShaderModule(){throw Error("must not compile failed shader");}};
   Object.defineProperty(globalThis,"navigator",{configurable:true,value:{gpu:{async requestAdapter(){
    return {requestDevice(){deviceRequested=true;return new Promise(r=>releaseDevice=r);}};
   }}}});
   globalThis.fetch=()=>new Promise(r=>releaseFetch.push(r));
   const pending=make();
   const assertion=assert.rejects(pending,/shader unavailable|Shader unavailable|WGSL unavailable/);
   for(let j=0;j<10&&releaseFetch.length<count;j++)await Promise.resolve();
   assert.equal(deviceRequested,true);assert.equal(releaseFetch.length,count);assert.equal(registered,0);
   releaseFetch.forEach(r=>r({ok:false}));
   await Promise.resolve();releaseDevice(device);
   await assertion;assert.equal(destroyed,1);assert.equal(registered,0);
  }
 }finally{globalThis.fetch=fetchBefore;if(saved)Object.defineProperty(globalThis,"navigator",saved);else delete globalThis.navigator;}
});

test("AIR native half and BGRA8 RGBA sampling shares only within-invocation coordinates and preserves every channel",async()=>{
 const {AirMipSource}=await import("../web/air-mip-source.mjs");
 const {NativeHalfTexture,NativeHalfMipTexture}=await prior("half-sampler"),oldBGRA=await prior("bgra8-sampler");
 const half=[],bgra=[];
 for(const [width,height] of [[63,47],[31,23],[15,11],[7,5],[3,2],[1,1]]){
  const words=Uint16Array.from({length:width*height*4},(_,i)=>i%4===3?Math.floor(rng()*0x3c01):Math.floor(rng()*0x7c00)|(rng()<.5?0x8000:0));
  half.push({width,height,words});
  bgra.push({width,height,values:Uint8Array.from({length:width*height*4},()=>Math.floor(rng()*256))});
 }
 const a=new NativeHalfMipTexture(half.map(l=>new NativeHalfTexture(l.width,l.height,l.words))),b=AirMipSource.fromHalfWords(half),c=AirMipSource.fromBGRA8Bytes(bgra),args=[];
 const oldHalf=(uv,lod)=>[0,1,2,3].map(j=>a.sample(uv[0],uv[1],lod,j));
 const oldByte=(uv,lod)=>[2,1,0,3].map(j=>oldBGRA.sampleBGRA8Mip(bgra,uv[0],uv[1],lod,j));
 const oldFloat=(uv,lod)=>[2,1,0,3].map(j=>oldBGRA.sampleBGRA8MipFloat32(bgra,uv[0],uv[1],lod,j));
 for(let i=0;i<16384;i++){
  const q=[[r()*1.5+.5,r()*1.5+.5],r()*4+2];args.push(q);
  assert.deepEqual(b.sample(...q),oldHalf(...q));assert.deepEqual(c.sample(...q),oldByte(...q));
  assert.deepEqual(c.sampleBGRA8Float32(...q),oldFloat(...q));
 }
 if(process.env.LP_BENCH==="1")console.log(JSON.stringify({halfMipMS:benchmark(oldHalf,b.sample.bind(b),args),byteMipMS:benchmark(oldByte,c.sample.bind(c),args),rows:args.length}));
});
