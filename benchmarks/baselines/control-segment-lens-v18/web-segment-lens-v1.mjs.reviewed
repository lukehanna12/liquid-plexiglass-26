// Native UIKit glass style, free-sliding path. Target geometry is admitted
// independently of C2 presentation animation, optical replay, and hit policy.
// Preserve the binary64 instruction order of the two native edge branches.
export const segmentLensV1Parameters=Object.freeze({
 edgeLimit:12,edgeCoefficient:.55,restInset:4,liftX:12,liftY:8,controlHeight:48,
 trackingResponse:.2,settlingResponse:.4,selectionDampingRatio:.85,
 liftResponse:.25,liftDampingRatio:1,hangTime:.22,
 backdropDisplacement:9,contentDisplacement:-17.5
});
export function segmentLensTargetV1({centers,widths,initial,target,offset,lifted}){
 if(!Array.isArray(centers)||!Array.isArray(widths)||centers.length<2||centers.length!==widths.length||
 !centers.every(Number.isFinite)||new Set(centers).size!==centers.length||!widths.every(x=>Number.isFinite(x)&&x>8)||
 !Number.isInteger(initial)||initial<0||initial>=centers.length||!Number.isInteger(target)||target<0||target>=centers.length||
 !Number.isFinite(offset)||typeof lifted!=="boolean")throw RangeError("Invalid UIKit segment lens target");
 const raw=centers[initial]+offset,c=centers[target];let x=c;
 if(lifted){
  if(c===Math.min(...centers)){const b=Math.max(raw,c);x=b-(1-1/(1+(raw-b)/12*(-.55)))*12;}
  else if(c===Math.max(...centers)){const b=Math.min(raw,c);x=b+(1-1/(1+(raw-b)/12*.55))*12;}
  else x=raw;
 }
 const width=widths[target]-8+(lifted?24:0),height=40+(lifted?16:0);
 if(![x,width,height].every(Number.isFinite))throw RangeError("Segment lens coordinate overflow");
 return Object.freeze({center:Object.freeze([x,24]),size:Object.freeze([width,height]),radius:height/2});
}

// Closed-form native scalar flow conditioned on actual animation elapsed
// time. UIKit retargets from its current presentation position and velocity.
// C2 scheduling and terminal snap are deliberately not approximated here.
export function segmentLensSpringV1({position,velocity,target,elapsed,response,dampingRatio}){
 if(![position,velocity,target,elapsed,response,dampingRatio].every(Number.isFinite)||elapsed<0||
 !((response===.2||response===.4)&&dampingRatio===.85||response===.25&&dampingRatio===1))
  throw RangeError("Unqualified UIKit lens spring parameters");
 if(elapsed===0)return Object.freeze({position,velocity});
 const w=2*Math.PI/response,d=position-target,a=dampingRatio*w,e=Math.exp(-a*elapsed);
 let x,v;
 if(dampingRatio===1){
  const b=velocity+w*d;
  x=target+e*(d+b*elapsed);v=e*(velocity-w*b*elapsed);
 }else{
  const b=w*Math.sqrt(1-dampingRatio*dampingRatio),c=Math.cos(b*elapsed),s=Math.sin(b*elapsed);
  x=target+e*(d*c+(velocity+a*d)/b*s);
  v=e*(velocity*c-(w*w*d+a*velocity)/b*s);
 }
 if(!Number.isFinite(x)||!Number.isFinite(v))throw RangeError("UIKit lens spring overflow");
 return Object.freeze({position:x,velocity:v});
}

