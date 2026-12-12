// Continuous rounded-rectangle control layers, final-sample GPU evaluation.
import {shellSolidSample} from "./shell-layout.mjs";
import {WebGPUUnavailableError} from "./gpu-evaluator.mjs";
import {startShaderLoad} from "./gpu-batch.mjs";
// Gaussian integral over a logical rounded capsule. A&S normal-CDF and
// fixed 24-node midpoint quadrature are authored numerical choices, not CA kernels.
function normalCdf(x){
 const a=Math.abs(x),t=1/(1+.2316419*a);
 const tail=.3989422804014327*Math.exp(-.5*a*a)*t*(.31938153+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));
 return x>=0?1-tail:tail;
}
// Exact finite support of the existing CPU/WGSL shadow evaluator.
const shadowSupportSigma=8;
export function controlSolidBounds(layer){
 const [x,y,w,h]=layer.rect,d=layer.shadowSigma?shadowSupportSigma*layer.shadowSigma:0;
 return [x-d,y-d,w+2*d,h+2*d];
}
export function controlShadowMask(rect,sigma,x,y){
 const w=rect[2],h=rect[3],r=Math.min(w,h)/2,dx=x-rect[0]-w/2,dy=y-rect[1]-h/2,step=w/24;
 if(Math.abs(dx)>w/2+shadowSupportSigma*sigma||Math.abs(dy)>h/2+shadowSupportSigma*sigma)return 0;
 let a=0;
 for(let i=0;i<24;i++){const u=-w/2+(i+.5)*step,v=Math.max(0,Math.abs(u)-(w/2-r)),half=h/2-r+Math.sqrt(Math.max(0,r*r-v*v));
  a+=Math.exp(-.5*((dx-u)/sigma)**2)/sigma*.3989422804014327*step*(normalCdf((half-dy)/sigma)-normalCdf((-half-dy)/sigma));}
 return Math.max(0,Math.min(1,a));
}
export function controlSolidSample(l,x,y){
 if(!l.shadowSigma)return shellSolidSample(l,x,y);
 const a=controlShadowMask(l.rect,l.shadowSigma,x,y)*l.color[3]*l.opacity;
 return [l.color[0]*a,l.color[1]*a,l.color[2]*a,a];
}
export async function createControlSolidEvaluator({reuse=false}={}){
 const adapter=await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!adapter)throw new WebGPUUnavailableError("No WebGPU adapter");
 const shaderSource=startShaderLoad(async()=>{const response=await fetch(new URL("./control-solids.wgsl",import.meta.url));if(!response.ok)throw Error("Control shader unavailable");return response.text();});
 const device=await adapter.requestDevice(),errors=[];let disposed=false,lost=false,idle=[];
 const listener=e=>errors.push(e.error?.message??"GPU error");device.addEventListener("uncapturederror",listener);device.lost.then(()=>lost=true);
 const check=()=>{if(disposed||lost||errors.length)throw Error(errors.join("; ")||"Control GPU unavailable");};
 const release=s=>{if(s)for(const b of s.buffers)b.destroy();};
 const dispose=()=>{if(!disposed){disposed=true;idle.forEach(release);idle=[];device.removeEventListener("uncapturederror",listener);device.destroy();}};
 try{
  const module=device.createShaderModule({code:await shaderSource()});const info=await module.getCompilationInfo();const err=info.messages.filter(m=>m.type==="error");if(err.length)throw Error(err.map(m=>m.message).join("; "));
  const pipeline=await device.createComputePipelineAsync({layout:"auto",compute:{module,entryPoint:"main"}});
  return Object.freeze({dispose,adapter:{vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter},
   async evaluate(layers,plane,view){
    check();const {width,height,origin,rate}=view,size=plane.byteLength;
    if(!layers.length)return plane;
    const data=new Float32Array(layers.length*12);
    layers.forEach((l,i)=>data.set([l.rect[0]-origin[0],l.rect[1]-origin[1],l.rect[2],l.rect[3],...l.color,l.radius,l.opacity,l.shadowSigma??0,0],i*12));
    const limit=Math.min(device.limits.maxStorageBufferBindingSize,device.limits.maxBufferSize),combined=reuse&&size+size/4<=device.limits.maxBufferSize;
    if(!data.every(Number.isFinite)||size>limit||data.byteLength>limit||Math.ceil(width/8)>device.limits.maxComputeWorkgroupsPerDimension||Math.ceil(height/8)>device.limits.maxComputeWorkgroupsPerDimension)throw RangeError("Control GPU transport exhausted");
    const head=new ArrayBuffer(16),dv=new DataView(head);dv.setUint32(0,width,true);dv.setUint32(4,height,true);dv.setUint32(8,layers.length,true);dv.setFloat32(12,1/rate,true);
    const index=idle.findIndex(s=>s.size===size&&s.dataSize===data.byteLength&&s.combined===combined);
    let scratch=index<0?null:idle.splice(index,1)[0],ok=false;
    try{
     if(scratch){
      device.queue.writeBuffer(scratch.src,0,plane);device.queue.writeBuffer(scratch.ls,0,data);device.queue.writeBuffer(scratch.h,0,head);
     }else{
      const buffers=[];scratch={buffers,size,dataSize:data.byteLength,combined};
      const make=(bytes,usage)=>{const b=device.createBuffer({size:bytes.byteLength,usage:usage|(reuse?GPUBufferUsage.COPY_DST:0),mappedAtCreation:true});buffers.push(b);new Uint8Array(b.getMappedRange()).set(new Uint8Array(bytes.buffer??bytes,bytes.byteOffset??0,bytes.byteLength));b.unmap();return b;};
      const alloc=(size,usage)=>{const b=device.createBuffer({size,usage});buffers.push(b);return b;};
      const src=make(plane,GPUBufferUsage.STORAGE),ls=make(data,GPUBufferUsage.STORAGE),h=make(head,GPUBufferUsage.UNIFORM);
      const out=alloc(size,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC),read=alloc(combined?size+size/4:size,GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ);
      const flags=alloc(size/4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC),flagRead=combined?read:alloc(size/4,GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ);
      const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[src,ls,h,out,flags].map((buffer,binding)=>({binding,resource:{buffer}}))});
      Object.assign(scratch,{src,ls,h,out,read,flags,flagRead,bind});
     }
     const {out,read,flags,flagRead,bind}=scratch;
     const enc=device.createCommandEncoder(),p=enc.beginComputePass();p.setPipeline(pipeline);p.setBindGroup(0,bind);p.dispatchWorkgroups(Math.ceil(width/8),Math.ceil(height/8));p.end();enc.copyBufferToBuffer(out,0,read,0,size);enc.copyBufferToBuffer(flags,0,flagRead,combined?size:0,size/4);device.queue.submit([enc.finish()]);
     if(combined)await read.mapAsync(GPUMapMode.READ);else await Promise.all([read.mapAsync(GPUMapMode.READ),flagRead.mapAsync(GPUMapMode.READ)]);
     const mapped=read.getMappedRange(),result=new Float32Array(mapped,0,size/4).slice(),uncertain=new Uint32Array(combined?mapped:flagRead.getMappedRange(),combined?size:0,size/16);
     // Resolve only f32-near-boundary samples in logical f64, preserving exact
     // source-over order. No cached raster, no approximate coverage threshold.
     for(let i=0;i<uncertain.length;i++)if(uncertain[i]){
      const x=origin[0]+(i%width+.5)/rate,y=origin[1]+(Math.floor(i/width)+.5)/rate;
      let c=Array.from(plane.subarray(i*4,i*4+4));
      for(const l of layers){const p=controlSolidSample(l,x,y);c=c.map((d,k)=>p[k]+d*(1-p[3]));}
      result.set(c,i*4);
     }
     read.unmap();if(!combined)flagRead.unmap();check();if(!result.every(Number.isFinite))throw Error("Nonfinite control frame");ok=true;return result;
    }finally{if(reuse&&ok&&!disposed&&size*3.5+data.byteLength+16<=16*1024*1024){idle.push(scratch);while(idle.length>4||idle.reduce((n,s)=>n+s.size*3.5+s.dataSize+16,0)>16*1024*1024)release(idle.shift());}else release(scratch);}
   }
  });
 }catch(e){dispose();throw e;}
}
