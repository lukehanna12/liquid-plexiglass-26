// Continuous counterpart of retained AIR supercircle algebra, not native execution.
// Coordinates are centered logical points. The native shading normal is NOT grad(distance).
// Oracle 6a10a83 / glass_background_sdf_no_bleed_lph.ssa.json.gz, lines 1062–1154.
// The precision diagnostic is an owned arithmetic model, not G14G proof.
const K=1.5286649465560913, C=0.9260540008544922, B=3.1560099124908447,
 D=-3.6412200927734375, E=1.268030047416687, F=0.2685309946537018,
 L=0.5286650061607361, M=0.6541655659675598, N=0.3458344340324402;
const sat=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t;
const v=(x,dx=0,dy=0)=>({x,dx,dy});
const add=(a,b)=>v(a.x+b.x,a.dx+b.dx,a.dy+b.dy);
const sub=(a,b)=>v(a.x-b.x,a.dx-b.dx,a.dy-b.dy);
const mul=(a,b)=>v(a.x*b.x,a.dx*b.x+a.x*b.dx,a.dy*b.x+a.x*b.dy);
const scale=(a,s)=>v(a.x*s,a.dx*s,a.dy*s);
const div=(a,b)=>v(a.x/b.x,(a.dx-a.x/b.x*b.dx)/b.x,(a.dy-a.x/b.x*b.dy)/b.x);
const max=(a,b)=>a.x>b.x?a:b.x>a.x?b:(a.dx===b.dx&&a.dy===b.dy?a:v(a.x,NaN,NaN));
const min=(a,b)=>scale(max(scale(a,-1),scale(b,-1)),-1);
const clamp=a=>min(max(a,v(0)),v(1));
const hypot=(a,b)=>{const h=Math.hypot(a.x,b.x);return h===0?
 v(0,a.dx===0&&a.dy===0&&b.dx===0&&b.dy===0?0:NaN,a.dx===0&&a.dy===0&&b.dx===0&&b.dy===0?0:NaN):
 v(h,(a.x*a.dx+b.x*b.dx)/h,(a.x*a.dy+b.x*b.dy)/h);};
