// Native 25F80 callback arithmetic and default FluidSpring step; upstream
// source selection, interruption, vector transport and settling are separate.
const f=Math.fround,dt=1/300,halfDt=1/600;
// Resolved FluidSpring coefficient arithmetic, not automatic animation selection.
// Exact cap word 0x40e5f8ffffffffff. Preserve native operation order.
export function resolvedSpringCoefficients(response,dampingFraction,blendDuration=0,blendDelta=0,blendStart=0,time=0){
 if(![response,dampingFraction,blendDuration,blendDelta,blendStart,time].every(Number.isFinite)||response<0||dampingFraction<0||blendDuration<0)throw RangeError("Invalid resolved spring coefficients");
 let effective=response;
 if(blendDuration>0&&blendDelta!==0){
  const t=Math.max(0,Math.min(1,(time-blendStart)/blendDuration));
  effective=response+blendDelta*(1-t*t*(3-(t+t)));
 }
 const w=effective>0?2*Math.PI/effective:Infinity,k=Math.min(w*w,44999.99999999999);
 const c=-dampingFraction*(2*Math.sqrt(k));
 if(!Number.isFinite(effective)||!Number.isFinite(c))throw RangeError("Resolved spring coefficient overflow");
 return {response:effective,stiffness:k,damping:c};
}
// SwiftUI duration/bounce and interactive duration/extraBounce constructors.
export function resolvedSpringParameters(duration,bounce,blendDuration,interactive=false){
 if(![duration,bounce,blendDuration].every(Number.isFinite)||duration<0||blendDuration<0||typeof interactive!=="boolean")throw RangeError("Invalid native spring parameters");
 const b=interactive?.15+bounce:bounce;
 const dampingFraction=b<=-1?Infinity:b<0?1/(b+1):b===0?1:1-Math.min(b,1);
 if(!Number.isFinite(dampingFraction))throw RangeError("Nonfinite native damping fraction");
 return Object.freeze({response:duration,dampingFraction,blendDuration});
}
const {stiffness,damping}=resolvedSpringCoefficients(.5,1);
// Concrete DesignLibrary active Float32 lane; no inferred generic-vector early finish.
export function resolvedScalarSpringFinished(delta,position,velocity,acceleration){
 const norm=x=>f(f(x)*f(x));
 if(Math.max(norm(velocity),norm(acceleration))>.0036)return false;
 const tolerance=norm(f(delta)*f(.01));
 return tolerance<=0||norm(f(delta-position))<=tolerance;
}
// A resolved native FluidSpring context, independent of rendering resolution.
// The caller supplies the native vector domain, elapsed clock, and old/new targets.
// No automatic transaction or private material vector producer is inferred.
const vectorWidth=kind=>kind==="pair64"?4:kind==="scalar32"||kind==="scalar64"?1:0;
const springRound=kind=>kind==="scalar32"?f:x=>x;
const finiteVector=(xs,n)=>Array.isArray(xs)&&xs.length===n&&Array.from(xs).every(Number.isFinite);
// Private DesignLibrary sparse numeric lanes, with caller-resolved opaque
// equality labels. Sorted results are a canonical interchange form, NOT
// the native hash-table traversal order. Norm takes explicit slot order.
function materialSparse(entries){
 if(!Array.isArray(entries)||entries.length>4096)throw RangeError("Invalid resolved material sparse vector");
 const m=new Map();
 for(const e of entries){
  if(!Array.isArray(e)||e.length!==2||!Number.isSafeInteger(e[0])||e[0]<0||!Number.isFinite(e[1])||e[1]===0||m.has(e[0]))throw RangeError("Invalid resolved sparse entry");
  m.set(e[0],e[1]);
 }
 return m;
}
function materialSparseResult(m){
 if(m.size>4096)throw RangeError("Resolved sparse extent overflow");
 return Object.freeze(Array.from(m).sort((a,b)=>a[0]-b[0]).map(e=>Object.freeze(e)));
}
export function resolvedMaterialSparseCombine(lhs,rhs,subtract=false){
 if(typeof subtract!=="boolean")throw RangeError("Invalid material sparse operation");
 const a=materialSparse(lhs),b=materialSparse(rhs);
 for(const [key,value] of b){
  const v=subtract?(a.get(key)??0)-value:(a.get(key)??0)+value;
  if(!Number.isFinite(v))throw RangeError("Material sparse overflow");
  if(v===0)a.delete(key);else a.set(key,v);
 }
 return materialSparseResult(a);
}
export function resolvedMaterialSparseScale(entries,factor){
 const a=materialSparse(entries);
 if(!Number.isFinite(factor)||factor===0)throw RangeError("Unqualified material sparse scale");
 for(const [key,value] of a){
  const v=value*factor;
  if(!Number.isFinite(v)||v===0)throw RangeError("Unqualified material sparse scale result");
  a.set(key,v);
 }
 return materialSparseResult(a);
}
// Native norm join. The independent extra payload is NOT inferred or
// ignored. Sparse values must be supplied in actual native slot order.
export function resolvedMaterialNorm(scalar,pair,orderedSparse,extraNorm){
 if(!Number.isFinite(scalar)||Math.fround(scalar)!==scalar||!finiteVector(pair,2)||!Array.isArray(orderedSparse)||orderedSparse.length>4096||!Array.from(orderedSparse).every(x=>Number.isFinite(x)&&x!==0)||!Number.isFinite(extraNorm)||extraNorm<0)throw RangeError("Invalid resolved material norm");
 let partial=Math.fround(scalar*scalar);
 for(const value of orderedSparse)partial+=value*value;
 partial+=pair[0]*pair[0]+pair[1]*pair[1];
 const total=partial+extraNorm;
 if(!Number.isFinite(total))throw RangeError("Material norm overflow");
 return Object.freeze({partial,total});
}
// Concrete native Color.ResolvedHDR._Animatable: four Float32
// arithmetic lanes plus one Float32 metadata lane. Metadata is not a
// norm or scale operand. Its finite max rule is instruction-derived;
// live captures in this batch retain equal metadata values.
function materialHDR(color){
 if(!finiteVector(color,5)||!color.every(x=>Math.fround(x)===x))throw RangeError("Invalid resolved HDR payload");
}
export function resolvedMaterialHDRCombine(lhs,rhs,subtract=false){
 materialHDR(lhs);materialHDR(rhs);
 if(typeof subtract!=="boolean")throw RangeError("Invalid HDR operation");
 const result=lhs.slice(0,4).map((x,i)=>Math.fround(subtract?x-rhs[i]:x+rhs[i]));
 result.push(lhs[4]>rhs[4]?lhs[4]:rhs[4]);
 if(!result.every(Number.isFinite))throw RangeError("HDR arithmetic overflow");
 return Object.freeze(result);
}
export function resolvedMaterialHDRScale(color,factor){
 materialHDR(color);
 if(!Number.isFinite(factor)||!Number.isFinite(Math.fround(factor)))throw RangeError("Invalid HDR scale");
 const result=color.slice(0,4).map(x=>Math.fround(x*Math.fround(factor)));
 result.push(color[4]);
 if(!result.every(Number.isFinite))throw RangeError("HDR scale overflow");
 return Object.freeze(result);
}
// Native color norm and extra-object sum in explicit native slot order.
// No private dictionary/key selection or metadata producer is inferred.
export function resolvedMaterialHDRNorm(orderedColors){
 if(!Array.isArray(orderedColors)||orderedColors.length>4096)throw RangeError("Invalid resolved HDR norm");
 let total=0;
 for(const color of orderedColors){
  materialHDR(color);
  const a=color.slice(0,4).map(x=>Math.fround(x*x));
  total+=((a[2]+a[3])+a[1])+a[0];
 }
 if(!Number.isFinite(total))throw RangeError("HDR norm overflow");
 return total;
}
// Resolved default native HDR animation color-space branch (signed
// cube-root LMS). The actual color-space selector is not inferred.
const hdrLMS=[.4122214615345001,.21190349757671356,.5363325476646423,.6806995272636414,.05144599452614784,.10739696025848389,1.2684379816055298,3.307711601257324,4.076741695404053,2.609757423400879,.23096993565559387,.34131938219070435,-.004196086432784796,.7034186124801636];
const hdrWord=w=>{const b=new DataView(new ArrayBuffer(4));b.setUint32(0,w);return b.getFloat32(0);};
const hdrS=[hdrWord(0x3db4d7ec),hdrWord(0x3e903d74),hdrWord(0x3f214649)],hdrInvB=hdrWord(0x3fda931e);
export function resolvedMaterialHDREncode(linearRGBA,headroom=null){
 if(!finiteVector(linearRGBA,4)||!linearRGBA.every(x=>Math.fround(x)===x)||!(headroom===null||Number.isFinite(headroom)&&Math.fround(headroom)===headroom))throw RangeError("Invalid resolved HDR color");
 const f=Math.fround,[r,g,b,a]=linearRGBA,c=hdrLMS;
 const x=f(f(f(r*c[0])+f(g*c[2]))+f(b*c[4])),y=f(f(f(r*c[1])+f(g*c[3]))+f(b*c[5])),z=f(f(f(r*hdrS[0])+f(g*hdrS[1]))+f(b*hdrS[2]));
 const root=t=>{const v=f(Math.pow(Math.abs(t),f(1/3)));return t<0||Object.is(t,-0)?-v:v;};
 const result=[x,y,z].map(t=>f(f(root(t)*a)*128));result.push(f(a*128),headroom??0);
 if(!result.every(Number.isFinite))throw RangeError("HDR encoding overflow");
 return Object.freeze(result);
}
export function resolvedMaterialHDRDecode(payload){
 materialHDR(payload);
 const f=Math.fround,c=hdrLMS,a=f(payload[3]/128);
 let v=payload.slice(0,3).map(x=>f(x/128));
 if(a!==0){const reciprocal=f(1/a);if(!Number.isFinite(reciprocal))throw RangeError("HDR reciprocal overflow");v=v.map(x=>f(x*reciprocal));}
 const [x,y,z]=v.map(t=>f(t*f(t*t)));
 const r=f(f(f(x*c[8])-f(y*c[7]))+f(z*c[10])),g=f(f(f(y*c[9])-f(x*c[6]))-f(z*c[11])),b=f(f(z*hdrInvB)+f(f(x*c[12])-f(y*c[13])));
 if(![r,g,b,a].every(Number.isFinite))throw RangeError("HDR decoding overflow");
 return Object.freeze({linearRGBA:Object.freeze([r,g,b,a]),headroom:payload[4]>0?payload[4]:null});
}
// Resolved native style-key field projection. Input is the 49-byte
// descriptor in hexadecimal, excluding stride padding. The two observed
// payloadless Base cases are Regular (1) and Clear (3). Native padding is
// deliberately excluded from identity; no private table hash is inferred.
function materialStyleKeyValid(key){
 if(typeof key!=="string"||!/^[0-9a-f]{62}$/.test(key))return false;
 const at=i=>parseInt(key.slice(i*2,i*2+2),16);
 return [1,3].includes(at(0))&&at(1)===0&&at(2)<=2&&at(19)<=4&&at(20)<=2&&at(21)<=2&&at(30)<=1;
}
export function resolvedMaterialStyleKey(descriptor){
 if(typeof descriptor!=="string"||!/^[0-9a-fA-F]{98}$/.test(descriptor))throw RangeError("Invalid native style descriptor");
 const h=descriptor.toLowerCase();
 if(h.slice(2,24)!=="0".repeat(22)||h.slice(24,26)!=="c0")throw RangeError("Unsupported native Base payload");
 const key=h.slice(0,2)+h.slice(26,30)+h.slice(32,70)+h.slice(80,98);
 if(!materialStyleKeyValid(key))throw RangeError("Unsupported resolved style key fields");
 return key;
}
export function resolvedMaterialStyleCombine(lhs,rhs,subtract=false){
 if(typeof subtract!=="boolean"||!Array.isArray(lhs)||!Array.isArray(rhs)||lhs.length>4096||rhs.length>4096)throw RangeError("Invalid style mix");
 const map=entries=>{
  const m=new Map();
  for(const e of entries){
   if(!Array.isArray(e)||e.length!==2||!materialStyleKeyValid(e[0])||!Number.isFinite(e[1])||e[1]===0||m.has(e[0]))throw RangeError("Invalid resolved style entry");
   m.set(e[0],e[1]);
  }
  return m;
 };
 const a=map(lhs),b=map(rhs);
 for(const [key,value] of b){
  const v=subtract?(a.get(key)??0)-value:(a.get(key)??0)+value;
  if(!Number.isFinite(v))throw RangeError("Style coefficient overflow");
  if(v===0)a.delete(key);else a.set(key,v);
 }
 if(a.size>4096)throw RangeError("Style mix extent overflow");
 return Object.freeze(Array.from(a).sort((x,y)=>x[0]<y[0]?-1:x[0]>y[0]?1:0).map(e=>Object.freeze(e)));
}
// Explicit public SwiftUI color resolution. These coefficients describe
// the observed Display P3 to extended linear sRGB transform, not ColorSync
// output conversion or native automatic environment color selection.
const materialP3=Object.freeze([0x3f9cc986,0xbe6617c2,0,0xbd2c0831,0x3f855cfb,0,0xbca161e5,0xbda0f909,0x3f8c87fd].map(hdrWord));
export function resolvedMaterialLinearP3(rgb){
 if(!finiteVector(rgb,3)||!rgb.every(x=>Math.fround(x)===x))throw RangeError("Invalid linear P3 input");
 const f=Math.fround,m=materialP3;
 const out=[0,3,6].map(i=>{const rg=f(f(m[i]*rgb[0])+f(m[i+1]*rgb[1]));return i===6?f(rg+f(m[i+2]*rgb[2])):rg;});
 if(!out.every(Number.isFinite))throw RangeError("P3 conversion overflow");
 return Object.freeze(out);
}
const materialTransferConstants=Object.freeze([0x3d25aee6,0x3d9e8391,0x3f72a76f,0x3d55891a,0x4019999a].map(hdrWord));
export function resolvedMaterialColor(space,rgba,opacityFactors=[],headroom=null){
 const f=Math.fround;
 if(!["srgb","linear","p3"].includes(space)||!finiteVector(rgba,4)||!rgba.every(x=>f(x)===x)||!Array.isArray(opacityFactors)||opacityFactors.length>4096||!Array.from(opacityFactors).every(x=>Number.isFinite(x)&&f(x)===x)||!(headroom===null||Number.isFinite(headroom)&&f(headroom)===headroom))throw RangeError("Invalid resolved material color");
 // Target public Color resolution uses separate Float32 affine steps,
 // not division by 1.055 after adding 0.055. Use the recovered 25F80
 // positive-normal powf branch rather than the host power function.
 const [threshold,low,slope,bias,power]=materialTransferConstants;
 const transfer=x=>{const a=Math.abs(x),v=a<=threshold?f(a*low):nativePositiveNormalPowf(f(f(a*slope)+bias),power);return x<0||Object.is(x,-0)?-v:v;};
 let rgb=rgba.slice(0,3);if(space!=="linear")rgb=rgb.map(transfer);if(space==="p3")rgb=resolvedMaterialLinearP3(rgb);
 let a=rgba[3];for(const v of opacityFactors){a=f(a*v);if(!Number.isFinite(a))throw RangeError("Opacity overflow");}
 const linearRGBA=[...rgb,a];if(!linearRGBA.every(Number.isFinite))throw RangeError("Color resolution overflow");
 return Object.freeze({linearRGBA:Object.freeze(linearRGBA),headroom});
}
// The native UnitPoint animation lanes use a scale of 128, not raw
// unit coordinates. Caller supplies the point; no native event is inferred.
export function resolvedMaterialFocusEncode(point){
 if(!finiteVector(point,2))throw RangeError("Invalid resolved focus point");
 const out=point.map(x=>x*128);
 if(!out.every(Number.isFinite))throw RangeError("Focus coordinate overflow");
 return Object.freeze(out);
}
export function resolvedMaterialFocusDecode(payload){
 if(!finiteVector(payload,2))throw RangeError("Invalid resolved focus payload");
 return Object.freeze(payload.map(x=>x/128));
}
// Resolved material vector composition. Equality labels for tints are
// supplied by the caller; interchange order is not native slot order.
// Nonzero private focus generation and arbitrary tint allocation are open.
function materialVector(input){
 if(!input||!Number.isFinite(input.scalar)||f(input.scalar)!==input.scalar||!finiteVector(input.pair,2)||!Array.isArray(input.tints)||input.tints.length>4096)throw RangeError("Invalid resolved material vector");
 const styles=resolvedMaterialStyleCombine(input.styles,[]);
 const keys=new Set();
 const tints=Array.from(input.tints,e=>{
  if(!Array.isArray(e)||e.length!==2||!Number.isSafeInteger(e[0])||e[0]<0||keys.has(e[0]))throw RangeError("Invalid resolved tint entry");
  keys.add(e[0]);materialHDR(e[1]);
  return Object.freeze([e[0],Object.freeze([...e[1]])]);
 }).sort((a,b)=>a[0]-b[0]);
 return Object.freeze({scalar:input.scalar,pair:Object.freeze([...input.pair]),styles,tints:Object.freeze(tints)});
}
export function resolvedMaterialVectorFromResolved(scalar,focus,styles,tints){
 if(!Array.isArray(tints)||tints.length>4096)throw RangeError("Invalid resolved tint extent");
 return materialVector({scalar,pair:resolvedMaterialFocusEncode(focus),styles,tints:tints.map(([k,c])=>[k,resolvedMaterialHDREncode(c.linearRGBA,c.headroom)])});
}
export function resolvedMaterialVectorDecodeTints(input){
 const a=materialVector(input);
 return Object.freeze(a.tints.map(([k,v])=>Object.freeze([k,resolvedMaterialHDRDecode(v)])));
}
export function resolvedMaterialVectorToResolved(input){
 const a=materialVector(input);
 return Object.freeze({scalar:a.scalar,focus:resolvedMaterialFocusDecode(a.pair),styles:a.styles,tints:resolvedMaterialVectorDecodeTints(a)});
}
export function resolvedMaterialVectorCombine(lhs,rhs,subtract=false){
 if(typeof subtract!=="boolean")throw RangeError("Invalid material vector operation");
 const a=materialVector(lhs),b=materialVector(rhs),combine=(x,y)=>subtract?x-y:x+y,tints=new Map(a.tints);
 for(const [k,v] of b.tints)tints.set(k,resolvedMaterialHDRCombine(tints.get(k)??[0,0,0,0,0],v,subtract));
 return materialVector({scalar:f(combine(a.scalar,b.scalar)),pair:a.pair.map((x,i)=>combine(x,b.pair[i])),styles:resolvedMaterialStyleCombine(a.styles,b.styles,subtract),tints:[...tints].sort((x,y)=>x[0]-y[0])});
}
export function resolvedMaterialVectorScale(input,factor){
 const a=materialVector(input);
 if(!Number.isFinite(factor)||factor===0||!Number.isFinite(f(factor)))throw RangeError("Unqualified material vector scale");
 return materialVector({scalar:f(a.scalar*f(factor)),pair:a.pair.map(x=>x*factor),styles:a.styles.map(([k,v])=>[k,v*factor]),tints:a.tints.map(([k,v])=>[k,resolvedMaterialHDRScale(v,factor)])});
}
export function resolvedMaterialVectorNorm(input,styleOrder,tintOrder){
 const a=materialVector(input);
 function ordered(entries,order){
  if(!Array.isArray(order)||entries.length!==order.length)throw RangeError("Invalid material slot order");
  const m=new Map(entries);
  return order.map(k=>{if(!m.has(k))throw RangeError("Invalid material slot order");const v=m.get(k);m.delete(k);return v;});
 }
 return resolvedMaterialNorm(a.scalar,a.pair,ordered(a.styles,styleOrder),resolvedMaterialHDRNorm(ordered(a.tints,tintOrder)));
}
// Native delay/speed/logical wrapper clock. The caller supplies the
// explicit wrapper stack in construction order (inner to outer).
// Logical completion is resolved AFTER child execution; the outermost
// explicit logical wrapper overrides any inner or child completion.
export function resolvedAnimationClock(wrappers,elapsed,logicalComplete=false){
 if(!Array.isArray(wrappers)||wrappers.length<1||wrappers.length>64||!Number.isFinite(elapsed)||typeof logicalComplete!=="boolean")throw RangeError("Invalid animation wrapper clock");
 let time=elapsed,logicalOverride=null;
 for(let i=wrappers.length-1;i>=0;i--){
  const w=wrappers[i];
  if(!w||!Number.isFinite(w.value))throw RangeError("Invalid animation wrapper");
  if(w.kind==="delay")time=Math.max(0,time-w.value);
  else if(w.kind==="speed")time*=w.value;
  else if(w.kind==="logical"){if(logicalOverride===null)logicalOverride=logicalComplete||time>=w.value;}
  else throw RangeError("Unsupported animation wrapper");
  if(!Number.isFinite(time))throw RangeError("Animation clock overflow");
 }
 return Object.freeze({time,logicalComplete,logicalOverride,delegatesVelocity:false,delegatesMerge:false});
}
export function resolvedAnimationClockComplete(clock,childLogicalComplete){
 if(!clock||typeof childLogicalComplete!=="boolean"||(clock.logicalOverride!==null&&typeof clock.logicalOverride!=="boolean"))throw RangeError("Invalid child logical completion");
 return clock.logicalOverride??childLogicalComplete;
}
// Native repetition advances by observed child nil, not by modulo of a
// nominal duration. The caller resets its child context when requested.
export function resolvedRepeatZero(){
 return Object.freeze({start:0,lastTime:0,cycle:0,logicalComplete:false,finished:false});
}
function validateRepeat(state,elapsed){
 if(!state||![state.start,state.lastTime,elapsed].every(Number.isFinite)||state.start<0||state.lastTime<state.start||elapsed<state.lastTime||elapsed>1e6||!Number.isSafeInteger(state.cycle)||state.cycle<0||typeof state.logicalComplete!=="boolean"||state.finished!==false)throw RangeError("Invalid or completed repeat state");
}
export function resolvedRepeatClock(state,elapsed){
 validateRepeat(state,elapsed);
 return Object.freeze({time:elapsed-state.start,logicalComplete:state.logicalComplete,logicalOverride:null,delegatesVelocity:false,delegatesMerge:false});
}
export function resolvedRepeatAdvance(kind,state,count,autoreverses,target,elapsed,childPosition,childLogicalComplete){
 validateRepeat(state,elapsed);
 const n=vectorWidth(kind),q=springRound(kind);
 if(!n||!(count===null||(Number.isSafeInteger(count)&&count>=0))||typeof autoreverses!=="boolean"||typeof childLogicalComplete!=="boolean"||!finiteVector(target,n)||!target.every(x=>q(x)===x)||!(childPosition===null||(finiteVector(childPosition,n)&&childPosition.every(x=>q(x)===x))))throw RangeError("Invalid repeat sample");
 const reversed=autoreverses&&state.cycle%2===1;
 let cycle=state.cycle,start=state.start,finished=false,resetChild=false,position;
 if(childPosition===null){
  if(cycle===Number.MAX_SAFE_INTEGER)throw RangeError("Repeat cycle overflow");
  cycle++;start=elapsed;finished=count!==null&&cycle>=Math.max(1,count);resetChild=!finished;
  position=finished?null:reversed?Array(n).fill(0):target.slice();
 }else position=reversed?target.map((x,i)=>q(x-childPosition[i])):childPosition.slice();
 if(position!==null&&!position.every(Number.isFinite))throw RangeError("Repeat position overflow");
 return Object.freeze({state:Object.freeze({start,lastTime:elapsed,cycle,logicalComplete:childLogicalComplete,finished}),position:position===null?null:Object.freeze(position),resetChild,velocity:null});
}
// Explicit native context shared repeat state. Nested repeats read the same
// entry snapshot and write on unwind. Leaf state reset is separate from
// shared repeat start/cycle and the logical completion flag.
export function resolvedAnimationStackZero(){
 return Object.freeze({start:0,lastTime:0,cycle:0,logicalComplete:false,finished:false});
}
function animationStackPlan(wrappers,state,elapsed){
 if(!Array.isArray(wrappers)||wrappers.length<1||wrappers.length>64||!state||state.finished!==false||
    ![state.start,state.lastTime,elapsed].every(Number.isFinite)||state.lastTime<0||elapsed<state.lastTime||elapsed>1e6||
    !Number.isSafeInteger(state.cycle)||state.cycle<0||typeof state.logicalComplete!=="boolean")throw RangeError("Invalid or completed animation stack");
 const times=new Array(wrappers.length);let time=elapsed;
 for(let i=wrappers.length-1;i>=0;i--){
  const w=wrappers[i];times[i]=time;
  if(w?.kind==="repeat"){
   if(!(w.count===null||(Number.isSafeInteger(w.count)&&w.count>=0))||typeof w.autoreverses!=="boolean")throw RangeError("Invalid repeat wrapper");
   time-=state.start;
  }else if(w&&Number.isFinite(w.value)){
   if(w.kind==="delay")time=Math.max(0,time-w.value);
   else if(w.kind==="speed")time*=w.value;
   else if(w.kind!=="logical")throw RangeError("Invalid animation stack wrapper");
  }else throw RangeError("Invalid animation stack wrapper");
  if(!Number.isFinite(time))throw RangeError("Animation stack clock overflow");
 }
 return {time,times};
}
export function resolvedAnimationStackClock(wrappers,state,elapsed){
 const {time,times}=animationStackPlan(wrappers,state,elapsed);let logicalOverride=null;
 for(let i=wrappers.length-1;i>=0;i--)if(wrappers[i].kind==="logical"){
  logicalOverride=state.logicalComplete||times[i]>=wrappers[i].value;break;
 }
 return Object.freeze({time,logicalComplete:state.logicalComplete,logicalOverride,delegatesVelocity:false,delegatesMerge:false});
}
export function resolvedAnimationStackAdvance(kind,wrappers,state,target,elapsed,childPosition,childLogicalComplete){
 const {times}=animationStackPlan(wrappers,state,elapsed),n=vectorWidth(kind),round=springRound(kind);
 const valid=v=>finiteVector(v,n)&&v.every(x=>round(x)===x);
 if(!n||!valid(target)||!(childPosition===null||valid(childPosition))||typeof childLogicalComplete!=="boolean")throw RangeError("Invalid animation stack child");
 let start=state.start,cycle=state.cycle,logical=childLogicalComplete,position=childPosition===null?null:childPosition.slice(),reset=false;
 for(let i=0;i<wrappers.length;i++){
  const w=wrappers[i];
  if(w.kind==="logical")logical=state.logicalComplete||times[i]>=w.value;
  else if(w.kind==="repeat"){
   const reversed=w.autoreverses&&state.cycle%2===1;
   if(position!==null){
    if(reversed)position=target.map((v,j)=>round(v-position[j]));
   }else{
    if(state.cycle===Number.MAX_SAFE_INTEGER)throw RangeError("Animation stack cycle overflow");
    cycle=state.cycle+1;start=times[i];reset=true;
    if(w.count===null||cycle<Math.max(1,w.count))position=reversed?Array(n).fill(0):target.slice();
   }
  }
  if(position!==null&&!valid(position))throw RangeError("Animation stack position overflow");
 }
 const finished=position===null;
 return Object.freeze({state:Object.freeze({start,lastTime:elapsed,cycle,logicalComplete:logical,finished}),position:finished?null:Object.freeze(position),resetChild:reset&&!finished,velocity:null});
}
// Transaction path is supplied in traversal order. A value-driven implicit
// assignment respects disablesAnimations; explicit assignments do not.
export function resolvedAnimationTransaction(state,operation){
 if(!state||typeof state.disablesAnimations!=="boolean"||!(state.animation===null||typeof state.animation==="string")||!operation)throw RangeError("Invalid animation transaction");
 let {animation,disablesAnimations}=state;
 if(operation.kind==="implicit"){
  if(typeof operation.changed!=="boolean"||!(operation.animation===null||typeof operation.animation==="string"))throw RangeError("Invalid implicit animation assignment");
  if(operation.changed&&!disablesAnimations)animation=operation.animation;
 }else if(operation.kind==="explicit"){
  if(!(operation.animation===null||typeof operation.animation==="string"))throw RangeError("Invalid explicit animation assignment");
  animation=operation.animation;
 }else if(operation.kind==="disable"){
  if(typeof operation.value!=="boolean")throw RangeError("Invalid disable flag");
  disablesAnimations=operation.value;
 }else throw RangeError("Unsupported transaction operation");
 return Object.freeze({animation,disablesAnimations});
}
// The traversal marker is supplied by the host observation; this is a
// deterministic reducer of actual visits, not a frame scheduler. Value
// history advances even when the implicit animation is disabled.
export function resolvedAnimationTraversal(previous,root,eventID,operations){
 if(!Array.isArray(previous)||!previous.every(x=>typeof x==="string")||!root||
    typeof root.disablesAnimations!=="boolean"||!(root.animation===null||typeof root.animation==="string")||
    !Number.isSafeInteger(eventID)||eventID<0||!Array.isArray(operations)||!operations.length||operations.length>256||
    (previous.length&&previous.length!==operations.filter(o=>o?.kind==="implicit").length))throw RangeError("Invalid animation traversal");
 let state=Object.freeze({animation:root.animation,disablesAnimations:root.disablesAnimations});const values=[],checkpoints=[];
 for(const op of operations){
  if(op?.kind==="checkpoint"){checkpoints.push(state);continue;}
  if(op?.kind==="implicit"){
   if(typeof op.value!=="string")throw RangeError("Invalid animation traversal value");
   const changed=previous.length!==0&&previous[values.length]!==op.value;values.push(op.value);
   state=resolvedAnimationTransaction(state,{kind:"implicit",animation:op.animation,changed});
  }else state=resolvedAnimationTransaction(state,op);
 }
 return Object.freeze({eventID,values:Object.freeze(values),checkpoints:Object.freeze(checkpoints)});
}
// Bounded marked owned-model write/drain protocol. This is not an
// implicit scheduler: actual drain and event identity are explicit inputs.
export function resolvedAnimationSchedule(pending,action){
 const valid=x=>x&&Number.isSafeInteger(x.eventID)&&x.eventID>0&&typeof x.payload==="string"&&
   Array.isArray(x.values)&&x.values.length<=256&&x.values.every(v=>typeof v==="string")&&
   x.root&&typeof x.root.disablesAnimations==="boolean"&&(x.root.animation===null||typeof x.root.animation==="string");
 const copy=x=>Object.freeze({eventID:x.eventID,payload:x.payload,values:Object.freeze(x.values.slice()),root:Object.freeze({animation:x.root.animation,disablesAnimations:x.root.disablesAnimations})});
 if(pending!==null&&!valid(pending))throw RangeError("Invalid scheduled input");
 let next=pending===null?null:copy(pending);const visits=[];
 if(action?.kind==="write"){
  const x=action.input;if(!valid(x))throw RangeError("Invalid scheduled input");
  if(next){
   if(next.values.length!==x.values.length||next.eventID===x.eventID&&(next.root.animation!==x.root.animation||next.root.disablesAnimations!==x.root.disablesAnimations))throw RangeError("Inconsistent marked transaction input");
   if(next.eventID!==x.eventID)visits.push(next);
  }
  next=copy(x);
 }else if(action?.kind==="drain"){
  if(next){visits.push(next,copy({...next,eventID:0,root:{animation:null,disablesAnimations:false}}));next=null;}
 }else throw RangeError("Invalid scheduling action");
 return Object.freeze({pending:next,visits:Object.freeze(visits)});
}
// Resolved native cubic UnitCurve. The retained public probe qualifies
// the numerical root reconstruction, not the inaccessible helper body.
// Native output is rounded to an exact binary grid, independent of pixels.
const curveQuantum=2**-20;
const curveCoefficients=(p,q)=>{const c=3*p,b=3*(q-p)-c;return [1-c-b,b,c];};
const curveSample=([a,b,c],t)=>((a*t+b)*t+c)*t;
const curveDerivative=([a,b,c],t)=>(3*a*t+2*b)*t+c;
function curveRoot(c,x){
 let t=x;
 for(let i=0;i<8;i++){
  const e=curveSample(c,t)-x;
  if(Math.abs(e)<curveQuantum)return t;
  const d=curveDerivative(c,t);
  if(Math.abs(d)<1e-6)break;
  t-=e/d;
 }
 let lo=0,hi=1;t=x;
 for(let i=0;i<128;i++){
  const v=curveSample(c,t);
  if(Math.abs(v-x)<curveQuantum)return t;
  if(x>v)lo=t;else hi=t;
  const z=(hi-lo)*.5+lo;
  if(z===t)return t;t=z;
 }
 throw RangeError("Unresolved cubic curve root");
}
function curveQuantize(v){
 const a=Math.abs(v/curveQuantum),n=Math.floor(a);
 return (v<0||Object.is(v,-0)?-1:1)*(n+Number(a-n>=.5))*curveQuantum;
}
export function resolvedCubicCurve(controls,progress){
 if(!finiteVector(controls,4)||!Number.isFinite(progress)||controls[0]<0||controls[0]>1||controls[2]<0||controls[2]>1||Math.abs(controls[1])>4||Math.abs(controls[3])>4)throw RangeError("Invalid resolved cubic curve");
 const x=Math.max(0,Math.min(1,progress));
 const a=curveCoefficients(controls[0],controls[2]),b=curveCoefficients(controls[1],controls[3]);
 const t=curveRoot(a,x),dx=curveDerivative(a,t),dy=curveDerivative(b,t);
 const value=curveQuantize(curveSample(b,t)),slope=dx===0?(dy===0?1:null):curveQuantize(dy/dx);
 if(!Number.isFinite(value))throw RangeError("Nonfinite resolved cubic value");
 return Object.freeze({value,velocity:Number.isFinite(slope)?slope:null});
}
// Animation.timingCurve returns no animation velocity; the UnitCurve
// derivative above is a distinct quantity. The endpoint is inclusive.
export function resolvedCubicAnimation(kind,controls,duration,target,elapsed){
 const n=vectorWidth(kind),q=springRound(kind);
 if(!n||!finiteVector(target,n)||!target.every(x=>Number.isFinite(q(x))&&q(x)===x)||!Number.isFinite(duration)||duration<0||!Number.isFinite(elapsed))throw RangeError("Invalid resolved cubic animation");
 const curve=resolvedCubicCurve(controls,duration===0||elapsed<=0?0:elapsed>=duration?1:elapsed/duration);
 if(duration===0||elapsed>duration)return Object.freeze({position:null,velocity:null,logicalComplete:false,finished:true});
 const position=target.map(x=>q(x*q(curve.value)));
 if(!position.every(Number.isFinite))throw RangeError("Nonfinite resolved cubic animation");
 return Object.freeze({position:Object.freeze(position),velocity:null,logicalComplete:false,finished:false});
}
// Circular UnitCurve paths use square roots without cubic quantization.
// Native singular derivatives are retained in evidence and exposed as null.
function circularValue(kind,x){
 if(kind==="in"){const r=Math.sqrt(1-x*x);return [1-r,Math.abs(x/r)];}
 if(kind==="out"){const d=x-1;return [Math.sqrt(1-d*d),Math.abs(d/Math.sqrt(-(x-2)*x))];}
 if(kind==="inOut"){
  if(x<.5)return [(1-Math.sqrt(1-x*(4*x)))*.5,Math.abs((x+x)/Math.sqrt(1+x*(-4*x)))];
  return [(Math.sqrt(x*(8-4*x)-3)+1)*.5,Math.abs((x+x-2)/Math.sqrt(x*(-4*x+8)-3))];
 }
 throw RangeError("Invalid resolved circular curve kind");
}
export function resolvedCircularCurve(kind,progress){
 if(!Number.isFinite(progress)||progress<0||progress>1)throw RangeError("Invalid circular progress");
 const [value,v]=circularValue(kind,progress);
 return Object.freeze({value,velocity:Number.isFinite(v)?v:null});
}
export function resolvedCircularAnimation(kind,curve,duration,target,elapsed){
 const n=vectorWidth(kind),q=springRound(kind);
 if(!n||!finiteVector(target,n)||!target.every(x=>Number.isFinite(q(x))&&q(x)===x)||!Number.isFinite(duration)||duration<0||!Number.isFinite(elapsed))throw RangeError("Invalid circular animation");
 const [factor,slope]=circularValue(curve,duration===0||elapsed<=0?0:elapsed>=duration?1:elapsed/duration);
 if(duration===0||elapsed>duration)return Object.freeze({position:null,velocity:null,logicalComplete:false,finished:true,velocitySingular:false});
 const position=target.map(x=>q(x*q(factor)));
 // The specialized scalar divides by duration; generic vectors scale
 // by its reciprocal and then by the curve derivative.
 const velocity=Number.isFinite(slope)?target.map(x=>q((kind==="scalar64"?x/duration:q(x*q(1/duration)))*q(slope))):null;
 if(!position.every(Number.isFinite)||velocity?.some(x=>!Number.isFinite(x)))throw RangeError("Circular animation overflow");
 return Object.freeze({position:Object.freeze(position),velocity:velocity===null?null:Object.freeze(velocity),logicalComplete:false,finished:false,velocitySingular:velocity===null});
}
// Resolved analytic interpolating spring, not the fixed-tick FluidSpring.
// Native constructor stores damping; its evaluator clamps the damping ratio.
// Finite domain and bounded terminal search prevent unbounded work.
function interpolatingCoefficients(params){
 const {mass,stiffness,damping,initialVelocity:iv}=params??{};
 if(![mass,stiffness,damping,iv].every(Number.isFinite)||mass<.125||mass>4||stiffness<1||stiffness>500||damping<0||Math.abs(iv)>6)throw RangeError("Invalid resolved interpolating spring parameters");
 const w=Math.sqrt(stiffness/mass),z=Math.min(damping/(2*Math.sqrt(mass*stiffness)),1),a=z*w;
 let end=Infinity,b=0;
 if(z<1){
  b=w*Math.sqrt(1-z*z);
  if(z>0)end=Math.log((1+Math.abs((a-iv)/b))/.001)/a;
 }else{
  const residual=t=>Math.abs(Math.exp(-w*t)*(1+(w-iv)*t));
  let start=iv>w?1/w+1/(iv-w):0;
  if(residual(start)<=.001)start=0;
  end=0;
  for(let i=0;end<start||residual(end)>.001;i++){
   if(i>=10000)throw RangeError("Unresolved critical settling search");
   end+=.1;
  }
 }
 if(z!==0&&!Number.isFinite(end))throw RangeError("Nonfinite interpolating settling time");
 return {w,z,a,b,end,iv,logical:2*Math.PI/Math.sqrt(stiffness)};
}
export function resolvedInterpolatingSpring(kind,params,target,elapsed,logicalComplete=false){
 const n=vectorWidth(kind),q=springRound(kind);
 if(!n||!finiteVector(target,n)||!target.every(x=>Number.isFinite(q(x))&&q(x)===x)||!Number.isFinite(elapsed)||elapsed<0||elapsed>1e6||typeof logicalComplete!=="boolean")throw RangeError("Invalid interpolating spring sample");
 const {w,z,a,b,end,iv,logical}=interpolatingCoefficients(params);
 // The recovered underdamped log boundary has observed one-ULP native
 // residuals; do not silently decide inside this conservative guard.
 if(z>0&&z<1&&Math.abs(elapsed-end)<=16*Number.EPSILON*Math.max(1,Math.abs(end)))throw RangeError("Unqualified interpolating settling boundary");
 const finished=elapsed>=end;
 const factor=z<1?1-Math.exp(-a*elapsed)*(Math.cos(b*elapsed)+(a-iv)/b*Math.sin(b*elapsed)):1-Math.exp(-w*elapsed)*(1+(w-iv)*elapsed);
 const position=finished?null:target.map(x=>q(x*q(factor)));
 if(position?.some(x=>!Number.isFinite(x)))throw RangeError("Interpolating spring overflow");
 return Object.freeze({position:position===null?null:Object.freeze(position),velocity:null,logicalComplete:logicalComplete||(!finished&&elapsed>=logical),finished,settlingTime:Number.isFinite(end)?end:null});
}
const freezeSpring=s=>Object.freeze({...s,position:Object.freeze(s.position),velocity:Object.freeze(s.velocity),acceleration:Object.freeze(s.acceleration)});
export function resolvedSpringZero(kind){
 const n=vectorWidth(kind);if(!n)throw RangeError("Unsupported resolved spring vector");
 return freezeSpring({kind,position:Array(n).fill(0),velocity:Array(n).fill(0),acceleration:Array(n).fill(0),time:0,start:0,blendDelta:0,logicalComplete:false,finished:false});
}
// A previous non-fluid animation is sampled by its own evaluator. Its
// resolved position and logical-completion flag are inputs, not inferred.
export function resolvedSpringFromSample(kind,position,elapsed,logicalComplete){
 const s=resolvedSpringZero(kind);
 if(!finiteVector(position,vectorWidth(kind)))throw RangeError("Invalid previous animation sample");
 const next={...s,position:position.slice(),time:elapsed,start:elapsed,logicalComplete};
 springInputs(next,{response:0,dampingFraction:0,blendDuration:0},position,elapsed);
 return freezeSpring(next);
}
function springNorm(kind,x){
 const q=springRound(kind);
 return kind==="pair64"?(x[0]*x[0]+x[1]*x[1])+(x[2]*x[2]+x[3]*x[3]):q(x[0]*x[0]);
}
function springInputs(s,params,target,elapsed){
 const n=vectorWidth(s?.kind),q=springRound(s?.kind);
 if(!n||!params||![params.response,params.dampingFraction,params.blendDuration,s.time,s.start,s.blendDelta,elapsed].every(Number.isFinite)||
    params.response<0||params.dampingFraction<0||params.blendDuration<0||elapsed<0||elapsed>1e6||s.start<0||s.start>elapsed||
    s.time<0||s.time>1e6+dt||elapsed<s.time-dt-1e-9||typeof s.logicalComplete!=="boolean"||typeof s.finished!=="boolean"||
    ![s.position,s.velocity,s.acceleration,target].every(xs=>finiteVector(xs,n)&&xs.every(x=>Number.isFinite(q(x))&&q(x)===x&&Math.abs(x)<=1e100)))throw RangeError("Invalid resolved spring state");
 return n;
}
// One clock step per native tick, with explicit narrowing for the Float32 lane.
function integrateSpring(kind,position,velocity,acceleration,time,target,elapsed,k,c){
 const q=springRound(kind),h=q(dt),hh=q(halfDt),K=q(k),C=q(c);
 if(elapsed-time>1)time=elapsed-1/60;
 while(time<elapsed){
  for(let i=0;i<target.length;i++){
   const mid=q(velocity[i]+q(acceleration[i]*hh));
   position[i]=q(position[i]+q(mid*h));
   acceleration[i]=q(q(mid*C)+q(q(target[i]-position[i])*K));
   velocity[i]=q(mid+q(acceleration[i]*hh));
  }
  time+=dt;
 }
 if(![position,velocity,acceleration].every(xs=>xs.every(Number.isFinite)))throw RangeError("Resolved native spring overflow");
 return time;
}
export function resolvedSpringAdvance(state,params,target,elapsed){
 springInputs(state,params,target,elapsed);
 const {kind,start,blendDelta}=state,q=springRound(kind);
 const {response,stiffness:k,damping:c}=resolvedSpringCoefficients(params.response,params.dampingFraction,params.blendDuration,blendDelta,start,elapsed);
 const position=state.position.slice(),velocity=state.velocity.slice(),acceleration=state.acceleration.slice();
 const time=integrateSpring(kind,position,velocity,acceleration,state.time,target,elapsed,k,c);
 const residual=target.map((x,i)=>q(x-position[i])),tolerance=target.map(x=>q(x*q(.01)));
 const vn=springNorm(kind,velocity),an=springNorm(kind,acceleration),rn=springNorm(kind,residual),tn=springNorm(kind,tolerance);
 if(![vn,an,rn,tn].every(Number.isFinite))throw RangeError("Resolved native spring norm overflow");
 const finished=Math.max(vn,an)<=.0036&&(tn<=0||rn<=tn);
 return freezeSpring({kind,position,velocity,acceleration,time,start,blendDelta,logicalComplete:state.logicalComplete||elapsed-start>=response,finished});
}
export function resolvedSpringRetarget(state,previousParams,previousTarget,nextParams,elapsed){
 if(!nextParams)throw RangeError("Expected resolved spring parameters");
 const sampled=resolvedSpringAdvance(state,previousParams,previousTarget,elapsed);
 // The native merge takes the previous animation's sampled position (or
 // its target on nil), but retains pre-merge velocity and acceleration.
 const next={...state,position:(sampled.finished?previousTarget:sampled.position).slice(),velocity:state.velocity.slice(),acceleration:state.acceleration.slice(),time:elapsed,start:elapsed,blendDelta:previousParams.response-nextParams.response,logicalComplete:sampled.logicalComplete,finished:false};
 springInputs(next,nextParams,previousTarget,elapsed);
 return freezeSpring(next);
}
// Explicit mixed spring over resolved material vectors, not automatic
// private key allocation, clock/event selection or early finish.
const mixedZero=()=>materialVector({scalar:0,pair:[0,0],styles:[],tints:[]});
function mixedVector(v){
 const a=materialVector(v);
 if(a.styles.length>64||a.tints.length>64||a.pair.some(x=>Math.abs(x)>1e100)||a.styles.some(e=>Math.abs(e[1])>1e100))throw RangeError("Invalid mixed spring vector extent");
 return a;
}
function mixedOrder(o){
 if(!o||!Array.isArray(o.styles)||!Array.isArray(o.tints)||o.styles.length>64||o.tints.length>64||new Set(o.styles).size!==o.styles.length||new Set(o.tints).size!==o.tints.length)throw RangeError("Invalid mixed spring key order");
 // Use the existing semantic key guard; the supplied keys are not allocated here.
 resolvedMaterialStyleCombine(Array.from(o.styles,k=>[k,1]),[]);
 if(!Array.from(o.tints).every(k=>Number.isSafeInteger(k)&&k>=0))throw RangeError("Invalid mixed spring tint order");
 return {styles:[...o.styles],tints:[...o.tints]};
}
function mixedOrders(o){
 if(!o)throw RangeError("Expected mixed spring norm orders");
 return {velocity:mixedOrder(o.velocity),acceleration:mixedOrder(o.acceleration),tolerance:mixedOrder(o.tolerance),residual:mixedOrder(o.residual)};
}
function mixedNorm(v,o){
 return resolvedMaterialVectorNorm(v,o.styles.filter(k=>v.styles.some(e=>e[0]===k)),o.tints.filter(k=>v.tints.some(e=>e[0]===k))).total;
}
export function resolvedMaterialSpringZero(){
 return Object.freeze({position:mixedZero(),velocity:mixedZero(),acceleration:mixedZero(),time:0,start:0,blendDelta:0,logicalComplete:false,finished:false});
}
export function resolvedMaterialSpringFromSample(position,elapsed,logicalComplete){
 if(!Number.isFinite(elapsed)||elapsed<0||elapsed>1e6||typeof logicalComplete!=="boolean")throw RangeError("Invalid mixed spring handoff");
 return Object.freeze({...resolvedMaterialSpringZero(),position:mixedVector(position),time:elapsed,start:elapsed,logicalComplete});
}
function mixedInputs(s,p,target,elapsed){
 if(!s||!p||![p.response,p.dampingFraction,p.blendDuration,s.time,s.start,s.blendDelta,elapsed].every(Number.isFinite)||p.response<0||p.dampingFraction<=0||p.blendDuration<0||elapsed<0||elapsed>1e6||s.start<0||s.start>elapsed||s.time<0||s.time>1e6+dt||elapsed<s.time-dt-1e-9||typeof s.logicalComplete!=="boolean"||typeof s.finished!=="boolean")throw RangeError("Invalid mixed spring operands");
 return {state:{...s,position:mixedVector(s.position),velocity:mixedVector(s.velocity),acceleration:mixedVector(s.acceleration)},target:mixedVector(target)};
}
export function resolvedMaterialSpringAdvance(input,params,target,elapsed,orders){
 const a=mixedInputs(input,params,target,elapsed),s=a.state,x=a.target,o=mixedOrders(orders);
 const {response,stiffness:k,damping:c}=resolvedSpringCoefficients(params.response,params.dampingFraction,params.blendDuration,s.blendDelta,s.start,elapsed);
 const add=resolvedMaterialVectorCombine,mul=resolvedMaterialVectorScale;
 if(elapsed-s.time>1)s.time=elapsed-1/60;
 while(s.time<elapsed){
  const mid=add(mul(s.acceleration,halfDt),s.velocity);
  s.position=mixedVector(add(s.position,mul(mid,dt)));
  const damping=mul(mid,c),force=mul(add(x,s.position,true),k);
  s.acceleration=mixedVector(add(damping,force));
  s.velocity=mixedVector(add(mul(s.acceleration,halfDt),mid));
  s.time+=dt;
 }
 const residual=add(x,s.position,true),vn=mixedNorm(s.velocity,o.velocity),an=mixedNorm(s.acceleration,o.acceleration);
 s.finished=false;
 if(Math.max(vn,an)<=.0036){const tn=mixedNorm(mul(x,.01),o.tolerance);s.finished=tn<=0||mixedNorm(residual,o.residual)<=tn;}
 s.logicalComplete=s.logicalComplete||elapsed-s.start>=response;
 return Object.freeze(s);
}
export function resolvedMaterialSpringRetarget(input,previous,previousTarget,next,elapsed,previousOrders){
 if(!next)throw RangeError("Expected mixed spring parameters");
 const sampled=resolvedMaterialSpringAdvance(input,previous,previousTarget,elapsed,previousOrders);
 const state={...input,position:sampled.finished?mixedVector(previousTarget):sampled.position,time:elapsed,start:elapsed,blendDelta:previous.response-next.response,logicalComplete:sampled.logicalComplete,finished:false};
 return Object.freeze(mixedInputs(state,next,previousTarget,elapsed).state);
}
const valid=x=>typeof x==="number"&&Number.isFinite(x);
const unit=x=>valid(x)&&x>=0&&x<=1;
const word=x=>valid(x)&&x>=0&&Number.isFinite(f(x));
const schemes=["light","dark"];
const weights=[f(.2126),f(.7152),f(.0722)];
const bits=new DataView(new ArrayBuffer(8));
// Exact binary64 fused positive product-plus-sum. Used once per resolved
// compute callback, never per source pixel or final optical sample.
function mantissa(x){
 bits.setFloat64(0,x,false);const w=bits.getBigUint64(0,false),e=Number((w>>52n)&2047n);
 return [(w&0xfffffffffffffn)|(e?0x10000000000000n:0n),e?e-1075:-1074];
}
function fmaPositive(a,b,c){
 if(a===0||b===0)return a*b+c;
 if(c===0)return a*b;
 const [am,ae]=mantissa(a),[bm,be]=mantissa(b),[cm,ce]=mantissa(c),pe=ae+be,e=Math.min(pe,ce);
 return Number((am*bm<<BigInt(pe-e))+(cm<<BigInt(ce-e)))*2**e;
}
export function nativeBackdropLuma(input){
 if(!input||typeof input!=="object")throw RangeError("Expected native backdrop callback operands");
 if(input.kind==="bgra8"){
  const v=input.bgra;if(!Array.isArray(v)||v.length!==4||!Array.from(v).every(x=>Number.isInteger(x)&&x>=0&&x<=255))throw RangeError("Expected four BGRA bytes");
  const [b,g,r,a]=v;if(a===0)return -1;
  return Math.min(1,f(f(b*weights[2]+f(g*weights[1]+f(r*weights[0])))/a));
 }
 if(input.kind==="rgba-sums"){
  const v=input.rgba,scale=input.scale;
  if(!Array.isArray(v)||v.length!==4||!Array.from(v).every(word)||!word(scale))throw RangeError("Expected finite nonnegative native f32 sums and scale");
  const [r,g,b,a]=v.map(f);if(a===0)return -1;
  const out=f(((fmaPositive(g,.7152,r*.2126)+b*.0722)*f(scale))/a);
  if(!Number.isFinite(out))throw RangeError("Native backdrop sum overflow");return out;
 }
 if(input.kind==="luma-alpha-tiles"){
  const {tiles,scale}=input;
  if(!Array.isArray(tiles)||tiles.length%8!==0||tiles.length>65536||!word(scale))throw RangeError("Expected complete groups of eight native tile pairs");
  const sums=Array.from({length:8},()=>[0,0]);
  for(let i=0;i<tiles.length;i++){
   const p=tiles[i];if(!Array.isArray(p)||p.length!==2||!Array.from(p).every(word))throw RangeError("Expected finite nonnegative native f32 tile pair");
   const v=sums[i%8];v[0]=f(v[0]+f(p[0]));v[1]=f(v[1]+f(p[1]));
  }
  const reduce=j=>f(f(f(sums[0][j]+sums[5][j])+f(sums[1][j]+sums[4][j]))+f(f(sums[3][j]+sums[7][j])+f(sums[2][j]+sums[6][j])));
  const a=reduce(1),l=reduce(0);if(!Number.isFinite(a)||!Number.isFinite(l))throw RangeError("Native backdrop tile overflow");
  if(a===0)return -1;
  const out=f(f(f(scale)*l)/a);if(!Number.isFinite(out))throw RangeError("Native backdrop tile overflow");return out;
 }
 throw RangeError("Unknown native backdrop callback");
}
// Exact range comparison on the observed default HysteresisRange object.
// The context selects the range; the inout scheme can differ from context.
export function nativeBackdropScheme(context,current,luminance){
 if(!schemes.includes(context)||!schemes.includes(current)||!unit(luminance))throw RangeError("Expected explicit appearance and unit luminance");
 const q=f(luminance),[lo,hi]=context==="light"?[f(.2),f(.5)]:[f(.6),f(.9)];
 return q<lo?"dark":q>hi?"light":current;
}
// Default FluidSpring's fixed-step drift-kick-drift recurrence. Exposes the
// integrated state before SwiftUI's separate vector-norm/early-finish policy.
// The caller owns animation time, initialization and interrupted retargets.
export function nativeBackdropSpring(state,target,elapsed){
 if(!state||![state.position,state.velocity,state.acceleration,state.time,target,elapsed].every(valid)||state.time<0||elapsed<0||Math.abs(state.position)>1e6||Math.abs(target)>1e6||Math.abs(state.velocity)>1e8||Math.abs(state.acceleration)>1e10||elapsed>1e6||state.time>1e6+dt)throw RangeError("Invalid default backdrop spring operands");
 let {position,velocity,acceleration,time}=state;
 if(elapsed<time-dt-1e-9)throw RangeError("Nonmonotone backdrop spring clock");
 const p=[position],v=[velocity],a=[acceleration];
 time=integrateSpring("scalar64",p,v,a,time,[target],elapsed,stiffness,damping);
 return Object.freeze({position:p[0],velocity:v[0],acceleration:a[0],time});
}
// Bounded continuous extension of the previously qualified settled branch
// equations. The light 1 -> .5625 trace validates the moving face; this is
// not a general policy for branch switching or animation completion.
export function nativeBackdropFace(luminance,materialScheme){
 if(!unit(luminance)||!schemes.includes(materialScheme))throw RangeError("Expected unit resolved luminance and face branch");
 const q=f(luminance),light=materialScheme==="light",clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const black=clamp(f(q-f(light?.2:.1)),f(.1),f(.8));
 // Pass 24: wider light-white add matches direct descriptor observations.
 const white=clamp(f(q+(light?.4:.5)),f(.5),f(light?.97:.9));
 const alpha=f(clamp(light?.75-.5*q:.25+q*5/14,.25,light?.6:.5)),rgb=light?alpha:0;
 return Object.freeze({white,black,saturation:1,fill:Object.freeze([rgb,rgb,rgb,alpha])});
}