// Explicit-hit native model reducer. Native closest-hit testing and callback
// scheduling are host inputs, not invented policies. The admitted route is
// an enabled 48-point UIKit glass control; AppKit and disabled items retain
// their separate existing paths.
const lensStates=new WeakSet();
function modelFreeze(s){const out=Object.freeze(s);lensStates.add(out);return out;}
export function segmentLensModelStateV1({centers,widths,selected=0,time=0}){
 const target=segmentLensTargetV1({centers,widths,initial:selected,target:selected,offset:0,lifted:false});
 if(!Number.isFinite(time)||time<0)throw RangeError("Invalid lens clock");
 return modelFreeze({centers:Object.freeze(centers.slice()),widths:Object.freeze(widths.slice()),selected,time,
  highlight:null,dragOrigin:null,tracking:false,lastX:null,offset:0,lifted:false,liftStart:null,unliftAt:null,
  center:target.center[0],width:target.size[0],height:target.size[1],changed:false,activate:false});
}
export function advanceSegmentLensModelV1(previous,event,time,{index=null,position=null,inside=true}={}){
 if(!lensStates.has(previous)||!Number.isFinite(time)||time<previous.time||
 !["down","move","up","cancel","tick","set"].includes(event)||typeof inside!=="boolean"||
 (index!==null&&(!Number.isInteger(index)||index<0||index>=previous.centers.length))||
 (position!==null&&!Number.isFinite(position)))throw RangeError("Invalid UIKit lens event");
 const s={...previous,time,changed:false,activate:false};
 const rest=()=>{s.lifted=false;s.liftStart=null;s.unliftAt=null;s.width=s.widths[s.selected]-8;s.height=40;};
 const lift=(i)=>{if(!s.lifted){s.lifted=true;s.liftStart=time;s.unliftAt=null;s.width=s.widths[i]+16;s.height=56;}};
 const unlift=()=>{if(!s.lifted)return;const deadline=s.liftStart+.22;if(time>=deadline)rest();else s.unliftAt??=deadline;};
 const end=()=>{s.highlight=null;s.dragOrigin=null;s.tracking=false;s.lastX=null;};
 if(s.unliftAt!==null&&time>=s.unliftAt)rest();
 if(event==="tick")return modelFreeze(s);
 if(event==="set"){
  if(index===null||s.tracking||s.lifted)throw RangeError("Unqualified programmatic lens selection");
  s.changed=s.selected!==index;s.selected=index;s.center=s.centers[index];rest();return modelFreeze(s);
 }
 if(event==="down"){
  if(s.tracking)throw RangeError("Overlapping UIKit lens touch");
  if(inside&&index!==null){
   s.tracking=true;s.highlight=index;
   if(index===s.selected){if(position===null)throw RangeError("Missing lens grab position");s.dragOrigin=index;s.offset=0;s.lastX=position;lift(index);}
  }
 }else if(event==="move"&&s.tracking){
  if(index===null)throw RangeError("Explicit native closest segment required");
  if(s.dragOrigin!==null){
   if(position===null)throw RangeError("Missing lens movement position");
   s.offset+=position-s.lastX;s.lastX=position;s.highlight=index;lift(index);
   const p=segmentLensTargetV1({centers:s.centers,widths:s.widths,initial:s.dragOrigin,target:index,offset:s.offset,lifted:true});
   s.center=p.center[0];s.width=p.size[0];s.height=p.size[1];
  }else if(inside)s.highlight=index;
 }else if((event==="up"||event==="cancel")&&s.tracking){
  const drag=s.dragOrigin!==null,chosen=event==="up"&&(drag||inside)?s.highlight:null;
  if(chosen!==null&&chosen!==s.selected){
   s.selected=chosen;s.changed=true;s.activate=true;s.center=s.centers[chosen];
   if(!drag)lift(chosen);
   if(!s.lifted)rest();
  }else if(drag)s.center=s.centers[s.selected];
  if(s.lifted)unlift();
  end();
 }
 return modelFreeze(s);
}

// Explicit native displacement-map consumer, with supplied finite half textures.
// No inference of the SDF displacement field or compositor layer scheduling.
import {NativeHalfTexture} from "./half-sampler.mjs";
import {binary16Bits,decodeBinary16} from "./binary16.mjs";
export function segmentLensWarpUniformsV1({sourceSize,validSize,amount}){
 const dims=v=>Array.isArray(v)&&v.length===2&&v.every(n=>Number.isSafeInteger(n)&&n>0&&n<=4096);
 if(!dims(sourceSize)||!dims(validSize)||validSize.some((n,i)=>n>sourceSize[i])||![9,-14,-17.5].includes(amount))throw RangeError("Unqualified lens displacement uniform operands");
 const f=Math.fround;
 return Object.freeze({matrix:Object.freeze([f(amount/sourceSize[0]),0,0,f(amount/sourceSize[1])]),clamp:Object.freeze(validSize.map((n,i)=>f((n-.5)/sourceSize[i]))),offset:Object.freeze([0,0])});
}
export function segmentLensWarpSampleV1({source,field,sourceUV,fieldUV,uniforms,edr=1}){
 const lanes=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isFinite(x)&&Number.isFinite(Math.fround(x)));
 if(!(source instanceof NativeHalfTexture)||!(field instanceof NativeHalfTexture)||!lanes(sourceUV,2)||!lanes(fieldUV,2)||
 !uniforms||!lanes(uniforms.matrix,4)||!lanes(uniforms.clamp,2)||!lanes(uniforms.offset,2)||edr!==1)throw RangeError("Unqualified lens displacement sample operands");
 const f=Math.fround,h=x=>decodeBinary16(binary16Bits(x)),u=uniforms;
 const a=[0,1,2].map(k=>field.sample(...fieldUV,k)),delta=[f(a[0]-f(u.offset[0])),f(a[1]-f(u.offset[1]))];
 // Captured axis-aligned transforms only; arbitrary matrix contraction is not qualified.
 if(u.matrix[1]!==0||u.matrix[2]!==0)throw RangeError("Unqualified non-diagonal lens displacement");
 const z=[0,1].map(i=>Math.min(f(u.clamp[i]),f(f(sourceUV[i])+f(delta[i]*f(u.matrix[i*3])))));
 return Object.freeze([0,1,2,3].map(k=>h(source.sample(...z,k)*a[2])));
}

