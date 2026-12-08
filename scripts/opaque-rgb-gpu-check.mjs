import assert from "node:assert/strict";
import {chromium} from "playwright";
import {readFileSync} from "node:fs";
import {linkPortableFragmentKernels as link} from "../web/portable-fragment.mjs";
const inputs=[...["air-optics","native-appearance"].map(n=>readFileSync(new URL("../web/"+n+".wgsl",import.meta.url),"utf8"))];
const variants=[link(...inputs,{optimize:true,opaqueOnly:true}),link(...inputs,{optimize:true,opaqueOnly:true,opaqueRgbSource:true,packedAppearance:true})];
const native=process.env.LP_NATIVE==="1";
const browser=await chromium.launch({...(process.env.LP_BROWSER?{executablePath:process.env.LP_BROWSER}:{channel:"chromium"}),headless:true,args:native?["--enable-unsafe-webgpu"]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
try{
 const page=await browser.newPage();await page.route("http://127.0.0.1:19173/**",r=>r.fulfill({contentType:"text/html",body:"<!doctype html>"}));await page.goto("http://127.0.0.1:19173/");
 const result=await page.evaluate(async variants=>{
 const ad=await navigator.gpu.requestAdapter(),dev=await ad.requestDevice(),n=65536;
 const out=dev.createBuffer({size:n*80,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC}),rb=dev.createBuffer({size:n*80,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
 const prefix=[
 "@group(0) @binding(0) var<storage,read_write> out:array<vec4<u32>>;",
 "fn rand(i:u32)->f32{var t=i*747796405u+2891336453u;t=((t>>((t>>28u)+4u))^t)*277803737u;return f32((t>>22u)^t)/4294967295.0;}",
 "fn lpHostSource(uv:vec2<f32>,z:f32)->vec4<f32>{let u=clamp(uv,vec2<f32>(0.0),vec2<f32>(1.0));let r=vec3<f32>(u,clamp(z*.1,0.0,1.0));return vec4<f32>(select(r,vec3<f32>(0.0),(abs(r)<vec3<f32>(.0001))|vec3<bool>((u.x<0.1),(u.y<0.1),(u.x>0.9))),1.0);}",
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
 for(let v=0;v<2;v++){
  const appearance=v?"var rows:array<vec4<f32>,4>;var bias:vec4<f32>;for(var i=0u;i<4u;i++){let k=12u+i*5u;rows[i]=vec4<f32>(q.lanes[k/4u][k%4u],q.lanes[(k+1u)/4u][(k+1u)%4u],q.lanes[(k+2u)/4u][(k+2u)%4u],q.lanes[(k+3u)/4u][(k+3u)%4u]);bias[i]=q.lanes[(k+4u)/4u][(k+4u)%4u];}let b=lpAppearance_vibrantRows(q.lanes[1],q.lanes[2],q.lanes[0].y,q.lanes[0].z,q.lanes[0].w,rows,bias).rgba;let c=vec4<f32>(lpAppearance_vibrantDiagonalOpaque(d.lanes[1].rgb,vec3<f32>(d.lanes[3].x,d.lanes[4].z,d.lanes[6].x),vec3<f32>(d.lanes[4].x,d.lanes[5].y,d.lanes[6].z)),1.0);":"let b=lpAppearance_vibrant(q).rgba;let c=lpAppearance_vibrant(d).rgba;";
  const code=variants[v].air+variants[v].appearance+prefix+"\n@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id:vec3<u32>){let i=id.x;let a=lpAir_"+(v?"evaluateOpaqueRgbSource":"evaluateOpaque")+"(query(i));let q=appearanceQuery(i);let d=diagonalQuery(i);"+appearance+"let p=i*5u;out[p]=bitcast<vec4<u32>>(a.rgba);out[p+1u]=bitcast<vec4<u32>>(a.diagnostics);out[p+2u]=bitcast<vec4<u32>>(a.status);out[p+3u]=bitcast<vec4<u32>>(b);out[p+4u]=bitcast<vec4<u32>>(c);}";
  const m=dev.createShaderModule({code});const info=await m.getCompilationInfo();if(info.messages.some(x=>x.type==="error"))throw Error(info.messages.map(x=>x.message).join("\n"));
  const p=await dev.createComputePipelineAsync({layout:"auto",compute:{module:m,entryPoint:"main"}});
  const g=dev.createBindGroup({layout:p.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:out}}]});const e=dev.createCommandEncoder(),pass=e.beginComputePass();pass.setPipeline(p);pass.setBindGroup(0,g);pass.dispatchWorkgroups(n/64);pass.end();e.copyBufferToBuffer(out,0,rb,0,out.size);dev.queue.submit([e.finish()]);await rb.mapAsync(GPUMapMode.READ);read.push(new Uint32Array(rb.getMappedRange().slice(0)));rb.unmap();
 }
 let diff=0,lanes=Array(20).fill(0),first=null;for(let i=0;i<read[0].length;i++)if(read[0][i]!==read[1][i]){diff++;lanes[i%20]++;first??={i,a:read[0][i],b:read[1][i]};}
 dev.destroy();return {vendor:ad.info.vendor,architecture:ad.info.architecture,count:n,words:n*20,differences:diff,lanes,first};
 },variants);
 console.log(JSON.stringify(result));if(native)assert.equal(result.vendor,"apple");assert.equal(result.differences,0);
}finally{await browser.close();}
