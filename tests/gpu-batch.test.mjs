import test from "node:test";
import assert from "node:assert/strict";
import {createBatchExecutor,startShaderLoad,optimizeGpuShader} from "../web/gpu-batch.mjs";

function fixture(){
 const buffers=[],binds=[],writes=[],pending=[];
 let held=false,failMap=false,failAlloc=0,closed=false;
 const device={
  limits:{maxBufferSize:32*1024*1024,maxStorageBufferBindingSize:32*1024*1024},
  createBuffer({size,mappedAtCreation=false}){
   if(failAlloc&&--failAlloc===0)throw Error("allocation failure");
   const b={data:new ArrayBuffer(size),mapped:mappedAtCreation,destroyed:0,
    getMappedRange(){assert.ok(this.mapped&&!this.destroyed);return this.data;},
    unmap(){assert.ok(this.mapped);this.mapped=false;},
    async mapAsync(){if(failMap)throw Error("mapping failure");if(held)await new Promise(r=>pending.push(r));if(this.destroyed)throw Error("destroyed");this.mapped=true;},
    destroy(){this.destroyed++;assert.equal(this.destroyed,1);this.mapped=false;}
   };buffers.push(b);return b;
  },
  createBindGroup({entries}){const b=entries.map(e=>e.resource.buffer);binds.push(b);return b;},
  createCommandEncoder(){let bound;return {beginComputePass(){return {setPipeline(){},setBindGroup(_,b){bound=b;},dispatchWorkgroups(){new Uint8Array(bound[1].data).set(new Uint8Array(bound[0].data).subarray(0,bound[1].data.byteLength));},end(){}};},copyBufferToBuffer(a,ao,b,bo,size){new Uint8Array(b.data,bo,size).set(new Uint8Array(a.data,ao,size));},finish(){return {};}};},
  queue:{writeBuffer(b,offset,view){assert.ok(!b.destroyed&&!b.mapped);writes.push(b);new Uint8Array(b.data,offset,view.byteLength).set(new Uint8Array(view.buffer,view.byteOffset,view.byteLength));},submit(){}}
 };
 const exec=createBatchExecutor(device,{getBindGroupLayout:()=>({})},(a,b)=>[a,b],()=>{if(closed)throw Error("closed");});
 const run=a=>exec.run(Uint32Array.from(a),a.length*4,1,m=>new Uint32Array(m).slice());
 return {buffers,binds,writes,pending,exec,run,hold:()=>held=true,release(){held=false;pending.splice(0).forEach(r=>r());},failMap:v=>failMap=v,failAlloc:v=>failAlloc=v,close(){closed=true;exec.dispose();}};
}
test("GPU exact-size scratch reuse preserves results and bounds ownership",async()=>{
 const saved=[globalThis.GPUBufferUsage,globalThis.GPUMapMode];
 globalThis.GPUBufferUsage={STORAGE:1,COPY_DST:2,COPY_SRC:4,MAP_READ:8};globalThis.GPUMapMode={READ:1};
 try{
  const f=fixture(),a=await f.run([1,2,3]);assert.deepEqual(a,Uint32Array.of(1,2,3));
  const b=await f.run([8,9,10]);assert.deepEqual(b,Uint32Array.of(8,9,10));assert.deepEqual(a,Uint32Array.of(1,2,3));
  assert.equal(f.buffers.length,3);assert.equal(f.binds.length,1);assert.equal(f.writes.length,1);
  f.hold();const p=f.run([11,12,13]),q=f.run([21,22,23]);assert.equal(f.buffers.length,6);assert.notEqual(f.binds[0][0],f.binds[1][0]);f.release();
  assert.deepEqual(await p,Uint32Array.of(11,12,13));assert.deepEqual(await q,Uint32Array.of(21,22,23));assert.equal(f.buffers.filter(b=>!b.destroyed).length,3);
  await f.run([7]);assert.equal(f.buffers.filter(b=>!b.destroyed).length,3);
  f.failMap(true);await assert.rejects(f.run([9]),/mapping failure/);assert.equal(f.buffers.filter(b=>!b.destroyed).length,0);f.failMap(false);
  f.failAlloc(2);await assert.rejects(f.run([9]),/allocation failure/);assert.equal(f.buffers.filter(b=>!b.destroyed).length,0);
  await assert.rejects(f.exec.run(Uint32Array.of(1),4,1,()=>{throw Error("decode failure");}),/decode failure/);assert.equal(f.buffers.filter(b=>!b.destroyed).length,0);
  const large=new Uint32Array(400000);await f.exec.run(large,large.byteLength,1,m=>new Uint32Array(m).slice());assert.equal(f.buffers.filter(b=>!b.destroyed).length,0);
  await f.run([9]);f.hold();const r=f.run([10]);f.close();f.release();await assert.rejects(r,/closed/);assert.equal(f.buffers.filter(b=>!b.destroyed).length,0);
  await assert.rejects(f.run([1]),/closed/);f.close();
 }finally{for(const [i,k] of ["GPUBufferUsage","GPUMapMode"].entries()){if(saved[i]===undefined)delete globalThis[k];else globalThis[k]=saved[i];}}
});