const lerp=(a,b,t)=>add(a,mul(sub(b,a),t));
function requireInputs(x,y,hw,hh,r,bx,by){
 if(![x,y,hw,hh,r,bx,by].every(Number.isFinite)||hw<=0||hh<=0||r<=0||bx<0||bx>1||by<0||by>1)
  throw new RangeError("Positive radius and half extents; finite coordinates; blend lanes in [0,1]");
}
function quadrant(x,y,hw,hh,r,bx,by){
 requireInputs(x,y,hw,hh,r,bx,by);
 const k=r*K, adj=mix(k,r,Math.max(bx,by));
 const qx=v(x-hw,1,0),qy=v(y-hh,0,1);
 const hx=add(qx,v(adj)),hy=add(qy,v(adj));
 const nx=max(v(0),scale(add(qx,v(k)),1/k)),ny=max(v(0),scale(add(qy,v(k)),1/k));
 const rad=hypot(nx,ny),big=max(nx,ny),small=min(nx,ny);
 const u=big.x>0?clamp(div(small,big)):v(0);
 const polynomial=add(mul(add(mul(add(mul(sub(v(B),scale(u,C)),u),v(D)),u),v(E)),u),v(F));
 const denom=sub(v(1),mul(mul(mul(u,u),clamp(rad)),polynomial));
 if(!(denom.x>0))throw new RangeError("Unexpected nonpositive rational denominator");
 const rounded=sub(add(rad,v(1)),div(v(1),denom));
 const sx=max(v(0),sub(scale(nx,K),v(L))),sy=max(v(0),sub(scale(ny,K),v(L)));
 const smooth=add(scale(hypot(sx,sy),M),v(N));
 const a=lerp(rounded,smooth,v(bx)),b=lerp(rounded,smooth,v(by));
 const sign=ny.x>nx.x?1:-1;
 // For equal blend lanes this term cancels exactly; don't propagate artificial tie derivatives.
 const value=bx===by?a:lerp(a,b,clamp(add(v(.5-sign),scale(u,sign))));
 const normalized=sub(value,v(1));
 const inner=min(max(hx,hy),v(0));
 const field=add(inner,scale(normalized,k));
 const px=Math.max(0,hx.x),py=Math.max(0,hy.x),len=Math.hypot(px,py);
 const normal=len>0?[px/len,py/len]:hx.x>hy.x?[1,0]:[0,1];
 // Only promise derivatives on certified smooth branches. A null is not evidence of a singularity.
 return {distance:field.x,gradient:[field.dx,field.dy].every(Number.isFinite)?[field.dx,field.dy]:null,
  opticalNormal:normal,normalized:normalized.x,inner:inner.x,k,hx:hx.x,hy:hy.x,denominator:denom.x};
}
// AIR 895–933 and 999–1037: radial-normal mix, renormalization, then
// explicit 2x2 normal transform. Coordinates and matrix here are y-down.
function postNormal(n,x,y,w,h,normalBlend,normalMatrix){
 if(!Number.isFinite(normalBlend)||normalBlend<0||normalBlend>1||!Array.isArray(normalMatrix)||normalMatrix.length!==4||!normalMatrix.every(Number.isFinite))throw new RangeError("Invalid normal state");
 const length=Math.hypot(x,y*w/h);
 if(normalBlend!==0&&length===0)return null;
 const radial=length===0?[0,0]:[x/length,(y*w/h)/length];
 const m=n.map((a,i)=>mix(a,radial[i],normalBlend)),l=Math.hypot(...m);
 if(l===0)return null;
 const [a,b,c,d]=normalMatrix;return [(a*m[0]+b*m[1])/l,(c*m[0]+d*m[1])/l];
}
export function mode4Field(x,y,width,height,radius,{blendX=0,blendY=0,normalBlend=0,normalMatrix=[1,0,0,1]}={}){
 const a=quadrant(Math.abs(x),Math.abs(y),width/2,height/2,radius,blendX,blendY);
 const sx=x>=0?1:-1,sy=y>=0?1:-1;
 return {...a,gradient:a.gradient&&x!==0&&y!==0?[a.gradient[0]*sx,a.gradient[1]*sy]:null,
  opticalNormal:postNormal([a.opticalNormal[0]*sx,a.opticalNormal[1]*sy],x,y,width,height,normalBlend,normalMatrix)};
}
const factor=(r,h)=>r>=0?1:sat((-K-h/r)*-1.891557216644287);
export function mode5Field(x,y,width,height,radii,{normalBlend=0,normalMatrix=[1,0,0,1]}={}){
 if(!Array.isArray(radii)||radii.length!==4||!radii.every(r=>Number.isFinite(r)&&r!==0))
  throw new RangeError("Four explicit nonzero signed private radius lanes required");
 const [tl,tr,br,bl]=radii,hw=width/2,hh=height/2;
 const a=factor((tl+tr)/2,hw),b=factor((tl+bl)/2,hh),c=factor((bl+br)/2,hw),d=factor((tr+br)/2,hh);
 // Same candidate order/strict maximum as the production AIR-derived adapter.
 const corners=[[1,-1,tr,a,d],[-1,-1,tl,a,b],[1,1,br,c,d],[-1,1,bl,c,b]];
 const results=corners.map(([sx,sy,r,bx,by],corner)=>{
  const z=quadrant(sx*x,sy*y,hw,hh,Math.abs(r),bx,by);
  return {...z,corner,gradient:z.gradient?[sx*z.gradient[0],sy*z.gradient[1]]:null,opticalNormal:[sx*z.opticalNormal[0],sy*z.opticalNormal[1]]};
 });
 let best=results[0];for(const r of results.slice(1))if(r.distance>best.distance)best=r;
 const ties=results.filter(r=>r.distance===best.distance).length;
 return {...best,gradient:ties===1?best.gradient:null,ties,opticalNormal:postNormal(best.opticalNormal,x,y,width,height,normalBlend,normalMatrix)};
}
// IEEE binary16 round-to-nearest-even for finite JS numbers; no claim about native fast-math/FTZ.
// Standard binary16 rounding when available; original arithmetic fallback.
const platformHalf=typeof Math.f16round==="function"?Math.f16round:null;
export function half(x){
 if(!Number.isFinite(x)||x===0)return x;
 if(platformHalf)return platformHalf(x);
 const s=Math.sign(x),a=Math.abs(x);if(a>=65520)return s*Infinity;
 const step=2**(Math.max(-14,Math.floor(Math.log2(a)))-10),q=a/step,k=Math.floor(q),f=q-k;
 return s*(k+(f>.5||(f===.5&&k%2===1)?1:0))*step;
}
export function distanceCastDiagnostic(field){
 const {k,normalized,hx,hy,distance}=field;
 const first=half(normalized),scaled=half(k*first);
 const inner=Math.min(0,Math.max(half(hx),half(hy)));
 return {continuous:distance,finalOnly:half(distance),airCastOrder:half(inner+scaled)};
}
export function normalMismatch(field){
 if(!field.gradient||!field.opticalNormal)return null;
 const l=Math.hypot(...field.gradient);if(l===0)return null;
 const n=field.gradient.map(x=>x/l);
 return Math.atan2(Math.abs(n[0]*field.opticalNormal[1]-n[1]*field.opticalNormal[0]),
  n[0]*field.opticalNormal[0]+n[1]*field.opticalNormal[1]);
}