// Selector 65: explicit half SDF field and caller-supplied derivative width.
// Qualified for the captured backdrop profile; the separate geometry and
// field allocation producer is not implied by this function.
export function segmentLensDisplacementProfileV1({geometry,fwidth,parameters}){
 const lanes=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isFinite(x)&&decodeBinary16(binary16Bits(x))===x);
 if(!lanes(geometry,4)||!lanes(parameters,8)||!Number.isFinite(fwidth)||fwidth<0||parameters[0]<=0||parameters[1]<0||parameters[1]>1)throw RangeError("Invalid explicit lens displacement profile");
 const f=Math.fround,h=x=>decodeBinary16(binary16Bits(x)),sat=x=>Math.max(0,Math.min(1,x));
 const [d,nx,ny,a]=geometry,[height,curvature,offset,edgeOffset,cos,sin]=parameters;
 const depth=-h(d+offset),edge=f(depth-edgeOffset),fw=Math.max(f(.0001),f(fwidth));
 const t=sat(f(depth/height)),base=f(1-(t<1?f(.292900002):0)),circle=f(Math.sqrt(f(1-f(f(1-t)*f(1-t)))));
 const mag=h(1-f(base+f((circle-base)*curvature))),coverage=h(sat(f(f((height-depth)/fw)+.5)));
 const out=[h(h(mag*h(nx*cos-ny*sin))*coverage),h(h(mag*h(nx*sin+ny*cos))*coverage),h(edge< -5?0:f(sat(f(f(edge/fw)+.5))*a)),1];
 if(!out.every(Number.isFinite))throw RangeError("Lens displacement profile overflow");
 return Object.freeze(out);
}

// Native pointMostlyInside and closestSegmentIndexAtPoint. Containment
// precedes Float32 nearest-rectangle distance in logical segment order.
export function segmentLensHitTestV1({widths,rtl=false,point}){
 if(!Array.isArray(widths)||widths.length<2||!widths.every(w=>Number.isFinite(w)&&w>8)||typeof rtl!=="boolean"||!Array.isArray(point)||point.length!==2||!point.every(Number.isFinite))throw RangeError("Invalid UIKit lens hit operands");
 const total=widths.reduce((a,b)=>a+b,0),[x,y]=point;
 if(!Number.isFinite(total))throw RangeError("Lens hit size overflow");
 let left=rtl?total:0,closest=null,minimum=Infinity;
 for(let i=0;i<widths.length;i++){
  const w=widths[i],p=rtl?left-w:left;left+=rtl?-w:w;
  if(x>=p&&x<p+w&&y>=0&&y<48){closest=i;break;}
  const dist=Math.fround(Math.hypot(Math.max(p-x,0,x-p-w),Math.max(-y,0,y-48)));
  if(closest===null||dist<minimum){minimum=dist;closest=i;}
 }
 return Object.freeze({index:closest,inside:x>=-70&&x<total+70&&y>=-70&&y<118,position:x});
}