test("shader source retrieval overlaps device creation; failure is observed exactly",async()=>{
 let release,started=false;
 const get=startShaderLoad(()=>{started=true;return new Promise(r=>release=r);});
 await Promise.resolve();assert.equal(started,true);
 release("shader");assert.equal(await get(),"shader");
 const failure=Error("shader fetch failed"),bad=startShaderLoad(()=>{throw failure;});
 await Promise.resolve();await assert.rejects(bad,e=>e===failure);
});

test("dispatch and sparse integration receipts bind the reviewed source",async()=>{
 const {readFile}=await import("node:fs/promises"),root=new URL("../",import.meta.url);
 const d=JSON.parse(await readFile(new URL("evidence/release-baseline.json",root)));
 const a=JSON.parse(await readFile(new URL("evidence/optimization/lossless-dispatch/apple.json",root)));
 const r=JSON.parse(await readFile(new URL("evidence/optimization/lossless-dispatch/rust.json",root)));
 const blobs=d.losslessDispatchChanges.map(({path,priorGitBlob,gitBlob})=>({path,priorGitBlob,gitBlob}));
 assert.deepEqual(a.sourceBlobs,blobs);assert.deepEqual(r.sourceBlobs,blobs.filter(x=>x.path==="rust/lib.rs"));
 assert.equal(a.helperGitBlob,d.addedRuntime.find(x=>x.path==="web/gpu-batch.mjs").gitBlob);
 assert.equal(a.adapter.vendor,"apple");assert.equal(a.adapter.isFallbackAdapter,false);assert.equal(a.exact,true);assert.equal(a.canvasBytes,86284);
 assert.equal(a.results.length,5);for(const q of a.results){assert.equal(q.oldSamples.length,9);assert.equal(q.newSamples.length,9);}
 assert.equal(r.queries,8192);assert.equal(r.oldNs.length,9);assert.equal(r.newNs.length,9);
});

test("diagnostic GPU execution leases preserve cold starts, isolation, loss and cleanup",async()=>{
 const {startGpuExecutionSession,acquireGpuExecutionDevice}=await import("../web/gpu-batch.mjs");
 const saved=Object.getOwnPropertyDescriptor(globalThis,"navigator"),devices=[];
 let adapterRequests=0,missing=false;
 Object.defineProperty(globalThis,"navigator",{configurable:true,value:{gpu:{async requestAdapter(){
  adapterRequests++;if(missing)return null;
  return {async requestDevice(){
   let lose,listener;
   const d={destroyed:0,modules:0,pipelines:0,lost:new Promise(r=>lose=r),
    destroy(){assert.equal(++this.destroyed,1);lose();},
    addEventListener(name,f){assert.equal(name,"uncapturederror");listener=f;},
    lose(){lose();},error(message){listener({error:{message}});},
    createShaderModule({code}){this.modules++;return {code};},
    async createComputePipelineAsync({compute}){this.pipelines++;return {compute};}
   };devices.push(d);return d;
  }};
 }}}});
 let s;
 try{
  const get=(k="air",onAdapter)=>acquireGpuExecutionDevice(k,()=>Error("no adapter"),onAdapter);
  const a=await get(),b=await get();assert.notEqual(a.device,b.device);a.release();b.release();
  missing=true;let load=0;await assert.rejects(get("air",()=>load++),/no adapter/);assert.equal(load,0);missing=false;
  s=startGpuExecutionSession();assert.throws(startGpuExecutionSession,/already active/);
  const cold1=await get(),cold2=await get();assert.notEqual(cold1.device,cold2.device);cold1.release();cold2.release();
  const [x,y]=await Promise.all([get(),get()]);assert.equal(x.device,y.device);
  const m=x.module("same shader"),n=y.module("same shader");assert.equal(m,n);
  assert.throws(()=>y.module("different shader"),/changed/);
  const [p,q]=await Promise.all([x.pipeline(m,"one"),y.pipeline(n,"one")]);assert.equal(p,q);
  assert.notEqual(await y.pipeline(n,"two"),p);
  assert.equal(x.device.modules,1);assert.equal(x.device.pipelines,2);
  x.release();assert.throws(()=>x.check(),/lease unavailable/);y.check();assert.equal(y.device.destroyed,0);
  y.release();y.device.error("between leases");await assert.rejects(get(),/between leases/);
  const c1=await get("compositor"),c2=await get("compositor");c1.release();c2.release();
  const c3=await get("compositor");c3.device.lose();await Promise.resolve();assert.throws(()=>c3.check(),/device lost/);c3.release();
  await s.close();await s.close();assert.ok(devices.every(d=>d.destroyed===1));
  const fresh=await get();assert.notEqual(fresh.device,y.device);fresh.release();
  assert.equal(adapterRequests,devices.length+1);
  assert.throws(()=>startGpuExecutionSession({coldAcquisitions:-1}),/count/);
  s=startGpuExecutionSession({coldAcquisitions:0});
  const [u,v]=await Promise.all([get(),get()]);assert.equal(u.device,v.device);
  u.release();v.release();await s.close();assert.equal(u.device.destroyed,1);
 }finally{await s?.close();if(saved)Object.defineProperty(globalThis,"navigator",saved);else delete globalThis.navigator;}
});