// Retained 48-byte SdfFragmentUniforms, three little-endian float4 vectors.
const nativeSdfPrefixes=new WeakSet();
export function decodeNativeSdfPrefix(bytes){
 if(!(bytes instanceof Uint8Array)||![48,264,272].includes(bytes.byteLength))throw RangeError("Invalid analytic SDF prefix size");
 const d=new DataView(bytes.buffer,bytes.byteOffset,48),a=Array.from({length:12},(_,i)=>d.getFloat32(4*i,true));
 const mode=a[2],halfExtents=a.slice(0,2),normalBlend=a[3],normalMatrix=a.slice(4,8),lanes=a.slice(8);
 if(![4,-4,5,-5].includes(mode)||!a.slice(0,8).every(Number.isFinite)||halfExtents.some(x=>x<=0)||normalBlend<0||normalBlend>1)
  throw RangeError("Unsupported analytic SDF header");
 if(Math.abs(mode)===4){
  if(!lanes.slice(0,3).every(Number.isFinite)||lanes[0]<0||lanes[0]>1||lanes[1]<0||lanes[1]>1||lanes[2]===0)
   throw RangeError("Unsupported mode-4 shape lanes");
 }else if(!lanes.every(r=>Number.isFinite(r)&&r!==0))throw RangeError("Unsupported mode-5 shape lanes");
 const p=Object.freeze({mode,halfExtents:Object.freeze(halfExtents),normalBlend,normalMatrix:Object.freeze(normalMatrix),lanes:Object.freeze(lanes)});
 nativeSdfPrefixes.add(p);return p;
}
// Exact private CPU predicate; both static floors verified on 25F80.
export function nativeSdfMode(raw,{representation,secondPairFloor=Math.fround(.01)}={}){
 if(!Array.isArray(raw)||raw.length!==4||!Array.from(raw).every(x=>typeof x==="number")||
    !["cached-f32","indirect-f64"].includes(representation)||!Number.isFinite(secondPairFloor)||!Number.isFinite(Math.fround(secondPairFloor)))
  throw RangeError("Invalid private radius lanes, representation or floor");
 const f=Math.fround,first=f(.01),cached=representation==="cached-f32",floor=cached?f(secondPairFloor):secondPairFloor;
 const normalized=raw.map((x,i)=>{const v=cached?f(x):x,min=i<2?first:floor;return f(v<min||!cached&&v===min?min:v);});
 return Object.freeze({normalized:Object.freeze(normalized),mode:normalized.every(x=>x===normalized[0])?4:5});
}
// QuartzCore 25F80 offsets 1200–1416: resolved CPU shape-lane materializer.
export function nativeSdfMaterialize({mode,shapeFlags,scale,halfExtents,radius,normalized}){
 const f=Math.fround;
 if(![4,5].includes(mode)||!Number.isInteger(shapeFlags)||shapeFlags<0||shapeFlags>3||
    !Number.isFinite(scale)||f(scale)<=0||!Number.isFinite(f(scale))||
    !Array.isArray(halfExtents)||halfExtents.length!==2||!Array.from(halfExtents).every(x=>Number.isFinite(x)&&Number.isFinite(f(x))&&f(x)>0))
  throw RangeError("Invalid native materializer operands");
 const s=f(scale),h=halfExtents.map(f),continuous=shapeFlags!==0,K=1.528665,C=2.8915570351735034;
 let lanes,extent;
 if(mode===4){
  if(!Number.isFinite(radius)||radius<=0||continuous&&h.some(x=>!Number.isFinite(f(x+x))))throw RangeError("Invalid resolved radius");
  const scaled=radius*s;
  extent=continuous?scaled*K:scaled;
  lanes=[...h.map(x=>continuous?f(Math.min(1,Math.max(0,f(x+x)*(-1.4457785175867517)/extent+C))):1),f(scaled),0];
 }else{
  if(!Array.isArray(normalized)||normalized.length!==4||!Array.from(normalized).every(x=>Number.isFinite(x)&&Number.isFinite(f(x))&&f(x)>0)||normalized.every(x=>f(x)===f(normalized[0])))
   throw RangeError("Invalid normalized mode-5 lanes");
  const scaled=normalized.map(x=>f(f(x)*s));
  extent=Math.max(...scaled)*(continuous?K:1);
  lanes=scaled.map(x=>continuous?-x:x);
 }
 if(!Number.isFinite(extent)||extent<=0||!lanes.every(Number.isFinite)||(mode===4?lanes[2]===0:lanes.some(x=>x===0)))
  throw RangeError("Native materializer transport exhausted");
 return Object.freeze({mode,lanes:Object.freeze(lanes),extent});
}
// Resolved 25F80 CPU transform and extent arithmetic; no public producer inference.
const sdfWord=new DataView(new ArrayBuffer(4));
function sdfBits32(x){sdfWord.setFloat32(0,x,true);return sdfWord.getUint32(0,true)}
function sdfFloat32(w){sdfWord.setUint32(0,w,true);return sdfWord.getFloat32(0,true)}
// Exact fused binary32 operation for finite binary32 inputs. A binary32
// product is exactly representable in binary64, so TwoSum recovers the
// residual lost by its binary64 addition. Correct the double-rounding
// midpoint, including the finite/infinite boundary. No FMA is inferred for
// operations whose retained instruction sequence uses separate arithmetic.
export function nativeFma32(a,b,c){
 const p=a*b,s=p+c,q=Math.fround(s);
 if(s===q)return q;
 if(!Number.isFinite(s))return q;
 const z=s-p,e=(p-(s-z))+(c-z);
 if(e===0)return q;
 if(!Number.isFinite(q)){
  // The spacing to the hypothetical next finite number is 2^104.
  // IEEE overflow is at 2^128 - 2^103, not at Infinity.
  if(Math.abs(s)===2**128-2**103 && Math.sign(s)*e<0)
   return Math.sign(s)*sdfFloat32(0x7f7fffff);
  return q;
 }
 const d=Math.sign(e);
 if((s-q)*d<=0)return q;
 const n=q===0?d*2**-149:sdfFloat32(sdfBits32(q)+(q>0?d:-d));
 // At the last finite word the adjacent mathematical value is 2^128.
 const adjacent=Number.isFinite(n)?n:Math.sign(n)*2**128;
 return s===(q+adjacent)/2?n:q;
}
const sdfFma32=nativeFma32;
export function nativeSdfTransform(transform=null){
 const f=Math.fround;
 if(transform===null)return Object.freeze({normalMatrix:Object.freeze([1,0,0,1]),areaScale:1,reciprocalAxisScale:1});
 if(!Array.isArray(transform)||transform.length!==4||!Array.from(transform).every(x=>typeof x==="number"&&Number.isFinite(x)&&Number.isFinite(f(x))))throw RangeError("Invalid resolved SDF transform");
 const [a,b,c,d]=transform.map(f),m=f(Math.max(f(Math.sqrt(sdfFma32(d,d,f(b*b)))),f(Math.sqrt(sdfFma32(c,c,f(a*a))))));
 const q=f(1/m),areaScale=f(q*sdfFma32(d,a,-f(c*b))),normalMatrix=[f(q*d),-f(b*q),-f(c*q),f(q*a)];
 if(!Number.isFinite(q)||q<=0||!Number.isFinite(areaScale)||areaScale===0||!normalMatrix.every(Number.isFinite))throw RangeError("SDF transform transport exhausted");
 return Object.freeze({normalMatrix:Object.freeze(normalMatrix),areaScale,reciprocalAxisScale:q});
}
export function nativeSdfHalfExtents(size,areaScale,inset){
 const f=Math.fround;
 if(!Array.isArray(size)||size.length!==2||!Array.from(size).every(x=>typeof x==="number"&&Number.isFinite(x)&&x>0)||!Number.isFinite(areaScale)||!Number.isFinite(f(areaScale))||f(areaScale)<=0||!Number.isFinite(inset)||!Number.isFinite(f(inset)))throw RangeError("Invalid resolved SDF extent");
 const out=size.map(x=>sdfFma32(.5,f(x*f(areaScale)),-f(inset)));
 if(!out.every(x=>Number.isFinite(x)&&x>0))throw RangeError("SDF extent transport exhausted");
 return Object.freeze(out);
}
// Private resolved radius selector: 25F80 offsets 0x344..0x4b0.
// Source dimensions are the original descriptor dimensions, not final bounds.
export function nativeSdfSelectShape({radiusBits=null,sourceSize=null,cachedRadii=null,indirectRadii=null}={}){
 if(radiusBits!==null&&(!Number.isInteger(radiusBits)||radiusBits<0||radiusBits>0xffffffff))throw RangeError("Expected raw radius word");
 if(cachedRadii!==null||indirectRadii!==null&&radiusBits!==null){
  const cached=cachedRadii!==null,raw=cached?cachedRadii:indirectRadii;
  const n=nativeSdfMode(raw,{representation:cached?"cached-f32":"indirect-f64"});
  if(!n.normalized.every(x=>Number.isFinite(x)&&x>0))throw RangeError("Untransportable private corner lanes");
  return n.mode===4?Object.freeze({mode:4,radius:n.normalized[0]}):Object.freeze({mode:5,normalized:n.normalized});
 }
 if(indirectRadii!==null)throw RangeError("Indirect lanes require a radius descriptor");
 const floor=Math.fround(.01);
 let radius=floor;
 if(radiusBits!==null){
  sdfWord.setUint32(0,radiusBits);const raw=sdfWord.getFloat32(0);
  if(radiusBits===0x7fe00000){
   if(!Array.isArray(sourceSize)||sourceSize.length!==2||!Array.from(sourceSize).every(x=>typeof x==="number"&&Number.isFinite(x)&&x>0))throw RangeError("Automatic radius requires resolved source dimensions");
   radius=Math.max(floor,Math.fround(Math.min(...sourceSize)*.5));
  }else if(!Number.isNaN(raw))radius=Math.max(floor,raw);
 }
 if(!Number.isFinite(radius))throw RangeError("Untransportable private radius");
 return Object.freeze({mode:4,radius});
}