// Host presentation adapter, not exact native display-clock qualification.
// Every spring uses the admitted scalar flow; the finite host cutoff is
// explicit. Retarget at current presentation state, never reset velocity.
const lensHostStates=new WeakSet();
const hostFreeze=s=>{const v=Object.freeze(s);lensHostStates.add(v);return v;};
const track=(value,time)=>Object.freeze({position:value,velocity:0,target:value,start:time,response:.25,dampingRatio:1});
function trackPose(t,time,reduce=false){
 if(reduce||t.position===t.target&&t.velocity===0)return {position:t.target,velocity:0};
 const v=segmentLensSpringV1({...t,elapsed:time-t.start});
 // Host-only termination criterion, not a native C2 snap threshold.
 return Math.abs(v.position-t.target)<1e-5&&Math.abs(v.velocity)<1e-4?{position:t.target,velocity:0}:v;
}
const hostKeys=["center","width","height","progress"];
export function segmentLensHostStateV1({widths,rtl=false,selected=0,time=0,reduceMotion=false}){
 const total=widths.reduce((a,b)=>a+b,0);let cursor=rtl?total:0;
 const centers=widths.map(w=>{const c=cursor+(rtl?-w/2:w/2);cursor+=rtl?-w:w;return c;});
 const model=segmentLensModelStateV1({centers,widths,selected,time});
 return hostFreeze({model,rtl,reduceMotion,tracks:Object.freeze(Object.fromEntries(hostKeys.map(k=>[k,track(k==="progress"?0:model[k],time)])))});
}
export function segmentLensHostPoseV1(s,time=s.model.time){
 if(!lensHostStates.has(s)||!Number.isFinite(time)||time<s.model.time)throw RangeError("Invalid lens presentation clock");
 return Object.freeze(Object.fromEntries(hostKeys.map(k=>[k,trackPose(s.tracks[k],time,s.reduceMotion).position])));
}
export function segmentLensHostPendingV1(s,time=s.model.time){
 if(!lensHostStates.has(s)||!Number.isFinite(time)||time<s.model.time)throw RangeError("Invalid lens presentation clock");
 return s.model.unliftAt!==null||hostKeys.some(k=>{const t=s.tracks[k],v=trackPose(t,time,s.reduceMotion);return v.position!==t.target||v.velocity!==0;});
}
export function advanceSegmentLensHostV1(s,event,time,input={}){
 if(!lensHostStates.has(s))throw RangeError("Invalid lens host state");
 // Process a due logical timer at its own deadline, not the next
 // browser frame. Native run-loop delivery remains a separate boundary.
 if(s.model.unliftAt!==null&&s.model.unliftAt<time){
  s=advanceSegmentLensHostV1(s,"tick",s.model.unliftAt);
 }
 const model=advanceSegmentLensModelV1(s.model,event,time,input),tracks={...s.tracks};
 for(const k of hostKeys){
  const target=k==="progress"?Number(model.lifted):model[k],prior=tracks[k];
  if(target===prior.target)continue;
  const p=trackPose(prior,time,s.reduceMotion);
  const changingLift=model.lifted!==s.model.lifted;
  // Native block receipts: center tracking .2, settling .4; lift
  // dimensions/progress .25 critical. Unequal-width model updates outside
  // lift are direct target assignments, not claimed native presentation.
  if(k==="width"&&!changingLift){tracks[k]=track(target,time);continue;}
  const response=k==="center"?(event==="move"?.2:.4):.25,dampingRatio=k==="center"?.85:1;
  tracks[k]=Object.freeze({...p,target,start:time,response,dampingRatio});
 }
 return hostFreeze({...s,model,tracks:Object.freeze(tracks)});
}

// Independent optical phase inferred from backdrop warp, not lift progress.
export function segmentLensOpticalPhaseV1(phase){
 if(!Number.isFinite(phase)||phase<0||phase>1)throw RangeError("Invalid lens optical phase");
 return Object.freeze({backdropWarp:0+(9-0)*phase,contentWarp:0+(-17.5-0)*phase,blurDistance0:0+(-10-0)*phase,innerRefractionAmount:0+(-14-0)*phase,shadowAmount:0+(14-0)*phase,shadowRadius:0+(8-0)*phase,backgroundSdfMaximum:0+(9.214245141273075-0)*phase,innerWarp:0+(-14-0)*phase,innerWarpHeight:0+(11.200000000000001-0)*phase,aberrationAmount:-5+(2.9473683834075928-(-5))*phase,aberrationOffset:0+(31.11111068725586-0)*phase,edgeStart:0+(-11.199999809265137-0)*phase,refractionHeight:16+(0-16)*phase});
}
import {decodeAirBackgroundUniforms} from "./air-uniforms.mjs";
import {decodeAirForegroundUniforms} from "./air-foreground.mjs";
const heldLensBindings=new Set(["000068420000e04100000000000000000000803f00000000000000000000803f000000000000803f0000e041000000000000003c00000000000000000000803c000060c16edb363e000000000000807f000080bf000000bf0000000000000000000000000000807f000060410000807f000000000000e0c0000000000000003e003cdc84dc0400005900003c7081000064836503003c0000003cdc84dc0400005900003c7081000064836503003c0000daad7200728000000880daad220000804f004f80daad000000000000eeb38b3f000000000000000000c9000000000000003c00000000003c00bc003c0000662e0000003c00bc00b800000000c33b0000003c000000000000", "000068420000e04100000000000000000000803f00000000000000000000803f000000000000803f0000e04100000000cdcc4c3b00000000000000000000803b000000000000807f00000000afa13c400000807f8ee3f841ea46773fee8384be333333c1000000000000803f000000000000803f000000000000000000000000", "000068420000e04100008040000000000000803f00000000000000000000803f000000000000803f0000e041000000000000003c00000000000000000000803c000060c16edb363e000000000000807f000080bf000000bf0000000000000000000000000000807f000060410000807f000000000000e0c0000000000000003e003cdc84dc0400005900003c7081000064836503003c0000003cdc84dc0400005900003c7081000064836503003c0000daad7200728000000880daad220000804f004f80daad000000000000eeb38b3f000000000000000000c9000000000000003c00000000003c00bc003c0000662e0000003c00bc00b800000000c33b0000003c000000000000", "000068420000e04100008040000000000000803f00000000000000000000803f000000000000803f0000e04100000000cdcc4c3b00000000000000000000803b000000000000807f00000000afa13c400000807f8ee3f841ea46773fee8384be333333c1000000000000803f000000000000803f000000000000000000000000", "000068420000e041000080c0000000000000803f00000000000000000000803f000000000000803f0000e041000000000000003c00000000000000000000803c000060c16edb363e000000000000807f000080bf000000bf0000000000000000000000000000807f000060410000807f000000000000e0c0000000000000003e003cdc84dc0400005900003c7081000064836503003c0000003cdc84dc0400005900003c7081000064836503003c0000daad7200728000000880daad220000804f004f80daad000000000000eeb38b3f000000000000000000c9000000000000003c00000000003c00bc003c0000662e0000003c00bc00b800000000c33b0000003c000000000000"]);
export function segmentLensHeldBindingV1(bytes){
 if(!(bytes instanceof Uint8Array)||![264,128].includes(bytes.length))throw RangeError("Invalid held lens binding");
 const b=Uint8Array.from(bytes),d=new DataView(b.buffer);
 if(b.length===264){if(d.getFloat32(112,true)!==0)throw RangeError("Unqualified lens shadow offset");d.setFloat32(112,0,true);}
 if(!heldLensBindings.has(Array.from(b,x=>x.toString(16).padStart(2,"0")).join("")))throw RangeError("Unqualified held lens binding");
 if(b.length===264){d.setFloat32(100,1,true);d.setFloat32(108,1,true);return Object.freeze({kind:"background",...decodeAirBackgroundUniforms(b,{layout:"sdf264",edr:1})});}
 d.setFloat32(68,0,true);d.setFloat32(80,0,true);return Object.freeze({kind:"foreground",uniforms:decodeAirForegroundUniforms(b,{layout:"sdf128",edr:1})});
}

