// Exact A/B of immediate prior GPU modules, including repeated/concurrent batches.
// Timings are diagnostic; only bitwise output equality is a qualification gate.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {chromium} from "playwright";
import {readFile,mkdir,writeFile} from "node:fs/promises";
import {startServer} from "./serve.mjs";
import {appearanceCases} from "./native-appearance-cases.mjs";
const native=process.env.LP_NATIVE==="1";
const manifest=JSON.parse(await readFile(new URL("../evidence/release-baseline.json",import.meta.url)));
const prior=new Map(await Promise.all(manifest.losslessDispatchChanges.filter(r=>r.path.startsWith("web/")).map(async r=>[r.path,await readFile(new URL("../"+r.baselineSource,import.meta.url),"utf8")])));
// The historical dispatch module predates the added binding evaluator export.
// Pair the old module with the exact pre-binding facade so ESM linking does
// not demand a new export from an old source. Both facade and historical
// dispatch sources remain unmodified; the current branch still uses the
// complete current interface. The A/B workloads and exact assertions below
// are unchanged.
const oldFacade=manifest.nativeBindingV1Changes.find(r=>r.path==="web/api-core.mjs");
assert.ok(oldFacade,"Pinned historical facade missing");
prior.set(oldFacade.path,await readFile(new URL("../"+oldFacade.baselineSource,import.meta.url),"utf8"));
// The old AIR dispatcher compiles the generic main entrypoint. Later finite
// routes make that entrypoint unnecessarily large on software WebGPU. Use
// its actual contemporary shader, pinned to the parent of the lossless
// dispatch commit (7fd0bad0b0ffdabcccce0950ef34bef2a092190a).
// The historical host code and shader are both unmodified; the current
// side still compiles the current production shader and all exact
// repeated/concurrent/resize assertions are unchanged.
const oldAirShader=await readFile(new URL("../benchmarks/baselines/window-activation/web-air-optics.wgsl.reviewed",import.meta.url),"utf8");
const blob=body=>createHash("sha1").update("blob "+Buffer.byteLength(body)+"\0").update(body).digest("hex");
assert.equal(blob(oldAirShader),"131924b4b7b0b59330a638ae80237b5f1ec3456e");
prior.set("web/air-optics.wgsl",oldAirShader);
const currentAirShader=await readFile(new URL("../web/air-optics.wgsl",import.meta.url),"utf8");