// Resolved rectangle producer, 25F80 offsets 0x124..0x260.
// The external clipping call at 0x26c is deliberately not modeled here.
export function nativeSdfBounds({bounds,offset,areaScale,faceOutset,shiftedOutset}={}){
 const f=Math.fround,vec=(x,n)=>Array.isArray(x)&&x.length===n&&Array.from(x).every(v=>typeof v==="number"&&Number.isFinite(v));
 if(!vec(bounds,4)||bounds[2]<0||bounds[3]<0||!vec(offset,2)||![...offset,areaScale,faceOutset,shiftedOutset].every(v=>typeof v==="number"&&Number.isFinite(f(v)))||f(areaScale)<=0)
  throw RangeError("Invalid resolved SDF bounds");
 const [x,y,w,h]=bounds;
 if(Math.max(w,h)===Number.MAX_VALUE)throw RangeError("Native infinite-bounds sentinel is outside the finite route");
 const expand=(a,outset)=>{
  if(w===0||h===0)return a;
  const k=f(-f(outset)/f(areaScale)),ww=w-2*k,hh=h-2*k;
  return [a[0]+k,a[1]+k,...(ww>0&&hh>0?[ww,hh]:[0,0])];
 };
 const face=expand([x,y,w,h],faceOutset),shifted=expand([x+f(offset[0]),y+f(offset[1]),w,h],shiftedOutset);
 const empty=r=>r[2]<=0||r[3]<=0;
 let union=face.slice();
 if(empty(face)){if(!empty(shifted))union=shifted.slice();}
 else if(!empty(shifted)){
  const left=Math.min(face[0],shifted[0]),top=Math.min(face[1],shifted[1]);
  union=[left,top,Math.max(face[0]+face[2],shifted[0]+shifted[2])-left,Math.max(face[1]+face[3],shifted[1]+shifted[3])-top];
 }
 if(![...face,...shifted,...union].every(Number.isFinite))throw RangeError("SDF rectangle transport exhausted");
 return Object.freeze({faceBounds:Object.freeze(face),shiftedBounds:Object.freeze(shifted),unionBounds:Object.freeze(union)});
}
// Integer coverage conversion after the unresolved external clip call.
// Native endpoint clamps are asymmetric and unrelated to display density.
export function nativeSdfScissor(clippedBounds){
 if(!Array.isArray(clippedBounds)||clippedBounds.length!==4||!Array.from(clippedBounds).every(x=>typeof x==="number"&&Number.isFinite(x))||clippedBounds[2]<0||clippedBounds[3]<0)
  throw RangeError("Expected finite resolved clipped bounds");
 const [x,y,w,h]=clippedBounds;
 if(w===0||h===0)return Object.freeze([0,0,0,0]);
 const l=Math.floor(Math.max(x,-536870911)),t=Math.floor(Math.max(y,-536870911)),r=Math.ceil(Math.min(x+w,536870912)),b=Math.ceil(Math.min(y+h,536870912));
 if(![l,t,r,b].every(Number.isSafeInteger)||r<l||b<t)throw RangeError("SDF clipped region exceeds supported integer transport");
 return Object.freeze([l||0,t||0,r-l,b-t]);
}

