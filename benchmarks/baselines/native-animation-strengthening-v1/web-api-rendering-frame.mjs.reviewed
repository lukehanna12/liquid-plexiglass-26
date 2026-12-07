export {render} from "./api-core.mjs";
export {renderRebased} from "./api-core.mjs";
export {renderUnion} from "./api-core.mjs";
export {renderContainer} from "./api-core.mjs";
export {makeQuery} from "./api-core.mjs";
export {planPresentation,presentationRGBA8,createFramePresenter} from "./presentation.mjs";

// Resolved temporal orchestration for the explicit finite spatial route.
// The caller owns the clock, animation identity, and source generation.
// This is not an automatic SwiftUI animation-family or graph-clock selector.
import {renderAirFrame} from "./api-core.mjs";
import {binary16Bits,decodeBinary16} from "./binary16.mjs";
import {resolvedAnimationSchedule,resolvedAnimationTraversal,resolvedAnimationStackZero,resolvedAnimationStackClock,resolvedAnimationStackAdvance,resolvedSpringZero,resolvedSpringAdvance,resolvedSpringFromSample,resolvedSpringRetarget,resolvedCubicAnimation,resolvedCircularAnimation,resolvedInterpolatingSpring} from "./backdrop-feedback.mjs";
const valid=x=>typeof x==="number"&&Number.isFinite(x);
const half=x=>decodeBinary16(binary16Bits(x));
const scalar="scalar64";
const freeze=s=>Object.freeze({...s,values:Object.freeze(s.values.slice())});
export function resolvedTemporalZero(value=0){
 if(!valid(value)||Math.abs(value)>1e6)throw RangeError("Invalid temporal scalar");
 return freeze({time:0,dispatchTime:0,position:value,target:value,origin:value,start:0,logicalComplete:false,finished:true,animation:null,animationID:null,sampleAnimationID:null,sampleTime:null,childTime:null,sampledPosition:null,childPosition:null,velocity:null,velocitySingular:false,eventID:0,sourceGeneration:null,pending:null,values:[],stack:resolvedAnimationStackZero(),spring:resolvedSpringZero(scalar)});
}
// Named, public SwiftUI presets observed on 25F80; private control and
// context-specific selections are deliberately not inferred from opaque IDs.
export function resolvedNativeAnimationPreset(name){
 const springs={
  default:[.5,1,0],spring:[.5,1,0],smooth:[.5,1,0],
  snappy:[.5,.85,0],bouncy:[.5,.7,0],interactiveSpring:[.15,.85,.25]
 };
 const curves={linear:[0,0,1,1],easeIn:[.42,0,1,1],easeOut:[0,0,.58,1],easeInOut:[.42,0,.58,1]};
 if(typeof name!=="string")throw RangeError("Invalid public animation preset");
 if(Object.hasOwn(springs,name)){
  const [response,dampingFraction,blendDuration]=springs[name];
  return animationSpec({kind:"spring",parameters:{response,dampingFraction,blendDuration}});
 }
 if(Object.hasOwn(curves,name))return animationSpec({kind:"cubic",controls:curves[name],duration:.35});
 throw RangeError("Unknown native public animation preset");
}
// Decode concrete public Animation.base observations, not control labels.
// A cubic descriptor is accepted only if the existing finite evaluator
// can reconstruct every supplied coefficient word. No fitted controls.
function observedCubicControls(coefficients){
 if(!Array.isArray(coefficients)||coefficients.length!==6||!coefficients.every(valid))throw RangeError("Invalid native cubic coefficients");
 const d=new DataView(new ArrayBuffer(8));
 const adjacent=(x,up)=>{
  if(x===0)return up?Number.MIN_VALUE:-Number.MIN_VALUE;
  d.setFloat64(0,x);const w=d.getBigUint64(0);d.setBigUint64(0,w+((x>0)===up?1n:-1n));return d.getFloat64(0);
 };
 const near=x=>[x,adjacent(x,false),adjacent(x,true),adjacent(adjacent(x,false),false),adjacent(adjacent(x,true),true)];
 const axis=([a,b,c],lo,hi)=>{
  for(const p of near(c/3))for(const q of near(p+(b+c)/3)){
   if(p<lo||p>hi||q<lo||q>hi)continue;
   const cc=3*p,bb=3*(q-p)-cc,aa=1-cc-bb;
   if(Object.is(aa,a)&&Object.is(bb,b)&&Object.is(cc,c))return [p,q];
  }
  throw RangeError("Unqualified native cubic coefficient reconstruction");
 };
 const [x0,x1]=axis(coefficients.slice(0,3),0,1),[y0,y1]=axis(coefficients.slice(3),-4,4);
 return [x0,y0,x1,y1];
}
export function resolvedNativeAnimationDescriptor(descriptor){
 if(!descriptor||!Array.isArray(descriptor.wrappers??[]))throw RangeError("Invalid observed animation descriptor");
 const wrappers=descriptor.wrappers??[];
 let a;
 switch(descriptor.kind){
  case "default":a=resolvedNativeAnimationPreset("default");break;
  case "spring":case "interpolating":a={kind:descriptor.kind,parameters:descriptor.parameters};break;
  case "cubic":a={kind:"cubic",controls:observedCubicControls(descriptor.coefficients),duration:descriptor.duration};break;
  case "circular":a={kind:"circular",curve:descriptor.curve,duration:descriptor.duration};break;
  default:throw RangeError("Unqualified observed animation family");
 }
 return animationSpec({...a,wrappers});
}
function animationSpec(a){
 if(!a||!Array.isArray(a.wrappers??[])||(a.wrappers??[]).length>64)throw RangeError("Invalid resolved temporal animation");
 const wrappers=(a.wrappers??[]).map(w=>Object.freeze({...w}));
 let spec;
 if(a.kind==="cubic"){
  if(!Array.isArray(a.controls)||a.controls.length!==4||!a.controls.every(valid)||!valid(a.duration)||a.duration<=0)throw RangeError("Invalid temporal cubic");
  spec={kind:a.kind,controls:Object.freeze(a.controls.slice()),duration:a.duration};
 }else if(a.kind==="circular"){
  if(!["in","out","inOut"].includes(a.curve)||!valid(a.duration)||a.duration<=0)throw RangeError("Invalid temporal circular");
  spec={kind:a.kind,curve:a.curve,duration:a.duration};
 }else if(a.kind==="spring"){
  const p=a.parameters;if(!p||![p.response,p.dampingFraction,p.blendDuration].every(x=>valid(x)&&x>=0))throw RangeError("Invalid temporal spring");
  spec={kind:a.kind,parameters:Object.freeze({response:p.response,dampingFraction:p.dampingFraction,blendDuration:p.blendDuration})};
 }else if(a.kind==="interpolating"){
  const p=a.parameters;
  if(!p||![p.mass,p.stiffness,p.damping,p.initialVelocity].every(valid)||p.mass<.125||p.mass>4||p.stiffness<1||p.stiffness>500||p.damping<0||Math.abs(p.initialVelocity)>6)throw RangeError("Invalid temporal interpolating spring");
  // Shared-state wrapper reducers are admitted for nonnegative local
  // clocks; unsupported negative nested-repeat samples still fail closed.
  if(wrappers.some(w=>w.kind==="repeat"?!(w.count===null||(Number.isSafeInteger(w.count)&&w.count>=0))||typeof w.autoreverses!=="boolean":!["delay","speed","logical"].includes(w.kind)||!valid(w.value)||w.value<0||w.kind==="speed"&&w.value===0))throw RangeError("Unqualified interpolating wrapper");
  spec={kind:a.kind,parameters:Object.freeze({mass:p.mass,stiffness:p.stiffness,damping:p.damping,initialVelocity:p.initialVelocity})};
 }else throw RangeError("Unselected temporal animation family");
 return Object.freeze({...spec,wrappers:Object.freeze(wrappers)});
}
function sample(s,t){
 if(s.finished)return freeze({...s,time:t});
 const a=s.animation,elapsed=t-s.start,wrapped=a.wrappers.length!==0;
 const clock=wrapped?resolvedAnimationStackClock(a.wrappers,s.stack,elapsed):{time:elapsed,logicalComplete:s.logicalComplete};
 const goal=a.kind==="spring"&&!wrapped?s.target:s.target-s.origin;
 let child,logical=clock.logicalComplete,spring=s.spring,velocity=null,velocitySingular=false;
 if(a.kind==="spring"){
  spring=resolvedSpringAdvance({...spring,logicalComplete:logical},a.parameters,[goal],clock.time);
  child=spring.finished?null:spring.position;logical=spring.logicalComplete;velocity=spring.velocity[0];
 }else if(a.kind==="interpolating"){
  const r=resolvedInterpolatingSpring(scalar,a.parameters,[goal],clock.time,logical);
  child=r.position;logical=r.logicalComplete;
 }else{
  const r=a.kind==="cubic"?resolvedCubicAnimation(scalar,a.controls,a.duration,[goal],clock.time):resolvedCircularAnimation(scalar,a.curve,a.duration,[goal],clock.time);
  child=r.position;velocity=r.velocity===null?null:r.velocity[0];velocitySingular=r.velocitySingular??false;
 }
 const childPosition=child===null?null:child[0];
 let stack=s.stack,finished=child===null;
 if(wrapped){
  const r=resolvedAnimationStackAdvance(scalar,a.wrappers,stack,[goal],elapsed,child,logical);
  stack=r.state;child=r.position;logical=stack.logicalComplete;finished=stack.finished;
  if(r.resetChild)spring=resolvedSpringZero(scalar);
  velocity=null;velocitySingular=false;
 }
 const position=finished?s.target:(a.kind==="spring"&&!wrapped?child[0]:s.origin+child[0]);
 if(!valid(position)||Math.abs(position)>1e6)throw RangeError("Temporal position overflow");
 return freeze({...s,time:t,position,logicalComplete:logical,finished,stack,spring,sampleAnimationID:s.animationID,sampleTime:t,childTime:clock.time,childPosition,sampledPosition:child===null?null:child[0],velocity,velocitySingular});
}
// One observed visit per call. Value history is advanced even for an
// unchanged target (including default-root replay). An explicitly selected
// spring merge is admitted only for two unwrapped fluid springs.
export function resolvedTemporalStep(state,time,visit=null){
 if(!state||![time,state.time,state.dispatchTime,state.start,state.position,state.target,state.origin].every(valid)||state.start<0||state.start>state.time||state.dispatchTime<0||time<Math.max(state.time,state.dispatchTime)||time>1e6||!Array.isArray(state.values))throw RangeError("Invalid resolved temporal clock/state");
 if(!visit)return sample(state,time);
 if(!valid(visit.target)||Math.abs(visit.target)>1e6||!Array.isArray(visit.operations)||visit.operations.at(-1)?.kind!=="checkpoint")throw RangeError("Temporal visit requires terminal checkpoint");
 const path=resolvedAnimationTraversal(state.values,visit.root,visit.eventID,visit.operations);
 const selected=path.checkpoints.at(-1).animation;
 // No-op visits do not restart or clear an existing animation.
 if(visit.target===state.target)return freeze({...(time===state.time?state:sample(state,time)),eventID:visit.eventID,values:path.values});
 let a=null;
 if(selected!==null){
  if(!Array.isArray(visit.animations))throw RangeError("Explicit animation selection required");
  const matches=visit.animations.filter(x=>x.id===selected);if(matches.length!==1)throw RangeError("Unresolved animation identity");
  const entry=matches[0];
  if((entry.animation!==undefined)===(entry.descriptor!==undefined))throw RangeError("Exactly one resolved animation transport required");
  a=entry.descriptor!==undefined?resolvedNativeAnimationDescriptor(entry.descriptor):animationSpec(entry.animation);
 }
 const merge=visit.merge??false;
 if(typeof merge!=="boolean")throw RangeError("Invalid merge admission");
 if(merge){
  if(state.finished||state.animation?.kind!=="spring"||a?.kind!=="spring"||state.animation.wrappers.length||a.wrappers.length)throw RangeError("Only resolved unwrapped fluid merge is admitted");
  const spring=resolvedSpringRetarget(state.spring,state.animation.parameters,[state.target],a.parameters,time-state.start);
  return freeze({...state,time,position:spring.position[0],target:visit.target,animation:a,animationID:selected,sampleAnimationID:state.animationID,sampleTime:time,childTime:time-state.start,childPosition:spring.position[0],sampledPosition:spring.position[0],velocity:spring.velocity[0],velocitySingular:false,spring,logicalComplete:spring.logicalComplete,finished:false,values:path.values,eventID:visit.eventID});
 }
 const old=time===state.time?state:sample(state,time);
 if(a===null)return freeze({...resolvedTemporalZero(visit.target),time,start:time,values:path.values,eventID:visit.eventID,sourceGeneration:state.sourceGeneration,pending:state.pending,dispatchTime:state.dispatchTime});
 const spring=a.kind==="spring"&&!a.wrappers.length?resolvedSpringFromSample(scalar,[old.position],0,false):resolvedSpringZero(scalar);
 const next=freeze({...old,time,start:time,target:visit.target,origin:old.position,animation:a,animationID:selected,finished:false,logicalComplete:false,stack:resolvedAnimationStackZero(),spring,values:path.values,eventID:visit.eventID});
 return sample(next,time);
}
// Bounded marked write/drain integration. The explicit flush clock is
// provided by the caller; no unmarked scheduling inference. The pending
// target is encoded losslessly as the scheduler's opaque payload.
export function resolvedTemporalDispatch(state,time,action,plan){
 if(!state||![time,state.time,state.dispatchTime].every(valid)||state.time<0||state.dispatchTime<0||time<Math.max(state.time,state.dispatchTime)||time>1e6||!Array.isArray(plan?.operations)||plan.operations.at(-1)?.kind!=="checkpoint")throw RangeError("Invalid temporal dispatch");
 const implicit=plan.operations.filter(o=>o.kind==="implicit").length;
 const d=new DataView(new ArrayBuffer(8));
 let op;
 if(action?.kind==="write"){
  const x=action.input;if(!x||!valid(x.target)||Math.abs(x.target)>1e6||x.values?.length!==implicit)throw RangeError("Invalid temporal scheduled target");
  d.setFloat64(0,x.target);op={kind:"write",input:{eventID:x.eventID,root:x.root,values:x.values,payload:d.getBigUint64(0).toString(16).padStart(16,"0")}};
 }else if(action?.kind==="drain")op=action;
 else throw RangeError("Invalid temporal dispatch action");
 const result=resolvedAnimationSchedule(state.pending,op);
 let next=state;
 for(const v of result.visits){
  if(v.values.length!==implicit||!/^[0-9a-f]{16}$/.test(v.payload))throw RangeError("Invalid scheduled temporal visit");
  d.setBigUint64(0,BigInt("0x"+v.payload));let i=0;
  const operations=plan.operations.map(o=>o.kind==="implicit"?{...o,value:v.values[i++]}:o);
  next=resolvedTemporalStep(next,time,{eventID:v.eventID,root:v.root,target:d.getFloat64(0),operations,animations:plan.animations});
 }
 // A queued write is not a frame sample; time records only the last
 // actual resolved visit/sample. Explicit drain/sample is still required.
 return freeze({...next,pending:result.pending,dispatchTime:time});
}
// Explicit authored scalar projection into admitted finite spatial operands.
// No automatic material producer inference. Geometry is logical, not pixel
// snapped; the existing finite spatial renderer rejects nonrepresentable
// final vertex interpolation. Coverage/EDR use native half transport.
export function resolvedTemporalSpatialStages(stages,tracks,position){
 if(!Array.isArray(stages)||!stages.length||stages.length>32||!Array.isArray(tracks)||tracks.length>96||!valid(position))throw RangeError("Invalid temporal spatial plan");
 if(stages.some(s=>!s||s.bytes!==undefined&&!(s.bytes instanceof Uint8Array)||s.uniform!==undefined&&!(s.uniform instanceof Uint16Array)))throw RangeError("Invalid temporal stage transport");
 const out=stages.map(s=>({...s,...(s.mapping?{mapping:{rect:[...s.mapping.rect],sdfRect:[...s.mapping.sdfRect]}}:{}),...(s.bytes?{bytes:new Uint8Array(s.bytes)}:{}),...(s.uniform?{uniform:new Uint16Array(s.uniform)}:{}),...(s.scissor?{scissor:[...s.scissor]}:{}),...(s.normal?{normal:[...s.normal]}:{}),...(s.captureCurrent?{captureCurrent:{base:[...s.captureCurrent.base]}}:{})}));
 const used=new Set(),p=Math.max(0,Math.min(1,position));
 for(const t of tracks){
  if(!Number.isSafeInteger(t.stage)||!out[t.stage]||![t.from,t.to].every(valid)||used.has(t.stage+":"+t.kind))throw RangeError("Invalid or duplicate temporal track");
  used.add(t.stage+":"+t.kind);
  const s=out[t.stage],v=t.from+(t.to-t.from)*p;
  if(t.kind==="coverage"){
   if(!["mask","vibrant","backdrop"].includes(s.kind)||[t.from,t.to].some(x=>x<0||x>1))throw RangeError("Invalid temporal coverage");
   s.coverage=half(v);
  }else if(t.kind==="edr"){
   if(s.kind&&s.kind!=="optical"||!s.bytes||[t.from,t.to].some(x=>x<1||x>4))throw RangeError("Invalid temporal EDR");
   s.edrWord=binary16Bits(v);
  }else if(t.kind==="sdfX"){
   if(!s.mapping||["vibrant","backdrop"].includes(s.kind)||Math.max(Math.abs(t.from),Math.abs(t.to))>8)throw RangeError("Invalid temporal logical geometry");
   s.mapping.sdfRect[0]+=v;s.mapping.sdfRect[2]+=v;
  }else throw RangeError("Unsupported temporal operand");
 }
 return out;
}
// Rebuild all frame-local resource captures from the actual current
// attachment. No cross-frame reuse is inferred from source generation alone.
// The returned state is committed only after successful rendering.
export async function renderResolvedTemporalFrame(surface,source,viewport,{state,time,visit=null,sourceGeneration,sourceRect,backend="auto",finiteSpatial,tracks=[]}){
 const previousGeneration=state?.sourceGeneration;
 if(!Number.isSafeInteger(sourceGeneration)||sourceGeneration<0||previousGeneration!==null&&(!Number.isSafeInteger(previousGeneration)||previousGeneration<0||sourceGeneration<previousGeneration)||!finiteSpatial||state.pending!==null)throw RangeError("Invalid temporal source generation or undrained transaction");
 const next=resolvedTemporalStep(state,time,visit);
 const stages=resolvedTemporalSpatialStages(finiteSpatial.stages,tracks,next.position);
 const frame=await renderAirFrame(surface,source,null,viewport,{sourceRect,backend,finiteSpatial:{...finiteSpatial,stages}});
 return {...frame,state:freeze({...next,sourceGeneration}),sourceGeneration,sourceChanged:previousGeneration!==sourceGeneration,positionChanged:next.position!==state.position,currentCaptures:stages.filter(s=>s.captureCurrent!==undefined).length,reusedPriorFrame:false};
}