// Selector 85, active native opacityPair fragment. The denominator is
// contracted into one half FMA by the native compiler. Host pruning near
// p=1 is deliberately not included: the active shader is singular at p=1.
export function segmentLensOpacityPairV1({rgba,amount}){
 if(!Array.isArray(rgba)||rgba.length!==4||!rgba.every(x=>Number.isFinite(x)&&decodeBinary16(binary16Bits(x))===x)||rgba[3]<0||rgba[3]>1||!Number.isFinite(amount)||amount<0||amount>=1)throw RangeError("Invalid explicit lens opacity pair");
 const h=x=>decodeBinary16(binary16Bits(x)),p=h(amount);
 if(p>=1)throw RangeError("Opacity pair endpoint requires host pruning");
 const denominator=h(1-p*rgba[3]),scale=h(h(1-p)/denominator);
 const out=rgba.map(x=>h(x*scale));
 if(!out.every(Number.isFinite))throw RangeError("Opacity pair overflow");
 return Object.freeze(out);
}

// Captured held-lens key/fill vibrancy matrix, native half column packing.
import {vibrantColorMatrix} from "./native-appearance.mjs";
const heldHighlightColumns=Object.freeze([15654, 45774, 45774, 0, 47545, 14919, 47545, 0, 44189, 44191, 15798, 0, 0, 0, 0, 15360, 14848, 14848, 14848, 0]);
const heldHighlightMatrix=Object.freeze(Array.from({length:20},(_,i)=>decodeBinary16(heldHighlightColumns[4*(i%5)+Math.floor(i/5)])));
/** Explicit coverage and destination; no automatic highlight field claim. */
export function segmentLensHeldHighlightV1({sourceAlpha,destination}){
 return Object.freeze(vibrantColorMatrix({sourceAlpha,sampled:destination,destination,matrix:heldHighlightMatrix,clampLimit:1,preserveHue:false,nativeFiniteAppearance:true}));
}