// Canonical prefix for one already-resolved positive-scale surface.
export function nativeSdfResolvedPrefix(options){
 if(!options||typeof options.faceEnabled!=="boolean"||!Number.isFinite(options.normalBlend)||options.normalBlend<0||options.normalBlend>1)throw RangeError("Explicit SDF face and normal blend required");
 const t=nativeSdfTransform(options.transform??null),halfExtents=nativeSdfHalfExtents(options.size,t.areaScale,options.inset);
 const m=nativeSdfMaterialize({...options,scale:t.areaScale,halfExtents});
 const bytes=new Uint8Array(48),v=new DataView(bytes.buffer);
 [...halfExtents,options.faceEnabled?m.mode:-m.mode,options.normalBlend,...t.normalMatrix,...m.lanes].forEach((x,i)=>v.setFloat32(i*4,x,true));
 decodeNativeSdfPrefix(bytes);
 return bytes;
}

// Exact finite binary64 fused multiply/add with a single nearest-even rounding.
// Used once per resolved grid boundary, never per output pixel.
const sdfDoubleWord=new DataView(new ArrayBuffer(8));
function sdfDyad(x){
 sdfDoubleWord.setFloat64(0,x);const w=sdfDoubleWord.getBigUint64(0),e=Number((w>>52n)&2047n);
 const n=(w&0xfffffffffffffn)|(e?0x10000000000000n:0n);
 return [(w>>63n)?-n:n,e?e-1075:-1074];
}
export function sdfFma64(a,b,c){
 if(![a,b,c].every(Number.isFinite))throw RangeError("SDF grid fused transport exhausted");
 const [an,ae]=sdfDyad(a),[bn,be]=sdfDyad(b),[cn,ce]=sdfDyad(c);
 const pe=ae+be,e=Math.min(pe,ce);
 let n=(an*bn<<BigInt(pe-e))+(cn<<BigInt(ce-e));
 if(n===0n)return (a===0||b===0)&&c===0?a*b+c:0;
 const sign=n<0n?-1:1;n=n<0n?-n:n;
 const shift=Math.max(0,n.toString(2).length-53,-1074-e);
 if(shift===0)return sign*Number(n)*2**e;
 const s=BigInt(shift),q=n>>s,rem=n-(q<<s),half=1n<<(s-1n);
 const rounded=q+((rem>half||rem===half&&(q&1n)!==0n)?1n:0n);
 return sign*Number(rounded)*2**(e+shift);
}
// Logical grid coordinates and parallel SDF coordinates immediately before
// the external native mesh helper; grid topology is independent of output density.
function sdfResolvedGrid(bounds,scale,half,threshold,route){
 if(route==="direct")return null;
 const f=Math.fround,split=route.startsWith("split"),shifted=route.endsWith("shifted");
 const axis=i=>{
  const start=bounds.faceBounds[i],end=start+bounds.faceBounds[2+i],h=half[i];
  const cut=split?f(Math.min(threshold,h)):0,step=split?f(cut/scale):0;
  const positions=split?[start,start+step,end-step,end]:[start,end];
  const coords=split?[-h,f(-h+cut),f(h-cut),h]:[-h,h];
  if(shifted){
   const other=bounds.shiftedBounds[i],otherEnd=other+bounds.shiftedBounds[2+i];
   const low=f(Math.min(start,other)),high=f(Math.max(end,otherEnd));
   positions.unshift(low);positions.push(high);
   coords.unshift(f(sdfFma64(low-start,scale,-h)));
   coords.push(f(sdfFma64(high-end,scale,h)));
  }
  if(![...positions,...coords].every(Number.isFinite))throw RangeError("SDF grid coordinate transport exhausted");
  return [Object.freeze(positions),Object.freeze(coords)];
 };
 const [x,sdfX]=axis(0),[y,sdfY]=axis(1);
 return Object.freeze({x,y,sdfX,sdfY});
}

