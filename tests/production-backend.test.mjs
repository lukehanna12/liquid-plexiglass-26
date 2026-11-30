import test from "node:test";
import assert from "node:assert/strict";
import {Glass,glassEffect,ContinuousScene,render,renderReference,renderRebased,renderRebasedReference,renderUnion,GlassEffectContainer,renderContainer,renderContainerReference,createCanvasRenderer,createEvaluator,createAirOpticsEvaluator,createHalfSamplerEvaluator,renderAirFrame,WebGPUUnavailableError} from "../web/index.mjs";
import {makeSource,controls} from "../demo/air-fixtures.mjs";
const scene=new ContinuousScene(2,2,[.2,.3,.4,1,.5,.3,.4,1,.2,.5,.4,1,.2,.3,.7,1]);
const a=glassEffect({id:"a",rect:[0,0,30,20],glass:Glass.regular}),b=glassEffect({id:"b",rect:[8,0,30,20],glass:Glass.regular}),v={width:3,height:2,origin:[14,9],samples:2};
const group=[a,b],container=new GlassEffectContainer({spacing:2}).add(a).add(b);
async function withGPU(gpu,run){
 const nav=Object.getOwnPropertyDescriptor(globalThis,"navigator");
 Object.defineProperty(globalThis,"navigator",{configurable:true,value:{gpu}});
 try{await run();}finally{if(nav)Object.defineProperty(globalThis,"navigator",nav);else delete globalThis.navigator;}
}
test("automatic and explicit CPU frames without WebGPU are equivalent to the reference",async()=>{
 await withGPU(undefined,async()=>{
  assert.deepEqual(await render(a,scene,v),renderReference(a,scene,v));
  assert.deepEqual(await render(a,scene,v,{}, {backend:"cpu"}),renderReference(a,scene,v));
  assert.deepEqual(await renderRebased(a,scene,v),renderRebasedReference(a,scene,v));
  assert.deepEqual(await renderUnion(group,scene,v),await renderUnion(group,scene,v,{backend:"cpu"}));
  assert.deepEqual(await renderContainer(container,scene,v),renderContainerReference(container,scene,v));
  for(const run of [()=>render(a,scene,v,{}, {backend:"gpu"}),()=>renderUnion(group,scene,v,{backend:"gpu"}),()=>renderContainer(container,scene,v,{}, {backend:"gpu"})])await assert.rejects(run,WebGPUUnavailableError);
  await assert.rejects(render(a,scene,v,{}, {backend:"bad"}),/backend/);
 });
});
test("null adapter falls back but device and shader errors remain visible",async()=>{
 await withGPU({requestAdapter:async()=>null},async()=>{
  assert.deepEqual(await render(a,scene,v),renderReference(a,scene,v));
  assert.deepEqual(await renderUnion(group,scene,v),await renderUnion(group,scene,v,{backend:"cpu"}));
  assert.deepEqual(await renderContainer(container,scene,v),renderContainerReference(container,scene,v));
  await assert.rejects(render(a,scene,v,{}, {backend:"gpu"}),WebGPUUnavailableError);
 });
 const failure=new Error("Device creation failed");
 await withGPU({requestAdapter:async()=>({requestDevice:async()=>{throw failure;}})},async()=>{await assert.rejects(render(a,scene,v),e=>e===failure);});
});
test("invalid canvas and throwing context acquisition release the owned device",async()=>{
 let requests=0,destroys=0,removed=0;
 const device={destroy(){destroys++},addEventListener(){},removeEventListener(){removed++},lost:new Promise(()=>{})};
 await withGPU({requestAdapter:async()=>{requests++;return {requestDevice:async()=>device}}},async()=>{
  await assert.rejects(createCanvasRenderer(null,scene),TypeError);assert.equal(requests,0);
  await assert.rejects(createCanvasRenderer({width:10,height:10,getContext(){throw Error("context failed")}},scene),/context failed/);
  await assert.rejects(createCanvasRenderer({width:10,height:10,getContext(){return null}},scene),WebGPUUnavailableError);
  assert.equal(destroys,2);assert.equal(removed,2);
 });
});

test("AIR auto backend falls back on absent adapters, forced GPU fails explicitly",async()=>{
 const source=makeSource(),u=controls().uniforms[0],opts={sourceRect:[0,0,40,30]};
 const expected=await renderAirFrame(a,source,u,v,{...opts,backend:"cpu"});
 for(const gpu of [undefined,{requestAdapter:async()=>null}]){
  await withGPU(gpu,async()=>{
   const actual=await renderAirFrame(a,source,u,v,opts);
   assert.equal(actual.backend,"cpu");assert.deepEqual(actual.rgba,expected.rgba);
   await assert.rejects(renderAirFrame(a,source,u,v,{...opts,backend:"gpu"}),WebGPUUnavailableError);
   await assert.rejects(createHalfSamplerEvaluator(),WebGPUUnavailableError);
   await assert.rejects(createAirOpticsEvaluator(source),WebGPUUnavailableError);
  });
 }
});
test("explicit GPU rejects exhausted transport precision rather than silently switching",async()=>{
 const viewport={width:1,height:1,origin:[14,9],magnification:1e6,samples:1};
 assert.deepEqual(await render(a,scene,viewport),renderReference(a,scene,viewport));
 await assert.rejects(render(a,scene,viewport,{}, {backend:"gpu"}),/GPU coordinate precision exhausted/);
 await assert.rejects(renderUnion(group,scene,viewport,{backend:"gpu"}),/Union GPU precision exhausted/);
});
test("shader compilation failures and buffer mapping failures dispose all owned GPU resources",async()=>{
 const props=["fetch","GPUBufferUsage","GPUTextureUsage"],saved=props.map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]);
 const install=(k,value)=>Object.defineProperty(globalThis,k,{configurable:true,value});
 install("fetch",async()=>({ok:true,text:async()=>""}));
 install("GPUBufferUsage",{STORAGE:1,UNIFORM:2,COPY_DST:4,COPY_SRC:8,MAP_READ:16});
 install("GPUTextureUsage",{RENDER_ATTACHMENT:1,COPY_DST:2});
 try{
  for(const kind of ["shader","mapping"]){
   for(const factory of [()=>createEvaluator(scene),()=>createAirOpticsEvaluator(makeSource()),()=>createCanvasRenderer({width:3,height:2},scene,{offscreen:true})]){
    let deviceDestroyed=0,bufferDestroyed=0,removed=0;
    const device={
     lost:new Promise(()=>{}),addEventListener(){},removeEventListener(){removed++},destroy(){deviceDestroyed++},
     limits:{maxBufferSize:1e8,maxStorageBufferBindingSize:1e8},
     createShaderModule(){return {getCompilationInfo:async()=>({messages:kind==="shader"?[{type:"error",message:"broken shader"}]:[]})}},
     async createComputePipelineAsync(){return {}},async createRenderPipelineAsync(){return {}},
     createBuffer(){return {getMappedRange(){throw Error("mapping failed")},destroy(){bufferDestroyed++}}}
    };
    await withGPU({requestAdapter:async()=>({requestDevice:async()=>device})},async()=>{
     await assert.rejects(factory(),kind==="shader"?/broken shader/:/mapping failed/);
    });
    assert.equal(deviceDestroyed,1);assert.equal(removed,1);assert.equal(bufferDestroyed,kind==="mapping"?1:0);
   }
  }
 }finally{for(const [k,d] of saved){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];}}
});