// A noninterrupted, fixed-material-branch Regular feedback trajectory.
// Input is the native 1/64 notification; the 1/32 target is independently
// qualified. Float32 vector transport and the scalar projection of the native
// norm termination are bounded to the four joined native trajectories.
export function nativeRegularBackdropFeedback(initial,notification,scheme,elapsed){
 if(!unit(initial)||!unit(notification)||!Number.isInteger(notification*64)||!schemes.includes(scheme)||!valid(elapsed)||elapsed<0||elapsed>1)throw RangeError("Expected bounded Regular feedback trajectory");
 initial=f(initial);
 const target=nativeBackdropObserverTarget(notification),threshold=scheme==="light"?7/32:29/32;
 if((initial>=threshold)!==(target>=threshold))throw RangeError("Unqualified material branch transition");
 const branch=initial>=threshold?"light":"dark",delta=f(target-initial);
 const position=[0],velocity=[0],acceleration=[0];
 integrateSpring("scalar32",position,velocity,acceleration,0,[delta],elapsed,stiffness,damping);
 const [p]=position,[v]=velocity,[a]=acceleration;
 // Native explicit norm branch: Float32 squared velocity/acceleration <= .0036
 // and residual squared <= the rounded Float32 norm of 1% of the delta.
 // The additional vector-dependent shouldFinishEarly path is not reproduced.
 const settled=resolvedScalarSpringFinished(delta,p,v,a);
 const luminance=settled?target:f(initial+p);
 return Object.freeze({luminance,target,settled,face:nativeBackdropFace(luminance,branch)});
}