// 25F80 resolved dispatch: original descriptor vs override, then guarded clip,
// private shape selection, materialization and grid topology. No upstream inference.
// layerFlagsHigh carries bits 32..63 of the native 64-bit layer word.
export function nativeSdfPrepare(q){
 const uint=(x,max)=>Number.isInteger(x)&&x>=0&&x<=max;
 const rect=x=>Array.isArray(x)&&x.length===4&&Array.from(x).every(v=>typeof v==="number"&&Number.isFinite(v))&&x[2]>=0&&x[3]>=0;
 if(!q||!uint(q.layerFlagsHigh,0xffffffff)||!uint(q.layerFlagsByte,255)||!uint(q.shapeFlagsWord,0xffffffff)||!rect(q.descriptorBounds))
  throw RangeError("Explicit resolved SDF layer descriptor required");
 const override=(q.layerFlagsHigh&512)!==0;
 if(!override&&(q.layerFlagsHigh&256)!==0)return Object.freeze({status:"alternate"});
 const sourceBounds=override?q.layerBounds:q.descriptorBounds;
 if(!rect(sourceBounds)||typeof q.clipAccepted!=="boolean"||typeof q.surfacePresent!=="boolean")
  throw RangeError("Explicit resolved SDF bounds and external clip result required");
 const t=nativeSdfTransform(q.transform??null);
 const bounds=nativeSdfBounds({bounds:sourceBounds,offset:q.offset,areaScale:t.areaScale,faceOutset:q.faceOutset,shiftedOutset:q.shiftedOutset});
 if(!q.clipAccepted)return Object.freeze({status:"culled",bounds});
 const scissor=nativeSdfScissor(q.clippedBounds);
 if(scissor[2]===0||scissor[3]===0)throw RangeError("Accepted SDF clip must have positive coverage");
 const cached=(q.layerFlagsByte&2)!==0;
 if(cached&&!q.cachedRadii)throw RangeError("Cached SDF lane flag requires resolved lanes");
 const shape=nativeSdfSelectShape({radiusBits:q.radiusBits??null,sourceSize:q.descriptorBounds.slice(2),cachedRadii:cached?q.cachedRadii:null,indirectRadii:cached?null:(q.indirectRadii??null)});
 const size=bounds.faceBounds.slice(2),shapeFlags=q.shapeFlagsWord&3;
 const halfExtents=nativeSdfHalfExtents(size,t.areaScale,q.faceOutset);
 const unInsetHalfExtents=nativeSdfHalfExtents(size,t.areaScale,0);
 const m=nativeSdfMaterialize({...shape,shapeFlags,scale:t.areaScale,halfExtents});
 const threshold=m.extent+Math.fround(q.faceOutset);
 if(!Number.isFinite(threshold))throw RangeError("SDF dispatch threshold exhausted");
 const shifted=Math.max(Math.fround(q.shiftedOutset),...q.offset.map(Math.fround))>0;
 const split=threshold<Math.max(...unInsetHalfExtents);
 const route=split?(shifted?"split-shifted":"split-face"):!q.surfacePresent?"direct":shifted?"whole-shifted":"whole-face";
 const gridSize=route==="split-shifted"?6:route==="split-face"||route==="whole-shifted"?4:route==="whole-face"?2:0;
 const grid=sdfResolvedGrid(bounds,t.areaScale,unInsetHalfExtents,threshold,route);
 const prefix=nativeSdfResolvedPrefix({...shape,transform:q.transform??null,size,inset:q.faceOutset,shapeFlags,normalBlend:q.normalBlend,faceEnabled:true});
 return Object.freeze({status:"ready",bounds,scissor,transform:t,shapeFlags,halfExtents,unInsetHalfExtents,materialExtent:m.extent,threshold,shifted,route,gridSize,grid,prefix});
}
// Patch only the analytic geometry prefix into an explicitly resolved LPH layout.
// This is transport, not a claim that the selected geometry implies the optical lanes.
export function nativeSdfBindPrefix(template,prefix){
 if(!(template instanceof Uint8Array)||![264,272].includes(template.length)||!(prefix instanceof Uint8Array)||prefix.length!==48)
  throw RangeError("Expected SDF LPH template and exact 48-byte prefix");
 decodeNativeSdfPrefix(prefix);
 const bytes=Uint8Array.from(template);bytes.set(prefix);return bytes;
}

