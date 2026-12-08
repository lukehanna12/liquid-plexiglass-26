import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {fixture,frameCases,makeFrame} from "./native-window-appearance-fixtures.mjs";
const native=process.env.LP_NATIVE==="1";
if(process.env.LP_CI_GPU_SESSION==="1")throw Error("Lifecycle witness requires explicit session control");
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:true,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const r=await page.evaluate(async({raw,select,build})=>{
  const api=await import("/web/index.mjs");
  const {startGpuExecutionSession,acquireGpuExecutionDevice}=await import("/web/gpu-batch.mjs");
  const cases=Function("return ("+select+")")()(api,raw);
  const make=Function("return ("+build+")")();
  // A fixed diverse subset for an additional exact cold-versus-reused
  // infrastructure witness. All original frame suites execute separately.
  const selected=[cases[0],cases[3],cases[12],cases[24],cases.at(-1)];
  const render=async()=>{
   const rows=[];
   for(const c of selected)for(const pattern of [false,true]){
    const f=make(api,c,pattern);
    const v=await api.renderAirFrame(f.surface,f.source,f.binding.uniforms,f.view,{sourceRect:f.sourceRect,bleed:f.binding.bleed,backend:"gpu"});
    if(v.backend!=="gpu"||!v.rgba.every(Number.isFinite))throw Error("GPU lifecycle witness did not execute");
    rows.push(Array.from(new Uint32Array(v.rgba.buffer,v.rgba.byteOffset,v.rgba.length)));
   }
   return rows;
  };
  const cold=await render();
  let session=startGpuExecutionSession({coldAcquisitions:0});
  let warm;
  try{warm=await render();}finally{await session.close();}
  if(JSON.stringify(cold)!==JSON.stringify(warm))throw Error("Cold and pooled frame words differ");
  if(new Set(warm.map(a=>JSON.stringify(a))).size<4)throw Error("Vacuous source isolation witness");
  session=startGpuExecutionSession();let adapter,leases=0;
  try{
   for(const key of ["air","appearance","compositor"]){
    const get=()=>acquireGpuExecutionDevice(key,()=>Error("No GPU"));
    const a=await get(),b=await get();
    if(a.device===b.device)throw Error("Cold device unexpectedly shared");
    adapter={vendor:a.adapter.info.vendor,architecture:a.adapter.info.architecture,isFallbackAdapter:a.adapter.info.isFallbackAdapter};
    a.release();b.release();
    const c=await get(),d=await get();
    if(c.device!==d.device)throw Error("Session device not reused");
    const code="@compute @workgroup_size(1) fn main() {}";
    const m=c.module(code),n=d.module(code);
    if(m!==n)throw Error("Shader not reused");
    const [p,q]=await Promise.all([c.pipeline(m,"main"),d.pipeline(n,"main")]);
    if(p!==q)throw Error("Pipeline not reused");
    c.release();d.check();d.release();leases+=4;
   }
  }finally{await session.close();}
  return {adapter,frames:cold.length,words:cold.reduce((n,a)=>n+a.length,0),distinctFrames:new Set(warm.map(a=>JSON.stringify(a))).size,leases,exact:true};
 },{raw:fixture(),select:frameCases.toString(),build:makeFrame.toString()});
 assert.equal(r.frames,10);assert.equal(r.words,800);assert.equal(r.leases,12);assert.equal(r.exact,true);
 if(native)assert.ok(r.adapter.vendor==="apple"&&!r.adapter.isFallbackAdapter);
 console.log(JSON.stringify({native,...r,scope:"Actual cold and reused GPU execution, source isolation and immutable pipeline reuse; independent full original corpus retained"}));
}finally{await browser?.close();await server.close();}