// Instruction-derived signed aggregate domain. Unlike the original convenience
// reducer this receives an explicit native tile count; incomplete groups are
// ignored by the retained loop. The allocation/footprint producer is unknown.
const finiteF32=x=>valid(x)&&Number.isFinite(f(x));
function fmaSigned(a,b,c){
 if(a===0||b===0||c===0)return a*b+c;
 const [am,ae]=mantissa(Math.abs(a)),[bm,be]=mantissa(Math.abs(b)),[cm,ce]=mantissa(Math.abs(c));
 const pe=ae+be,e=Math.min(pe,ce);
 const p=(am*bm<<BigInt(pe-e))*((a<0)!==(b<0)?-1n:1n),q=(cm<<BigInt(ce-e))*(c<0?-1n:1n);
 return Number(p+q)*2**e;
}
export function nativeResolvedBackdropReduction(input){
 if(!input||typeof input!=="object")throw RangeError("Expected explicit native reduction operands");
 if(input.kind==="bgra8")return nativeBackdropLuma(input);
 if(input.kind==="rgba-sums"){
  const {rgba,scale}=input;
  if(!Array.isArray(rgba)||rgba.length!==4||!Array.from(rgba).every(finiteF32)||!finiteF32(scale))throw RangeError("Expected finite signed f32 sums and scale");
  const [r,g,b,a]=rgba.map(f);
  if(a<=0)return -1;
  const out=f(((fmaSigned(g,.7152,r*.2126)+b*.0722)*f(scale))/a);
  if(!Number.isFinite(out))throw RangeError("Resolved reduction overflow");
  return out;
 }
 if(input.kind==="luma-alpha-tiles"){
  const {tiles,count,scale}=input;
  if(!Array.isArray(tiles)||tiles.length>65536||!Number.isSafeInteger(count)||count<0||count>tiles.length||!finiteF32(scale))throw RangeError("Expected bounded native tile count and scale");
  const n=count-count%8,sums=Array.from({length:8},()=>[0,0]);
  for(let i=0;i<n;i++){
   const p=tiles[i];if(!Array.isArray(p)||p.length!==2||!Array.from(p).every(finiteF32))throw RangeError("Expected finite consumed tile pair");
   const v=sums[i%8];v[0]=f(v[0]+f(p[0]));v[1]=f(v[1]+f(p[1]));
  }
  const reduce=j=>f(f(f(sums[0][j]+sums[5][j])+f(sums[1][j]+sums[4][j]))+f(f(sums[3][j]+sums[7][j])+f(sums[2][j]+sums[6][j])));
  const a=reduce(1);if(!Number.isFinite(a))throw RangeError("Resolved alpha overflow");
  if(a<=0)return -1;
  const l=reduce(0),out=f(f(f(scale)*l)/a);
  if(!Number.isFinite(out))throw RangeError("Resolved reduction overflow");
  return out;
 }
 throw RangeError("Unknown resolved reduction path");
}
// Delegate 1/64 to observer 1/32 lattice, independently observed at the
// retained observer site. No identity, dispatch, or material branch inference.
export function nativeBackdropObserverTarget(notification){
 if(!unit(notification)||!Number.isInteger(notification*64))throw RangeError("Expected native 1/64 notification");
 return Math.round(notification*32)/32;
}
// Explicit delivery admission is supplied by the host. This is not a
// reconstruction of native cancellation, coalescing or queue ordering.
// Never synthesize a notification from negative or extended-range reduction.
export function resolvedBackdropDelivery(input,delivery){
 if(!["accepted","stale","cancelled"].includes(delivery))throw RangeError("Expected explicit host delivery decision");
 if(delivery!=="accepted")return Object.freeze({delivery,raw:null,notification:null,target:null});
 const raw=nativeResolvedBackdropReduction(input);
 if(!unit(raw))return Object.freeze({delivery,raw,notification:null,target:null});
 const notification=f(Math.round(f(raw*64))/64);
 return Object.freeze({delivery,raw,notification,target:nativeBackdropObserverTarget(notification)});
}