// Exact integer-coordinate native atlas copy and half source-over. The
// returned words cover only the cleared/defined subrectangle, not the
// allocation's unreachable or stale padding.
export function segmentLensSourceCaptureV1({size,definedRect,draws}){
 const ints=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isSafeInteger);
 const validSize=v=>ints(v,2)&&v.every(x=>x>0&&x<=4096);
 if(!validSize(size)||!ints(definedRect,4)||definedRect[0]<0||definedRect[1]<0||definedRect[2]<=0||definedRect[3]<=0||definedRect[0]+definedRect[2]>size[0]||definedRect[1]+definedRect[3]>size[1]||!Array.isArray(draws)||draws.length<1||draws.length>16||draws[0]?.operation!=="copy")throw RangeError("Invalid lens capture domain");
 const [sx,sy,sw,sh]=definedRect;
 if(sw*sh*draws.length>16777216)throw RangeError("Lens capture budget exceeded");
 const words=new Uint16Array(sw*sh*4),half=x=>decodeBinary16(binary16Bits(x));
 const finiteWord=w=>(w&0x7c00)!==0x7c00,alphaWord=w=>w<=0x3c00||w===0x8000;
 for(const d of draws){
  if(!d||!validSize(d.sourceSize)||!ints(d.sourceOrigin,2)||!ints(d.targetRect,4)||d.targetRect[2]<=0||d.targetRect[3]<=0||![...d.sourceOrigin,...d.targetRect].every(x=>Math.abs(x)<=2**24)||!["copy","over"].includes(d.operation)||!(d.words instanceof Uint16Array)||d.words.length!==d.sourceSize[0]*d.sourceSize[1]*4)throw RangeError("Invalid lens capture draw");
  const [x,y,w,h]=d.targetRect,[u,v]=d.sourceOrigin,[tw,th]=d.sourceSize;
  const x0=Math.max(sx,x),y0=Math.max(sy,y),x1=Math.min(sx+sw,x+w),y1=Math.min(sy+sh,y+h);
  if(x0>=x1||y0>=y1)continue;
  if(u+x0-x<0||v+y0-y<0||u+x1-x>tw||v+y1-y>th)throw RangeError("Lens capture source outside defined bounds");
  for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++){
   const from=((v+j-y)*tw+u+i-x)*4,to=((j-sy)*sw+i-sx)*4;
   if(!alphaWord(d.words[from+3])||!d.words.subarray(from,from+4).every(finiteWord))throw RangeError("Invalid reachable capture words");
   if(d.operation==="copy"){words.set(d.words.subarray(from,from+4),to);continue;}
   const keep=half(1-decodeBinary16(d.words[from+3]));
   for(let c=0;c<4;c++){
    const w=binary16Bits(decodeBinary16(d.words[from+c])+keep*decodeBinary16(words[to+c]));
    if(!finiteWord(w)||(c===3&&!alphaWord(w)))throw RangeError("Lens capture arithmetic overflow");
    words[to+c]=w;
   }
  }
 }
 return Object.freeze({size:Object.freeze(size.slice()),definedRect:Object.freeze(definedRect.slice()),words});
}

// Native held material profile: invariant material operands, generated
// capsule header and reciprocal source dimensions. The caller supplies
// the actual source allocation and native bleed-darkening flag.
const heldMaterialPayloadV1=Object.freeze({background:"000060c16edb363e000000000000807f000080bf000000bf0000000000000000000000000000807f000060410000807f000000800000e0c0000000000000003e003cdc84dc0400005900003c7081000064836503003c0000003cdc84dc0400005900003c7081000064836503003c0000daad7200728000000880daad220000804f004f80daad000000000000eeb38b3f000000000000000000c9000000000000003c00000000003c00bc003c0000662e0000003c00bc00b800000000c33b0000003c000000000000",foreground:"000000000000807f00000000afa13c400000807f8ee3f841ea46773fee8384be333333c1000000000000803f000000000000803f000000000000000000000000"});
export function segmentLensHeldMaterialV1({kind,width,sourceSize,part=0,bleedDarken=false,negativeShadowZero=false}){
 if(!["background","foreground"].includes(kind)||!Number.isFinite(width)||width<56||width>4096||Math.fround(width/2)!==width/2||!Array.isArray(sourceSize)||sourceSize.length!==2||!sourceSize.every(n=>Number.isSafeInteger(n)&&n>0&&n<=4096)||![-4,0,4].includes(part)||kind==="foreground"&&part===-4||typeof bleedDarken!=="boolean"||typeof negativeShadowZero!=="boolean")throw RangeError("Invalid held material operands");
 const b=new Uint8Array(kind==="background"?264:128),d=new DataView(b.buffer),payload=heldMaterialPayloadV1[kind];
 for(let i=0;i<payload.length;i+=2)b[64+i/2]=parseInt(payload.slice(i,i+2),16);
 [width/2,28,part,0,1,0,0,1,0,1,28,0,1/sourceSize[0],0,0,1/sourceSize[1]].forEach((v,i)=>d.setFloat32(i*4,v,true));
 if(kind==="background"){
  d.setUint32(112,negativeShadowZero?0x80000000:0,true);d.setUint16(232,bleedDarken?0x3c00:0xbc00,true);d.setUint16(234,bleedDarken?0:0x3c00,true);
  const normalized=b.slice(),n=new DataView(normalized.buffer);n.setFloat32(100,1,true);n.setFloat32(108,1,true);
  return Object.freeze({kind,bytes:b,...decodeAirBackgroundUniforms(normalized,{layout:"sdf264",edr:1})});
 }
 const normalized=b.slice(),n=new DataView(normalized.buffer);n.setFloat32(68,0,true);n.setFloat32(80,0,true);
 return Object.freeze({kind,bytes:b,uniforms:decodeAirForegroundUniforms(normalized,{layout:"sdf128",edr:1})});
}