const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 async function run(old){
  const page=await browser.newPage();
  try{
   if(old)for(const [path,body] of prior)await page.route("**/"+path,r=>r.fulfill({status:200,contentType:path.endsWith(".wgsl")?"text/plain":"text/javascript",body}));
   await page.goto(server.url+"/demo/test.html");
   return await page.evaluate(async appearance=>{
    const {ContinuousScene,createEvaluator,Glass,glassEffect,makeQuery,createAirOpticsEvaluator,createHalfSamplerEvaluator,createCanvasRenderer}=await import("/web/index.mjs");
    const {makeSource,controls}=await import("/demo/air-fixtures.mjs");
    const {createNativeCompositorEvaluator}=await import("/web/native-compositor-gpu.mjs");
    const {createNativeAppearanceEvaluator}=await import("/web/native-appearance-gpu.mjs");
    const source=new ContinuousScene(40,32,Float32Array.from({length:40*32*4},(_,i)=>i%4===3?1:(i*23%257)/256),{step:[2,2]});
    const surface=glassEffect({rect:[4,4,76,46],shape:"capsule",glass:Glass.clear.interactive()}),state={pointer:[23.4,24.7,.2,-.3],hover:.25,press:.4};
    const {uniforms,points}=controls();
    const results={},times={},startup={};let adapter;
    const bits=a=>Array.from(new Uint32Array(a.buffer,a.byteOffset,a.length));
    const capture=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
    async function exercise(name,factory,rows,evaluate,convert){
     const t=performance.now(),gpu=await factory();startup[name]=performance.now()-t;adapter=gpu.adapter;
     try{
      const a=rows(256,0),b=rows(256,1),c=rows(111,2),out=[];
      out.push(convert(await evaluate(gpu,a)),convert(await evaluate(gpu,b)));
      const concurrent=await Promise.all([evaluate(gpu,a),evaluate(gpu,b)]);out.push(...concurrent.map(convert));
      out.push(convert(await evaluate(gpu,c)),convert(await evaluate(gpu,a)));
      const q=rows(4096,3),r=rows(4096,4);
      await evaluate(gpu,q);await evaluate(gpu,r);
      const ticks=[];
      for(let i=0;i<9;i++){const t=performance.now();await evaluate(gpu,i%2?q:r);ticks.push(performance.now()-t);}
      results[name]=out;times[name]=ticks;
     }finally{gpu.dispose();}
    }
    await exercise("presentation",()=>createEvaluator(source,{kernel:"diamond",integrator:"direct"}),(n,k)=>capture(n,i=>makeQuery(surface,((i*13+k)%97)-6,((i*17+k)%73)-4,state)),(g,r)=>g.evaluate(r),bits);
    await exercise("air",()=>createAirOpticsEvaluator(makeSource()),(n,k)=>capture(n,i=>points[(i+k)%points.length]),(g,r)=>g.evaluate(r,uniforms[0]),a=>a);
    await exercise("half",createHalfSamplerEvaluator,(n,k)=>capture(n,i=>({taps:[0,0x3c00,0x3800,0x3400],kx:(i+k)%257,ky:(i*3+k)%257})),(g,r)=>g.evaluate(r),a=>Array.from(a));
    await exercise("appearance",createNativeAppearanceEvaluator,(n,k)=>capture(n,i=>appearance[(i+k)%appearance.length]),(g,r)=>g.evaluate(r),a=>a);
    await exercise("compositor",createNativeCompositorEvaluator,(n,k)=>capture(n,i=>({kind:"first",source:[(i+k)%1024,0x3400,0,0x3800],destination:[0x3400,0,0x3800,0x3c00]})),(g,r)=>g.evaluate(r),a=>a);
    const canvas={width:96,height:64};const renderer=await createCanvasRenderer(canvas,source,{offscreen:true});
    try{
     const frames=[];
     for(const [w,h] of [[96,64],[96,64],[73,43],[96,64]]){
      canvas.width=w;canvas.height=h;renderer.draw(surface,{samples:2,density:1.5,origin:[-.125,.375]},state);await renderer.idle();frames.push(Array.from(await renderer.readPixels()));
     }
     results.canvas=frames;
    }finally{renderer.dispose();}
    return {adapter,results,times,startup};
   },appearanceCases());
  }finally{await page.close();}
 }
 const a=await run(true),b=await run(false);
 assert.deepEqual(a.adapter,b.adapter);if(native)assert.ok(a.adapter.vendor==="apple"&&!a.adapter.isFallbackAdapter);
 assert.deepEqual(a.results,b.results);
 const median=a=>a.slice().sort((a,b)=>a-b)[a.length>>1];
 const results=Object.keys(a.times).map(name=>({name,oldMedianMs:median(a.times[name]),newMedianMs:median(b.times[name]),oldSamples:a.times[name],newSamples:b.times[name],oldStartupMs:a.startup[name],newStartupMs:b.startup[name]}));
 const report={schema:1,native,adapter:a.adapter,scope:"Exact prior/current evaluator results, repeated/concurrent and size-changing dispatches; canvas resize bytes exact. Single cold-start measurement and nine warmed dispatch timings per evaluator are diagnostic.",sourceBlobs:manifest.losslessDispatchChanges.map(({path,priorGitBlob,gitBlob})=>({path,priorGitBlob,gitBlob})),airShaderBlobs:{historicalCommit:"7fd0bad0b0ffdabcccce0950ef34bef2a092190a",historical:blob(oldAirShader),current:blob(currentAirShader)},helperGitBlob:manifest.addedRuntime.find(r=>r.path==="web/gpu-batch.mjs").gitBlob,results,exact:true,canvasBytes:a.results.canvas.reduce((n,r)=>n+r.length,0)};
 await mkdir("benchmark-output",{recursive:true});await writeFile("benchmark-output/lossless-dispatch-"+(native?"apple":"software")+".json",JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify(report));
}finally{await browser?.close();await server.close();}