// Pass 31B: observed target positive-normal libm reduction constants, not fitted output words.
import {sdfFma64 as nativeColorFma64} from "./native-field.mjs";
const colorWord64=new DataView(new ArrayBuffer(8));
const colorDouble=w=>{colorWord64.setBigUint64(0,BigInt.asUintN(64,w));return colorWord64.getFloat64(0);};
const nativePowLog=Object.freeze([0x3ff6c16c16c16c17n,0xc05042bd4b9a7c99n,0x3ff6a13cd1537290n,0xc050014332be0033n,0x3ff6816816816817n,0xc04f804ae8d0cd02n,0x3ff661ec6a5122f9n,0xc04efec61b011f85n,0x3ff642c8590b2164n,0xc04e7df5fe538ab3n,0x3ff623fa77016240n,0xc04dfdd89d586e2bn,0x3ff6058160581606n,0xc04d7e6c0abc3579n,0x3ff5e75bb8d015e7n,0xc04cffae611ad12bn,0x3ff5c9882b931057n,0xc04c819dc2d45fe4n,0x3ff5ac056b015ac0n,0xc04c043859e2fdb3n,0x3ff58ed2308158edn,0xc04b877c57b1b070n,0x3ff571ed3c506b3an,0xc04b0b67f4f46810n,0x3ff5555555555555n,0xc04a8ff971810a5en,0x3ff5390948f40febn,0xc04a152f142981b4n,0x3ff51d07eae2f815n,0xc0499b072a96c6b2n,0x3ff5015015015015n,0xc04921800924dd3bn,0x3ff4e5e0a72f0539n,0xc048a8980abfbd32n,0x3ff4cab88725af6en,0xc048304d90c11fd3n,0x3ff4afd6a052bf5bn,0xc047b89f02cf2aadn,0x3ff49539e3b2d067n,0xc047418acebbf18fn,0x3ff47ae147ae147bn,0xc046cb0f6865c8ean,0x3ff460cbc7f5cf9an,0xc046552b49986277n,0x3ff446f86562d9fbn,0xc045dfdcf1eeae0en,0x3ff42d6625d51f87n,0xc0456b22e6b578e5n,0x3ff4141414141414n,0xc044f6fbb2cec598n,0x3ff3fb013fb013fbn,0xc0448365e695d797n,0x3ff3e22cbce4a902n,0xc044106017c3eca3n,0x3ff3c995a47babe7n,0xc0439de8e1559f6fn,0x3ff3b13b13b13b14n,0xc0432bfee370ee68n,0x3ff3991c2c187f63n,0xc042baa0c34be1ecn,0x3ff3813813813814n,0xc04249cd2b13cd6cn,0x3ff3698df3de0748n,0xc041d982c9d52708n,0x3ff3521cfb2b78c1n,0xc04169c05363f158n,0x3ff33ae45b57bcb2n,0xc040fa848044b351n,0x3ff323e34a2b10bfn,0xc0408bce0d95fa38n,0x3ff30d190130d190n,0xc0401d9bbcfa61d4n,0x3ff2f684bda12f68n,0xc03f5fd8a9063e35n,0x3ff2e025c04b8097n,0xc03e857d3d361368n,0x3ff2c9fb4d812ca0n,0xc03dac22d3e441d3n,0x3ff2b404ad012b40n,0xc03cd3c712d31109n,0x3ff29e4129e4129en,0xc03bfc67a7fff4ccn,0x3ff288b01288b013n,0xc03b2602497d5346n,0x3ff27350b8812735n,0xc03a5094b54d2828n,0x3ff25e22708092f1n,0xc0397c1cb13c7ec1n,0x3ff2492492492492n,0xc038a8980abfbd32n,0x3ff23456789abcdfn,0xc037d60496cfbb4cn,0x3ff21fb78121fb78n,0xc037046031c79f85n,0x3ff20b470c67c0d9n,0xc03633a8bf437ce1n,0x3ff1f7047dc11f70n,0xc03563dc29ffacb2n,0x3ff1e2ef3b3fb874n,0xc03494f863b8df35n,0x3ff1cf06ada2811dn,0xc033c6fb650cde51n,0x3ff1bb4a4046ed29n,0xc032f9e32d5bfdd1n,0x3ff1a7b9611a7b96n,0xc0322dadc2ab3497n,0x3ff19453808ca29cn,0xc03162593186da70n,0x3ff1811811811812n,0xc03097e38ce60649n,0x3ff16e0689427379n,0xc02f9c95dc1d1165n,0x3ff15b1e5f75270dn,0xc02e0b1ae8f2fd56n,0x3ff1485f0e0acd3bn,0xc02c7b528b70f1c5n,0x3ff135c81135c811n,0xc02aed391ab6674en,0x3ff12358e75d3033n,0xc02960caf9abb7can,0x3ff1111111111111n,0xc027d60496cfbb4cn,0x3ff0fef010fef011n,0xc0264ce26c067157n,0x3ff0ecf56be69c90n,0xc024c560fe68af88n,0x3ff0db20a88f4696n,0xc0233f7cde14cf5an,0x3ff0c9714fbcda3bn,0xc021bb32a600549dn,0x3ff0b7e6ec259dc8n,0xc020387efbca869en,0x3ff0a6810a6810a7n,0xc01d6ebd1f1febfen,0x3ff0953f39010954n,0xc01a6f9c377dd31bn,0x3ff0842108421084n,0xc0177394c9d958d5n,0x3ff073260a47f7c6n,0xc0147aa07357704fn,0x3ff0624dd2f1a9fcn,0xc01184b8e4c56af8n,0x3ff05197f7d73404n,0xc00d23afc49139f9n,0x3ff0410410410410n,0xc00743ee861f3556n,0x3ff03091b51f5e1an,0xc0016a21e20a0a45n,0x3ff0204081020408n,0xbff72c7ba20f7327n,0x3ff0101010101010n,0xbfe720d9c06a835fn,0x3ff0000000000000n,0x0000000000000000n,0x3fefc07f01fc07f0n,0x3ff6fe50b6ef0851n,0x3fef81f81f81f820n,0x4006e79685c2d22an,0x3fef44659e4a4271n,0x40111cd1d5133413n,0x3fef07c1f07c1f08n,0x4016bad3758efd87n,0x3feecc07b301ecc0n,0x401c4dfab90aab5fn,0x3fee9131abf0b767n,0x4020eb389fa29f9bn,0x3fee573ac901e574n,0x4023aa2fdd27f1c3n,0x3fee1e1e1e1e1e1en,0x402663f6fac91316n,0x3fede5d6e3f8868an,0x402918a16e46335bn,0x3fedae6076b981dbn,0x402bc84240adabban,0x3fed77b654b82c34n,0x402e72ec117fa5b2n,0x3fed41d41d41d41dn,0x40308c588cda79e4n,0x3fed0cb58f6ec074n,0x4031dcd197552b7bn,0x3fecd85689039b0bn,0x40332ae9e278ae1an,0x3feca4b3055ee191n,0x403476a9f983f74dn,0x3fec71c71c71c71cn,0x4035c01a39fbd688n,0x3fec3f8f01c3f8f0n,0x40370742d4ef027fn,0x3fec0e070381c0e0n,0x40384c2bd02f03b3n,0x3febdd2b899406f7n,0x40398edd077e70dfn,0x3febacf914c1bad0n,0x403acf5e2db4ec94n,0x3feb7d6c3dda338bn,0x403c0db6cdd94deen,0x3feb4e81b4e81b4fn,0x403d49ee4c325970n,0x3feb2036406c80d9n,0x403e840be74e6a4dn,0x3feaf286bca1af28n,0x403fbc16b902680an,0x3feac5701ac5701bn,0x4040790adbb03009n,0x3fea98ef606a63ben,0x40411307dad30b76n,0x3fea6d01a6d01a6dn,0x4041ac05b291f070n,0x3fea41a41a41a41an,0x40424407ab0e073an,0x3fea16d3f97a4b02n,0x4042db10fc4d9aafn,0x3fe9ec8e951033d9n,0x40437124cea4cdedn,0x3fe9c2d14ee4a102n,0x404406463b1b0449n,0x3fe999999999999an,0x40449a784bcd1b8bn,0x3fe970e4f80cb872n,0x40452dbdfc4c96b3n,0x3fe948b0fcd6e9e0n,0x4045c01a39fbd688n,0x3fe920fb49d0e229n,0x4046518fe4677ba7n,0x3fe8f9c18f9c18fan,0x4046e221cd9d0cden,0x3fe8d3018d3018d3n,0x404771d2ba7efb3cn,0x3fe8acb90f6bf3aan,0x404800a563161c54n,0x3fe886e5f0abb04an,0x40488e9c72e0b226n,0x3fe8618618618618n,0x40491bba891f1709n,0x3fe83c977ab2beddn,0x4049a802391e232fn,0x3fe8181818181818n,0x404a33760a7f6051n,0x3fe7f405fd017f40n,0x404abe18797f1f49n,0x3fe7d05f417d05f4n,0x404b47ebf73882a1n,0x3fe7ad2208e0ecc3n,0x404bd0f2e9e79031n,0x3fe78a4c8178a4c8n,0x404c592fad295b56n,0x3fe767dce434a9b1n,0x404ce0a4923a587dn,0x3fe745d1745d1746n,0x404d6753e032ea0fn,0x3fe724287f46debcn,0x404ded3fd442364cn,0x3fe702e05c0b8170n,0x404e726aa1e754d2n,0x3fe6e1f76b4337c7n,0x404ef6d67328e220n].map(colorDouble));
const nativePowExp=Object.freeze([0x3ff0000000000000n,0x3feff63da9fb3335n,0x3fefec9a3e778061n,0x3fefe315e86e7f85n,0x3fefd9b0d3158574n,0x3fefd06b29ddf6den,0x3fefc74518759bc8n,0x3fefbe3ecac6f383n,0x3fefb5586cf9890fn,0x3fefac922b7247f7n,0x3fefa3ec32d3d1a2n,0x3fef9b66affed31bn,0x3fef9301d0125b51n,0x3fef8abdc06c31ccn,0x3fef829aaea92de0n,0x3fef7a98c8a58e51n,0x3fef72b83c7d517bn,0x3fef6af9388c8dean,0x3fef635beb6fcb75n,0x3fef5be084045cd4n,0x3fef54873168b9aan,0x3fef4d5022fcd91dn,0x3fef463b88628cd6n,0x3fef3f49917ddc96n,0x3fef387a6e756238n,0x3fef31ce4fb2a63fn,0x3fef2b4565e27cddn,0x3fef24dfe1f56381n,0x3fef1e9df51fdee1n,0x3fef187fd0dad990n,0x3fef1285a6e4030bn,0x3fef0cafa93e2f56n,0x3fef06fe0a31b715n,0x3fef0170fc4cd831n,0x3feefc08b26416ffn,0x3feef6c55f929ff1n,0x3feef1a7373aa9cbn,0x3feeecae6d05d866n,0x3feee7db34e59ff7n,0x3feee32dc313a8e5n,0x3feedea64c123422n,0x3feeda4504ac801cn,0x3feed60a21f72e2an,0x3feed1f5d950a897n,0x3feece086061892dn,0x3feeca41ed1d0057n,0x3feec6a2b5c13cd0n,0x3feec32af0d7d3den,0x3feebfdad5362a27n,0x3feebcb299fddd0dn,0x3feeb9b2769d2ca7n,0x3feeb6daa2cf6642n,0x3feeb42b569d4f82n,0x3feeb1a4ca5d920fn,0x3feeaf4736b527dan,0x3feead12d497c7fdn,0x3feeab07dd485429n,0x3feea9268a5946b7n,0x3feea76f15ad2148n,0x3feea5e1b976dc09n,0x3feea47eb03a5585n,0x3feea34634ccc320n,0x3feea23882552225n,0x3feea155d44ca973n,0x3feea09e667f3bcdn,0x3feea012750bdabfn,0x3fee9fb23c651a2fn,0x3fee9f7df9519484n,0x3fee9f75e8ec5f74n,0x3fee9f9a48a58174n,0x3fee9feb564267c9n,0x3feea0694fde5d3fn,0x3feea11473eb0187n,0x3feea1ed0130c132n,0x3feea2f336cf4e62n,0x3feea427543e1a12n,0x3feea589994cce13n,0x3feea71a4623c7adn,0x3feea8d99b4492edn,0x3feeaac7d98a6699n,0x3feeace5422aa0dbn,0x3feeaf3216b5448cn,0x3feeb1ae99157736n,0x3feeb45b0b91ffc6n,0x3feeb737b0cdc5e5n,0x3feeba44cbc8520fn,0x3feebd829fde4e50n,0x3feec0f170ca07ban,0x3feec49182a3f090n,0x3feec86319e32323n,0x3feecc667b5de565n,0x3feed09bec4a2d33n,0x3feed503b23e255dn,0x3feed99e1330b358n,0x3feede6b5579fdbfn,0x3feee36bbfd3f37an,0x3feee89f995ad3adn,0x3feeee07298db666n,0x3feef3a2b84f15fbn,0x3feef9728de5593an,0x3feeff76f2fb5e47n,0x3fef05b030a1064an,0x3fef0c1e904bc1d2n,0x3fef12c25bd71e09n,0x3fef199bdd85529cn,0x3fef20ab5fffd07an,0x3fef27f12e57d14bn,0x3fef2f6d9406e7b5n,0x3fef3720dcef9069n,0x3fef3f0b555dc3fan,0x3fef472d4a07897cn,0x3fef4f87080d89f2n,0x3fef5818dcfba487n,0x3fef60e316c98398n,0x3fef69e603db3285n,0x3fef7321f301b460n,0x3fef7c97337b9b5fn,0x3fef864614f5a129n,0x3fef902ee78b3ff6n,0x3fef9a51fbc74c83n,0x3fefa4afa2a490dan,0x3fefaf482d8e67f1n,0x3fefba1bee615a27n,0x3fefc52b376bba97n,0x3fefd0765b6e4540n,0x3fefdbfdad9cbe14n,0x3fefe7c1819e90d8n,0x3feff3c22b8f71f1n]);
const nativePowLP=Object.freeze([0xc0471559dca827ebn,0x404ec71c53b3b1e8n,0xc05715476529654cn,0x40671547652aef42n].map(colorDouble));
const nativePowEP=Object.freeze([0x3eeebfbdff30d656n,0x3f762e4453e10daen].map(colorDouble));
const nativePowClamp=Object.freeze([0x40e0000000000000n,0xc0e0000000000000n].map(colorDouble));