// Aligned and horizontal half-point held geometry. Texture storage and
// generic/specialized selection are external native observations, not
// predicted by the mathematical atlas planner.
import {nativeSdfMaterialize,nativeSdfResolvedGridV1} from "./native-field.mjs";
export function segmentLensHeldFieldPlanV1({rect,stage}){
 if(!Array.isArray(rect)||rect.length!==4||!rect.every(Number.isFinite))throw RangeError("Invalid held lens field rect");
 const [x,y,w,h]=rect;
 if(!Number.isSafeInteger(x*2)||!Number.isSafeInteger(y)||Math.abs(x)>32768||Math.abs(y)>32768||
 !Number.isSafeInteger(w)||w<86||w>3968||h!==56||!["backdrop","innerCold","content","innerWarm"].includes(stage))
  throw RangeError("Unqualified held lens field geometry");
 const a=n=>64*Math.ceil(n/64),f=Math.fround,l=Math.floor(x),r=Math.ceil(x+w),span=r-l;
 const p={
  backdrop:{origin:[l,y],definedRect:[0,0,span,h],size:[a(span),64],normalBlend:.5,height:36},
  innerCold:{origin:[l-14,y+4],definedRect:[14,0,w,h-4],size:[a(span+28),64],normalBlend:0,height:11.203125},
  content:{origin:[l-18,y-18],definedRect:[18,18,span,h],size:[a(span+35),128],normalBlend:.5,height:11.203125},
  innerWarm:{origin:[l-32,y-32],definedRect:[32,32,w,h],size:[a(span+63),128],normalBlend:0,height:11.203125}
 }[stage];
 const m=nativeSdfMaterialize({mode:4,shapeFlags:1,scale:1,halfExtents:[w/2,h/2],radius:h/2});
 const g=nativeSdfResolvedGridV1({faceBounds:rect,shiftedBounds:rect,unionBounds:rect},1,[w/2,h/2],m.extent,"split-face");
 const vertices=[];
 for(let j=0;j<4;j++)for(let i=0;i<4;i++)vertices.push(Object.freeze([f(g.x[i]),f(g.y[j]),stage==="backdrop"?0:-1,1,g.sdfX[i],g.sdfY[j]]));
 const [tw,th]=p.size,[ox,oy]=p.origin;
 const matrix=[f(2/tw),0,0,0,0,f(-2/th),0,0,0,0,0,0,f(-1-f(f(2/tw)*ox)),f(1+f(f(2/th)*oy)),0,1];
 const parts=[
 {op:21,indices:[0,1,5,5,4,0,3,7,6,6,2,3,10,11,15,15,14,10,9,13,12,12,8,9],shape:m.lanes},
 {op:20,indices:[1,2,6,6,5,1,4,5,9,9,8,4,6,7,11,11,10,6,9,10,14,14,13,9,5,6,10,10,9,5],shape:[0,0,0,0]}
 ].map(q=>Object.freeze({op:q.op,indices:Object.freeze(q.indices),prefix:Object.freeze([w/2,28,4,p.normalBlend,1,0,0,1,...q.shape])}));
 return Object.freeze({size:Object.freeze(p.size),origin:Object.freeze(p.origin),definedRect:Object.freeze(p.definedRect),
  vertices:Object.freeze(vertices),matrix:Object.freeze(matrix),parts:Object.freeze(parts),profile:Object.freeze([p.height,1,0,0,1,0,0,0])});
}

