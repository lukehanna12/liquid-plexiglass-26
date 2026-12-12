import assert from "node:assert/strict";
import {chromium} from "playwright";
import {readFileSync} from "node:fs";
import {linkPortableFragmentKernels as link} from "../web/portable-fragment.mjs";
import {specializePortableFragmentSources,sharePortableFragmentOutputs} from "../web/portable-fragment-host.mjs";
const inputs=[...["air-optics","native-appearance"].map(n=>readFileSync(new URL("../web/"+n+".wgsl",import.meta.url),"utf8"))];
const variants=[link(...inputs,{optimize:true,opaqueOnly:true}),link(...inputs,{optimize:true,opaqueOnly:true,opaqueRgbSource:true,packedAppearance:true})];
variants.push({...variants[1],air:specializePortableFragmentSources(variants[1].air,[{name:"evaluateSourceA",sampler:"sourceA"},{name:"evaluateSourceB",sampler:"sourceB"}],{sourceContract:"opaque-rgb-texture"})});
const native=process.env.LP_NATIVE==="1";
const browser=await chromium.launch({...(process.env.LP_BROWSER?{executablePath:process.env.LP_BROWSER}:{channel:"chromium"}),headless:true,args:native?["--enable-unsafe-webgpu"]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
try{
 const page=await browser.newPage();await page.route("http://127.0.0.1:19173/**",r=>r.fulfill({contentType:"text/html",body:"<!doctype html>"}));await page.goto("http://127.0.0.1:19173/");
 for(const concreteRoutes of [false,true]){
 const result=await page.evaluate(async ({variants,concreteRoutes})=>{
 const ad=await navigator.gpu.requestAdapter(),dev=await ad.requestDevice(),n=65536;
 const out=dev.createBuffer({size:n*80,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC}),rb=dev.createBuffer({size:n*80,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
 // The concrete-source route is admitted for opaque, texture-backed
 // samplers with exact input contracts, not for arbitrary analytic code
 // (backend reassociation may change floating-point results there).
 const textures=concreteRoutes?[0,1].map(index=>{
  const t=dev.createTexture({size:[64,64],mipLevelCount:7,format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});
  for(let level=0;level<7;level++){
   const size=64>>level,bytes=new Uint8Array(size*size*4);
   for(let i=0;i<size*size;i++){bytes[4*i]=(i*13+level*19+index*41)%256;bytes[4*i+1]=(i*31+index*17+level*53)%256;bytes[4*i+2]=(i*7+level*17+index*91)%256;bytes[4*i+3]=255;}
   dev.queue.writeTexture({texture:t,mipLevel:level},bytes,{bytesPerRow:size*4},[size,size]);
  }
  return t;
 }):[];
 const sampler=concreteRoutes?dev.createSampler({magFilter:"linear",minFilter:"linear",mipmapFilter:"linear",addressModeU:"clamp-to-edge",addressModeV:"clamp-to-edge"}):null;
 const prefix=[
 "@group(0) @binding(0) var<storage,read_write> out:array<vec4<u32>>;",
 "fn rand(i:u32)->f32{var t=i*747796405u+2891336453u;t=((t>>((t>>28u)+4u))^t)*277803737u;return f32((t>>22u)^t)/4294967295.0;}",
 ...(concreteRoutes?[
 "@group(0) @binding(1) var sourceTextureA:texture_2d<f32>;",
 "@group(0) @binding(2) var sourceTextureB:texture_2d<f32>;",
 "@group(0) @binding(3) var sourceSampler:sampler;",
 "fn sourceA(uv:vec2<f32>,z:f32)->vec4<f32>{return textureSampleLevel(sourceTextureA,sourceSampler,uv,z);}",
 "fn sourceB(uv:vec2<f32>,z:f32)->vec4<f32>{return textureSampleLevel(sourceTextureB,sourceSampler,uv,z);}"
 ]:["fn sourceA(uv:vec2<f32>,z:f32)->vec4<f32>{let u=clamp(uv,vec2<f32>(0.0),vec2<f32>(1.0));let r=vec3<f32>(u,clamp(z*.1,0.0,1.0));return vec4<f32>(select(r,vec3<f32>(0.0),(abs(r)<vec3<f32>(.0001))|vec3<bool>((u.x<0.1),(u.y<0.1),(u.x>0.9))),1.0);}",
 "fn sourceB(uv:vec2<f32>,z:f32)->vec4<f32>{return sourceA(vec2<f32>(1.0-uv.x,uv.y),z);}"]),
 "var<private> sourceChoice:bool;var<private> sourceBias:f32;",
 "fn lpHostSource(uv:vec2<f32>,z:f32)->vec4<f32>{if(sourceChoice){return sourceB(uv,z+sourceBias);}return sourceA(uv,z+sourceBias);}",
 "fn query(i:u32)->lpAir_Query{var q:lpAir_Query;let u=rand(i*31u);let v=rand(i*31u+1u);let a=rand(i*31u+2u);let d=select((u-.9)*42.0,select(-1.0,-.5,i%2u==0u),i%13u==0u);",
 "q.point=vec4<f32>(u,v,cos(a*6.0),sin(a*6.0));q.shape=vec4<f32>(d,d,1.0,1.0);q.normalMatrix=vec4<f32>(.001,0.0,0.0,.0015);",
 "q.face0=vec4<f32>(.75,.04,-.01,.05);q.face1=vec4<f32>(-.03,.8,.04,.1);q.face2=vec4<f32>(.02,.01,.8,.08);",
 "q.weights=select(vec4<f32>(1.0,.5,0.0,-.5),vec4<f32>(.5,-.5,.5,-.5),i%2u==0u);q.distances=vec4<f32>(-24.0,-1.0,0.0,0.0);",
 "q.lens=vec4<f32>(-40.0,15.0,20.0,6.0);q.blurShadow=vec4<f32>(1.2+4.0*v,-4.0,2.0,0.0);q.opacity=vec4<f32>(.4,1.0,select(a,0.0,i%4u==0u),.7);",
 "q.outer=vec4<f32>(.2,.25,select(0.0,rand(i+19u),i%3u==0u),-1.0);q.holding=vec4<f32>(-.5,select(0.0,1.0,i%4u!=0u),select(0.0,rand(i+23u),i%3u!=0u),-1.0);",
 "q.output=vec4<f32>(-.5,.8,select(0.0,1.2,i%5u!=0u),select(1.0,rand(i+24u),i%7u==0u));q.flags=vec4<f32>(f32(i%2u),0.0,select(0.0,1.0,i%3u!=0u),0.0);",
 "q.bleed0=q.face0;q.bleed1=q.face1;q.bleed2=q.face2;q.bleedParameters=vec4<f32>(-8.0,4.0,8.0,.6);q.bleedEdge=vec4<f32>(1.0,0.0,-1.0,1.0);return q;}",
 "fn appearanceQuery(i:u32)->lpAppearance_Query{var q:lpAppearance_Query;let u=rand(i*17u);let v=rand(i*17u+1u);q.lanes[0]=vec4<f32>(0.0,u,select(0.0,1.2,i%3u!=0u),f32(i%2u));q.lanes[1]=vec4<f32>(.3*u,.7*v,.6*u,select(.8,1.0,i%2u==0u));q.lanes[2]=vec4<f32>(.2*v,.3,.4*u,.7);for(var k=3u;k<8u;k++){q.lanes[k]=vec4<f32>(u*.4+f32(k)*.05,v*.7-.4,u*.2+.6,v*.3-.1);}return q;}",
 "fn diagonalQuery(i:u32)->lpAppearance_Query{var q:lpAppearance_Query;let rgb=vec3<f32>(rand(i*9u),rand(i*9u+1u),rand(i*9u+2u));let s=vec3<f32>(rand(i*9u+3u),rand(i*9u+4u),rand(i*9u+5u));let b=vec3<f32>(rand(i*9u+6u),rand(i*9u+7u),rand(i*9u+8u));q.lanes[0].y=1.0;q.lanes[1]=vec4<f32>(rgb,1.0);q.lanes[2]=q.lanes[1];q.lanes[3]=vec4<f32>(s.x,0.0,0.0,0.0);q.lanes[4]=vec4<f32>(b.x,0.0,s.y,0.0);q.lanes[5]=vec4<f32>(0.0,b.y,0.0,0.0);q.lanes[6]=vec4<f32>(s.z,0.0,b.z,0.0);q.lanes[7]=vec4<f32>(0.0,0.0,1.0,0.0);return q;}"
 ].join("\n");
 const read=[];
 for(let v=0;v<(concreteRoutes?3:2);v++){
  const appearance=v?"var rows:array<vec4<f32>,4>;var bias:vec4<f32>;for(var i=0u;i<4u;i++){let k=12u+i*5u;rows[i]=vec4<f32>(q.lanes[k/4u][k%4u],q.lanes[(k+1u)/4u][(k+1u)%4u],q.lanes[(k+2u)/4u][(k+2u)%4u],q.lanes[(k+3u)/4u][(k+3u)%4u]);bias[i]=q.lanes[(k+4u)/4u][(k+4u)%4u];}let b=lpAppearance_vibrantRows(q.lanes[1],q.lanes[2],q.lanes[0].y,q.lanes[0].z,q.lanes[0].w,rows,bias).rgba;let c=vec4<f32>(lpAppearance_vibrantDiagonalOpaque(d.lanes[1].rgb,vec3<f32>(d.lanes[3].x,d.lanes[4].z,d.lanes[6].x),vec3<f32>(d.lanes[4].x,d.lanes[5].y,d.lanes[6].z)),1.0);":"let b=lpAppearance_vibrant(q).rgba;let c=lpAppearance_vibrant(d).rgba;";
  const code=variants[v].air+variants[v].appearance+prefix+"\n@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id:vec3<u32>){let i=id.x;"+(concreteRoutes?"sourceChoice=i%2u==0u;sourceBias=f32(i%17u)*.125;":"")+"var a:lpAir_Result;"+(v===2?"if(sourceChoice){a=evaluateSourceB(query(i),sourceBias);}else{a=evaluateSourceA(query(i),sourceBias);}":"a=lpAir_"+(v?"evaluateOpaqueRgbSource":"evaluateOpaque")+"(query(i));")+"let q=appearanceQuery(i);let d=diagonalQuery(i);"+appearance+"let p=i*5u;out[p]=bitcast<vec4<u32>>(a.rgba);out[p+1u]=bitcast<vec4<u32>>(a.diagnostics);out[p+2u]=bitcast<vec4<u32>>(a.status);out[p+3u]=bitcast<vec4<u32>>(b);out[p+4u]=bitcast<vec4<u32>>(c);}";
  const m=dev.createShaderModule({code});const info=await m.getCompilationInfo();if(info.messages.some(x=>x.type==="error"))throw Error(info.messages.map(x=>x.message).join("\n"));
  const p=await dev.createComputePipelineAsync({layout:"auto",compute:{module:m,entryPoint:"main"}});
  const g=dev.createBindGroup({layout:p.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:out}},...(concreteRoutes?[{binding:1,resource:textures[0].createView()},{binding:2,resource:textures[1].createView()},{binding:3,resource:sampler}]:[])]});const e=dev.createCommandEncoder(),pass=e.beginComputePass();pass.setPipeline(p);pass.setBindGroup(0,g);pass.dispatchWorkgroups(n/64);pass.end();e.copyBufferToBuffer(out,0,rb,0,out.size);dev.queue.submit([e.finish()]);await rb.mapAsync(GPUMapMode.READ);read.push(new Uint32Array(rb.getMappedRange().slice(0)));rb.unmap();
 }
 let diff=0,lanes=Array(20).fill(0),first=null;for(let j=1;j<read.length;j++)for(let i=0;i<read[0].length;i++)if(read[0][i]!==read[j][i]){diff++;lanes[i%20]++;first??={variant:j,i,a:read[0][i],b:read[j][i]};}
 textures.forEach(t=>t.destroy());dev.destroy();return {vendor:ad.info.vendor,architecture:ad.info.architecture,count:n,words:n*20*(read.length-1),concreteRoutes,differences:diff,lanes,first};
 },{variants,concreteRoutes});
 console.log(JSON.stringify(result));if(native)assert.equal(result.vendor,"apple");assert.equal(result.differences,0);
 }
 const fragment=variants[1].air+String.raw`
struct Input{@builtin(position) position:vec4<f32>,@location(0) uv:vec2<f32>,}
@vertex fn vs(@builtin(vertex_index) i:u32)->Input{
 let p=array<vec2<f32>,3>(vec2<f32>(-1.0,-1.0),vec2<f32>(3.0,-1.0),vec2<f32>(-1.0,3.0))[i];
 return Input(vec4<f32>(p,0.0,1.0),p*.5+vec2<f32>(.5));
}
@fragment
fn fs(in:Input)->@location(0) vec4<f32>{
 if(u32(in.position.x+in.position.y)%7u==0u){discard;}
 return vec4<f32>(in.uv.x*.75,in.uv.y*.8,abs(in.uv.x-in.uv.y),.25+.5*in.uv.x);
}
fn lpHostSource(uv:vec2<f32>,z:f32)->vec4<f32>{return vec4<f32>(clamp(vec3<f32>(uv,z*.125),vec3<f32>(0.0),vec3<f32>(1.0)),1.0);}
@fragment
fn fsOverlay(in:Input)->@location(0) vec4<f32>{
 var q:lpAir_Query;
 let d=(in.uv.x-.8)*32.0;
 q.point=vec4<f32>(in.uv,0.0,1.0);q.shape=vec4<f32>(d,d,1.0,1.0);
 q.normalMatrix=vec4<f32>(.001,0.0,0.0,.0015);q.weights=vec4<f32>(1.0,.5,0.0,-.5);
 q.distances=vec4<f32>(-24.0,-1.0,0.0,0.0);q.lens=vec4<f32>(-40.0,15.0,20.0,6.0);
 q.blurShadow=vec4<f32>(1.0+in.uv.y*4.0,0.0,1.0,0.0);q.holding.y=1.0;q.output.w=1.0;
 q.face0=vec4<f32>(.75,0.0,0.0,.1);q.face1=vec4<f32>(0.0,.75,0.0,.1);q.face2=vec4<f32>(0.0,0.0,.75,.1);q.opacity.z=.75;
 return vec4<f32>(lpAir_evaluateOpaqueRgbSource(q).rgba.rgb,.3*in.uv.y);
}
`;
 const shared=sharePortableFragmentOutputs(fragment,{outputType:"Targets",outputs:["display","reference"],fragments:[
  {entry:"fs",input:"in",inputType:"Input",color:"colorAt",shared:"fsBoth"},
  {entry:"fsOverlay",input:"in",inputType:"Input",color:"overlayAt",shared:"fsOverlayBoth"}]});
 const mrt=await page.evaluate(async ({fragment,shared})=>{
  const ad=await navigator.gpu.requestAdapter(),device=await ad.requestDevice();
  const formats=["bgra8unorm","rgba16float"],width=64,height=41;
  const blend={color:{operation:"add",srcFactor:"src-alpha",dstFactor:"one-minus-src-alpha"},alpha:{operation:"add",srcFactor:"one",dstFactor:"one-minus-src-alpha"}};
  const modules=[fragment,shared].map(code=>device.createShaderModule({code}));
  for(const m of modules){const info=await m.getCompilationInfo();if(info.messages.some(x=>x.type==="error"))throw Error(info.messages.map(x=>x.message).join("\n"));}
  const arrays=[];
  for(const joint of [false,true]){
   const textures=formats.map(format=>device.createTexture({size:[width,height],format,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC}));
   const e=device.createCommandEncoder();
   for(const selected of joint?[[0,1]]:[[0],[1]]){
    const mod=modules[Number(joint)],targets=selected.map(i=>({format:formats[i],blend}));
    const pipelines=await Promise.all((joint?["fsBoth","fsOverlayBoth"]:["fs","fsOverlay"]).map(entryPoint=>device.createRenderPipelineAsync({layout:"auto",vertex:{module:mod,entryPoint:"vs"},fragment:{module:mod,entryPoint,targets}})));
    const pass=e.beginRenderPass({colorAttachments:selected.map(i=>({view:textures[i].createView(),loadOp:"clear",clearValue:[.125,.25,.375,1],storeOp:"store"}))});
    for(const p of pipelines){pass.setPipeline(p);pass.draw(3);}pass.end();
   }
   const buffers=textures.map((t,i)=>{const pitch=width*(i?8:4),b=device.createBuffer({size:pitch*height,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});e.copyTextureToBuffer({texture:t},{buffer:b,bytesPerRow:pitch},[width,height]);return b;});
   device.queue.submit([e.finish()]);
   arrays.push(await Promise.all(buffers.map(async b=>{await b.mapAsync(GPUMapMode.READ);const data=new Uint8Array(b.getMappedRange().slice(0));b.unmap();b.destroy();return data;})));
   textures.forEach(t=>t.destroy());
  }
  const comparisons=arrays[0].map((a,i)=>({format:formats[i],bytes:a.length,differences:a.reduce((n,x,j)=>n+Number(x!==arrays[1][i][j]),0)}));
  device.destroy();return {vendor:ad.info.vendor,architecture:ad.info.architecture,comparisons};
 },{fragment,shared});
 console.log(JSON.stringify(mrt));if(native)assert.equal(mrt.vendor,"apple");assert.ok(mrt.comparisons.every(x=>x.bytes>0&&x.differences===0));
}finally{await browser.close();}
