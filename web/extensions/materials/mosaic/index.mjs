// Mosaic | authored adaptive clock-text material (display RGB).
// Input base is the existing refracted/bleed clock body, before vibrancy.
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,b)=>a.map((x,i)=>x*(typeof b==="number"?b:b[i])),v=(x)=>[x,x,x],blend=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t));
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],lum=c=>dot(c,[.2126,.7152,.0722]);
const finite=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
const unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
const roundEven=x=>{const i=Math.floor(x),r=x-i;return i+Number(r>.5||r===.5&&i%2===1);};
// Same IEEE binary16 conversion points as the shipped clock shader.
function half(x){x=Math.fround(x);const a=Math.abs(x);if(a===0)return x;const step=2**Math.max(-24,Math.floor(Math.log2(a))-10);return Math.sign(x)*roundEven(a/step)*step;}
const h3=a=>a.map(half);
const rows=[[1.6030999422073364,-1.3351999521255493,-.13459999859333038],[-.3967999815940857,.6649999618530273,-.1348000019788742],[-.3969999849796295,-1.3349000215530396,1.8651999235153198]].map(h3);
const vibrant=c=>rows.map(r=>clamp(half(dot(c,r)+half(1.1999999284744263)),-.75,half(1.2)));
function lobe(d,aa,n,dir){
 const t=clamp(d/.75),curve=mix(Number(t<1),1-t,.7),band=clamp(.5+d/aa)*curve*clamp(.5+(.75-d)/aa);
 const spread=half(Math.cos(.8726646259971648)),angular=clamp((half(n[0]*dir[0]+n[1]*dir[1])-spread)/Math.max(1-spread,.0001)),a=half(band*angular);
 return half(a/Math.max(half(1+(1-a)),.0001));
}
function highlight(distance,normal,edgeWidth){
 const len=Math.max(Math.hypot(...normal),.0001),d=-distance/len,aa=Math.max(edgeWidth/len,.0001),n=normal.map(x=>x/len),r=.7071067811865476;
 return clamp(half(lobe(d,aa,n,[r,-r])+lobe(d,aa,n,[-r,r])));
}
function gamut(c,y){const z=sub(c,v(y));let s=1;for(const a of z){if(a>0)s=Math.min(s,(1-y)/a);else if(a<0)s=Math.min(s,-y/a);}return add(v(y),mul(z,clamp(s)));}
const chroma=(c,t,a)=>gamut(add(c,mul(sub(t,v(lum(t))),a)),clamp(lum(c)));
function recolor(c,t,a){const y=clamp(lum(c));return blend(c,gamut(add(v(y),mul(sub(t,v(lum(t))),Math.min(y*2,1))),y),a);}
const atten=(c,d,f)=>mul(c,mix(1,f,clamp(d))),dye=(c,t,f,p)=>mul(c,t.map(x=>f+(1-f)*x**p)),reserve=(c,vv,h)=>blend(c,vv,clamp(h));
function shaped(c,target){const y=clamp(lum(c));return gamut(add(v(target),mul(sub(c,v(y)),Math.min(1,target/Math.max(y,.001)))),target);}
const ids=[3,9,11,13,14,15,16,17,19,25,26,27,28,29,30,31,32];
function candidate(id,x,edgeScale){
 const reserve=(body,target,h)=>add(body,mul(mul(sub(target,body),clamp(h)),edgeScale));
 const {b,c,v:V,t,h,y,rho,mid,tl,A,B,C,bias}=x;
 switch(id){
 case 3:return atten(reserve(A,vibrant(A),h),rho,.075);
 case 9:return reserve(add(dye(b,t,.12,.75),atten(sub(A,b),rho,.20)),V,h*.75);
 case 11:return reserve(B,V,h);
 case 13:return reserve(atten(B,rho,.055),V,h);
 case 14:return reserve(atten(B,rho*(.45+.55*mid),.055),V,h*.82);
 case 15:return reserve(atten(B,rho*(.25+.75*Math.sqrt(1-y)),.04),V,h*.76);
 case 16:return reserve(atten(B,rho,.09),V,h**1.8);
 case 17:return reserve(atten(B,rho,.08),blend(V,dye(V,t,.16,1),.55),h*.55);
 case 19:return reserve(atten(chroma(B,t,.08+.22*(1-tl)),rho,.12),V,h*.78);
 case 25:return reserve(add(dye(b,t,.035,1.6),mul(bias,mix(1,.11,rho))),V,h*.78);
 case 26:return reserve(add(dye(b,t,.07,1),mul(bias,mix(1,.13,rho))),V,Math.min(1,h*1.25));
 case 27:return reserve(chroma(add(dye(b,t,.09,.65),mul(bias,mix(1,.22,rho))),t,.22),V,h*.72);
 case 28:return reserve(add(dye(b,t,.012,2),mul(bias,mix(1,.025,rho))),V,h*h*.82);
 case 29:return reserve(add(dye(b,t,.14,.85),mul(bias,mix(1,.08,rho*(.52+.48*mid)))),V,h*.64);
 case 30:return reserve(shaped(C,clamp(lum(C))*mix(1,.13,rho)),V,h*.82);
 case 31:return reserve(add(dye(b,t,.07,1),mul(bias,mix(1,.13,rho))),V,mix(Math.min(1,h*1.25),h*.78,.48));
 case 32:{const b3=atten(A,rho,.075),e3=atten(vibrant(A),rho,.075),b9=add(dye(b,t,.12,.75),atten(sub(A,b),rho,.20));return add(shaped(b3,clamp(lum(b9))),mul(mul(sub(e3,b3),h),edgeScale));}
 default:throw RangeError("Unknown Mosaic recipe");
 }
}
function hue(t,value,sat){
 if(value-Math.min(...t)<=.000001)return [0,0,0];
 const [r,g,b]=t,angle=(Math.atan2(Math.sqrt(3)*(g-b),2*r-g-b)*57.2957795131+360)%360,f=smooth(.03,.20,sat);
 return [smooth(195,228,angle)*(1-smooth(275,310,angle))*smooth(.35,.80,sat),smooth(18,43,angle)*(1-smooth(145,176,angle)),smooth(145,173,angle)*(1-smooth(195,226,angle))].map(x=>x*f);
}
const black=[[[0,1]],[[15,.45],[9,.35],[3,.20]],[[3,.40],[7,.35],[14,.25]],[[4,1]],[[6,.85],[7,.15]]];
const middle=[[[2,1]],[[7,1]],[[8,.40],[13,.35],[1,.25]],[[16,1]],[[6,1]]];
function weights(size,value,bg,hue,h){
 const w=new Float64Array(17),pos=clamp((size-10)/86)*4,lo=Math.min(Math.floor(pos),3),f=smooth(0,1,pos-lo);
 const [dark,light,mixed]=bg,[deep,warm,cyan]=hue,cool=clamp(deep+cyan);
 function accumulate(k,regime,a){if(a<=0)return;
  const put=(i,b)=>{w[i]+=a*b;};
  if(regime!==2){for(const [i,b] of (regime===0?black:middle)[k])put(i,b);return;}
  switch(k){
  case 0:{const q=.7*deep+.5*cyan;put(5,1-q);put(7,q);break;}
  case 1:{const q=.55*light+.40*mixed,dim=mix(1,.68,deep*light*(1-h));put(7,dim*(1-q));put(14,dim*q);break;}
  case 2:{const q=clamp(warm+.5*cyan,0,1-deep);put(1,deep);put(11,q);put(10,1-deep-q);break;}
  case 3:{const a=deep*.50+(1-deep)*(.60*light+.25*mixed),b=deep*.30+(1-deep)*(.50*dark+.25*light+.40*mixed);put(10,a);put(13,b);put(9,1-a-b);break;}
  default:put(13,light*.55);put(10,light*.45);put(11,dark*(.45-.20*deep));put(8,dark*.30);put(1,dark*(.25+.20*deep));put(9,mixed*(1-cool));put(12,mixed*cool);
  }
 }
 for(const [k,a] of [[lo,1-f],[lo+1,f]]){const lower=value<=.5?0:1,q=smooth(lower*.5,(lower+1)*.5,value);accumulate(k,lower,a*(1-q));accumulate(k,lower+1,a*q);}
 return w;
}
export const mosaicProbePositions=Object.freeze(Array.from({length:9},(_,i)=>Object.freeze([.16+.34*(i%3),.20+.30*Math.floor(i/3)])));
export function mosaicBackdropWeights(samples){
 if(!Array.isArray(samples)||samples.length!==9||!samples.every(c=>finite(c,3)))throw RangeError("Mosaic requires nine finite RGB probes");
 const ys=samples.map(c=>clamp(lum(c))),mean=ys.reduce((s,x)=>s+x,0)/9,spread=Math.sqrt(Math.max(0,ys.reduce((s,x)=>s+x*x,0)/9-mean*mean)),m=smooth(.055,.17,spread),l=smooth(.25,.70,mean);
 return [(1-m)*(1-l),(1-m)*l,m];
}
export function sampleMosaicBackdrop(rect,sample){
 if(!finite(rect,4)||rect[2]<=0||rect[3]<=0||typeof sample!=="function")throw RangeError("Mosaic requires a logical rectangle and backdrop sampler");
 return mosaicBackdropWeights(mosaicProbePositions.map(([x,y])=>sample([rect[0]+x*rect[2],rect[1]+y*rect[3]],3)));
}
// CSS rgb/rgba use byte RGB and unit alpha; normalized tuples remain supported.
function normalizeMosaicTint(input=[1,1,1,1]){
 let a;
 if(Array.isArray(input)){a=input.length===3?[...input,1]:input.slice();}
 else if(typeof input==="string"){
  const raw=input.trim();
  if(/^#(?:[0-9a-f]{6}|[0-9a-f]{8})$/i.test(raw)){const code=raw.slice(1)+(raw.length===7?"ff":"");a=[0,2,4,6].map(i=>parseInt(code.slice(i,i+2),16)/255);}
  else{
   const m=/^(rgb|rgba)\(\s*([^()]*)\s*\)$/i.exec(raw);
   if(!m)throw RangeError("Invalid Mosaic tint");
   const parts=m[2].split(",").map(x=>x.trim());
   if(parts.length!==(m[1].toLowerCase()==="rgb"?3:4)||!parts.every(x=>/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(x)))throw RangeError("Invalid Mosaic tint");
   a=parts.map(Number);a=a.slice(0,3).map(x=>x/255).concat(a[3]??1);
  }
 }
 if(!finite(a,4)||!a.every(unit))throw RangeError("Invalid Mosaic tint");
 return a;
}
function validate(p){
 if(!p||!finite(p.base,3)||p.base.some(x=>x<-.75||x>1)||!finite(p.normal,2)||p.normal.some(x=>Math.abs(x)>2)||!finite(p.backdrop,3)||!p.backdrop.every(unit)||Math.abs(p.backdrop.reduce((a,b)=>a+b,0)-1)>1e-6||!Number.isFinite(p.size)||p.size<=0||!Number.isFinite(p.distance)||Math.abs(p.distance)>1e6||!Number.isFinite(p.edgeWidth)||p.edgeWidth<=0||p.edgeWidth>1e6||Object.hasOwn(p,"strength")||!Number.isFinite(p.gain??0)||(p.gain??0)<0||(p.gain??0)>1e4||p.untinted!==undefined&&(!finite(p.untinted,3)||p.untinted.some(x=>x<-.75||x>1.25)))throw RangeError("Invalid Mosaic material operands");
 return normalizeMosaicTint(p.tint);
}
export function evaluateMosaic(p){
 const rgba=validate(p);const {base:b,normal,distance,edgeWidth,size,backdrop:bg}=p,t=rgba.slice(0,3),gain=p.gain??0,eta=rgba[3];
 const c=h3(add(b,v(.25))),V=vibrant(c),h=highlight(distance,normal,edgeWidth);
 const native=p.untinted??h3(blend(c,V,h)).map(x=>gain>0?clamp(x+.075*gain,-.75,1.2):x);
 const white=smooth(.85,1,Math.min(...t));
 if(eta===0||white>=1)return native.slice();
 const value=Math.max(...t),sat=(value-Math.min(...t))/Math.max(value,.000001),tl=clamp(lum(t)),rho=clamp(1-value+.22*value*(1-tl)),bias=add(v(.25),mul(sub(t,v(tl)),.25)),y=clamp(lum(c));
 const x={b,c,v:V,t,h,y,rho,mid:4*y*(1-y),tl,A:chroma(c,t,.5),B:recolor(c,t,.85),C:add(chroma(b,t,.28),bias),bias};
 // Only the signed edge-minus-body contribution changes. Original h still selects recipes.
 const darkness=.85*(1-smooth(.10,.95,value))+.15*(1-smooth(.10,.95,tl));
 const retention=1-.85*darkness*smooth(.15,.55,clamp(lum(b)))*(1-.15*bg[2]);
 const pigment=.18*(value-Math.min(...t)),edgeScale=t.map(c=>retention*(1-pigment*(1-c/Math.max(value,.000001))));
 const w=weights(size,value,bg,hue(t,value,sat),h);let q=[0,0,0];for(let i=0;i<17;i++)if(w[i]>0)q=add(q,mul(candidate(ids[i],x,edgeScale),w[i]));
 q=q.map((z,i)=>clamp(z+.075*gain*(mix(1,.20,rho)+.80*h*rho*edgeScale[i]),-.75,1.2));
 return blend(native,q,eta*(1-white));
}
export const mosaicShaderURL=new URL("./extension-materials-mosaic-tint.wgsl",import.meta.url).href;
export async function loadMosaicShader(){const r=await fetch(mosaicShaderURL);if(!r.ok)throw Error("Mosaic shader unavailable");return r.text();}
// Optional reusable WebGPU point evaluator; the shader module above is
// also independently composable into a host's existing fragment pass.
const dispatchSource=`
struct MosaicPoint { base:vec4<f32>, tint:vec4<f32>, geometry:vec4<f32>, backdrop:vec4<f32>, neutral:vec4<f32> };
@group(0) @binding(0) var<storage,read> input:array<MosaicPoint>;
@group(0) @binding(1) var<storage,read_write> output:array<vec4<f32>>;
@compute @workgroup_size(64) fn mosaicMain(@builtin(global_invocation_id) id:vec3<u32>){
 if(id.x>=arrayLength(&input)){return;}
 let p=input[id.x];var n=p.neutral.rgb;
 if(p.neutral.a==0.0){n=mosaicNeutral(p.base.rgb,p.base.a,p.geometry.xy,p.geometry.z,p.geometry.w);}
 output[id.x]=vec4<f32>(mosaicTint(p.base.rgb,n,p.base.a,p.geometry.xy,1.0,p.geometry.z,p.tint,p.backdrop.a,p.backdrop.rgb,p.geometry.w),1.0);
}`;
export async function createMosaicEvaluator({device:provided,shaderSource}={}){
 const adapter=provided?null:await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!provided&&!adapter)throw Error("WebGPU unavailable");
 const device=provided??await adapter.requestDevice();let disposed=false,lost=false;device.lost.then(()=>{lost=true;});
 const check=()=>{if(disposed||lost)throw Error("Mosaic evaluator unavailable");};
 try{
  const module=device.createShaderModule({code:(shaderSource??await loadMosaicShader())+dispatchSource});
  const info=await module.getCompilationInfo(),errors=info.messages.filter(x=>x.type==="error");if(errors.length)throw Error(errors.map(x=>x.message).join("; "));
  const pipeline=await device.createComputePipelineAsync({layout:"auto",compute:{module,entryPoint:"mosaicMain"}});
  return Object.freeze({adapter:adapter?{vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter}:null,
   async evaluate(points){
    check();if(!Array.isArray(points)||points.length<1||points.length>65536)throw RangeError("Invalid Mosaic batch");
    const data=new Float32Array(points.length*20);
    points.forEach((p,i)=>{const rgba=validate(p);data.set([...p.base,p.distance,...rgba,...p.normal,p.edgeWidth,p.gain??0,...p.backdrop,p.size,...(p.untinted??[0,0,0]),Number(p.untinted!==undefined)],i*20);});
    if(!data.every(Number.isFinite)||points.some((_,i)=>data[i*20+10]<=0||data[i*20+15]<=0))throw RangeError("Mosaic f32 transport exhausted");
    const limit=Math.min(device.limits.maxBufferSize,device.limits.maxStorageBufferBindingSize),bytes=points.length*16;
    if(data.byteLength>limit||bytes>limit||Math.ceil(points.length/64)>device.limits.maxComputeWorkgroupsPerDimension)throw RangeError("Mosaic GPU budget");
    const buffers=[];const make=(size,usage)=>{const b=device.createBuffer({size,usage});buffers.push(b);return b;};
    try{
     const input=make(data.byteLength,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST),output=make(bytes,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC),read=make(bytes,GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ);
     device.queue.writeBuffer(input,0,data);
     const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:input}},{binding:1,resource:{buffer:output}}]});
     const cmd=device.createCommandEncoder(),pass=cmd.beginComputePass();pass.setPipeline(pipeline);pass.setBindGroup(0,bind);pass.dispatchWorkgroups(Math.ceil(points.length/64));pass.end();cmd.copyBufferToBuffer(output,0,read,0,bytes);device.queue.submit([cmd.finish()]);await read.mapAsync(GPUMapMode.READ);check();
     const result=new Float32Array(read.getMappedRange());if(!result.every(Number.isFinite))throw Error("Nonfinite Mosaic result");
     return Array.from({length:points.length},(_,i)=>Array.from(result.subarray(i*4,i*4+3)));
    }finally{for(const b of buffers)b.destroy();}
   },dispose(){if(!disposed){disposed=true;if(!provided)device.destroy();}}});
 }catch(e){if(!provided)device.destroy();throw e;}
}