// Internal target arithmetic: positive normal Float32 base, finite nonzero
// Float32 exponent. Exceptional libm paths are not recovered here.
export function nativePositiveNormalPowf(x,y){
 if(f(x)!==x||x<2**-126||!Number.isFinite(x)||f(y)!==y||!Number.isFinite(y)||y===0)throw RangeError("Outside recovered native powf branch");
 if(x===1||y===1)return x;
 colorWord64.setFloat32(0,x);const bits=colorWord64.getUint32(0);
 const t=(bits-0x3f338000)>>>0,i=(t>>>16)&127,k=t&0xff800000;
 const z=hdrWord((bits-k)>>>0),F=nativeColorFma64;
 const r=F(z,nativePowLog[2*i],-1),a=nativePowLog[2*i+1]+(k>>16);
 const p=nativePowLP,q=nativePowEP;
 const poly=F(F(r,p[0],p[1]),r*r,F(r,p[2],p[3]));
 const v=Math.min(nativePowClamp[0],Math.max(nativePowClamp[1],y*F(poly,r,a)));
 const n=v<0?-Math.round(-v):Math.round(v),u=v-n;
 const scale=colorDouble(nativePowExp[n&127]+(BigInt(n)<<45n));
 return f(F(F(q[0],u,q[1])*u,scale,scale));
}
