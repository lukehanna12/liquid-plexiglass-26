import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {chromium} from "playwright";
import {linkPortableFragmentKernels} from "../web/portable-fragment.mjs";
const source=name=>readFileSync(new URL("../web/"+name+".wgsl",import.meta.url),"utf8");
const inputs=[source("air-optics"),source("native-appearance")];
const native=process.env.LP_NATIVE==="1";
// Compare full-link, pruned general and full-coverage specialized kernels on every backend.
function fullLink(source,prefix,group,air=false){
 if(air){
  const start=source.indexOf("fn sampleAir("),open=source.indexOf("{",start);
  let depth=1,end=open+1;for(;depth&&end<source.length;end++){if(source[end]==="{")depth++;else if(source[end]==="}")depth--;}
  source=source.slice(0,open+1)+"\nreturn lpHostSource(uv,z);\n"+source.slice(end-1);
 }
 const names=new Set([...source.matchAll(/^(?:fn|struct|const)\s+(\w+)|^@group\(\d+\) @binding\(\d+\) var(?:<[^>]+>)?\s+(\w+)/gm)].map(m=>m[1]||m[2]));
 return source.replace(/@group\(0\)/g,"@group("+group+")").replace(/\b[A-Za-z_]\w*\b/g,n=>names.has(n)?prefix+n:n);
}
const variants=[{air:fullLink(inputs[0],"lpAir_",3,true),appearance:fullLink(inputs[1],"lpAppearance_",2)},linkPortableFragmentKernels(...inputs,{optimize:false}),linkPortableFragmentKernels(...inputs,{optimize:true}),linkPortableFragmentKernels(...inputs,{optimize:true,opaqueOnly:true})];
const browser=await chromium.launch({...(process.env.LP_BROWSER?{executablePath:process.env.LP_BROWSER}:{channel:"chromium"}),headless:true,args:native?["--enable-unsafe-webgpu"]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
try{
 const page=await browser.newPage();
 await page.route("http://127.0.0.1:19173/**",route=>route.fulfill({contentType:"text/html",body:"<!doctype html><title>LP26 fragment parity</title>"}));
 await page.goto("http://127.0.0.1:19173/");
 const result=await page.evaluate(async ({variants,native})=>{
  const adapter=await navigator.gpu.requestAdapter(),device=await adapter.requestDevice();
  const count=16384;
  const common=String.raw`
@group(0) @binding(0) var<storage,read_write> output:array<vec4<u32>>;
fn lpHostSource(uv:vec2<f32>,z:f32)->vec4<f32>{
 let x=clamp(uv,vec2<f32>(0.0),vec2<f32>(1.0));
 let a=select(1.0,0.625,x.y>0.6);
 return vec4<f32>((vec3<f32>(x,z*.0625)+vec3<f32>(.125,.0625,.25))*a,a);
}
fn airQuery(i:u32,opaque:bool)->lpAir_Query{
 var q:lpAir_Query;
 let u=f32(i%127u)/126.0;let v=f32((i/127u)%127u)/126.0;
 let d=(u-.9)*42.0;let a=f32((i*37u)%137u)/136.0;
 q.point=vec4<f32>(u,v,cos(a*6.0),sin(a*6.0));
 q.shape=vec4<f32>(d,d,select(a,1.0,opaque),1.0);
 q.normalMatrix=vec4<f32>(.001,0.0,0.0,.0015);
 q.face0=vec4<f32>(.75,.04,-.01,.05);q.face1=vec4<f32>(-.03,.8,.04,.1);q.face2=vec4<f32>(.02,.01,.8,.08);
 q.shadow0=vec4<f32>(.1,.2,.3,.05);q.shadow1=q.shadow0;q.shadow2=q.shadow0;
 q.weights=select(vec4<f32>(1.0,.5,0.0,-.5),vec4<f32>(.5,-.5,.5,-.5),i%2u==0u);
 q.distances=vec4<f32>(-24.0,-1.0,0.0,0.0);
 q.lens=vec4<f32>(-40.0,15.0,20.0,6.0);
 q.blurShadow=vec4<f32>(1.2+4.0*v,-4.0,2.0,0.0);
 q.opacity=vec4<f32>(.4,1.0,a,.7);
 q.outer=vec4<f32>(.2,.25,select(0.0,.3,i%3u==0u),-1.0);
 q.holding=vec4<f32>(-.5,select(0.0,1.0,i%4u!=0u),select(0.0,1.0,i%3u!=0u),-1.0);
 q.output=vec4<f32>(-.5,.8,select(0.0,1.2,i%5u!=0u),1.0);
 q.flags=vec4<f32>(f32(i%2u),0.0,select(0.0,1.0,i%3u!=0u),0.0);
 q.bleed0=q.face0;q.bleed1=q.face1;q.bleed2=q.face2;
 q.bleedParameters=vec4<f32>(-8.0,4.0,8.0,.6);
 q.bleedEdge=vec4<f32>(1.0,0.0,-1.0,1.0);
 return q;
}
fn appearanceQuery(i:u32)->lpAppearance_Query{
 var q:lpAppearance_Query;
 let u=f32(i%127u)/126.0;let v=f32((i/127u)%127u)/126.0;
 q.lanes[0]=vec4<f32>(0.0,u,select(0.0,1.2,i%3u!=0u),f32(i%2u));
 q.lanes[1]=vec4<f32>(.3*u,.7*v,.6*u,.8);q.lanes[2]=vec4<f32>(.2*v,.3,.4*u,.7);
 for(var k=3u;k<8u;k++){q.lanes[k]=vec4<f32>(u*.4+f32(k)*.05,v*.7-.4,u*.2+.6,v*.3-.1);}
 return q;
}
`;
  const output=device.createBuffer({size:count*7*16,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
  const read=device.createBuffer({size:output.size,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
  const pipelines=[],compile=[];
  for(let i=0;i<variants.length;i++){
   const code=variants[i].air+variants[i].appearance+common+
   "@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id:vec3<u32>){let k=id.x;let a=lpAir_"+(i===3?"evaluateOpaque(airQuery(k,true))":"evaluate(airQuery(k,false))")+";let b=lpAir_"+(i>=2?"evaluateOpaque":"evaluate")+"(airQuery(k,true));let c=lpAppearance_vibrant(appearanceQuery(k));let p=k*7u;output[p]=bitcast<vec4<u32>>(a.rgba);output[p+1u]=bitcast<vec4<u32>>(a.diagnostics);output[p+2u]=bitcast<vec4<u32>>(a.status);output[p+3u]=bitcast<vec4<u32>>(b.rgba);output[p+4u]=bitcast<vec4<u32>>(b.diagnostics);output[p+5u]=bitcast<vec4<u32>>(b.status);output[p+6u]=bitcast<vec4<u32>>(c.rgba);}";
   const t=performance.now(),m=device.createShaderModule({code});
   const info=await m.getCompilationInfo();if(info.messages.some(x=>x.type==="error"))throw Error(info.messages.map(x=>x.message).join("\n"));
   const p=await device.createComputePipelineAsync({layout:"auto",compute:{module:m,entryPoint:"main"}});compile.push(performance.now()-t);
   pipelines.push({p,g:device.createBindGroup({layout:p.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:output}}]})});
  }
  function dispatch(i,n,copy=false){const enc=device.createCommandEncoder(),pass=enc.beginComputePass();const {p,g}=pipelines[i];pass.setPipeline(p);pass.setBindGroup(0,g);for(let k=0;k<n;k++)pass.dispatchWorkgroups(count/64);pass.end();if(copy)enc.copyBufferToBuffer(output,0,read,0,output.size);device.queue.submit([enc.finish()]);}
  const values=[];
  for(let i=0;i<variants.length;i++){dispatch(i,1,true);await read.mapAsync(GPUMapMode.READ);values.push(new Uint32Array(read.getMappedRange().slice(0)));read.unmap();}
  let differences=0,first=null;const laneDifferences=Array(28).fill(0);
  let compared=0;
  for(let k=1;k<values.length;k++)for(let i=0;i<values[0].length;i++){if(k===3&&i%28<12)continue;compared++;if(values[0][i]!==values[k][i]){differences++;laneDifferences[i%28]++;if(!first)first={k,i,a:values[0][i],b:values[k][i]};}}
  if(differences)throw Error(JSON.stringify({differences,first,laneDifferences}));
  const times=variants.map(()=>[]);for(let i=0;i<variants.length;i++){dispatch(i,4);await device.queue.onSubmittedWorkDone();}
  for(let j=0;j<8;j++)for(const i of j%2?[3,2,1,0]:[0,1,2,3]){const t=performance.now();dispatch(i,8);await device.queue.onSubmittedWorkDone();times[i].push((performance.now()-t)/8);}
  const median=a=>{const x=[...a].sort((a,b)=>a-b);return (x[3]+x[4])*.5;};
  const vendor=adapter.info.vendor,architecture=adapter.info.architecture,isFallbackAdapter=adapter.info.isFallbackAdapter;device.destroy();
  return {vendor,architecture,isFallbackAdapter,count,words:compared,differences,compile,median:times.map(median),times};
 },{variants,native});
 if(native)assert.ok(result.vendor==="apple"&&!result.isFallbackAdapter,JSON.stringify(result));
 assert.equal(result.differences,0);
 console.log(JSON.stringify(result));
}finally{await browser.close();}
