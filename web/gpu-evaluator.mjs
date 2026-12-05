// Owned GPU query and tile evaluation. The production renderer never imports this module.
import {mode4Field,mode5Field} from "./native-field.mjs";
import {roundedBoxField,refractionEnvelope} from "./reference.mjs";
import {validateViewport} from "./precision.mjs";
import {ContinuousScene} from "./sampling.mjs";
import {diamond} from "./native-diamond.mjs";
import {airLPHBackground} from "./air-material.mjs";
import {createBatchExecutor,startShaderLoad} from "./gpu-batch.mjs";
// Host availability is distinct from shader, device and validation failures.
export class WebGPUUnavailableError extends Error {
 constructor(message="WebGPU unavailable"){super(message);this.name="WebGPUUnavailableError";}
}
export const LANES=56,OUTPUT=16;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function pointReference(a,scene,{kernel="box",lod=null,field=null,precision="transport"}={}){
 if(precision==="logical"){const exact=a.logical?.lanes;if(!exact)throw RangeError("Missing logical parameters");const logical=a.logical;a=exact;Object.defineProperty(a,"logical",{value:logical,configurable:true});}
 else if(precision!=="transport")throw RangeError("Unknown query precision");
 const geometry=a.logical?.geometry??a,x=geometry[0],y=geometry[1],w=geometry[2],h=geometry[3],r=geometry[4],mode=a[5],amount=a[6],depth=a[7];
 const g=field??(mode===4?mode4Field(x,y,w,h,r):mode===5?mode5Field(x,y,w,h,Array.from(a.slice(8,12))):roundedBoxField(x,y,w,h,r));
 const n=g.opticalNormal??g.gradient??[0,0],d=g.distance,disp=refractionEnvelope(d,amount,depth).displacement;
 const dim=Math.min(w,h),baseReach=Math.max(24,dim*.8),denom=Math.max(dim,1);
 const rx=a[20]/(baseReach*clamp(w/denom,1,2.4)),ry=a[21]/(baseReach*clamp(h/denom,1,2.4)),prox=Math.exp(-(0+rx*rx+ry*ry)),hover=a[40],press=a[41];
 const displacement=hover*.55+press*1.1,velocity=hover*.42+press*.65;
 const shiftX=prox*(rx*displacement+a[22]*velocity),shiftY=prox*(ry*displacement+a[23]*velocity);
 const [sx,sy]=a.logical?.source??[a[12],a[13]];const center=[sx+n[0]*disp+shiftX,sy+n[1]*disp+shiftY];const src=kernel==="diamond"?diamond(scene,...center,...stagePitch(a)):kernel==="mip-continuous"?scene.continuous(...center,lod,a[14],a[15]):kernel==="mip-native"?scene.native(...center,lod):scene.box(...center,a[14],a[15]);
 if(a[42]===1){return [d,...n,disp,...src,...airLPHBackground(src,a.slice(28,40)).slice(0,3),d<=0?1:0];}
 const rim=Math.exp(-Math.abs(d)*1.16),edge=clamp(rim*.28,0,.28),light=prox*(hover*.075+press*.06)+rim*prox*press*.035;
 const tint=clamp(a[27],0,1)*a[19],color=[0,0,0];
 for(let i=0;i<3;i++){
  const j=28+4*i;
  // Preserve the original dot reduction's leading +0 and left-to-right order.
  const c=a[16]===1?clamp((0+src[0]*a[j]+src[1]*a[j+1]+src[2]*a[j+2])+a[j+3]+(edge+light)*.75,0,1):a[17]+clamp(src[i]+edge+light,0,1)*(a[18]-a[17]);
  color[i]=c+(a[24+i]-c)*tint;
 }
 if(a[42]===2){
  // Only points two logical units inside the circular-radius shape are
  // qualified. The old edge projection remains at the boundary; interpolate
  // in the unresolved fringe without a hard optical discontinuity.
  const inside=roundedBoxField(x,y,w,h,r).distance;
  const t=clamp(-inside/2,0,1),weight=t*t*(3-2*t);
  const qualified=[a[17],a[18],a[43]];
  for(let j=0;j<3;j++)color[j]=weight===1?qualified[j]:color[j]+(qualified[j]-color[j])*weight;
 }
 return [d,...n,disp,...src,...color,d<=0?1:0];
}
function stagePitch(a){const s=a.logical?.diamondStep;if(!s||s.length!==2||!s.every(x=>Number.isFinite(x)&&x>0))throw new RangeError("Explicit logical diamondStep required");return s;}
export function query({x,y,w,h,r,mode=4,radii=[-r,-r,-r,-r],amount=-60,depth=20,sceneX=x,sceneY=y,blur=[4,4],diamondStep=null,regular=false,airBackground=false,inactiveInterior=null,face=[.05,.8],tint=[0,0,0,0],film=.25,pointer=[0,0,0,0],hover=0,press=0,rows=[1,0,0,0,0,1,0,0,0,0,1,0]}){
 const lanes=Float64Array.of(x,y,w,h,r,mode,amount,depth,...radii,sceneX,sceneY,...blur,regular?1:0,...face,film,x-pointer[0],y-pointer[1],pointer[2],pointer[3],...tint,...rows,hover,press,airBackground?1:0,0,x-w/2,-x-w/2,y-h/2,-y-h/2,0,0,0,0,0,0,0,0);
 if(inactiveInterior){
  if(airBackground||!regular||hover!==0||press!==0||inactiveInterior.rgb?.length!==3||
    !inactiveInterior.rgb.every(v=>Number.isFinite(v)&&v>=0&&v<=1)||inactiveInterior.radius!==r)
   throw RangeError("Invalid qualified inactive interior");
  lanes[17]=inactiveInterior.rgb[0];lanes[18]=inactiveInterior.rgb[1];
  lanes[42]=2;lanes[43]=inactiveInterior.rgb[2];
 }
 const a=Float32Array.from(lanes);
 Object.defineProperty(a,"logical",{value:{geometry:[x,y,w,h,r],source:[sceneX,sceneY],diamondStep,lanes}});
 if(a.length!==LANES||!a.every(Number.isFinite)||w<=0||h<=0||depth<=0||blur.some(v=>v<0)||![4,5,6,7].includes(mode)||r<0||(mode===4&&r===0)||(mode===5&&radii.some(v=>v===0))||(mode===6&&r>Math.min(w,h)/2))throw new RangeError("Invalid experimental query");
 return a;
}
export function packPrefix(width,height,source){
 // The prefix is constructed from the exact f32 source uploaded to WebGPU,
 // not the higher-precision CPU input. Split each f64 sum into high/low f32.
 const stride=width+1,out=new Float32Array(stride*(height+1)*8),previous=new Float64Array(stride*4);
 for(let y=0;y<height;y++){
  const row=[0,0,0,0];
  for(let x=0;x<width;x++)for(let c=0;c<4;c++){
   row[c]+=source[(y*width+x)*4+c];
   const p=(x+1)*4+c,value=previous[p]+row[c];
   previous[p]=value;const high=Math.fround(value),offset=((y+1)*stride+x+1)*8+c;
   out[offset]=high;out[offset+4]=value-high;
  }
 }
 return out;
}
export async function createEvaluator(scene,{path=null,integrator="prefix",kernel="box"}={}){
 if(!["box","diamond"].includes(kernel)||!["prefix","direct"].includes(integrator))throw new RangeError("Invalid kernel");
 if(!(scene instanceof ContinuousScene))throw new TypeError("Fixed source required");
 if(path&&(!(Math.fround(path.scale)>=2**-126)||![...path.origin,path.scale,path.normalizedTolerance].every(v=>Number.isFinite(Math.fround(v)))))throw new RangeError("Vector path exceeds finite GPU coordinate domain");
 const adapter=await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!adapter)throw new WebGPUUnavailableError("No WebGPU adapter");
 const shaderSource=startShaderLoad(()=>Promise.all(["./vector-path.wgsl","./continuous.wgsl"].map(async name=>{const r=await fetch(new URL(name,import.meta.url));if(!r.ok)throw Error("Shader unavailable: "+name);return r.text();})));
 const device=await adapter.requestDevice();
 const owned=[],errors=[];let disposed=false,lost=false,batch=null;
 const onError=e=>errors.push(e.error?.message??"Uncaptured GPU error");
 device.addEventListener("uncapturederror",onError);
 device.lost.then(info=>{lost=true;if(!disposed)errors.push(info.message||"Device lost");});
 const alive=()=>{if(disposed)throw Error("Evaluator disposed");if(lost||errors.length)throw Error(errors.join("; ")||"Device lost");};
 const dispose=()=>{if(!disposed){disposed=true;device.removeEventListener("uncapturederror",onError);batch?.dispose();for(const b of owned)b.destroy();device.destroy();}};
 try{
 const chunks=await shaderSource();
 const shader=device.createShaderModule({code:chunks.join("\n")});
 const info=await shader.getCompilationInfo();const compilationErrors=info.messages.filter(x=>x.type==="error");
 if(compilationErrors.length)throw new Error(compilationErrors.map(e=>e.lineNum+":"+e.linePos+" "+e.message).join("\n"));
 const pipeline=await device.createComputePipelineAsync({layout:"auto",compute:{module:shader,entryPoint:"main"}});
 const make=(data,usage,track=true)=>{if(data.byteLength>device.limits.maxBufferSize)throw RangeError("GPU buffer limit");const buffer=device.createBuffer({size:data.byteLength,usage,mappedAtCreation:true});try{new Uint8Array(buffer.getMappedRange()).set(new Uint8Array(data.buffer,data.byteOffset,data.byteLength));buffer.unmap();}catch(e){buffer.destroy();throw e;}if(track)owned.push(buffer);return buffer;};
 if(!["prefix","direct"].includes(integrator))throw new RangeError("Invalid integrator");
 const source=scene.toFloat32(),prefixBytes=(scene.width+1)*(scene.height+1)*32;
 const limit=Math.min(device.limits.maxBufferSize,device.limits.maxStorageBufferBindingSize);
 if(source.byteLength>limit||integrator==="prefix"&&prefixBytes>limit||!source.every(Number.isFinite)||!Float32Array.from(scene.step).every(x=>Number.isFinite(x)&&x>0))throw new RangeError("Source exceeds GPU binding or f32 domain");
 const src=make(source,GPUBufferUsage.STORAGE);
 const prefix=make(integrator==="prefix"?packPrefix(scene.width,scene.height,source):new Float32Array(4),GPUBufferUsage.STORAGE);
 const meta=make(Float32Array.from([scene.width,scene.height,0,0,...scene.step,integrator==="prefix"?1:0,kernel==="diamond"?1:0]),GPUBufferUsage.UNIFORM);
 const vector=make(path?.curves??new Float32Array(12),GPUBufferUsage.STORAGE);
 batch=createBatchExecutor(device,pipeline,(input,out)=>[input,src,meta,out,vector,prefix],alive);
 alive();
 return {adapter:{vendor:adapter.info.vendor,architecture:adapter.info.architecture,device:adapter.info.device,description:adapter.info.description,isFallbackAdapter:adapter.info.isFallbackAdapter},
 async evaluate(rows){
  alive();if(!Array.isArray(rows)||!rows.length||rows.length>65536||rows.some(x=>x?.length!==LANES||!x.every(Number.isFinite)))throw new RangeError("Invalid query batch");
  const data=new Float32Array(rows.length*LANES);rows.forEach((a,i)=>{data.set(a,i*LANES);if(kernel==="diamond")data.set(stagePitch(a),i*LANES+14);const [x,y]=a.logical?.source??[a[12],a[13]];const gx=(x-scene.origin[0])/scene.step[0],gy=(y-scene.origin[1])/scene.step[1];
   const ix=Math.floor(gx),iy=Math.floor(gy);
   if(![ix,iy].every(v=>Number.isSafeInteger(v)&&Math.abs(v)<=1048576))throw new RangeError("Source cell outside experimental transport range");
   data[i*LANES+12]=gx-ix;data[i*LANES+13]=gy-iy;data[i*LANES+52]=ix;data[i*LANES+53]=iy;if(a[5]===7){if(!path)throw new RangeError("Vector query requires prepared path");const [px,py]=a.logical?.geometry??a;data.set([(px-path.origin[0])/path.scale,(py-path.origin[1])/path.scale,path.normalizedTolerance,path.scale],i*LANES+48);}});
  if(!data.every(Number.isFinite)||data.byteLength>limit)throw RangeError("Query batch exceeds GPU binding or f32 domain");
  return batch.run(data,rows.length*OUTPUT*4,Math.ceil(rows.length/64),mapped=>{
   const values=new Float32Array(mapped).slice();if(!values.every(Number.isFinite))throw Error("Nonfinite GPU result");return values;
  });
 },
 dispose
 };
 }catch(e){dispose();throw e;}
}
export async function renderTile(evaluator,{width,height,origin=[0,0],density=1,magnification=1,samples=4,makeQuery}){
 validateViewport({width,height,origin,density,magnification,samples});if(typeof makeQuery!=="function")throw TypeError("Query factory required");
 const out=new Float32Array(width*height*4),rate=density*magnification;
 const spp=samples*samples;
 let rows=[],base=0;
 const flush=async()=>{if(!rows.length)return;const count=rows.length,result=await evaluator.evaluate(rows);for(let j=0;j<count;j++){const k=Math.floor((base+j)/spp),a=result[j*OUTPUT+11];if(a<0)throw new Error("Unresolved vector path sample; refine or fail closed");out[k*4]+=result[j*OUTPUT+8]*a/spp;out[k*4+1]+=result[j*OUTPUT+9]*a/spp;out[k*4+2]+=result[j*OUTPUT+10]*a/spp;out[k*4+3]+=a/spp;}base+=count;rows=[];};
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)for(let sy=0;sy<samples;sy++)for(let sx=0;sx<samples;sx++){
  const px=origin[0]+(x+(sx+.5)/samples)/rate,py=origin[1]+(y+(sy+.5)/samples)/rate;
  rows.push(makeQuery(px,py));if(rows.length===8192)await flush();
 }
 await flush();return out; // premultiplied linear RGBA, not display-encoded.
}