// Versioned explicit logical grid transport. No native clip or mesh selection.
export function nativeSdfResolvedGridV1(bounds,scale,half,threshold,route){
 const valid=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>=0&&r[3]>=0;
 if(!bounds||![bounds.faceBounds,bounds.shiftedBounds,bounds.unionBounds].every(valid)||!Number.isFinite(Math.fround(scale))||Math.fround(scale)<=0||
 !Array.isArray(half)||half.length!==2||!half.every(x=>Number.isFinite(Math.fround(x))&&Math.fround(x)>0)||!Number.isFinite(threshold)||
 !["split-shifted","split-face","whole-shifted","whole-face","direct"].includes(route))
  throw RangeError("Invalid resolved logical SDF grid");
 return sdfResolvedGrid(bounds,Math.fround(scale),half.map(Math.fround),threshold,route);
}
// Local-context (backend flag clear) 25F80 pass binding transport v1.
// Mode 0/1 bytes are opaque transport, not analytic SDF prefixes.
export function nativeSdfDrawBindingsV1(template,{prefix,route,backend,splitFaceComparator}={}){
 if(backend!==false||!(template instanceof Uint8Array)||![264,272].includes(template.length)||!(prefix instanceof Uint8Array)||prefix.length!==48)
  throw RangeError("Unsupported SDF draw binding v1 context or size");
 const p=decodeNativeSdfPrefix(prefix),m=p.mode;
 if(m<0||m===4&&prefix.slice(44).some(x=>x!==0))throw RangeError("Expected canonical positive SDF prefix");
 let specs;
 switch(route){
  case "split-shifted":specs=[[m,16,36],[-m,64,36],[m-4,20,36]];break;
  case "whole-shifted":specs=[[m,4,16],[-m,32,16]];break;
  case "split-face":{
   if(!Array.isArray(splitFaceComparator)||splitFaceComparator.length!==2||!splitFaceComparator.every(Number.isFinite)||splitFaceComparator[0]<=0)
    throw RangeError("Invalid resolved split-face comparison");
   specs=[[m,16,16],[0,splitFaceComparator[0]>=splitFaceComparator[1]?16:20,16]];break;
  }
  case "whole-face":specs=[[m,4,4]];break;
  case "direct":specs=[[m,0,0]];break;
  default:throw RangeError("Unsupported resolved SDF route");
 }
 return Object.freeze(specs.map(([mode,argument3,argument4])=>{
  const binding=Uint8Array.from(template);binding.set(prefix);new DataView(binding.buffer).setFloat32(8,mode,true);
  return Object.freeze({mode,helper:route==="direct"?"one-part-rect":"quad-indices",argument3,argument4,binding});
 }));
}

// AIR 864–1045: native centered coordinates, not public layout coordinates.
export function nativeSdfField(prefix,point){return boundSdfField(prefix,point,false);}
function boundSdfField(prefix,point,shadow){
 if(!nativeSdfPrefixes.has(prefix)||!Array.isArray(point)||point.length!==2||!point.every(Number.isFinite))throw RangeError("Decoded SDF prefix and finite native position required");
 const {mode,halfExtents:[hw,hh],lanes:[r0,r1,r2,r3]}=prefix,[x,y]=point;
 const normalBlend=shadow?0:prefix.normalBlend,normalMatrix=shadow?[1,0,0,1]:prefix.normalMatrix;
 const [a,b,c,d]=normalMatrix;
 const q=Math.abs(mode)===4
  ?mode4Field(x,y,2*hw,2*hh,Math.abs(r2),{blendX:r0,blendY:r1,normalBlend,normalMatrix})
  :mode5Field(x,-y,2*hw,2*hh,[r0,r1,r2,r3],{normalBlend,normalMatrix:[a,-b,c,-d]});
 if(!Number.isFinite(q.distance)||!q.opticalNormal||!q.opticalNormal.every(Number.isFinite))throw RangeError("Undefined or nonfinite analytic SDF result");
 return {distance:q.distance,opticalNormal:q.opticalNormal};
}
// AIR 22–65: signed mode gates face; shadow field uses abs(mode)|4.
// Derivative width is explicitly supplied, not inferred from raster resolution.
export function nativeSdfAirPoint(prefix,{position,uv,fwidth,shadowOffset=[0,0]}={}){
 const vec=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite);
 if(!nativeSdfPrefixes.has(prefix)||!vec(position)||!vec(uv)||!vec(shadowOffset)||!Number.isFinite(fwidth)||fwidth<0)
  throw RangeError("Invalid captured SDF point operands");
 let distance=0,normal=[0,0],coverage=0;
 if(prefix.mode>0){
  const g=nativeSdfField(prefix,position);
  distance=g.distance;normal=g.opticalNormal;coverage=sat(.5-distance/Math.max(fwidth,1678/16777216));
 }
 let shadowDistance=0,shadowShapeOpacity=0;
 if(coverage<1){
  shadowDistance=boundSdfField(prefix,[position[0]+shadowOffset[0],position[1]+shadowOffset[1]],true).distance;
  shadowShapeOpacity=1;
 }
 return {uv:[...uv],normal,distance,shadowDistance,coverage,shadowShapeOpacity};
}