test("qualified integer transformations run automatically and changed kernels fall back",async()=>{
 const {readFile}=await import("node:fs/promises");
 const read=n=>readFile(new URL("../web/"+n+".wgsl",import.meta.url),"utf8");
 const raw=await Promise.all(["air-optics","half-sampler","native-compositor","continuous"].map(read));
 const optimized=await startShaderLoad(()=>raw)();
 for(let i=0;i<3;i++){
  assert.notEqual(raw[i],optimized[i]);
  assert.match(optimized[i],/let signed=select/);
  assert.equal(optimizeGpuShader(optimized[i]),optimized[i]);
  assert.equal(await startShaderLoad(()=>raw[i])(),optimized[i]);
 }
 assert.match(optimized[0],/struct HalfFootprint/);
 assert.equal(optimized[3],raw[3]);
 const future=raw[1]+"\n// Future caller uses the same admitted integer kernel.\nfn futureHalf(a:vec4<u32>,b:vec4<u32>)->Aligned{return align(a,b);}";
 assert.notEqual(await startShaderLoad(()=>future)(),future);
 assert.match(optimizeGpuShader(future),/fn futureHalf/);

 const revised=raw[1].replace("var products=vec4<u32>(0u);","var products=vec4<u32>(0u); // new arithmetic revision");
 assert.notEqual(revised,raw[1]);
 assert.equal(optimizeGpuShader(revised),revised);
 const extra=raw[0]+"\n// another caller: halfTaps(";
 assert.doesNotMatch(optimizeGpuShader(extra),/struct HalfFootprint/);
 for(const revised of [
  raw[0].replace("let e=max(a.exponent,b.exponent);","let e=max(a.exponent,b.exponent); // changed blend"),
  raw[0].replace("let a=((256u-kx)*(256u-ky)*r+32u)/64u;","let a=((256u-kx)*(256u-ky)*r+32u)/64u; // changed weight"),
  raw[0].replace("if(u<=0.0){return HalfAxis","if(u<0.0){return HalfAxis")
 ])assert.doesNotMatch(optimizeGpuShader(revised),/struct HalfFootprint/);

});

test("all native GPU compilation sites use the common shader preparation path",async()=>{
 const {readdir,readFile}=await import("node:fs/promises");
 const root=new URL("../web/",import.meta.url);
 const paths=[];
 async function walk(dir,prefix=""){
  for(const e of await readdir(dir,{withFileTypes:true})){
   if(e.name==="extensions")continue;
   if(e.isDirectory())await walk(new URL(e.name+"/",dir),prefix+e.name+"/");
   else if(e.name.endsWith(".mjs"))paths.push(prefix+e.name);
  }
 }
 await walk(root);
 for(const path of paths){
  if(path==="gpu-batch.mjs")continue;
  const text=await readFile(new URL(path,root),"utf8");
  if(!/\.createShaderModule\s*\(|\.module\s*\(/.test(text))continue;
  assert.match(text,/\bstartShaderLoad\s*\(/,path+" must use common shader preparation");
  assert.match(text,/from ["'][^"']*gpu-batch\.mjs["']/,path);
 }
});