// Held source capture geometry, not label rasterization or storage selection.
// The vertical capture regime is bounded to the observed 200pt root.
export function segmentLensHeldCapturePlanV1({rect,stage,rootSize,label=null}){
 if(!Array.isArray(rect)||rect.length!==4||!rect.every(Number.isFinite)||!Array.isArray(rootSize)||rootSize.length!==2||!rootSize.every(Number.isSafeInteger))throw RangeError("Invalid held capture geometry");
 const [x,y,w,h]=rect,[rw,rh]=rootSize;
 if(!Number.isSafeInteger(x*2)||!Number.isSafeInteger(y)||!Number.isSafeInteger(w)||w<86||w>3840||h!==56||rw>4096||rh!==200||x<103||x+w+103>rw||y<41||y>103||!["backdrop","background","foreground"].includes(stage))throw RangeError("Unqualified held capture geometry");
 const small=stage!=="foreground",ceil64=x=>Math.ceil(x/64)*64;
 const origin=small?[Math.ceil(x),y]:[Math.floor(x)-100,0];
 const size=small?[ceil64(w),64]:[ceil64(w+200),ceil64(rh+17)];
 const definedRect=[0,0,small?Math.min(size[0],Math.floor(x+w+17)-Math.ceil(x)):Math.min(size[0],w+217),small?64:rh+17];
 const b=stage==="backdrop"?[Math.floor(x-9),y-9,Math.ceil(x+w+9),y+h+9]:stage==="background"?[Math.ceil(x-10),y-3,Math.floor(x+w+10),y+h+17]:[Math.floor(x-103),0,Math.ceil(x+w+103),rh];
 const draw=(r,s,u,operation)=>Object.freeze({sourceSize:Object.freeze([...s]),sourceOrigin:Object.freeze(u),targetRect:Object.freeze([r[0]-origin[0],r[1]-origin[1],r[2]-r[0],r[3]-r[1]]),operation});
 const draws=[draw(b,rootSize,b.slice(0,2),"copy")];
 if(label!==null){
  if(stage==="backdrop"||!Array.isArray(label?.rect)||label.rect.length!==4||!label.rect.every(Number.isSafeInteger)||!Array.isArray(label.size)||label.size.length!==2||!label.size.every(n=>Number.isSafeInteger(n)&&n>0&&n<=4096))throw RangeError("Invalid held label capture");
  const [lx,ly,lw,lh]=label.rect;
  if(lx<0||ly<0||lw<=0||lh!==48||lw>label.size[0]||lh>label.size[1]||lx+lw>rw||ly+lh>rh||ly!==y+4)throw RangeError("Unqualified held label capture");
  const r=[Math.max(b[0],lx),Math.max(b[1],ly),Math.min(b[2],lx+lw),Math.min(b[3],ly+lh)];
  if(r[2]>r[0]&&r[3]>r[1])draws.push(draw(r,label.size,[r[0]-lx,r[1]-ly],"over"));
 }
 return Object.freeze({size:Object.freeze(size),origin:Object.freeze(origin),definedRect:Object.freeze(definedRect),draws:Object.freeze(draws)});
}

// Held content-corner triangle mesh. Secondary atlas coordinates carry
// the horizontal half-point offset, independent of the circle UVs.
export function segmentLensHeldCornerPlanV1({rect}){
 const f=segmentLensHeldFieldPlanV1({rect,stage:"content"});
 const [x,y,w,h]=rect,r=x+w,b=y+h,phase=x-Math.floor(x);
 const p=(x,y,u,v,s,t)=>Object.freeze([x,y,0,1,u,v,s+phase,t]);
 const a=p(x,y,-1,-1,1,1),c=p(x+28,y,0,-1,29,1),d=p(x,y+28,-1,0,1,29);
 const e=p(r-28,y,0,-1,31,1),g=p(r,y,-1,-1,59,1),j=p(r,y+28,-1,0,59,29);
 const k=p(x,y+28,-1,0,1,31),l=p(x+28,b,0,-1,29,59),m=p(x,b,-1,-1,1,59);
 const n=p(r,y+28,-1,0,59,31),o=p(r,b,-1,-1,59,59),q=p(r-28,b,0,-1,31,59);
 return Object.freeze({size:f.size,scissor:Object.freeze([18,18,w,h]),vertices:Object.freeze([a,c,d,d,e,g,j,e,k,l,l,m,n,n,o,q]),matrix:f.matrix,tex:Object.freeze([1,1,0,0,Math.fround(1/f.size[0]),Math.fround(1/f.size[1]),0,0]),indices:Object.freeze(Array.from({length:4},(_,i)=>[0,1,2,2,3,0].map(v=>v+4*i)).flat())});
}

// Native half mix lowered to two half FMA operations. Coverage is explicit;
// its generation by portable rasterization is a separate problem.
export function segmentLensCornerMixV1({before,after,coverage}){
 if(!(before instanceof Uint16Array)||!(after instanceof Uint16Array)||!(coverage instanceof Uint16Array)||before.length!==after.length||before.length!==4*coverage.length||before.length===0||before.length>16777216)throw RangeError("Invalid corner mix surfaces");
 const out=new Uint16Array(before.length),finite=w=>(w&0x7c00)!==0x7c00;
 for(let i=0;i<coverage.length;i++){
  const t=decodeBinary16(coverage[i]);if(!Number.isFinite(t)||t<0||t>1)throw RangeError("Invalid corner coverage");
  for(let c=0;c<4;c++){
   const k=4*i+c,a=before[k],b=after[k];
   if(!finite(a)||!finite(b))throw RangeError("Invalid corner mix word");
   if(t===1){out[k]=b;continue;}
   const x=decodeBinary16(a),y=decodeBinary16(b);
   const word=binary16Bits(decodeBinary16(binary16Bits(x-x*t))+y*t);
   if(!finite(word))throw RangeError("Corner mix overflow");out[k]=word;
  }
 }
 return out;
}