// 25F80 local shifted-grid output, with the actual resolved point4 transform
// outputs and UV operands supplied explicitly. No inferred raster/clip state.
// Return only the eight written lanes, never the unqualified 16-byte tail.
export function nativeSdfMeshV1(grid,{transformedPositions,reciprocal,negativeOrigin,scale,route}={}){
 const n=route==="split-shifted"?6:route==="whole-shifted"?4:0;
 const lane=(a,k,cast=x=>x)=>Array.isArray(a)&&a.length===k&&Array.from(a).every(x=>typeof x==="number"&&Number.isFinite(cast(x)));
 const f=Math.fround;
 if(!n||!grid||!lane(grid.x,n)||!lane(grid.y,n)||!lane(grid.sdfX,n,f)||!lane(grid.sdfY,n,f)||
 !Array.isArray(transformedPositions)||transformedPositions.length!==n*n||!Array.from(transformedPositions).every(p=>lane(p,4,f))||
 !lane(reciprocal,2,f)||!reciprocal.every(x=>f(x)>0)||!lane(negativeOrigin,2,f)||typeof scale!=="number"||!Number.isFinite(f(scale))||f(scale)<=0)
  throw RangeError("Explicit finite local shifted mesh operands required");
 const vertices=new Float32Array(n*n*8);
 for(let i=0;i<n*n;i++){
  const p=transformedPositions[i].map(f),u=f(nativeFma32(p[0],f(scale),f(negativeOrigin[0]))*f(reciprocal[0])),v=f(nativeFma32(p[1],f(scale),f(negativeOrigin[1]))*f(reciprocal[1]));
  if(!Number.isFinite(u)||!Number.isFinite(v))throw RangeError("SDF mesh UV precision exhausted");
  vertices.set([...p,f(grid.sdfX[i%n]),f(grid.sdfY[Math.floor(i/n)]),u,v],i*8);
 }
 const cell=(i,rotate=0)=>{
  const q=[i,i+1,i+n+1,i+n];return q.slice(rotate).concat(q.slice(0,rotate));
 };
 const groups=n===6?[[7,9,21,19],[2,26,12,16,0,1,6,4,3,10,28,27,22,24,25,18],[14,8,20,13,15]]:
 [[5],[0,[2,1],10,[8,1],1,4,6,9]];
 const draws=groups.map(group=>{
  const quads=group.flatMap(i=>Array.isArray(i)?cell(...i):cell(i));
  const indices=[];
  for(let i=0;i<quads.length;i+=4){const [a,b,c,d]=quads.slice(i,i+4);indices.push(a,b,c,c,d,a);}
  return Object.freeze({quads:Uint16Array.from(quads),indices:Uint16Array.from(indices)});
 });
 return Object.freeze({vertexStride:32,vertices,draws:Object.freeze(draws)});
}

// Explicit geometry image branches from fixed_frag_lph_cph AIR; continuous
// field evaluation followed by the documented half distance/normal boundaries.
// This candidate does not select a native control provider or texture extent.
export function explicitSdfImageCandidateV1(op,point,halfExtents,shapeLanes,normalBlend=0,normalMatrix=[1,0,0,1]){
 if(![20,21,22].includes(op)||![point,halfExtents].every(a=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite))||
 !halfExtents.every(v=>v>0)||!Array.isArray(shapeLanes)||shapeLanes.length!==4||!shapeLanes.every(Number.isFinite)||
 !Number.isFinite(normalBlend)||normalBlend<0||normalBlend>1||!Array.isArray(normalMatrix)||normalMatrix.length!==4||!normalMatrix.every(Number.isFinite))throw RangeError("Invalid explicit geometry image operands");
 const [x,y]=point,[hw,hh]=halfExtents;
 let distance,normal;
 if(op===20){
  const a=half(Math.abs(x)-hw),b=half(Math.abs(y)-hh);distance=Math.max(a,b);
  normal=a>b?[x>=0?1:-1,0]:[0,y>=0?1:-1];
 }else{
  const evalCorner=(sx,sy,r,bx,by)=>{
   const q=quadrant(sx*x,sy*y,hw,hh,Math.abs(r),bx,by);
   return {distance:distanceCastDiagnostic(q).airCastOrder,normal:[sx*half(q.opticalNormal[0]),sy*half(q.opticalNormal[1])]};
  };
  let q;
  if(op===21){
   const [bx,by,r]=shapeLanes;q=evalCorner(x>=0?1:-1,y>=0?1:-1,r,bx,by);
  }else{
   const [r0,r1,r2,r3]=shapeLanes;
   const a=factor((r0+r1)/2,hw),b=factor((r0+r3)/2,hh),c=factor((r3+r2)/2,hw),d=factor((r1+r2)/2,hh);
   const corners=[evalCorner(1,1,r1,a,d),evalCorner(-1,1,r0,a,b),evalCorner(1,-1,r2,c,d),evalCorner(-1,-1,r3,c,b)];
   q=corners[0];for(const v of corners.slice(1))if(v.distance>q.distance)q=v;
  }
  distance=q.distance;normal=q.normal;
 }
 if(normalBlend!==0){
  const r=[x,y*hw/hh],len=Math.hypot(...r);if(!(len>0))throw RangeError("Degenerate radial normal");
  const t=half(normalBlend);normal=normal.map((v,i)=>half(v+(half(r[i]/len)-v)*t));
 }
 const len2=half(normal[0]*normal[0]+normal[1]*normal[1]);
 if(!(len2>0))throw RangeError("Degenerate optical normal");
 const inv=half(1/Math.sqrt(len2));normal=normal.map(v=>half(v*inv));
 const [a,b,c,d]=normalMatrix;return [distance,half(a*normal[0]+b*normal[1]),half(c*normal[0]+d*normal[1]),1];
}
