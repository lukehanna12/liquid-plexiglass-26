// Native graph controls and empirical timing, not the private platform event dispatcher.
import {controlExecution,isControlCoverage,controlOpticalField,controlAppearanceRows,controlAirSidecar,controlAirRows,controlOpticalOutside,controlOpticalGrid,controlOpticalDistance,prepareControlOpticalAxes,controlAirPaintPlan,controlAirForegroundRows,controlExactKey,controlAirMemo} from "./control-execution.mjs";
import {CONTROL_EVIDENCE} from "./control-evidence.mjs";
import {nativeButtonState,nativeButtonAppearance} from "./native-interaction.mjs";
import {Glass,glassEffect,nativeFaceMatrix,renderAirFrame,validateViewport,createNativeAppearanceEvaluator,createAirOpticsEvaluator,evaluateAirBackground,evaluateAirForeground,field,WebGPUUnavailableError} from "./api-core.mjs";
import {shellLayer,shellSolidSample} from "./shell-layout.mjs";
import {shellSourceFromScene} from "./shell-native-material.mjs";
import {AirMipSource,prepareSourceLattice} from "./air-mip-source.mjs";
import {vibrantColorMatrix,keyFillHighlight} from "./native-appearance.mjs";
import {explicitSdfImageCandidateV1} from "./native-field.mjs";
import {nativeAffineMatrix,nativeWindowAffineMatrix} from "./native-affine.mjs";
import {decodeSRGB} from "./output-color.mjs";
import {binary16Bits,decodeBinary16} from "./binary16.mjs";
import {observedBlurWord,nativeMaterialScalars} from "./public-scalars.mjs";
import {inactiveWindowUniforms,nativeWindowFaceClamp} from "./window-appearance.mjs";
import {nativeBackdropObserverTarget} from "./backdrop-feedback.mjs";
import {resolveWindowMaterialBinding,unpackNativeBindingV1} from "./native-filter.mjs";
import {validateAirUniforms,validateAirBleed} from "./air-optics.mjs";
import {decodeAirBackgroundUniforms} from "./air-uniforms.mjs";
import {BUTTON_CAPTURES,BUTTON_MATRICES,MENU_REPLAY_TEMPLATES} from "./control-captures.mjs";

const clamp=x=>Math.max(0,Math.min(1,x)),unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
const vec=(x,n)=>Array.isArray(x)&&x.length===n&&x.every(Number.isFinite);
const rect=r=>vec(r,4)&&r[2]>0&&r[3]>0&&Number.isFinite(r[0]+r[2])&&Number.isFinite(r[1]+r[3]);
const integer=(x,n)=>Number.isSafeInteger(x)&&x>=0&&x<n;
const freeze=x=>{if(x&&typeof x==="object"&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
// Lossless preparation of finite, source-owned capture catalogs. Never cache
// user operands, a patched binding, a layout, or any sampled optical output.
const captureTemplates=new Map();
function captureBytes(hex){
 let bytes=captureTemplates.get(hex);
 if(bytes===undefined){bytes=Uint8Array.from(hex.match(/../g),v=>parseInt(v,16));captureTemplates.set(hex,bytes);}
 return bytes.slice(); // Every consumer owns its patchable copy.
}
const matrixTemplates=new Map();
function captureMatrix(hex){
 let matrix=matrixTemplates.get(hex);
 if(matrix===undefined){
  const bytes=captureBytes(hex),d=new DataView(bytes.buffer);
  matrix=Object.freeze(Array.from({length:20},(_,i)=>d.getFloat32(i*4,true)));
  matrixTemplates.set(hex,matrix);
 }
 return matrix.slice(); // Button disabled/adaptive paths edit their own copy.
}
const kinds=["button","segmented","slider","dropdown","glass-segmented","toolbar-segmented","toggle","glass-toggle"],styles=["regular","clear","prominent"];
const isSegment=k=>k==="segmented"||k==="glass-segmented"||k==="toolbar-segmented",isToggle=k=>k==="toggle"||k==="glass-toggle",hasWrapper=k=>k==="glass-segmented"||k==="glass-toggle"||k==="toolbar-segmented";
const events=["down","move","up","cancel","open","choose","dismiss","key","set","enable","focus","tick"];
const keys=["left","right","up","down","home","end","enter","space","escape"];
// Native default accent is an extended-sRGB graph color, not linear RGB.
const accentDefault=Object.freeze([0,decodeSRGB(0.4784314036369324),1,1]);
// Slider track constituents write premultiplied binary16 color, then multiply
// by binary16 nearest-UNORM8 layer opacity. Resolve the paint once; analytic
// coverage, logical geometry and output integration remain continuous.
// The only cached inputs are the 256 possible opacity transport words.
const sliderOpacityWords=Object.freeze(Array.from({length:256},(_,i)=>decodeBinary16(binary16Bits(i/255))));
const sliderPaintHalf=x=>decodeBinary16(binary16Bits(x));
function sliderTrackPaint(l){
 if(l.id!=="track"&&!/^(fill-[0-3]|fill-inactive-[01]|fill-disabled)$/.test(l.id))return l;
 const code=Math.round(Math.fround(Math.fround(l.opacity)*255)),o=Object.is(code,-0)?-0:sliderOpacityWords[code],alpha=l.color[3];
 const a=sliderPaintHalf(sliderPaintHalf(alpha)*o);
 const channel=c=>a===0?0:sliderPaintHalf(sliderPaintHalf(c*alpha)*o)/a;
 return {...l,color:[channel(l.color[0]),channel(l.color[1]),channel(l.color[2]),a],opacity:1};
}
const overlayAlpha=0.09803921729326248,baseAlpha=0.0470588244497776;
const neutral=(scheme,a)=>scheme==="dark"?[1,1,1,a]:[0,0,0,a];

// Monotone cubic Hermite reconstruction of independently sampled timing knots.
// Shape-preserving harmonic slopes, zero velocity at endpoints. Not a native spring law.
export function nativeControlTiming(kind,elapsed){return controlCurve(kind==="toggleSet"?togglePosition:CONTROL_EVIDENCE.curves[kind],elapsed,kind==="toggleSet");}
function controlCurve(a,elapsed,overshoot=false,derivative=false){
 if(!a||!Number.isFinite(elapsed)||elapsed<0)throw RangeError("Invalid control timing");
 if(elapsed>=a.at(-1)[0])return derivative?0:a.at(-1)[1];
 const d=i=>(a[i+1][1]-a[i][1])/(a[i+1][0]-a[i][0]);
 const slope=i=>{if(i===0||i===a.length-1)return 0;const x=d(i-1),y=d(i);return x*y<=0?0:2*x*y/(x+y);};
 const i=a.findIndex((p,i)=>i<a.length-1&&elapsed<a[i+1][0]),[t,y]=a[i],[u,z]=a[i+1],h=u-t,x=(elapsed-t)/h;
 if(derivative)return ((6*x*x-6*x)*y+(3*x*x-4*x+1)*h*slope(i)+(-6*x*x+6*x)*z+(3*x*x-2*x)*h*slope(i+1))/h;
 const v=(2*x*x*x-3*x*x+1)*y+(x*x*x-2*x*x+x)*h*slope(i)+(-2*x*x*x+3*x*x)*z+(x*x*x-x*x)*h*slope(i+1);return overshoot?v:clamp(v);
}
// SwiftUI-hosted AppKit slider: continuous outer thumb geometry observed on
// the dark host. Quantized inner layers and run-loop scheduling are not copied.
// The size and lift-material weights are separate phase envelopes.
const thumbShape=[[0,0],[.016,0],[.033,.061239879162758],[.050,.218833912290748],[.067,.4044587132466],[.083,.5794323997237],[.100,.7252892518951],[.117,.8369595485033],[.133,.915887529928],[.150,.9675],[.175,1]];
const thumbPressShape=[[0,0],[.025,0],[.043,.061239879162758],[.060,.218833912290748],[.076,.4044587132466],[.093,.5794323997237],[.110,.7252892518951],[.126,.8369595485033],[.144,.915887529928],[.160,.9675],[.175,1]];
const thumbLift=[[0,0],[0.016,0],[0.033,0.02],[0.05,0.13],[0.067,0.3],[0.083,0.52],[0.1,0.67],[0.12,0.85],[0.145,0.93],[0.175,0.99],[0.205,1]];
const thumbUnlift=[[0,0],[0.01,0.03],[0.033,0.04],[0.05,0.35],[0.067,0.53],[0.083,0.68],[0.1,0.81],[0.12,0.92],[0.145,0.96],[0.175,1]];
// Native switch geometry and opacity were observed independently of slider lift.
// Native layer phase amplitudes, continuously interpolated at nominal phase times.
const toggleGrow=[[0,0],[0.035,0],[0.051666666666666666,0.01360321044921875],[0.06833333333333333,0.05612659454345703],[0.085,0.1291513442993164],[0.10166666666666667,0.23175621032714844],[0.11833333333333333,0.3587989807128906],[0.135,0.4999656677246094],[0.15166666666666667,0.6411352157592773],[0.16833333333333333,0.7681884765625],[0.185,0.8708066940307617],[0.20166666666666666,0.9438457489013672],[0.21833333333333332,0.9863834381103516],[0.23500000000000001,1.0]];
const togglePosition=[[0,0],[0.05,0],[0.06666666666666667,0.018600506862761615],[0.08333333333333333,0.07491195356651008],[0.09999999999999999,0.15609240830984877],[0.11666666666666665,0.2517507463205926],[0.13333333333333333,0.35372530282088577],[0.15000000000000002,0.4558261729792659],[0.16666666666666669,0.5535624163950411],[0.18333333333333335,0.6438702289328888],[0.2,0.7248536793830971],[0.21666666666666667,0.7955458665073193],[0.23333333333333334,0.8556952976499564],[0.25,0.9055798672360701],[0.26666666666666666,0.9458489539848417],[0.2833333333333333,0.9773927855688471],[0.3,1.0012372637799922],[0.31666666666666665,1.0184618296138166],[0.3333333333333333,1.0301376086574021],[0.35,1.0372829519378328],[0.36666666666666664,1.040833522551215],[0.3833333333333333,1.0416242282460455],[0.39999999999999997,1.0403805265571175],[0.41666666666666663,1.0377169011108802],[0.43333333333333335,1.034140600920467],[0.45,1.0300590302319093],[0.4666666666666667,1.0257894611635596],[0.48333333333333334,1.0215700056200765],[0.5,1.0175710208565032],[0.55,1]];
// Damped response fitted to the retained native switch phase amplitudes.
// Preserve velocity only on interrupted state changes; the calibrated rest
// trajectory remains the existing finite witness reconstruction.
const switchDecay=9.66257723,switchFrequency=9.54988865,switchRetargetDelay=.024,switchRetargetEnd=.6;
function switchSpring(x,v,q,t){return dampedSpring(x,v,q,t,switchDecay,switchFrequency);}
function dampedSpring(x,v,q,t,a,w){
 if(t===0)return [x,v];
 const e=Math.exp(-a*t),c=Math.cos(w*t),s=Math.sin(w*t),d=x-q;
 return [q+e*(d*c+(v+a*d)/w*s),e*(v*c-((a*a+w*w)*d+a*v)/w*s)];
}
function switchMotion(s,t){
 const u=t-s.start;
 if(s.motionVelocity===null)return [s.from+(s.target-s.from)*controlCurve(togglePosition,u,true),(s.target-s.from)*controlCurve(togglePosition,u,true,true)];
 if(u>=switchRetargetEnd)return [s.target,0];
 const old=1-s.target;
 if(u<=switchRetargetDelay)return switchSpring(s.from,s.motionVelocity,old,u);
 const [x,v]=switchSpring(s.from,s.motionVelocity,old,switchRetargetDelay);
 const [y,dy]=switchSpring(x,v,s.target,u-switchRetargetDelay);
 if(u<=.48)return [y,dy];
 const h=switchRetargetEnd-.48,k=(u-.48)/h,f=1-k*k*(3-2*k),df=-6*k*(1-k)/h;
 return [s.target+(y-s.target)*f,dy*f+(y-s.target)*df];
}
// Slider lift geometry phase recurrence constrains a bounded material
// retarget model, calibrated on dark and checked on independent appearances.
const sliderLiftReleaseEnd=.4;
function sliderLiftRelease(from,age,t){
 if(t===0)return from;if(t>=sliderLiftReleaseEnd)return 0;
 const a=20.143530263147625,w=16.421831724855004,delay=.004;
 const v=1.25*controlCurve(thumbLift,age,false,true);
 if(t<=delay)return clamp(dampedSpring(from,v,1,t,a,w)[0]);
 const [x,dx]=dampedSpring(from,v,1,delay,a,w);
 const y=clamp(dampedSpring(x,dx,0,(t-delay)*1.1,a,w)[0]);
 if(t<=.32)return y;
 const k=(t-.32)/.08;return y*(1-k*k*(3-2*k));
}
const thumbActive=s=>(s.kind==="slider"&&s.tracking&&s.pressed)||(isToggle(s.kind)&&s.tracking);
const thumbProgress=(s,time)=>{if(isToggle(s.kind)&&s.thumbCarry!==null&&!s.reduceMotion){const t=time-s.thumbStart,v=controlCurve(toggleGrow,s.thumbCarry+t)*(1-controlCurve(toggleGrow,t+.02));return [v,v];}const target=Number(thumbActive(s)),w=s.reduceMotion?1:controlCurve(isToggle(s.kind)?(thumbActive(s)||!s.thumbSpring?toggleGrow:togglePosition):(thumbActive(s)?thumbPressShape:thumbShape),time-s.thumbStart,isToggle(s.kind));return s.thumbFrom.map(v=>v+(target-v)*w);};
const thumbMaterial=(s,time)=>{if(s.thumbCarry!==null&&!s.reduceMotion){const t=time-s.thumbStart;if(s.kind==="slider")return sliderLiftRelease(s.thumbMaterialFrom,s.thumbCarry,t);return clamp(controlCurve(toggleGrow,s.thumbCarry+t)*(1-controlCurve(toggleGrow,t+1/60+.01)));}const active=thumbActive(s),target=Number(active),w=s.reduceMotion?1:controlCurve(isToggle(s.kind)?(active||!s.thumbSpring?toggleGrow:togglePosition):(active?thumbLift:thumbUnlift),time-s.thumbStart+(isToggle(s.kind)&&!active?1/60:0));return clamp(s.thumbMaterialFrom+(target-s.thumbMaterialFrom)*w);};
// Native NSSlider tick marks are reciprocal-spaced Float64 values. Compare
// actual adjacent distances; exact equal distances select the lower tick.
const snap=(x,n)=>n===0?clamp(x):Math.round(clamp(x)*n)/n;
function snapSlider(x,n){
 const v=clamp(x);if(n===0)return v;
 const step=1/n,i=Math.min(n,Math.floor(v/step)),lo=i*step,hi=Math.min(n,i+1)*step;
 return Math.abs(hi-v)<Math.abs(v-lo)?hi:lo;
}
function checkState(s){
 if(!s||!kinds.includes(s.kind)||!styles.includes(s.style)||!["light","dark"].includes(s.scheme)||!Number.isSafeInteger(s.count)||s.count<1||s.count>128||!integer(s.selected,s.count)||s.highlight!==null&&!integer(s.highlight,s.count)||!unit(s.value)||!(isToggle(s.kind)?Number.isFinite(s.from)&&s.from>=-.1&&s.from<=1.1:unit(s.from))||!unit(s.target)||s.continuous&&!isToggle(s.kind)||s.switchInitial!==null&&(!isToggle(s.kind)||!s.tracking||![0,1].includes(s.switchInitial))||s.motionVelocity!==null&&(!isToggle(s.kind)||!Number.isFinite(s.motionVelocity))||s.thumbCarry!==null&&(!isToggle(s.kind)&&s.kind!=="slider"||!Number.isFinite(s.thumbCarry)||s.thumbCarry<0||s.thumbCarry>=(isToggle(s.kind)?toggleGrow:thumbLift).at(-1)[0]||thumbActive(s)||s.thumbSpring)||!Number.isFinite(s.increment)||s.kind!=="slider"&&s.increment!==0||!Number.isSafeInteger(s.steps)||s.steps<0||s.steps>1000000||!Number.isFinite(s.time)||s.time<0||!Number.isFinite(s.start)||s.start<0||s.start>s.time||!Number.isFinite(s.dragOffset)||s.dragTravel!==null&&(!Number.isFinite(s.dragTravel)||s.dragTravel<=0)||(s.dragPosition!==null&&!unit(s.dragPosition))||!unit(s.thumbMaterialFrom)||!vec(s.thumbFrom,2)||!s.thumbFrom.every(v=>isToggle(s.kind)?v>=-.1&&v<=1.1:unit(v))||!Number.isFinite(s.thumbStart)||s.thumbStart<0||s.thumbStart>s.time||!["idle","tracking","open","closing"].includes(s.phase)||!["none","sliderTap","toggleSet","menuCancel","menuChoose"].includes(s.motion)||!["enabled","tracking","pressed","focused","reduceMotion","rtl","dragging","thumbSpring","continuous"].every(k=>typeof s[k]==="boolean")||s.pressed&&!s.tracking||!Array.isArray(s.disabledItems)||s.disabledItems.length>s.count||new Set(s.disabledItems).size!==s.disabledItems.length||!s.disabledItems.every(i=>integer(i,s.count)))throw RangeError("Invalid native control state");
 if(s.motion==="sliderTap"&&s.kind!=="slider"||s.motion==="toggleSet"&&!isToggle(s.kind)||isToggle(s.kind)&&s.value!==0&&s.value!==1||s.motion.startsWith("menu")&&(s.kind!=="dropdown"||s.phase!=="closing")||s.kind!=="dropdown"&&["open","closing"].includes(s.phase))throw RangeError("Invalid control phase");
 return s;
}
export function nativeControlState(kind,{scheme="dark",style="regular",count=3,selected=0,value=undefined,steps=0,increment=0,enabled=true,reduceMotion=false,rtl=false,continuous=false,disabledItems=[],time=0}={}){
 value=value??(isToggle(kind)?0:.25);if(isToggle(kind)){if(!unit(value))throw RangeError("Invalid toggle value");value=Number(value>=.5);}
 const s={kind,scheme,style,count,selected,highlight:null,value,from:value,target:value,steps,increment,enabled,focused:false,reduceMotion,rtl,continuous,switchInitial:null,disabledItems:[...disabledItems],time,start:time,motionVelocity:null,phase:"idle",motion:"none",tracking:false,pressed:false,dragging:false,dragOffset:0,dragTravel:null,dragPosition:null,thumbFrom:[0,0],thumbMaterialFrom:0,thumbSpring:false,thumbCarry:null,thumbStart:time,activate:false,changed:false};
 checkState(s);s.value=s.from=s.target=kind==="slider"?snapSlider(value,steps):snap(value,steps);return freeze(s);
}
export function nativeControlPose(s,time=s.time){
 checkState(s);if(!Number.isFinite(time)||time<s.time)throw RangeError("Control clock must be monotonic");
 let value=isToggle(s.kind)?s.dragPosition??s.value:s.value,opacity=s.phase==="open"?1:0,visible=s.phase==="open";
 if(s.motion==="sliderTap")value=s.from+(s.target-s.from)*(s.reduceMotion?1:nativeControlTiming("sliderTap",time-s.start));
 if(s.motion==="toggleSet")value=s.reduceMotion?s.target:switchMotion(s,time)[0];
 if(s.phase==="closing"){opacity=s.reduceMotion?0:nativeControlTiming(s.motion,time-s.start);visible=opacity>0;}
 return freeze({value,opacity,visible,pressed:s.pressed,selected:s.selected,highlight:s.highlight,focused:s.focused,thumbProgress:thumbProgress(s,time),thumbMaterial:thumbMaterial(s,time)});
}
// Native NSSwitch target selection. Full-track fraction, not thumb-center travel.
function switchDragTarget(s,position){const initial=s.switchInitial??s.value,side=x=>Number(s.rtl?x>.5:x>=.5);return side(s.dragOffset)===initial?side(position):((initial===0?position-s.dragOffset:s.dragOffset-position)>.4?1-initial:initial);}
// Host coordinates are logical, normalized slider positions and exact segment/item hit tests.
// Native button and segment endpoint behavior is observed; keyboard/focus/cancel/RTL are host policies.
export function advanceNativeControl(previous,event,time,options={}){
 const s=checkState(previous),p=nativeControlPose(s,time);
 if(!events.includes(event))throw RangeError("Unknown control event");
 const {inside=true,index=null,position=null,travel=null,thumb=false,key=null,value=null,enabled=null,focused=null,animate=false}=options;
 if(typeof inside!=="boolean"||typeof thumb!=="boolean"||typeof animate!=="boolean"||index!==null&&!integer(index,s.count)||position!==null&&!Number.isFinite(position)||travel!==null&&(!Number.isFinite(travel)||travel<0)||key!==null&&!keys.includes(key))throw RangeError("Invalid control event operands");
 let n={...s,time,activate:false,changed:false};
 const finish=()=>{if(thumbActive(s)!==thumbActive(n)){n.thumbFrom=p.thumbProgress;n.thumbMaterialFrom=p.thumbMaterial;n.thumbStart=time;n.thumbSpring=isToggle(n.kind)&&!thumbActive(n)&&n.motion==="toggleSet"&&(n.changed||n.start===time);const age=time-s.thumbStart;n.thumbCarry=(isToggle(n.kind)||n.kind==="slider")&&!n.thumbSpring&&!thumbActive(n)&&thumbActive(s)&&!s.reduceMotion&&s.thumbFrom.every(v=>v===0)&&s.thumbMaterialFrom===0&&age<(isToggle(n.kind)?toggleGrow:thumbLift).at(-1)[0]?age:null;}checkState(n);return freeze(n);};
 const dragValue=v=>v+(n.dragTravel!==null&&travel!==null&&travel>0?n.dragOffset*n.dragTravel/travel:n.dragOffset);
 if(n.motion==="sliderTap"&&(n.reduceMotion||time-n.start>=CONTROL_EVIDENCE.curves.sliderTap.at(-1)[0])||n.motion==="toggleSet"&&(n.reduceMotion||time-n.start>=(n.motionVelocity===null?togglePosition.at(-1)[0]:switchRetargetEnd))){n.motion="none";n.motionVelocity=null;}
 if(n.phase==="closing"&&!p.visible){if(n.motion==="menuChoose"&&n.highlight!==null){n.changed=n.selected!==n.highlight;n.selected=n.highlight;n.activate=true;}n.phase="idle";n.motion="none";n.highlight=null;}
 const allowed=i=>i!==null&&!n.disabledItems.includes(i);
 const stop=()=>{n.tracking=false;n.pressed=false;n.dragging=false;n.dragOffset=0;n.dragTravel=null;n.dragPosition=null;n.switchInitial=null;if(isSegment(n.kind))n.highlight=null;if(n.phase==="tracking")n.phase="idle";};
 const open=()=>{n.phase="open";n.motion="none";n.highlight=null;stop();};
 const close=(choose=false)=>{stop();n.phase=n.reduceMotion?"idle":"closing";n.motion=n.reduceMotion?"none":choose?"menuChoose":"menuCancel";n.start=time;if(!choose||n.reduceMotion)n.highlight=null;};
 const setSelected=i=>{if(allowed(i)){n.changed=n.selected!==i;n.selected=i;}};
 const setValue=(v,animate)=>{if(!Number.isFinite(v))throw RangeError("Invalid slider value");v=snapSlider(v,n.steps);n.changed=n.value!==v;n.value=v;n.from=p.value;n.target=v;n.start=time;n.motion=animate&&!n.reduceMotion&&p.value!==v?"sliderTap":"none";};
 const retargetToggle=v=>{const carry=n.motion==="toggleSet"&&n.target!==v&&!n.reduceMotion&&(n.motionVelocity!==null||time-n.start>.05);const velocity=carry?switchMotion(n,time)[1]:null;n.from=p.value;n.target=v;n.start=time;n.motionVelocity=velocity;n.motion=!n.reduceMotion&&(p.value!==v||velocity!==null)?"toggleSet":"none";};
 const setToggle=(v)=>{if(!unit(v))throw RangeError("Invalid toggle value");v=Number(v>=.5);n.changed=n.value!==v;n.value=v;if(!(n.target===v&&n.motion==="toggleSet"))retargetToggle(v);n.dragPosition=null;};
 const moveIndex=dir=>{let i=n.kind==="dropdown"?(n.highlight??(dir>0?-1:n.count)):n.selected;for(let j=0;j<n.count;j++){i+=dir;if(!integer(i,n.count))break;if(allowed(i)){if(n.kind==="dropdown")n.highlight=i;else setSelected(i);break;}}};
 if(event==="enable"){if(typeof enabled!=="boolean")throw RangeError("Invalid enabled state");n.enabled=enabled;if(!enabled){if(isToggle(n.kind))setToggle(n.value);stop();if(n.kind==="dropdown"){n.phase="idle";n.motion="none";n.highlight=null;}}return finish();}
 if(event==="focus"){if(typeof focused!=="boolean")throw RangeError("Invalid focus state");n.focused=focused;if(!focused){if(isToggle(n.kind))setToggle(n.value);stop();if(n.kind==="dropdown"&&n.phase==="open")close();}return finish();}
 if(event==="tick")return finish();
 if(event==="set"){
  if(n.kind==="slider")setValue(value,animate);else if(isToggle(n.kind))setToggle(value);else if(isSegment(n.kind)||n.kind==="dropdown"){if(index===null)throw RangeError("Selection required");
   // AppKit selectOne and NSPopUpButton declarations may select disabled
   // items without an action. The live tracking and wrapped paths retain
   // their existing host policy.
   if(n.phase==="idle"&&(n.kind==="segmented"||n.kind==="dropdown")){n.changed=n.selected!==index;n.selected=index;}else setSelected(index);
  }
  else throw RangeError("Button has no set value");
  return finish();
 }
 if(!n.enabled)return finish();
 if(event==="cancel"){if(isToggle(n.kind))setToggle(n.value);stop();if(n.kind==="dropdown"&&n.phase==="open")close();if(n.phase!=="closing")n.highlight=null;return finish();}
 if(event==="key"){
  if(key===null)throw RangeError("Key required");
  if(n.kind==="button"){if(key==="enter"||key==="space")n.activate=true;else if(key==="escape")stop();}
  else if(n.kind==="slider"){const step=n.steps?1/n.steps:n.increment>0&&n.increment<=1?n.increment:.05;if(["left","right","up","down"].includes(key)){setValue(n.value+step*((key==="right"&&!n.rtl||key==="left"&&n.rtl||key==="up")?1:-1),false);n.activate=true;}}
  else if(isToggle(n.kind)){if(key==="space"||key==="enter"){setToggle(1-n.value);n.activate=true;}else if(key==="escape"){setToggle(n.value);stop();}}
  else if(isSegment(n.kind)){if(key==="left"||key==="right")moveIndex((key==="right")!==n.rtl?1:-1);else if(key==="home"||key==="end"){const a=Array.from({length:n.count},(_,i)=>key==="home"?i:n.count-1-i).find(allowed);if(a!==undefined)setSelected(a);}}
  else {if(key==="escape"){if(n.phase==="open")close();}else if(key==="enter"||key==="space"){if(n.phase!=="open")open();else if(allowed(n.highlight)){if(n.reduceMotion){setSelected(n.highlight);n.activate=true;}close(true);}}else if(key==="up"||key==="down"){if(n.phase!=="open")open();moveIndex(key==="down"?1:-1);}}
  return finish();
 }
 if(n.kind==="dropdown"){
  if(event==="open"||event==="down"&&inside&&n.phase!=="open"){open();}
  else if(event==="dismiss"||event==="down"&&!inside){if(n.phase==="open")close();}
  else if(event==="move"&&n.phase==="open")n.highlight=inside&&allowed(index)?index:null;
  else if((event==="choose"||event==="up")&&n.phase==="open"&&inside&&allowed(index)){n.highlight=index;if(n.reduceMotion){setSelected(index);n.activate=true;}close(true);}
  return finish();
 }
 if(n.kind==="button"){
  if(["down","move","up"].includes(event)){
   const b=nativeButtonState(n,event,inside);
   n.tracking=b.tracking;n.pressed=b.pressed;n.activate=b.activate;
   if(event==="down")n.phase=inside?"tracking":"idle";
   else if(event==="up")stop();
  }
 }else if(isSegment(n.kind)){
  if(event==="down"){n.tracking=inside&&allowed(index);n.pressed=n.tracking;n.phase=n.tracking?"tracking":"idle";n.highlight=n.tracking?index:null;}
  else if(event==="move"&&n.tracking){n.highlight=inside&&allowed(index)?index:null;n.pressed=n.highlight!==null;}
  else if(event==="up"){if(n.tracking&&inside&&allowed(index))setSelected(index);stop();n.highlight=null;}
  // An explicit host-authorized selection action (e.g. an accessibility
  // action), distinct from assignment and pointer tracking. The parent
  // enabled guard above intentionally remains in force.
  else if(event==="choose"&&n.kind==="segmented"&&n.phase==="idle"&&allowed(index)){setSelected(index);n.activate=true;}
 }else if(isToggle(n.kind)){
  if(event==="down"&&inside){n.tracking=true;n.pressed=true;n.phase="tracking";n.dragging=false;n.dragOffset=position??n.value;n.dragPosition=null;n.switchInitial=n.value;}
  else if(event==="move"&&n.tracking&&position!==null){const v=switchDragTarget(n,position);if(v!==(n.dragPosition??n.value)){n.dragging=true;if(n.continuous){setToggle(v);n.activate=n.changed;}else{retargetToggle(v);n.dragPosition=v;}}}
  else if(event==="up"&&n.tracking){const v=inside&&!n.dragging?1-(n.switchInitial??n.value):position!==null?switchDragTarget(n,position):n.dragPosition??n.value;setToggle(v);n.activate=n.changed;stop();}
 }else if(n.kind==="slider"){
  if(event==="down"&&inside&&position!==null){n.tracking=true;n.pressed=true;n.phase="tracking";n.dragging=thumb;n.dragOffset=thumb?p.value-position:0;n.dragTravel=thumb&&travel!==null&&travel>0?travel:null;if(!thumb)setValue(position,true);}
  else if(event==="move"&&n.tracking&&position!==null){n.dragging=true;setValue(dragValue(position),false);}
  else if(event==="up"&&n.tracking){if(n.dragging&&position!==null)setValue(dragValue(position),false);stop();}
 }
 return finish();
}

// Resolved focused SwiftUI/AppKit window-local key route. This is explicitly
// separate from the generic host keyboard policy and does not synthesize OS events.
export function advanceNativeFocusedControlKey(s,key,time){
 checkState(s);
 const qualified=(["slider","segmented","glass-segmented"].includes(s.kind)&&["left","right","home","end"].includes(key))||(isToggle(s.kind)&&["space","enter"].includes(key));
 if(!qualified)throw RangeError("Unqualified focused control key");
 if(!s.enabled)return advanceNativeControl(s,"tick",time);
 if(!s.focused)throw RangeError("Focused native control key requires confirmed first responder");
 if(s.kind==="slider"&&["left","right","home","end"].includes(key))return advanceNativeControl(s,"key",time,{key});
 if((s.kind==="segmented"||s.kind==="glass-segmented")&&["left","right","home","end"].includes(key))return advanceNativeControl(s,"tick",time);
 if(isToggle(s.kind)&&["space","enter"].includes(key))return key==="space"?advanceNativeControl(s,"key",time,{key}):advanceNativeControl(s,"tick",time);
 throw RangeError("Unqualified focused control key");
}

// Active Regular light button mixed-style black field, after resolved spring
// state. White/fill and the automatic native source remain independent inputs.
export function nativeActiveControlFaceBlack(luminance,darkWeight){
 if(!unit(luminance)||!unit(darkWeight))throw RangeError("Invalid resolved active control face");
 const f=Math.fround,b=Math.max(f(.1),Math.min(f(.85),f(f(luminance)-f(.15))));
 return f(f(b*f(1-darkWeight))+f(b*f(darkWeight)));
}

// Nonselecting command menu: native callbacks are distinct from Picker selection.
function checkCommandMenu(s){
 if(!s||!["light","dark"].includes(s.scheme)||typeof s.rtl!=="boolean"||typeof s.enabled!=="boolean"||typeof s.open!=="boolean"||!Number.isSafeInteger(s.count)||s.count<1||s.count>128||!Number.isFinite(s.time)||s.time<0||!Array.isArray(s.disabledItems)||new Set(s.disabledItems).size!==s.disabledItems.length||!s.disabledItems.every(i=>integer(i,s.count))||[s.highlight,s.lastCommand,s.invoked].some(i=>i!==null&&!integer(i,s.count))||!s.open&&s.highlight!==null||!s.enabled&&s.open)throw RangeError("Invalid command menu state");
 return s;
}
export function nativeCommandMenuState({scheme="dark",rtl=false,count=3,enabled=true,disabledItems=[],time=0}={}){
 return freeze(checkCommandMenu({scheme,rtl,count,enabled,disabledItems:[...disabledItems],time,open:false,highlight:null,lastCommand:null,invoked:null}));
}
export function advanceNativeCommandMenu(s,event,time,{index=null,enabled=null}={}){
 checkCommandMenu(s);
 if(!Number.isFinite(time)||time<s.time||!["open","move","choose","dismiss","enable","tick"].includes(event)||index!==null&&!integer(index,s.count))throw RangeError("Invalid command menu event");
 const n={...s,time,invoked:null},allowed=index!==null&&!s.disabledItems.includes(index);
 if(event==="enable"){if(typeof enabled!=="boolean")throw RangeError("Invalid enabled state");n.enabled=enabled;if(!enabled){n.open=false;n.highlight=null;}}
 else if(event==="dismiss"){n.open=false;n.highlight=null;}
 else if(s.enabled){
  if(event==="open"){n.open=true;n.highlight=null;}
  else if(event==="move"&&s.open)n.highlight=allowed?index:null;
  else if(event==="choose"&&s.open&&allowed){n.invoked=index;n.lastCommand=index;n.open=false;n.highlight=null;}
 }
 return freeze(checkCommandMenu(n));
}
// Owned AppKit popUpMenuPositioningItem:nil at (0,0) in the button,
// integral native screen coordinates. No arbitrary anchor/selected-row inference.
export function nativeAppKitMenuPlacement(button,popupSize,screen,rtl=false,positionedRowTop=undefined){
 // Interior centered-anchor positioning observed on owned popup and pull-down
 // menus. null means no positioning item; a numeric row top is explicit.
 if(positionedRowTop!==undefined){
  if(!rect(button)||!rect(screen)||!vec(popupSize,2)||popupSize.some(v=>v<=0)||typeof rtl!=="boolean"||![button[0],button[1],button[3],...popupSize,...screen].every(Number.isInteger)||!Number.isInteger(2*button[2])||![16,20,24,28].includes(button[3])||positionedRowTop!==null&&(!Number.isInteger(positionedRowTop)||positionedRowTop<5||positionedRowTop+11+5>popupSize[1]))throw RangeError("Unqualified centered AppKit menu positioning");
  const [sx,sy,sw,sh]=screen,[w,h]=popupSize,x=button[0]-(rtl?w:0),y=button[1]+button[3]/2+(positionedRowTop??0)-h;
  if(x<sx+6||x+w>sx+sw-6||y<sy+6||y+h>sy+sh-6)throw RangeError("Unqualified centered AppKit menu edge placement");
  return freeze([x,y,w,h]);
 }
 if(!rect(button)||!rect(screen)||!vec(popupSize,2)||popupSize.some(v=>v<=0)||typeof rtl!=="boolean"||![...button,...popupSize,...screen].every(Number.isInteger))throw RangeError("Unqualified AppKit popup placement");
 const [sx,sy,sw,sh]=screen,[w,h]=popupSize,lo=sx+6,hi=sx+sw-6-w;
 if(hi<lo)throw RangeError("Popup wider than qualified screen");
 const x=Math.max(lo,Math.min(hi,button[0]-(rtl?w:0))),top=button[1]+button[3],below=top-h,y=below>=sy+6?below:top;
 if(y<sy+6||y+h>sy+sh-6)throw RangeError("Unqualified vertical popup placement");
 return freeze([x,y,w,h]);
}
// Reuse the established projected popup renderer without exposing a persistent
// selection on the command menu. Its closing animation remains unresolved.
export function nativeCommandMenuLayout(s,options){
 checkCommandMenu(s);
 let n=nativeControlState("dropdown",{scheme:s.scheme,rtl:s.rtl,count:s.count,disabledItems:s.disabledItems,enabled:s.enabled,time:s.time});
 if(s.open){n=advanceNativeControl(n,"open",s.time);if(s.highlight!==null)n=advanceNativeControl(n,"move",s.time,{index:s.highlight});}
 return nativeControlLayout(n,options);
}

// Logical geometry; measured normal-size controls, equal-width reflow is explicit host layout.
// Native five discrete SwiftUI button sizes; interpolate only the
// unqualified in-between heights, retaining logical coordinates.
export function nativeButtonRadius(height){
 if(!Number.isFinite(height)||height<=0)throw RangeError("Invalid button height");
 const a=[[13,4],[20,5],[24,6],[28,14],[36,18]];
 if(height<=13)return 4*height/13;if(height>=36)return height/2;
 const i=a.findIndex(x=>x[0]>=height),[x,y]=a[i-1],[u,v]=a[i];return y+(v-y)*(height-x)/(u-x);
}
function segmentedRadius(h){return h<=24?h/4:nativeButtonRadius(h);}
// Explicit AppKit cell geometry from mounted public readbacks. These modes
// are separate from the continuous default and do not claim native pixels,
// pointer dispatch, glyph measurement or presentation timing.
function appKitControlGeometry(s,p,r,g){
 if(g===undefined)return null;
 if(!g||!rect(r)||!["segmented","slider-rest","menu-rows"].includes(g.kind))throw RangeError("Invalid AppKit control geometry");
 const [x,y,w,h]=r;
 if(g.kind==="menu-rows"){
  const separators=g.separators;
  if(s.kind!=="dropdown"||![16,20,24,28].includes(h)||!Array.isArray(separators)||new Set(separators).size!==separators.length||!separators.every(i=>integer(i,s.count)&&s.disabledItems.includes(i))||g.origin!==undefined&&!vec(g.origin,2)||g.separatorColor!==undefined&&(!vec(g.separatorColor,4)||!g.separatorColor.every(unit)))throw RangeError("Unqualified AppKit menu rows");
  let viewport;
  if(g.viewport!==undefined){
   const v=g.viewport;
   if(!v||!g.origin||separators.length||!Number.isSafeInteger(v.height)||!Number.isSafeInteger(v.offset)||typeof v.up!=="boolean"||typeof v.down!=="boolean")throw RangeError("Unqualified AppKit menu viewport");
   const full=24*s.count+10,clip=v.height-24*(Number(v.up)+Number(v.down));
   if(clip<=0||v.offset<0||v.offset+clip>full||v.up!==(v.offset>0)||v.down!==(v.offset+clip<full))throw RangeError("Unqualified AppKit menu viewport");
   viewport={height:v.height,offset:v.offset,up:v.up,down:v.down,clip};
  }
  return {menuRows:{separators,origin:g.origin,separatorColor:g.separatorColor,viewport}};
 }
 if(g.kind==="segmented"){
  const widths=g.widths;
  if(!["segmented","glass-segmented"].includes(s.kind)||![16,20,24,28].includes(h)||!Array.isArray(widths)||widths.length!==s.count||!widths.every(v=>Number.isFinite(v)&&v>=1&&v<=4096&&Number.isInteger(2*v))||(s.kind==="glass-segmented"?widths.reduce((a,b)=>a+b,0)+widths.length-1:Math.ceil(widths.reduce((a,b)=>a+b,0)+widths.length-1))!==w)throw RangeError("Unqualified AppKit segment geometry");
  const slack=w-(widths.reduce((a,b)=>a+b,0)+widths.length-1);let offset=0;const items=widths.map(v=>{const b=[x+(s.rtl?w-offset-v:slack+offset),y,v,h];offset+=v+1;return b;});
  return {items};
 }
 const metrics={12:[16,4],14:[18,4],16:[20,6],20:[24,6]}[h];
 if(s.kind!=="slider"||g.displayScale!==2||!metrics||w<199||w>263.5||!Number.isInteger(2*w)||s.phase!=="idle"||s.tracking||s.motion!=="none"||p.thumbProgress.some(v=>v!==0)||p.thumbMaterial!==0)throw RangeError("Unqualified AppKit resting slider geometry");
 const [kw,bh]=metrics,center=kw/2+(w-kw)*(s.rtl?1-p.value:p.value);
 // Preserve center construction and separate edge rounding; a snapped
 // rectangle can be half a point wider than its nominal knob.
 const lo=Math.round(2*(center-kw/2))/2,hi=Math.round(2*(center+kw/2))/2;
 return {thumb:[x+lo,y,hi-lo,h],bar:[x,y+(h-bh)/2,w,bh]};
}
// Public AppKit measured text advances are inputs, not inferred browser glyph widths.
// The fitted size and mounted frame are distinct on segmented cells.
export function nativeControlIntrinsicMetrics(kind,{controlSize,labelWidths=[],pullsDown=false,rtl=false,sliderWidth}={}){
 const z=["regular","small","mini","large"].indexOf(controlSize),height=[24,20,16,28][z];
 if(z<0||!["button","segmented","dropdown","toggle","slider"].includes(kind)||!Array.isArray(labelWidths)||labelWidths.length>128||!labelWidths.every(v=>Number.isFinite(v)&&v>=0&&v<=4000)||typeof pullsDown!=="boolean"||typeof rtl!=="boolean")throw RangeError("Invalid AppKit intrinsic declaration");
 const ceilHalf=v=>Math.ceil(2*v)/2,roundHalf=v=>Math.round(2*v)/2;
 let fit,frame,items=[];
 if(kind==="button"){
  if(labelWidths.length!==1||pullsDown)throw RangeError("Text-only glass button requires one measured title");
  fit=[ceilHalf(labelWidths[0]+[24,20,16,28][z]),[24,20,13,28][z]];
 }else if(kind==="segmented"){
  if(!labelWidths.length||pullsDown)throw RangeError("Segmented declaration requires measured titles");
  const nominal=labelWidths.map(v=>Math.max(height,ceilHalf(v+[20,18,14,24][z])));
  const w=nominal.reduce((a,b)=>a+b,0)+nominal.length-1,W=nominal.reduce((a,b)=>a+Math.ceil(b),0)+nominal.length-1;
  fit=[w,height];frame=[W,height];
  const visual=rtl?[...nominal].reverse():nominal,slack=(W-w)/visual.length;
  let offset=0;
  items=visual.map((v,i)=>{const lo=roundHalf(offset+i*slack);offset+=v;const hi=roundHalf(offset+(i+1)*slack);offset++;return [lo,0,hi-lo,height];});
  if(rtl)items.reverse();
 }else if(kind==="dropdown"){
  if(!labelWidths.length)throw RangeError("Popup declaration requires measured titles");
  fit=[Math.floor(2*((pullsDown?labelWidths[0]:Math.max(...labelWidths))+[48,40,32,56][z]))/2,height];
 }else if(kind==="toggle"){
  if(labelWidths.length||pullsDown)throw RangeError("Switch has no text in this scope");
  fit=[[54,44,36,64][z],height];
 }else{
  if(labelWidths.length||pullsDown||!Number.isFinite(sliderWidth)||sliderWidth<199||sliderWidth>263.5||!Number.isInteger(2*sliderWidth))throw RangeError("Unqualified horizontal slider width");
  fit=[sliderWidth,[16,14,12,20][z]];
 }
 return freeze({fit,frame:frame??fit.slice(),items});
}
export function nativeControlIntrinsicLayout(s,{origin=[0,0],controlSize,labelWidths=[],sliderWidth,...options}={}){
 checkState(s);
 if(!vec(origin,2)||s.kind==="button"&&s.style!=="regular"||s.kind==="segmented"&&labelWidths.length!==s.count||s.kind==="dropdown"&&labelWidths.length!==s.count)throw RangeError("Unqualified AppKit intrinsic layout");
 const m=nativeControlIntrinsicMetrics(s.kind,{controlSize,labelWidths,sliderWidth,rtl:s.rtl});
 const r=[...origin,...m.frame],appKitGeometry=s.kind==="segmented"?{kind:"segmented",widths:m.items.map(b=>b[2])}:s.kind==="slider"?{kind:"slider-rest",displayScale:2}:undefined;
 return nativeControlLayout(s,{...options,rect:r,appKitGeometry});
}
const generatedControlLayouts=new WeakSet();
export function nativeControlLayout(s,{rect:r,accent=accentDefault,time=s.time,menuWidth=90,rowHeight=24,menuGap=4,resolvedButtonAppearance,appKitGeometry,windowActive=true,wrapperFeedback}={}){
 if(typeof windowActive!=="boolean")throw RangeError("Invalid window activity");
 const p=nativeControlPose(s,time);
 if(resolvedButtonAppearance!==undefined&&(s.kind!=="button"||!["regular","clear"].includes(s.style)))throw RangeError("Resolved appearance requires regular or clear button");
 if(!rect(r)||!vec(accent,4)||!accent.every(unit)||!Number.isFinite(menuWidth)||menuWidth<24||!Number.isFinite(rowHeight)||rowHeight<12||!Number.isFinite(menuGap)||menuGap<0)throw RangeError("Invalid control geometry");
 if(wrapperFeedback!==undefined){
  if(!["glass-toggle","glass-segmented"].includes(s.kind))throw RangeError("Settled wrapper feedback requires an ordinary glass wrapper");
  resolvedWrapperAppearance(s.scheme,windowActive,r.slice(2),wrapperFeedback);
 }
 const nativeGeometry=appKitControlGeometry(s,p,r,appKitGeometry);
 if(nativeGeometry?.menuRows&&(rowHeight!==24||menuWidth<33||!Number.isInteger(menuWidth)))throw RangeError("Expected explicit integral native menu width and standard row height");
 const [x,y,w,h]=r,k=h/24,scheme=s.scheme,solid=[],glass=[],regions={items:[],thumb:null,track:null,popup:null},q=(id,b,r,c,o=1)=>solid.push(shellLayer(id,b,Math.min(r,b[2]/2,b[3]/2),scheme,"solid",c,o)),a=(alpha)=>[accent[0],accent[1],accent[2],alpha*accent[3]],f=(b)=>[x+b[0],y+b[1],b[2],b[3]];
 const segR=s.kind==="glass-segmented"?segmentedRadius(h):h===28?14:6*k,segInset=s.kind==="glass-segmented"?1:k,segAlpha=s.kind==="glass-segmented"?.08:overlayAlpha;
 const background=()=>{q("base",r,segR,neutral(scheme,s.kind==="glass-segmented"?(scheme==="dark"?.08:.04):baseAlpha),s.enabled?1:s.kind==="dropdown"?.5:1);q("base-2",r,segR,neutral(scheme,.03),s.enabled?1:s.kind==="dropdown"?.5:1);};
 if(s.kind==="toolbar-segmented"){
  // Witness: 184.5 x 36, three equal nominal segments, 4pt exterior and 1/2pt interior insets.
  const tk=h/36,sw=w/s.count,jOf=i=>s.rtl?s.count-1-i:i,scale=Math.min(tk,sw/8),z=s.enabled||h===36&&sw>=8?1:.25;
  const gray=v=>[v,v,v,1],fill=gray(scheme==="dark"?0.13725489377975464:0.9019607901573181),divider=gray(scheme==="dark"?0.0784313753247261:0.9490196108818054);
  for(let i=0;i<s.count;i++){const j=jOf(i),a=j===0?0:scale;regions.items.push(f([j*sw+a,0,sw-a,h]));}
  const pill=i=>{const j=jOf(i),a=(j===0?4:2)*scale,b=(j===s.count-1?4:1)*scale;return f([j*sw+a,4*tk,Math.max(sw-a-b,sw/16),28*tk]);};
  q("selected",pill(s.selected),14*tk,fill,z);
  if(s.tracking&&s.highlight!==null)q("press",pill(s.highlight),14*tk,fill,z);
  for(let j=1;j<s.count;j++){const left=s.rtl?s.count-j:j-1,right=s.rtl?s.count-j-1:j;if([left,right].includes(s.selected)||[left,right].includes(s.highlight))continue;q("divider-"+j,f([j*sw,8*tk,scale,20*tk]),scale/2,divider,z);}
 }else if(isSegment(s.kind)){
  background();const sw=w/s.count;
  if(nativeGeometry?.items)regions.items.push(...nativeGeometry.items);else for(let i=0;i<s.count;i++){const j=s.rtl?s.count-1-i:i;regions.items.push(f([j*sw,0,sw,h]));}
  const insetRect=i=>{const b=regions.items[i];if(nativeGeometry?.items)return b;const inset=(s.rtl?s.count-1-i:i)===0?0:Math.min(segInset,b[2]*.1);return [b[0]+inset,b[1],b[2]-inset,b[3]];};
  const selection=insetRect(s.selected),z=s.enabled?1:.25;
  if(windowActive)for(const [i,c] of [a(1),neutral(scheme,segAlpha),a(.5),a(.5)].entries())q("selected-"+i,selection,segR,c,z);
  else for(const [i,c] of [neutral(scheme,segAlpha),neutral(scheme,.03)].entries())q("selected-inactive-"+i,selection,segR,c,s.enabled?1:.5);
  if(s.highlight!==null&&s.highlight!==s.selected&&s.tracking){const r=insetRect(s.highlight);q("press",r,segR,neutral(scheme,segAlpha));q("press-2",r,segR,neutral(scheme,segAlpha));}
  for(let j=1;j<s.count;j++){const left=s.rtl?s.count-j:j-1,right=s.rtl?s.count-j-1:j;if([left,right].includes(s.selected)||[left,right].includes(s.highlight))continue;const measured={16:[3,10],20:[4,12],24:[5,14],28:[5,18]}[h],dy=measured?measured[0]:5*k,dh=measured?measured[1]:14*k,dw=measured?1:k;const b=nativeGeometry?.items?[regions.items[left][0]+regions.items[left][2],y+dy,1,dh]:f([j*sw,dy,Math.min(dw,sw*.1),dh]);q("divider-"+j,b,dw/2,neutral(scheme,overlayAlpha));}
 }else if(isToggle(s.kind)){
  // Native normal switch: 54x24 track, 32x20 rest, 50x31 lift; fixed 18-point center travel.
  // Both ordinary and wrapped native switches share the four measured
  // intrinsic rest/lift endpoints. Intermediate motion remains projected.
  const measured=[[36,16,21,13,12,33,20.5],[44,20,26,16,14,40.5,25],[54,24,32,20,18,50,31],[64,28,38,24,22,59,37.5]].find(v=>v[0]===w&&v[1]===h);
  const restW=measured?.[2]??Math.min(w,32*k),restH=measured?.[3]??20*k,travel=measured?.[4]??Math.max(0,w-36*k);
  const tw=restW+(measured?measured[5]-restW:18*k)*p.thumbProgress[0],th=restH+(measured?measured[6]-restH:11*k)*p.thumbProgress[1],ty=y+(h-th)/2;
  const edge=measured?(w-travel)/2:Math.min(w/2,18*k),v=s.rtl?1-p.value:p.value,cx=x+edge+(w-2*edge)*v;
  regions.track=r.slice();regions.thumb=[cx-tw/2,ty,tw,th];
  const z=s.enabled?1:.5,alpha=s.kind==="glass-toggle"?.08:overlayAlpha;
  q("toggle-off",r,h/2,neutral(scheme,alpha),z*(windowActive?1-clamp(p.value):1));
  if(windowActive)for(const [i,c] of [a(1),neutral(scheme,alpha),a(.5),a(.5)].entries())q("toggle-on-"+i,r,h/2,c,(s.enabled?1:.25)*clamp(p.value));
  else q("toggle-inactive-1",r,h/2,neutral(scheme,s.kind==="glass-toggle"?(scheme==="dark"?.08:.04):baseAlpha),z*clamp(p.value));
  if(p.thumbMaterial>0)q("toggle-press",r,h/2,neutral(scheme,s.kind==="glass-toggle"?.08:overlayAlpha),z*p.thumbMaterial);
  const body=scheme==="dark"?.9531050324440002:1,opaque=z*(1-p.thumbMaterial);
  const l=shellLayer("toggle-thumb-shadow",[cx-tw/2,ty+k,tw,th],Math.min(tw,th)/2,scheme,"solid",[0,0,0,.07773755939056767],opaque);
  solid.push({...l,shadowSigma:th/10});q("thumb",regions.thumb,th/2,[body,body,body,1],opaque);
  if(p.thumbMaterial>0)glass.push({id:"toggle-thumb",rect:regions.thumb,radius:Math.min(tw,th)/2,profile:"slider-thumb",pressed:s.pressed,opacity:p.thumbMaterial});
 }else if(s.kind==="slider"){
  // Native normal size 240 x 16, thumb 20 x 16, track 6, centre travel w-20.
  const k=h/16,measured={12:[16,4],14:[18,4],16:[20,6],20:[24,6]}[h],restW=measured?.[0]??20*k,barH=measured?.[1]??6*k;
  // The native lifted thumb grows 25% about the resting-width travel centre.
  const standard=!!measured&&w>=1.25*restW,tw=nativeGeometry?.thumb[2]??Math.min(w,standard?restW*(1+.25*p.thumbProgress[0]):measured&&h!==16?restW+5*k*p.thumbProgress[0]:(20+5*p.thumbProgress[0])*k),th=(16+4*p.thumbProgress[1])*k,tk=th/16,ty=y+(h-th)/2,v=s.rtl?1-p.value:p.value,travelW=standard?restW:tw,cx=nativeGeometry?nativeGeometry.thumb[0]+tw/2:x+travelW/2+(w-travelW)*v,track=nativeGeometry?.bar??(measured&&h!==16?[x,y+(h-barH)/2,w,barH]:[x,y+5*k,w,6*k]),radius=track[3]/2;
  // Native endpoint blend: track fraction to resting thumb centre over
  // the first/last 2% of the range, independent of standard lift phase.
  // Continuous geometry is unsnapped; explicit 2x keeps its edge rounding.
  // One held-out resting half-point tie remains unresolved.
  const value=clamp(p.value),resting=p.thumbProgress.every(z=>z===0)&&p.thumbMaterial===0;
  let fillW=s.rtl?x+w-cx:cx-x;
  const blend=Math.min(1,50*value,50*(1-value));
  if(measured&&w>=restW&&(standard||resting)&&blend<1){
   fillW=(1-blend)*w*value+blend*((w-restW)*value+restW/2);
   if(nativeGeometry)fillW=s.rtl?w-Math.round(2*(w-fillW))/2:Math.round(2*fillW)/2;
  }
  const fill=s.rtl?[x+w-fillW,track[1],fillW,track[3]]:[x,track[1],fillW,track[3]];
  regions.track=track;regions.thumb=nativeGeometry?.thumb??[cx-tw/2,ty,tw,th];
  q("track",track,radius,neutral(scheme,overlayAlpha));
  if(fill[2]>0){if(!windowActive)for(const [i,c] of [neutral(scheme,overlayAlpha),neutral(scheme,baseAlpha)].entries())q("fill-inactive-"+i,fill,radius,c,s.enabled?1:.5);else if(s.enabled)for(const [i,c] of [a(1),neutral(scheme,overlayAlpha),a(.5),a(.5)].entries())q("fill-"+i,fill,radius,c);else q("fill-disabled",fill,radius,neutral(scheme,overlayAlpha),.25);if(standard&&windowActive&&s.enabled&&s.tracking&&s.pressed)q("fill-press",fill,radius,neutral(scheme,overlayAlpha));}
  // Native light thumb has two shadow layers; dark is a private RBDrawingLayer.
  // Analytic Gaussian parameters are fitted to owned native cacheDisplay samples.
  const dark=scheme==="dark",z=(s.enabled?1:.5)*(1-p.thumbMaterial),body=dark?.9531050324440002:1;
  const shadows=dark?[[6,3,.04451236540953556],[1,1,.06632307068543485]]:[[4,3,0],[2,1,.07773755939056767]];
  for(const [i,[sigma,dy,alpha]] of shadows.entries()){
   if(alpha===0)continue;
   const l=shellLayer(i===0?"thumb-shadow-wide":"thumb-shadow-tight",[regions.thumb[0],ty+dy*tk,tw,th],Math.min(th/2,tw/2),scheme,"solid",[0,0,0,alpha],z);
   solid.push({...l,shadowSigma:sigma*tk});
  }
  q("thumb",regions.thumb,th/2,[body,body,body,1],z);
  if(p.thumbMaterial>0)glass.push({id:"slider-thumb",rect:regions.thumb,radius:Math.min(tw,th)/2,profile:"slider-thumb",pressed:s.pressed,opacity:p.thumbMaterial});
 }else if(s.kind==="button"){
  glass.push({id:"button",rect:r,radius:Math.min(nativeButtonRadius(h),w/2),profile:!s.enabled&&s.style==="prominent"?"regular":s.style,pressed:s.pressed,opacity:1});
 }else{
  background();if(p.visible){
   const m=nativeGeometry?.menuRows,sep=m?.separators??[],mw=menuWidth,mh=rowHeight*s.count+10-13*sep.length,[px,py]=m?.origin??[s.rtl?x+w-mw:x,y+h+menuGap];
   const vp=m?.viewport,visibleH=vp?.height??mh;
   regions.popup=[px,py,mw,visibleH];glass.push({id:"popup",rect:regions.popup,radius:Math.min(12,mw/2,visibleH/2),profile:"menu",pressed:false,opacity:p.opacity});
   if(vp){
    regions.menuClip=[px,py+24*Number(vp.up),mw,vp.clip];
    regions.menuScrollArrows=[];
    for(const [direction,shown,dy] of [["up",vp.up,0],["down",vp.down,visibleH-24]])if(shown)regions.menuScrollArrows.push({direction,rect:[px,py+dy,mw,24],glyph:[px+Math.floor((mw-13)/2),py+dy+8,13,8]});
   }
   let top=py+5+(vp?24*Number(vp.up)-vp.offset:0);
   if(m)regions.menuSeparators=[];
   for(let i=0;i<s.count;i++){
    const isSep=sep.includes(i),rh=isSep?11:rowHeight;if(!m)top=py+5+i*rowHeight;
    regions.items.push([px+5,top,mw-10,rh]);
    if(isSep){const line=[px+16,top+5,mw-32,1];regions.menuSeparators.push({index:i,rect:line});if(m.separatorColor)q("menu-separator-"+i,line,0,m.separatorColor);}
    top+=rh;
   }
   if(s.highlight!==null&&!sep.includes(s.highlight)){const b=regions.items[s.highlight];q("menu-highlight",b,7,scheme==="dark"?[.09020001450005832,.413474287014596,.9011678930430325,1]:[.03922000527381897,.5098000168800354,1,1],1);}
  }
 }
 const backdrop=hasWrapper(s.kind)?{id:"control-wrapper",rect:r.slice(),radius:Math.min(w,h)/2,profile:s.kind==="toolbar-segmented"?"toolbar-wrapper":"control-wrapper",pressed:s.pressed,opacity:1}:null;
 const result=freeze({kind:s.kind,scheme,rtl:s.rtl,windowActive,...(wrapperFeedback===undefined?{}:{wrapperFeedback:{notification:wrapperFeedback.notification,contextGamma:wrapperFeedback.contextGamma,freshMount:true,settled:true}}),rect:r.slice(),regions,solid,glass,backdrop,appearance:s.kind==="button"?buttonAppearance(s.style,s.scheme,s.pressed,s.enabled,resolvedButtonAppearance):null,pose:p});
 generatedControlLayouts.add(result);return result;
}
export function nativeControlHitTest(layout,point){
 if(!vec(point,2))throw RangeError("Invalid point");
 const hit=b=>b&&point[0]>=b[0]&&point[0]<=b[0]+b[2]&&point[1]>=b[1]&&point[1]<=b[1]+b[3];
 const clip=layout.regions.menuClip,insideClip=!clip||point[0]>=clip[0]&&point[0]<clip[0]+clip[2]&&point[1]>=clip[1]&&point[1]<clip[1]+clip[3];
 const index=insideClip?layout.regions.items.findIndex((r,i)=>hit(r)&&!layout.regions.menuSeparators?.some(v=>v.index===i)):-1,thumb=!!hit(layout.regions.thumb);
 let position=null,travel=null;if(layout.kind==="slider"||isToggle(layout.kind)){const [x,,w,h]=layout.rect,tw=layout.regions.thumb[2],edge=isToggle(layout.kind)?0:tw/2;travel=w-2*edge;position=travel===0?.5:(point[0]-x-edge)/travel;if(layout.rtl)position=1-position;if(!Number.isFinite(position))throw RangeError("Invalid slider travel");}
 const [x,y,w,h]=layout.rect,inside=isToggle(layout.kind)?point[0]>=x&&point[0]<x+w&&point[1]>=y&&point[1]<y+h:!!hit(layout.rect)||!!hit(layout.regions.popup)||thumb;
 return freeze({inside,index:index<0?null:index,thumb,position,travel});
}

// Actual active control fragment bindings qualify the extended-white affine
// path and linear-premultiplied fill transport. Retain the bounded prior
// projection only outside the observed extended-white domain.
function rowWords(m){
 const {white,black,saturation,fill}=m,f=Math.fround;
 const b=Math.min(1,white),qualified=white<=f(1.15),a=qualified?nativeWindowAffineMatrix(f(white),f(black),f(saturation)):nativeAffineMatrix(b,black,saturation).slice();
 if(!qualified){
  const extra=f(f(white)-f(b)),luma=Array.from(new Float32Array(new Uint32Array([0x3e59b3d0,0x3f371759,0x3d93dd98]).buffer));
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)a[i*5+j]=f(a[i*5+j]+f(extra*luma[j]));
 }
 const scale=f(1-f(fill[3]));
 const out=new Array(12);
 for(let i=0;i<3;i++){
  const j=i*5,k=i*4;
  out[k]=binary16Bits(f(a[j]*scale));out[k+1]=binary16Bits(f(a[j+1]*scale));out[k+2]=binary16Bits(f(a[j+2]*scale));
  out[k+3]=binary16Bits(f(f(a[j+4]*scale)+f(fill[i])));
 }
 return out;
}
function rows(m){return rowWords(m).map(decodeBinary16);}
function filterMatrix(q,k){
 const p="input"+k+"ColorMatrix",c=q[p+"FillColor"]?.components??[0,0,0,0],f=Math.fround;
 const a=k==="Shadow"?f(c[3]+q.inputSDRShadowOpacity):f(c[3]);
 return {white:q[p+"White"],black:q[p+"Black"],saturation:q[p+"Saturation"],fill:[...c.slice(0,3).map(x=>f(decodeSRGB(x)*c[3])),a]};
}
const half=x=>decodeBinary16(binary16Bits(Math.fround(x)));
// Native menu CAFilter scalar families, constrained by six independent Oracle
// cases plus two three-item controls. The clamp continuation outside witnesses
// is a bounded extension; no unrestricted private parameter selector is claimed.
export function menuFilterScalars(scheme,size){
 if(!["light","dark"].includes(scheme)||!vec(size,2)||size.some(x=>x<4||x>16384))throw RangeError("Invalid logical menu size");
 const d=Math.min(...size),dark=scheme==="dark",f=Math.fround;
 const radius=Math.min(4,Math.max(4/3,(d+8)/42)),v=clamp((d-64)/96),z=clamp((d-48)/112),sdr=f(f(.24)*f(radius/4));
 return freeze({d,radius,innerAmount:Math.max(-60,-.8*d),innerHeight:Math.min(20,.25*d),outerAmount:.2*d,outerHeight:.125*d,
  shadowAmount:Math.min(75,.625*d),shadowHeight:.4*d,shadowBlurRadius:v>0?40:0,shadowOpacity:f((dark?.4:.5)-z*(dark?.15:.25)),shadowVibrancy:f(v),
  sdrShadow:sdr,shadowBaseAlpha:f(sdr+(dark?0:f(.12))),bleedAmount:.35*d,bleedHeight:.35*d,bleedBlurRadius:v>0?.7*d:0,bleedOpacity:f(v*(dark?.8:.5)),
  blurDistance:-d*.5,scale:.25,rowScale:.125,rowBlur:30,rowRadius:7,rowFillOpacity:.75});
}
// Exact active lanes at all eight retained same-input native replays. Prefix
// and source-dependent displacement are intentionally not reconstructed.
export function menuReplayBytes(scheme,size,selectedSurfaceScale=.25){
 const q=menuFilterScalars(scheme,size),f=Math.fround;
 if(!Number.isFinite(selectedSurfaceScale)||selectedSurfaceScale<=0||selectedSurfaceScale>1)throw RangeError("Invalid menu source scale");
 const bytes=captureBytes(MENU_REPLAY_TEMPLATES[scheme+"-3"]),d=new DataView(bytes.buffer,48);
 const put=(i,x)=>d.setFloat32(i,x,true),halfPut=(i,x)=>d.setUint16(i,binary16Bits(f(x)),true);
 const factor=f(f(selectedSurfaceScale)*f(1.6)),aux=(r,o)=>o===0?0:f(f(f(r)*.5)*factor);
 put(16,q.innerAmount);put(20,1/q.innerHeight);put(24,q.outerAmount);put(28,1/q.outerHeight);
 put(40,observedBlurWord(q.radius,1,selectedSurfaceScale));put(44,aux(q.bleedBlurRadius,q.bleedOpacity));
 put(48,q.bleedAmount);put(52,1/q.bleedHeight);put(56,q.shadowAmount);put(60,1/q.shadowHeight);put(72,aux(q.shadowBlurRadius,q.shadowOpacity));
 put(152,q.shadowVibrancy);put(156,q.shadowBaseAlpha);halfPut(168,q.blurDistance);halfPut(180,q.bleedOpacity);halfPut(190,q.shadowOpacity);
 const shadow=nativeFaceMatrix({white:scheme==="dark"?.5:1,black:0,saturation:scheme==="dark"?1:1.8,premultipliedFill:[0,0,0,q.shadowBaseAlpha]}).nativeFaceBinding;
 bytes.set(Uint8Array.from(shadow.match(/../g),v=>parseInt(v,16)),176);
 return bytes;
}
// Native SwiftUI slider lift graph, sampled at multiple logical heights.
 // Full owned window-root traces: shared lift background operands.
// Native zero-height shadow displacement is inactive (shadowFaceOpacity=0);
// continuous source remapping and highlight/foreground producers remain bounded.
export function sliderThumbOptics(scheme,size,sourceRect,edr=1,scale=1){
 if(!["dark","light"].includes(scheme)||!vec(size,2)||size.some(x=>x<=0)||!rect(sourceRect)||!Number.isFinite(edr)||edr<0||!(scale>0&&scale<=1))throw RangeError("Invalid slider lift operands");
 const d=Math.min(...size),h=size[1];
 const uniforms={displacementMatrix:[1/sourceRect[2],0,0,-1/sourceRect[3]],innerAmount:-.5*d,innerHeight:.18*d,outerAmount:0,outerHeight:1,outerStart:-1,outerEnd:-.5,blurWord:observedBlurWord(2,1,scale),shadowAmount:.25*d,shadowHeight:1e-6,shadowOffset:[0,-7],shadowBlurWord:0,shadowCoverageScale:1/8,faceRows:rows({white:1,black:Math.fround(.1),saturation:1,fill:[0,0,0,0]}),shadowRows:[0xad1f,0x0064,0x8064,0x35c1,0x8007,0xad1f,0x001d,0x3713,0x0045,0x8046,0xad1f,0x386b].map(decodeBinary16),shadowFaceOpacity:0,shadowBaseAlpha:Math.fround(1.08),blurWeights:[0,-.25,-.35009765625,-.199951171875],blurDistances:[-10,0,0,0],faceOpacity:1,shadowDistanceOffset:0,shadowOpacity:half(.18),outerOpacity:0,holdingOpacity:1,holdingStart:-1,holdingEnd:-.5,holdingWhite:half(.97),clampLimit:0,preserveHue:false,complex:true,edr};
 const bleed={rows:[1,0,0,0,0,1,0,0,0,0,1,0],amount:0,height:1,blurWord:0,start:1,end:0,opacity:0,darken:scheme==="light"?[1,0]:[-1,1]};
 const angle=-Math.PI/12;
 const foreground={displacementMatrix:uniforms.displacementMatrix,refractionAmount:0,refractionInvHeight:0,refractionOffset:0,refractionAngle:[1,0],aberrationAmount:h/19,aberrationInvHeight:0,aberrationOffset:h/1.8,aberrationAngle:[Math.cos(angle),Math.sin(angle)],edgeStart:-h*.2,edgeEnd:0,edgeOpacityStart:1,edgeOpacityEnd:0,edr};
 validateAirUniforms(uniforms);validateAirBleed(bleed);
 return freeze({uniforms,bleed,foreground,sourceRect:sourceRect.slice(),scope:"Observed native lift encoder background operands; continuous remap, zero-height inactive shadow, foreground source and masks remain bounded",captured:false});
}
// Settled, freshly mounted ordinary 2x wrappers. Native delegate words,
 // not arbitrary source RGB, drive the recovered observer/descriptor path.
function resolvedWrapperAppearance(scheme,active,size,feedback){
 if(!["dark","light"].includes(scheme)||typeof active!=="boolean"||!vec(size,2)||size[0]<size[1]||size[0]>200||![16,20,24,28].includes(size[1])||
    !feedback||feedback.freshMount!==true||feedback.settled!==true||typeof feedback.contextGamma!=="number"||!Number.isFinite(Math.fround(feedback.contextGamma))||Math.fround(feedback.contextGamma)<=0)
  throw RangeError("Expected settled fresh-mount wrapper and explicit finite Context gamma");
 const f=Math.fround,q=nativeBackdropObserverTarget(feedback.notification),light=q>=(scheme==="dark"?29/32:7/32),branch=light?"light":"dark";
 const clip=(x,a,b)=>Math.max(f(a),Math.min(f(b),x));
 const white=active?clip(f(q+.45),.45,light?1.03:.9):clip(f(q+(light?.4:.5)),.5,light?.97:.9);
 const black=active?clip(f(q-f(.15)),.1,.85):clip(f(q-(light?f(.2):f(f(.15)-f(.05)))),.1,.8);
 const alpha=light?clip(f(.25+f(f(1-f(q-.3)/.7)*(f(.6)-.25))),.25,.6):clip(f(.25+f(q*5/14)),.25,.5);
 const lo=f(.4),hi=f(.95),a=f(.3),b=f(.18);
 const rawShadowAlpha=light?(q>hi?f(.05):clip(f(b+f((1-f(q-lo)/f(hi-lo))*(a-b))),.18,.3)):0;
 const scalars=nativeMaterialScalars("regular",branch,active?"active":"inactive",size[1],size[1],2);
 const matrix=(w,b,s,a=0,whiteFill=false)=>({white:f(w),black:f(b),saturation:f(s),premultipliedFill:[whiteFill?a:0,whiteFill?a:0,whiteFill?a:0,a].map(f)});
 const face=matrix(white,black,1,alpha,light),shadow=matrix(light?1:.5,0,light?1.8:1,f(rawShadowAlpha+scalars.filter.sdrShadowOpacity)),bleed=matrix(light?1:.5,light?.9:0,light?1.2:1);
 return freeze({notification:feedback.notification,target:q,branch,active,face,shadow,bleed,rawShadowAlpha,clamp:nativeWindowFaceClamp(white),scalars});
}
function settledWrapperBinding(scheme,{sourceRect,sourceDimensions,size,edr,selectedSurfaceScale,windowActive,wrapperFeedback}){
 const a=resolvedWrapperAppearance(scheme,windowActive,size,wrapperFeedback);
 if(!vec(sourceDimensions,2)||!sourceDimensions.every(v=>Number.isSafeInteger(v)&&v>0&&v<=0xffffffff))throw RangeError("Explicit wrapper source dimensions required");
 // Complete known background fields, with a zero-initialized base payload
 // (no sampled/analytic shape prefix is claimed). The portable logical map
 // replaces the encoder's resource-space displacement as in other controls.
 const q={layout:"base224",edr,sourceDimensions,transformScale:1,selectedSurfaceScale:selectedSurfaceScale??.25,shadowOffset:[0,a.active?8:0],face:a.face,shadow:a.shadow,bleed:a.bleed,bleedDarken:a.branch==="light",clamp:a.clamp,gamma:wrapperFeedback.contextGamma,resolvedAuxiliaryBlurWords:[0,0]};
 const b=resolveWindowMaterialBinding(unpackNativeBindingV1(new Uint8Array(224),"base224"),q,a.scalars);
 const uniforms={...b.uniforms,displacementMatrix:[1/sourceRect[2],0,0,-1/sourceRect[3]]};
 validateAirUniforms(uniforms);
 return freeze({uniforms,bleed:b.bleed,sourceRect:sourceRect.slice(),resolvedWrapper:a,captured:false,scope:"Owned fresh-mount settled wrapper descriptor and shared binding arithmetic; host notification, Context gamma and source mapping explicit; not a native framebuffer or arbitrary feedback producer"});
}
export function nativeControlOptics(profile,scheme,{sourceRect,pressed=false,edr=1,face=null,selectedSurfaceScale=null,captured=true,size=null,wrapperFeedback,windowActive=true,sourceDimensions}={}){
 if(!rect(sourceRect)||!["light","dark"].includes(scheme)||!["regular","clear","prominent","menu","slider-thumb","control-wrapper","toolbar-wrapper"].includes(profile)||typeof pressed!=="boolean"||typeof captured!=="boolean"||!Number.isFinite(edr)||edr<0)throw RangeError("Invalid control optical context");
 if(wrapperFeedback!==undefined){
  if(profile!=="control-wrapper"||face!==null)throw RangeError("Settled wrapper feedback cannot be combined with another optical route");
  return settledWrapperBinding(scheme,{sourceRect,sourceDimensions,size,edr,selectedSurfaceScale,windowActive,wrapperFeedback});
 }
 if(profile==="toolbar-wrapper"){
  const b=nativeControlOptics("control-wrapper","dark",{sourceRect,edr,selectedSurfaceScale,size:size??[184.5,36],face:face??{white:Math.fround(.5676470398902893),black:Math.fround(.1),saturation:Math.fround(1.3),fill:[0,0,0,0]}});
  const dimensions=size??[184.5,36];
  // Active toolbar encoder witnesses at three distinct intrinsic widths:
  // the half-scale selection and SDR shadow fill survive scheme/press changes.
  // Preserve the explicit scale/face paths and the unqualified geometry route.
  const admitted=windowActive===true&&face===null&&dimensions[1]===36&&[184.5,280.5,318].includes(dimensions[0]);
  const uniforms={...b.uniforms,blurWord:observedBlurWord(2/3,1,selectedSurfaceScale??(admitted?.5:.25)),shadowRows:admitted?b.uniforms.shadowRows:rows({white:.5,black:0,saturation:1,fill:[0,0,0,0]}),shadowCoverageScale:admitted?Math.fround(1/24):b.uniforms.shadowCoverageScale};
  return freeze({...b,uniforms,scope:admitted?"Observed active toolbar platter binding at intrinsic 36pt geometry; logical source mapping remains bounded":"Native toolbar platter graph at 36pt; adaptive face and other sizes are bounded",captured:false});
 }
 if(profile==="control-wrapper"){
  const dark=scheme==="dark";
  const b=nativeControlOptics("menu",scheme,{sourceRect,edr,selectedSurfaceScale,size:size??[169.5,24]});
  const f=face??(dark?{white:Math.fround(.9),black:Math.fround(.44375),saturation:1,fill:[0,0,0,Math.fround(.4620535969734192)]}:{white:Math.fround(1.0125),black:Math.fround(.4125),saturation:1,fill:[.46875,.46875,.46875,.46875]});
  if(!vec(f.fill,4)||!f.fill.every(unit)||f.fill.slice(0,3).some(x=>x>f.fill[3])||!Number.isFinite(f.white)||f.white<0||f.white>1.2||!unit(f.black)||!Number.isFinite(f.saturation)||f.saturation<0||f.saturation>2)throw RangeError("Invalid resolved wrapper face");
  const uniforms={...b.uniforms,faceRows:rows(f),clampLimit:half(dark?1:1.028672456741333),shadowCoverageScale:1/24,shadowOffset:[0,-8],shadowOpacity:half(dark?.4:.5),shadowFaceOpacity:0,shadowBaseAlpha:dark?Math.fround(.08):Math.fround(.2645454704761505+.08),shadowRows:rows({white:dark?.5:1,black:0,saturation:dark?1:Math.fround(1.8),fill:[0,0,0,dark?Math.fround(.08):Math.fround(.2645454704761505+.08)]}),holdingOpacity:1,holdingWhite:half(.97)};
  validateAirUniforms(uniforms);
  return freeze({...b,uniforms,scope:"Owned explicit glassEffect wrapper graph; size continuation and backdrop-dependent face projection are bounded",captured:false});
 }
 if(profile==="slider-thumb"){if(face!==null)throw RangeError("Slider lift face is fixed; supply resolved binding instead");return sliderThumbOptics(scheme,size??[25,20],sourceRect,edr,selectedSurfaceScale??1);}
 const p=CONTROL_EVIDENCE.profiles[profile+"-"+scheme],hex=BUTTON_CAPTURES[profile+"-"+scheme+"-"+pressed];
 if(profile==="menu"){
  const menuSize=size??p.size,bytes=menuReplayBytes(scheme,menuSize,selectedSurfaceScale??.25);
  if(face!==null){
   if(!vec(face.fill,4)||!face.fill.every(unit)||face.fill.slice(0,3).some(x=>x>face.fill[3])||!Number.isFinite(face.white)||face.white<0||face.white>1.2||!unit(face.black)||!Number.isFinite(face.saturation)||face.saturation<0||face.saturation>2)throw RangeError("Invalid resolved control face");
   const words=rowWords(face);
   const d=new DataView(bytes.buffer);words.forEach((x,i)=>d.setUint16(128+2*i,x,true));
  }
  const b=decodeAirBackgroundUniforms(bytes,{layout:"sdf264",edr});
  return freeze({uniforms:{...b.uniforms,displacementMatrix:[1/sourceRect[2],0,0,-1/sourceRect[3]]},bleed:b.bleed,sourceRect:sourceRect.slice(),scope:"Menu scalar family and owned same-input native shader replays; explicit logical source remap, offscreen context and general-size extension",captured:false});
 }

 if(captured&&hex&&selectedSurfaceScale===null&&(face===null||Number.isFinite(face.white)&&face.white<=Math.fround(1.15))){
  const bytes=captureBytes(hex),d=new DataView(bytes.buffer,48);
  if(d.getUint16(180,true)===0&&!Number.isFinite(d.getFloat32(52,true)))d.setFloat32(52,1,true);
  if(d.getUint16(190,true)===0&&!Number.isFinite(d.getFloat32(76,true)))d.setFloat32(76,0,true);
  // A host-resolved adaptive face patches only its twelve half words.
  // All other captured optical operands remain authoritative.
  if(face!==null){
   if(!vec(face.fill,4)||!face.fill.every(unit)||face.fill.slice(0,3).some(x=>x>face.fill[3])||face.white<0||!unit(face.black)||!Number.isFinite(face.saturation)||face.saturation<0||face.saturation>2)throw RangeError("Invalid resolved control face");
   rowWords(face).forEach((x,i)=>d.setUint16(80+2*i,x,true));
  }
  const b=decodeAirBackgroundUniforms(bytes,{layout:"sdf264",edr});
  const u={...b.uniforms,displacementMatrix:[1/sourceRect[2],0,0,-1/sourceRect[3]]},bleed={...b.bleed};
  if(size!==null&&size!==undefined&&(!vec(size,2)||size.some(x=>x<=0)))throw RangeError("Invalid button size");
  const dim=size?Math.min(...size):24,qualified=[13,20,24,28,36].includes(dim);
  if(qualified&&dim!==24){
   const clear=profile==="clear",reciprocal=h=>1/Math.fround(1/h);
   Object.assign(u,{innerAmount:Math.fround((clear?-1:-.8)*dim),innerHeight:reciprocal((clear?.36:.25)*dim),outerAmount:Math.fround(.2*dim),outerHeight:reciprocal(.125*dim),shadowAmount:Math.fround(.625*dim),shadowHeight:reciprocal(.4*dim),blurDistances:[-.5*dim,-1,0,0]});
   if(!clear)Object.assign(bleed,{amount:Math.fround(.35*dim),height:reciprocal(.35*dim)});
  }
  return freeze({uniforms:u,bleed,sourceRect:sourceRect.slice(),scope:face!==null?"Captured button template with explicit host-resolved native face; no automatic feedback or timing claim":dim===24?"Native owned button binding, host source extent remapped":qualified?"Native mounted button size geometry projected onto retained binding; adaptive state/scale unresolved":"Normal-size portable fallback; unqualified dimensions",captured:dim===24&&face===null});
 }
 // Explicit non-menu graph fallback projected into the existing continuous AIR ABI.
 // Source scale, clamp gamma and auxiliary blur remain bounded host conventions;
 // the observed linear-context appearance transport is now independently joined.
 const q=p.filter,scale=selectedSurfaceScale??(profile==="clear"?.5:.25);
 if(!Number.isFinite(scale)||scale<=0||scale>1)throw RangeError("Invalid control source scale");
 const f=face??filterMatrix(q,"Face"),sh=filterMatrix(q,"Shadow");
 if(!vec(f.fill,4)||!f.fill.every(unit)||f.fill.slice(0,3).some(x=>x>f.fill[3])||!Number.isFinite(f.white)||f.white<0||f.white>1.2||!unit(f.black)||!Number.isFinite(f.saturation)||f.saturation<0||f.saturation>2)throw RangeError("Invalid resolved control face");
 const uniforms={displacementMatrix:[1/sourceRect[2],0,0,-1/sourceRect[3]],innerAmount:Math.fround(q.inputInnerRefractionAmount),innerHeight:1/Math.fround(1/q.inputInnerRefractionHeight),outerAmount:Math.fround(q.inputOuterRefractionAmount),outerHeight:1/Math.fround(1/q.inputOuterRefractionHeight),outerStart:-1,outerEnd:-.5,blurWord:observedBlurWord(q.inputBlurRadius,1,scale),shadowAmount:q.inputShadowAmount,shadowHeight:q.inputShadowHeight,shadowOffset:[0,-8],shadowBlurWord:q.inputShadowBlurRadius*.2,shadowCoverageScale:1/q.inputShadowRadius||0,faceRows:rows(f),shadowRows:rows(sh),shadowFaceOpacity:q.inputShadowVibrancyContribution,shadowBaseAlpha:sh.fill[3],blurWeights:[1,.5,0,-.5],blurDistances:[q.inputBlurDistance0,-1,0,0],faceOpacity:1,shadowDistanceOffset:q.inputShadowDistanceOffset,shadowOpacity:half(q.inputShadowOpacity),outerOpacity:half(q.inputRefractionOpacity),holdingOpacity:1,holdingStart:-1,holdingEnd:-.5,holdingWhite:half(q.inputSDRHoldingToneWhite),clampLimit:half(q.inputClamp),preserveHue:false,complex:true,edr};
 if(!Number.isFinite(uniforms.shadowCoverageScale))uniforms.shadowCoverageScale=0;
 const bleed={rows:rows(filterMatrix(q,"Bleed")),amount:q.inputBleedAmount,height:q.inputBleedHeight||1,blurWord:q.inputBleedBlurRadius*.2,start:1,end:0,opacity:half(q.inputBleedOpacity),darken:q.inputBleedDarkenBlend?[1,0]:[-1,1]};
 validateAirUniforms(uniforms);validateAirBleed(bleed);
 return freeze({uniforms,bleed,sourceRect:sourceRect.slice(),scope:"Measured graph, projected unjoined optical operands; explicit resolved binding may replace this",captured:false});
}
const sliderMatrixWords={dark:["711b0140cdcca4bf4aea04be00000000999919bf6f8184be64aa403fea04b4bd000000007958a8bd5cfe43bef8c224bfae47913f00000000cccc4c3e0000000000000000000000000000803f00000000","86c9a43fe61d37bf2aa993bd000000000000403fd0b359bea7e8483f98dd93bd000000000000403f07ce59becb1037bf26c2b63f000000000000403f0000000000000000000000000000803f00000000"],light:["711b0140cdcca4bf4aea04be00000000999919bf6f8184be64aa403fea04b4bd000000007958a8bd5cfe43bef8c224bfae47913f00000000cccc4c3e0000000000000000000000000000803f00000000","b515a33f5c8f42bf76e09cbd000000000000903f545267be31773d3fe3149dbd000000000000903f8b6c67be408242bfb12eb63f000000000000903f0000000000000000000000000000803f00000000"]};
const wrappedMatrixInputs={"glass-segmented-dark":[{"inputColorMatrix":"0000803f0000000000000000000000000000803f000000000000803f00000000000000000000803f00000000000000000000803f000000000000803f0000000000000000000000000ad7a33d00000000","inputBackdropAware":true,"inputClamp":1},{"inputColorMatrix":"b24b4c3fa4f42dbf09528cbd000000003433733f67cd4ebefa1fa43eb17e8cbd000000003433733fcbde4ebe63ec2dbfe3706e3f000000003533733f0000000000000000000000008fc2f53c00000000","inputBackdropAware":true,"inputClamp":null},{"inputColorMatrix":"0000803f0000000000000000000000000000803f000000000000803f00000000000000000000803f00000000000000000000803f000000000000803f0000000000000000000000000ad7a33d00000000","inputBackdropAware":true,"inputClamp":1},{"inputColorMatrix":"0000803f0000000000000000000000000000803f000000000000803f00000000000000000000803f00000000000000000000803f000000000000803f0000000000000000000000003333733f00000000","inputBackdropAware":true,"inputClamp":1},{"inputColorMatrix":"0000803f0000000000000000000000000000803f000000000000803f00000000000000000000803f00000000000000000000803f000000000000803f0000000000000000000000000ad7a33d00000000","inputBackdropAware":true,"inputClamp":1},{"inputColorMatrix":"0000803f0000000000000000000000000000803f000000000000803f00000000000000000000803f00000000000000000000803f000000000000803f0000000000000000000000003333733f00000000","inputBackdropAware":true,"inputClamp":1},{"inputColorMatrix":"7e8c2940121497bfd781f3bd000000009999193ef38eb3be7bf2e83f211ff4bd000000009999193e2aa9b3bef60697bfaa603840000000009999193e0000000000000000000000000000803f00000000","inputBackdropAware":null,"inputClamp":1}],"glass-segmented-light":[{"inputColorMatrix":"0000803f000000000000000000000000000080bf000000000000803f0000000000000000000080bf00000000000000000000803f00000000000080bf0000000000000000000000000ad7233d00000000","inputBackdropAware":true,"inputClamp":1},{"inputColorMatrix":"58044f3f12cd24bf5bed84bd0000000000000000d0ea43be1c6fb63e031a85bd00000000000000b334fc43bed2c424bf785d6f3f00000000000000000000000000000000000000008fc2f53c00000000","inputBackdropAware":true,"inputClamp":null},{"inputColorMatrix":"0000803f000000000000000000000000000080bf000000000000803f0000000000000000000080bf00000000000000000000803f00000000000080bf0000000000000000000000000ad7a33d00000000","inputBackdropAware":true,"inputClamp":1},{"inputColorMatrix":"0000803f000000000000000000000000000080bf000000000000803f0000000000000000000080bf00000000000000000000803f00000000000080bf0000000000000000000000000000803f00000000","inputBackdropAware":true,"inputClamp":1},{"inputColorMatrix":"0000803f000000000000000000000000000080bf000000000000803f0000000000000000000080bf00000000000000000000803f00000000000080bf0000000000000000000000000ad7a33d00000000","inputBackdropAware":true,"inputClamp":1},{"inputColorMatrix":"0000803f000000000000000000000000000080bf000000000000803f0000000000000000000080bf00000000000000000000803f00000000000080bf0000000000000000000000000000803f00000000","inputBackdropAware":true,"inputClamp":1},{"inputColorMatrix":"3ee8993fe02d80bf16d9cebd000000006666663f075f98be9b55ff3e840dcfbd000000006666663f226c98be522780bf270fb33f000000006666663f0000000000000000000000000000803f00000000","inputBackdropAware":null,"inputClamp":1}],"glass-toggle-dark":[{"inputColorMatrix":"0000803f0000000000000000000000000000803f000000000000803f00000000000000000000803f00000000000000000000803f000000000000803f0000000000000000000000000ad7a33d00000000","inputBackdropAware":true,"inputClamp":1},{"inputColorMatrix":"7e8c2940121497bfd781f3bd000000009999193ef38eb3be7bf2e83f211ff4bd000000009999193e2aa9b3bef60697bfaa603840000000009999193e0000000000000000000000000000803f00000000","inputBackdropAware":null,"inputClamp":1}],"glass-toggle-light":[{"inputColorMatrix":"0000803f000000000000000000000000000080bf000000000000803f0000000000000000000080bf00000000000000000000803f00000000000080bf0000000000000000000000000ad7a33d00000000","inputBackdropAware":true,"inputClamp":1},{"inputColorMatrix":"3ee8993fe02d80bf16d9cebd000000006666663f075f98be9b55ff3e840dcfbd000000006666663f226c98be522780bf270fb33f000000006666663f0000000000000000000000000000803f00000000","inputBackdropAware":null,"inputClamp":1}]};
export function nativeControlMatrix(profile,scheme,index){
 if(profile==="glass-segmented"||profile==="glass-toggle"){const a=wrappedMatrixInputs[profile+"-"+scheme];if(!a||!integer(index,a.length))throw RangeError("Unknown wrapped control matrix");const x=a[index];return freeze({...matrixInput(x),backdropAware:x.inputBackdropAware});}
 if(profile==="toggle-thumb")profile="slider-thumb";
 if(profile==="slider-thumb"){const hex=sliderMatrixWords[scheme]?.[index];if(!hex||!Number.isInteger(index))throw RangeError("Unknown slider lift matrix");const m=matrixInput({inputColorMatrix:hex,inputClamp:1});return freeze({...m,backdropAware:null});}
 const p=CONTROL_EVIDENCE.profiles[profile+"-"+scheme];if(!p||!integer(index,p.matrices.length))throw RangeError("Unknown control matrix");
 return freeze({matrix:captureMatrix(p.matrices[index].inputColorMatrix),backdropAware:p.matrices[index].inputBackdropAware,clampLimit:p.matrices[index].inputClamp});
}
// Foreground labels, glyphs and symbol masks are resolved by the host. Same
// measured matrix can be evaluated by the CPU or existing WebGPU appearance evaluator.
function matrixInput(x){if(!x)return null;return {matrix:captureMatrix(x.inputColorMatrix),clampLimit:x.inputClamp??0};}
function buttonAppearance(style,scheme,pressed,enabled,resolved){
 const m=BUTTON_MATRICES[(!enabled&&style==="prominent"?"regular":style)+"-"+scheme+"-"+pressed],text=matrixInput(m.text),overlay=matrixInput(m.overlay);
 if(!enabled)text.matrix[18]=Math.fround(scheme==="dark"?.28:.3);
 if(resolved!==undefined){
  const a=nativeButtonAppearance(scheme,pressed,resolved);
  text.matrix=[...a.textMatrix];
  if(overlay&&a.overlay)overlay.matrix=[...a.overlay.matrix];
 }
 return {text,overlay,tint:matrixInput(m.tint)};
}
export function glassSegmentLayerMatrix(scheme,role){
 if(role==="base")return nativeControlMatrix("glass-segmented",scheme,0);
 if(role==="base-2"||role==="selected-inactive-1")return nativeControlMatrix("glass-segmented",scheme,1);
 if(["selected-1","selected-inactive-0","press","press-2"].includes(role)||role.startsWith("divider-")){
  const m=nativeControlMatrix("glass-segmented",scheme,0),matrix=[...m.matrix];matrix[18]=Math.fround(.08);return freeze({...m,matrix});
 }
 return null;
}
function controlLayerMatrix(kind,scheme,role){
 if(kind==="glass-segmented")return glassSegmentLayerMatrix(scheme,role);
 if(kind!=="glass-toggle"||!["toggle-off","toggle-on-1","toggle-inactive-1","toggle-press"].includes(role))return null;
 const m=nativeControlMatrix("glass-toggle",scheme,0),matrix=[...m.matrix];
 matrix[18]=Math.fround(role==="toggle-inactive-1"&&scheme==="light"?.04:.08);
 return freeze({...m,matrix});
}
export function nativeControlForegroundQuery(layout,layer,operands){
 if(layout.kind!=="button"||!["text","overlay","tint"].includes(layer))throw RangeError("Unknown button foreground");
 const m=layout.appearance[layer];
 if(!m)return null;const q={...operands,sampled:[...operands.sampled],...(operands.destination?{destination:[...operands.destination]}:{}),kind:"vibrant",matrix:[...m.matrix],clampLimit:operands.clampLimit??m.clampLimit};
 vibrantColorMatrix(q);return freeze(q);
}

const over=(d,c,opacity=1)=>{const a=c[3]*opacity;return d.map((v,i)=>c[i]*opacity+v*(1-a));};
// Identical source-over arithmetic with the original single float32 store
// per channel. No intermediate rounding or transparent-sample shortcut.
function overPlaneAt(dest,j,src,k,opacity=1){
 const keep=1-src[k+3]*opacity;
 for(let c=0;c<4;c++)dest[j+c]=src[k+c]*opacity+dest[j+c]*keep;
}
// Oracle row graph: normalized monochrome backdrop, soft-light tint, .75 fill.
// Three-node Gaussian quadrature per axis, sigma=radius/2, and the standard
// separable soft-light/luma equations are bounded host approximations.
const rowNodes=[-15*Math.sqrt(3),0,15*Math.sqrt(3)],rowWeights=[1/6,2/3,1/6];
const rowTapWeights=rowWeights.flatMap(a=>rowWeights.map(b=>a*b));
function selectionColor(rgb,tint){
 const l=clamp(.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]),d=l<=.25?((16*l-12)*l+4)*l:Math.sqrt(l);
 return [...tint.slice(0,3).map(t=>.75*t+.25*(t<=.5?l-(1-2*t)*l*(1-l):l+(2*t-1)*(d-l))),1];
}
// Search the exact existing sample lattice, never an inverted coordinate
// approximation. Only a frozen clip permits skipping excluded rows/columns;
// mutable caller layouts retain the original per-sample checks.
function lowerSampleBound(count,coordinate,edge){
 let lo=0,hi=count;
 while(lo<hi){const mid=lo+Math.floor((hi-lo)/2);if(coordinate(mid)<edge)lo=mid+1;else hi=mid;}
 return lo;
}
// Exact packed menu quadrature: retain the unrounded source coordinate,
 // original row-major nine-tap order, and every binary64 accumulation.
async function packedMenuSelection(plane,l,point,n,surface,source,b,sr,gpu,clip,width){
 const [left,top,w,h]=sr,offset=b.uniforms.shadowOffset??[0,0],height=n/width;
 const bounded=clip&&Object.isFrozen(clip);
 const x0=bounded?lowerSampleBound(width,j=>point(j)[0],clip[0]):0;
 const x1=bounded?lowerSampleBound(width,j=>point(j)[0],clip[0]+clip[2]):width;
 const y0=bounded?lowerSampleBound(height,j=>point(j*width)[1],clip[1]):0;
 const y1=bounded?lowerSampleBound(height,j=>point(j*width)[1],clip[1]+clip[3]):height;
 const xs=Float64Array.from({length:(x1-x0)*3},(_,i)=>point(x0+Math.floor(i/3))[0]+rowNodes[i%3]);
 const ys=Float64Array.from({length:(y1-y0)*3},(_,i)=>point((y0+Math.floor(i/3))*width)[1]+rowNodes[i%3]);
 const axes=prepareControlOpticalAxes(surface,xs,ys,field);
 const us=xs.map(x=>(x-left)/w),vs=ys.map(y=>(y-top)/h),sampleSource=source[prepareSourceLattice](us,vs);
 const shadowAxes=offset[0]===0&&offset[1]===0?axes:prepareControlOpticalAxes(surface,xs.map(x=>x+offset[0]),ys.map(y=>y+offset[1]),field);
 const capacity=Math.min(32760,9*(x1-x0)*(y1-y0));
 if(!capacity)return;
 const rows=new Float32Array(capacity*8),sourceRows=new Float64Array(capacity*4);
 const indices=new Uint32Array(capacity/9),out=new Float64Array(capacity/9*3);
 let used=0,rowCount=0;
 const flush=async()=>{
  if(!used)return;
  const rgba=await gpu[controlAirRows](rows.subarray(0,used*8),b.uniforms,b.bleed);
  for(let i=0;i<used;i++){
   const j=i*4,k=Math.floor(i/9)*3,keep=1-rgba[j+3],alpha=rgba[j+3]+sourceRows[j+3]*keep,weight=rowTapWeights[i%9];
   for(let c=0;c<3;c++){const value=rgba[j+c]+sourceRows[j+c]*keep;out[k+c]+=weight*clamp(alpha>0?value/alpha:0);}
  }
  for(let i=0;i<rowCount;i++)plane.set(selectionColor(out.subarray(i*3,i*3+3),l.color),indices[i]*4);
  out.fill(0,0,rowCount*3);used=0;rowCount=0;
 };
 for(let j=y0;j<y1;j++)for(let i=j*width+x0,end=j*width+x1;i<end;i++){
  const [x,y]=point(i);
  if(!bounded&&clip&&(x<clip[0]||x>=clip[0]+clip[2]||y<clip[1]||y>=clip[1]+clip[3])||shellSolidSample(l,x,y)[3]===0)continue;
  indices[rowCount++]=i;
  for(let a=0;a<3;a++)for(let c=0;c<3;c++){
   const xi=(i%width-x0)*3+a,yi=(j-y0)*3+c,px=xs[xi],py=ys[yi],off=used*8,u=us[xi],v=vs[yi];let d;
   if(axes)d=axes.write(xi,yi,rows,off+2);
   else{const g=controlOpticalField(surface,px,py,field),normal=g.opticalNormal??g.gradient??[0,0];d=g.distance;rows[off+2]=normal[0];rows[off+3]=normal[1];}
   const sd=offset[0]===0&&offset[1]===0?d:shadowAxes?shadowAxes.distance(xi,yi):controlOpticalDistance(surface,px+offset[0],py+offset[1],field);
   rows[off]=u;rows[off+1]=v;rows[off+4]=d;rows[off+5]=sd;rows[off+6]=Number(d<=0);rows[off+7]=1;
   if(sampleSource)sampleSource(xi,yi,sourceRows,used*4);else sourceRows.set(source.sample([u,v],0),used*4);used++;
  }
  if(used===capacity)await flush();
 }
 await flush();
}
async function menuSelection(plane,l,point,n,surface,source,b,sr,gpu,clip,width,execution){
 if(execution&&gpu&&typeof gpu[controlAirRows]==="function"&&Object.isFrozen(l)&&(!clip||Object.isFrozen(clip)))return packedMenuSelection(plane,l,point,n,surface,source,b,sr,gpu,clip,width);
 const [left,top,w,h]=sr,offset=b.uniforms.shadowOffset??[0,0],rows=[];
 const packed=execution&&gpu&&typeof gpu[controlAirRows]==="function",batchSize=packed?16384:4096,rowLimit=packed?2048:512;
 const geometry=(x,y)=>packed?controlOpticalField(surface,x,y,field):field(surface,x,y);
 let queries=[],tasks=[];
 const flush=async()=>{
  if(!queries.length)return;
  let results;
  if(packed){
   const input=new Float32Array(queries.length*8);
   for(let i=0;i<queries.length;i++){const p=queries[i],j=i*8;input.set(p.uv,j);input.set(p.normal,j+2);input[j+4]=p.distance;input[j+5]=p.shadowDistance;input[j+6]=p.coverage;input[j+7]=p.shadowShapeOpacity;}
   const rgba=await gpu[controlAirRows](input,b.uniforms,b.bleed);
   results=Array.from({length:queries.length},(_,i)=>({rgba:rgba.subarray(i*4,i*4+4)}));
  }else results=gpu?await gpu.evaluate(queries,b.uniforms,b.bleed):queries.map(p=>evaluateAirBackground(p,b.uniforms,(uv,lod)=>source.sample(uv,lod),b.bleed));
  for(let i=0;i<results.length;i++){
   const [row,weight]=tasks[i],p=queries[i],c=over(source.sample(p.uv,0),results[i].rgba);
   for(let k=0;k<3;k++)row.rgb[k]+=weight*clamp(c[3]>0?c[k]/c[3]:0);
  }
  queries=[];tasks=[];
 };
 // Keep the original increasing row-major sample order and flush thresholds.
 const bounded=clip&&Object.isFrozen(clip),height=n/width;
 const x0=bounded?lowerSampleBound(width,j=>point(j)[0],clip[0]):0;
 const x1=bounded?lowerSampleBound(width,j=>point(j)[0],clip[0]+clip[2]):n;
 const y0=bounded?lowerSampleBound(height,j=>point(j*width)[1],clip[1]):0;
 const y1=bounded?lowerSampleBound(height,j=>point(j*width)[1],clip[1]+clip[3]):1;
 for(let j=y0;j<y1;j++)for(let i=j*width+x0,end=j*width+x1;i<end;i++){
  const [x,y]=point(i);if(!bounded&&clip&&(x<clip[0]||x>=clip[0]+clip[2]||y<clip[1]||y>=clip[1]+clip[3])||shellSolidSample(l,x,y)[3]===0)continue;
  const row={i,rgb:[0,0,0]};rows.push(row);
  for(let a=0;a<3;a++)for(let c=0;c<3;c++){
   const px=x+rowNodes[a],py=y+rowNodes[c],g=geometry(px,py),sd=geometry(px+offset[0],py+offset[1]).distance;
   queries.push({uv:[(px-left)/w,(py-top)/h],normal:g.opticalNormal??g.gradient??[0,0],distance:g.distance,shadowDistance:sd,coverage:Number(g.distance<=0),shadowShapeOpacity:1});
   tasks.push([row,rowWeights[a]*rowWeights[c]]);if(queries.length===batchSize)await flush();
  }
  // Bound temporary memory independently of output dimensions.
  if(rows.length===rowLimit){await flush();for(const r of rows)plane.set(selectionColor(r.rgb,l.color),r.i*4);rows.length=0;}
 }
 await flush();for(const r of rows)plane.set(selectionColor(r.rgb,l.color),r.i*4);
}
// Evaluate each layer at final logical subsamples. Source textures are immutable
// input mips; no pre-rendered optical or animation raster is rescaled.
// LiftPortal V2: the native foreground source is a separate, post-background
// capture. The producer is admitted only on the observed settled half-point
// geometry; the host precomposition and allocation selection remain bounded.
// Actual active toolbar selectors 21/20, 66/43: analytic field -> key/fill
// alpha -> vibrant destination. The corner field is the retained bounded
// half candidate (32 residual mask pixels in the first native replay).
const toolbarHighlightHalf=x=>decodeBinary16(binary16Bits(x));
const toolbarStraightRow=(r,p)=>Math.abs(p[0]-r[0]-r[2]/2)<r[2]/2-29;
const toolbarHighlightMatrix=Object.freeze(Array.from({length:20},(_,i)=>decodeBinary16([0x414c,0xb59c,0xb59d,0,0xbcb9,0x3f48,0xbcb8,0,0xaf9c,0xafa1,0x41c3,0,0,0,0,0x3c00,0x30cd,0x30cd,0x30cd,0][4*(i%5)+Math.floor(i/5)])));
const toolbarHighlightOperands=Object.freeze({key:[1,-(2**-24),0,-.70703125],fill:[-.70703125,1,-(2**-24),0],shaping:[.70703125,.70703125,.7001953125,0],keyColor:[1,1,1,1],fillColor:[1,1,1,1]});
export function toolbarHighlightAlpha(rect,p){
 const [x,y,w,h]=rect,hw=w/2,hh=h/2,lx=p[0]-x-hw,ly=y+hh-p[1];
 if(Math.abs(lx)>hw+1||Math.abs(ly)>hh+1||Math.abs(ly)<hh-3&&Math.abs(lx)<hw-29)return 0;
 const op=Math.abs(lx)>hw-18*1.5286649465560913?21:20;
 const at=(a,b)=>explicitSdfImageCandidateV1(op,[a-x-hw,y+hh-b],[hw,hh],op===21?[0,1,18,0]:[0,0,0,0]);
 const q=at(...p),nd=v=>Math.fround(-toolbarHighlightHalf(v[0])*toolbarHighlightHalf(1/Math.sqrt(toolbarHighlightHalf(toolbarHighlightHalf(v[1]*v[1])+toolbarHighlightHalf(v[2]*v[2])))));
 const d=nd(q),dx=(Math.floor(p[0])%2+2)%2===0?1:-1,dy=(Math.floor(p[1])%2+2)%2===0?1:-1;
 const fw=Math.fround(Math.abs(nd(at(p[0]+dx,p[1]))-d)+Math.abs(nd(at(p[0],p[1]+dy))-d));
 const a=keyFillHighlight({...toolbarHighlightOperands,field:q,fwidth:fw,nativeFiniteAppearance:true,quadDerivativeResolved:true});
 return a.discarded?0:clamp(a.rgba[3]);
}
function toolbarHighlightAdmitted(layout,backdrop,bindings){
 return layout.windowActive===true&&layout.kind==="toolbar-segmented"&&backdrop?.opacity===1&&backdrop.radius===18&&backdrop.rect[3]===36&&[184.5,280.5,318].includes(backdrop.rect[2])&&!Reflect.ownKeys(bindings).length;
}
const liftSourceStage=Symbol("internal LiftPortal background-only stage");
function liftSourcePlan(layout,optical,bindings){
 if(!optical||optical.profile!=="slider-thumb"||!optical.pressed||optical.opacity!==1||layout.windowActive!==true||Reflect.ownKeys(bindings).length)return null;
 const r=optical.rect,[x,y,w,h]=r;
 if(!r.every(v=>Number.isSafeInteger(2*v))||Math.max(Math.abs(x),Math.abs(y))>2**20)return null;
 if(!(layout.kind==="slider"&&[[22.5,17.5],[25,20],[30,25]].some(a=>a[0]===w&&a[1]===h)||layout.kind==="glass-toggle"&&w===50&&h===31))return null;
 const ox=Math.floor(x),oy=Math.floor(y);
 const local=[x-ox,y-oy,w,h],direct=local.every(Number.isInteger);
 // The direct branch has been observed for regular sliders only.
 if(direct&&(layout.kind!=="slider"||w!==25||h!==20))return null;
 // The masked route reuses the earlier fill (or empty track) allocation,
 // in 64-texel increments, or the wrapped switch's 128x64 allocation.
 const prior=layout.solid.find(l=>l.id==="fill-0"&&l.opacity>0)??layout.solid.find(l=>l.id==="track");
 const width=direct?64:layout.kind==="glass-toggle"?128:prior?64*Math.ceil(prior.rect[2]/64):0;
 if(![64,128,192].includes(width))return null;
 const height=64,guard=direct?4:0;
 return {rect:local,sourceRect:[ox,oy,width,height],captureSize:[Math.ceil(local[0]+w)+guard,Math.ceil(local[1]+h)+guard]};
}
// Exact observed finite half-word crop/mask operation. Capture starts at the
// floor of the shape origin. Unwritten allocation padding is never read.
export function liftForegroundWords(rect,width,height,words){
 if(!vec(rect,4)||!rect.every(v=>Number.isSafeInteger(2*v))||rect[0]<0||rect[0]>=1||rect[1]<0||rect[1]>=1||rect[2]<1||rect[3]<1||!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width>4096||height>4096||width<Math.ceil(rect[0]+rect[2])||height<Math.ceil(rect[1]+rect[3])||!(words instanceof Uint16Array)||words.length!==width*height*4)throw RangeError("Invalid LiftPortal capture");
 if(!words.every((w,i)=>(w&0x7c00)!==0x7c00&&(i%4!==3||w<=0x3c00||w===0x8000)))throw RangeError("Invalid LiftPortal capture words");
 const [x,y,w,h]=rect;
 if(rect.every(Number.isInteger))return words.slice();
 const out=new Uint16Array(words.length),mx=Math.floor(w)-1,my=Math.floor(h)-1;
 for(let j=0;j<Math.ceil(y+h);j++)for(let i=0;i<Math.ceil(x+w);i++){
  const a=Math.max(0,Math.min(i+1,x+w)-Math.max(i,x))*Math.max(0,Math.min(j+1,y+h)-Math.max(j,y));
  const from=(Math.min(j,my)*width+Math.min(i,mx))*4,to=(j*width+i)*4;
  if(a===1){out[to]=words[from];out[to+1]=words[from+1];out[to+2]=words[from+2];out[to+3]=words[from+3];}
  else for(let k=0;k<4;k++)out[to+k]=binary16Bits(decodeBinary16(words[from+k])*a);
 }
 return out;
}
async function prepareLiftForeground(layout,scene,src,plan){
 const sr=plan.sourceRect,[ox,oy,width,height]=sr,[cw,ch]=plan.captureSize;
 // Upstream host scene/control composition is not a claim of native pixel
 // equality. Use the same portable background renderer without foreground.
 const layer=await renderNativeControlFrame(layout,scene,{origin:[ox,oy],width:cw,height:ch,density:1,magnification:1,samples:1},{backend:"cpu",source:src,[liftSourceStage]:true});
 const words=new Uint16Array(width*height*4),r=src.sourceRect;
 for(let i=0;i<cw*ch;i++){
  const x=i%cw,y=Math.floor(i/cw),j=(y*width+x)*4;
  const c=src.source.sample([(ox+x+.5-r[0])/r[2],(oy+y+.5-r[1])/r[3]],0),a=layer[i*4+3];
  for(let k=0;k<4;k++){
   const v=layer[i*4+k]+c[k]*(1-a),word=binary16Bits(v);
   if(!Number.isFinite(v)||Math.abs(v)>65504||(word&0x7c00)===0x7c00||k===3&&word>0x3c00&&word!==0x8000)return null;
   words[j+k]=word;
  }
 }
 const masked=liftForegroundWords(plan.rect,width,height,words);
 // The retained crop is half-word exact. Interpolation stays on the
 // portable continuous sampler until the actual foreground sampler state
 // and full native source addressing are qualified.
 return {source:new AirMipSource([{width,height,values:Float64Array.from(masked,decodeBinary16)}]),sourceRect:sr};
}
const liftCaptureIdentities=new WeakMap();let nextLiftCaptureIdentity=0;
function liftCaptureKey(src,layout,plan){
 let id=liftCaptureIdentities.get(src.source);
 if(id===undefined){id=++nextLiftCaptureIdentity;liftCaptureIdentities.set(src.source,id);}
 return controlExactKey([id,src.sourceRect,src.edr,layout,plan]);
}
async function ownedLiftCapture(layout,scene,src,plan){
 const capture=await prepareLiftForeground(layout,scene,src,plan);
 let gpu=null,closed=false;
 return {capture,async evaluator(){
  if(closed||!capture)throw Error("Lift capture retired");
  return gpu??=createAirOpticsEvaluator(capture.source,{reuse:true});
 },dispose(){closed=true;if(gpu)void gpu.then(g=>g.dispose(),()=>{});}};
}
export async function renderNativeControlFrame(layout,scene,viewport,{backend="auto",source=null,bindings={},foregroundCoverage,[controlExecution]:execution=null,[liftSourceStage]:backgroundOnly=false}={}){
 if(!layout||!Array.isArray(layout.solid)||!Array.isArray(layout.glass)||!["auto","cpu","gpu"].includes(backend)||layout.solid.length>512||layout.glass.length>1)throw RangeError("Invalid control frame");
 for(const l of layout.solid){if(l.kind!=="solid"||!rect(l.rect)||!vec(l.color,4)||!l.color.every(unit)||!unit(l.opacity)||!Number.isFinite(l.radius)||l.radius<0||l.radius>Math.min(l.rect[2],l.rect[3])/2||l.segment||l.ring||l.shadowSigma!==undefined&&(!Number.isFinite(l.shadowSigma)||l.shadowSigma<=0||l.shadowSigma>16384))throw RangeError("Invalid control layer");}
 if(foregroundCoverage!==undefined&&(layout.kind!=="button"||typeof foregroundCoverage!=="function"))throw TypeError("Button foreground requires a host coverage function");
 const v=validateViewport(viewport),n=v.width*v.height,count=v.samples*v.samples;
 if(n*count*(layout.solid.length+layout.glass.length+1+Number(!!layout.backdrop)+Number(foregroundCoverage!==undefined)+7*layout.glass.filter(l=>l.profile==="slider-thumb").length+24*layout.solid.filter(l=>l.shadowSigma).length+9*layout.solid.filter(l=>l.id==="menu-highlight").length)>134217728)throw RangeError("Control sample budget exceeded");
 const out=new Float32Array(n*4),world=Math.max(1,...layout.rect.map(Math.abs),...v.origin.map(Math.abs));
 if(world*Number.EPSILON*16>v.pixel/16)throw RangeError("Control coordinate precision exhausted");
 const optical=layout.glass[0],backdrop=layout.backdrop??null;
 const menuClip=layout.regions?.menuClip;
 if(menuClip&&(!rect(menuClip)||layout.kind!=="dropdown"||optical?.profile!=="menu"||menuClip[0]!==optical.rect[0]||menuClip[2]!==optical.rect[2]||menuClip[1]<optical.rect[1]||menuClip[1]+menuClip[3]>optical.rect[1]+optical.rect[3]))throw RangeError("Invalid menu clip");
 const paintLayers=layout.kind==="slider"?layout.solid.map(sliderTrackPaint):layout.solid;if(layout.wrapperFeedback!==undefined&&(!["glass-toggle","glass-segmented"].includes(layout.kind)||backdrop?.profile!=="control-wrapper"))throw RangeError("Settled wrapper feedback requires an ordinary glass wrapper");for(const layer of [optical,backdrop])if(layer&&(!rect(layer.rect)||!unit(layer.opacity)||!Number.isFinite(layer.radius)||layer.radius<0||layer.radius>Math.min(layer.rect[2],layer.rect[3])/2))throw RangeError("Invalid control optical layer");
 const src=optical||backdrop?(source??shellSourceFromScene(scene)):null;
 if((optical||backdrop)&&(!(src.source instanceof AirMipSource)||!rect(src.sourceRect)))throw RangeError("Invalid control source");
 const toolbarHighlight=toolbarHighlightAdmitted(layout,backdrop,bindings);
 const liftPlan=backgroundOnly?null:liftSourcePlan(layout,optical,bindings);
 const captureKey=liftPlan&&execution&&source===null&&generatedControlLayouts.has(layout)&&Object.isFrozen(src)&&Object.isFrozen(src.sourceRect)&&foregroundCoverage===undefined?liftCaptureKey(src,layout,liftPlan):null;
 const liftCapture=captureKey!==null?await execution.get("lift-capture",captureKey,()=>ownedLiftCapture(layout,scene,src,liftPlan)):null;
 const liftSource=liftCapture?liftCapture.capture:liftPlan?await prepareLiftForeground(layout,scene,src,liftPlan):null;
 // Resolve once per logical frame, not once per output subsample.
 let wrapperBinding=null,wrapperSurface=null;
 if(backdrop){
  const feedback=layout.wrapperFeedback;
  wrapperBinding=bindings[backdrop.id]??nativeControlOptics(backdrop.profile,layout.scheme,{sourceRect:src.sourceRect,edr:src.edr??1,size:backdrop.rect.slice(2),windowActive:layout.windowActive,...(feedback===undefined?{}:{wrapperFeedback:feedback,sourceDimensions:[src.source.width,src.source.height]})});
  wrapperSurface=glassEffect({rect:backdrop.rect,shape:"rounded-rectangle",radii:[backdrop.radius,backdrop.radius,backdrop.radius,backdrop.radius],glass:new Glass({scheme:layout.scheme})});
  if(!bindings[backdrop.id]&&feedback===undefined&&backdrop.profile==="control-wrapper"&&layout.windowActive===false){
   const u=inactiveWindowUniforms(wrapperSurface,{sourceRect:src.sourceRect,active:wrapperBinding.uniforms,edr:src.edr??1});
   wrapperBinding={...wrapperBinding,uniforms:{...u,blurWord:observedBlurWord(2,1,.25)},bleed:null};
  }
 }
 // Immutable generated layouts and the privately prepared slider paints
 // have stable classification throughout the final-sample loop.
 const isAbove=l=>l.id==="menu-highlight"||l.id.startsWith("menu-separator-");
 const stablePaint=Object.isFrozen(layout.solid)&&layout.solid.every(Object.isFrozen);
 const preparedLayers=stablePaint?[paintLayers.filter(l=>!isAbove(l)),paintLayers.filter(isAbove)]:null;
 const stableOptical=source===null&&optical&&Object.isFrozen(optical)&&Object.isFrozen(optical.rect)&&Object.isFrozen(layout)&&Object.isFrozen(src)&&Object.isFrozen(src.sourceRect);
 let preparedOpticalBinding,preparedOpticalSurface;
 const makeBinding=()=>nativeControlOptics(optical.profile,layout.scheme,{sourceRect:src.sourceRect,pressed:optical.pressed,edr:src.edr??1,size:optical.rect.slice(2)});
 const makeSurface=()=>glassEffect({rect:optical.rect,shape:"rounded-rectangle",radii:[optical.radius,optical.radius,optical.radius,optical.radius],glass:new Glass({style:optical.profile==="clear"?"clear":"regular",scheme:layout.scheme})});
 const memoAllowed=!!execution&&source===null&&generatedControlLayouts.has(layout)&&Object.getPrototypeOf(bindings)===Object.prototype&&Reflect.ownKeys(bindings).length===0&&(!optical||bindings[optical.id]===undefined)&&(!backdrop||bindings[backdrop.id]===undefined)&&foregroundCoverage===undefined;
 const preparedMatrices=stablePaint&&Object.isFrozen(layout)?new Map():null;
 const paintRoles=layout.kind==="button"&&execution&&stableOptical&&stablePaint&&!bindings[optical.id]&&n<=16384&&(foregroundCoverage===undefined||isControlCoverage(foregroundCoverage))?(foregroundCoverage===undefined?["tint","overlay"]:["tint","overlay","text"]).filter(role=>layout.appearance?.[role]):[];
 const paintTemplates=paintRoles.length&&paintRoles.every(role=>Object.isFrozen(layout.appearance[role])&&Object.isFrozen(layout.appearance[role].matrix))?paintRoles.map(role=>{
  const m=layout.appearance[role],t=new Float32Array(40),limit=m.clampLimit===undefined?0:m.clampLimit;
  vibrantColorMatrix({sourceAlpha:1,sampled:[0,0,0,0],destination:[0,0,0,0],matrix:m.matrix,clampLimit:limit});
  t[2]=limit;t.set(m.matrix,12);return t;
 }):null;
 let gpu=null,appearance=null,rowGpu=null,liftGpu=null;
 const solidEvaluator=()=>execution?execution.get("solid",null,()=>createControlSolidEvaluator({reuse:true})):createControlSolidEvaluator();
 const appearanceEvaluator=()=>execution?execution.get("appearance",null,()=>createNativeAppearanceEvaluator({reuse:true})):createNativeAppearanceEvaluator();
 const airEvaluator=()=>execution?execution.get("air",src.source,()=>createAirOpticsEvaluator(src.source,{reuse:true})):createAirOpticsEvaluator(src.source);
 try{
  const localScale=Math.max(v.width/v.rate,v.height/v.rate,...[...layout.solid,...layout.glass,...(backdrop?[backdrop]:[])].flatMap(l=>[Math.abs(l.rect[0]-v.origin[0]),Math.abs(l.rect[1]-v.origin[1]),l.rect[2],l.rect[3]]));
  const gpuPrecision=localScale*2**-23*16<=v.pixel/16;
  if(backend==="gpu"&&!gpuPrecision)throw RangeError("Control GPU coordinate precision exhausted");
  if(backend!=="cpu"&&gpuPrecision){
   try{gpu=await solidEvaluator();}catch(e){if(backend==="gpu"||!(e instanceof WebGPUUnavailableError))throw e;}
   if(optical?.profile!=="menu"&&(layout.appearance?.overlay||layout.appearance?.tint||foregroundCoverage!==undefined)&&gpu)appearance=await appearanceEvaluator();
   if(liftSource&&gpu)liftGpu=liftCapture?await liftCapture.evaluator():await createAirOpticsEvaluator(liftSource.source);
  }
  const renderSample=async(sx,sy)=>{
   const origin=[v.origin[0]+((sx+.5)/v.samples-.5)/v.rate,v.origin[1]+((sy+.5)/v.samples-.5)/v.rate],view={...v,origin,samples:1};
   let plane=new Float32Array(n*4);
   const point=i=>[origin[0]+(i%v.width+.5)/v.rate,origin[1]+(Math.floor(i/v.width)+.5)/v.rate];
   const opticalFrame=async()=>{
    const b=bindings[optical.id]??(stableOptical?(preparedOpticalBinding??=makeBinding()):makeBinding());
    const surface=stableOptical?(preparedOpticalSurface??=makeSurface()):makeSurface();
    // Non-admitted states retain the old explicit source. The admitted
    // post-background source is prepared once outside this sample loop.
    const sidecar=!backgroundOnly&&!liftSource&&parallel&&optical.profile==="slider-thumb"&&b.foreground?async evaluator=>{
     const sr=b.sourceRect??src.sourceRect,indices=[],colors=[];
     if(evaluator&&typeof evaluator[controlAirForegroundRows]==="function"&&!b.foreground.nativeFiniteForeground){
      const grid=controlOpticalGrid(surface,view),[x0,y0,x1,y1]=grid??[0,0,v.width,v.height],chunks=[];
      const xs=Float64Array.from({length:v.width},(_,i)=>origin[0]+(i+.5)/v.rate),ys=Float64Array.from({length:v.height},(_,i)=>origin[1]+(i+.5)/v.rate),axes=prepareControlOpticalAxes(surface,xs,ys,field);
      const capacity=Math.min(16384,Math.max(1,(x1-x0)*(y1-y0))),rows=new Float32Array(capacity*8);
      let used=0;
      const flush=async()=>{if(!used)return;chunks.push(await evaluator[controlAirForegroundRows](rows.subarray(0,used*8),b.foreground));used=0;};
      for(let yy=y0;yy<y1;yy++)for(let xx=x0;xx<x1;xx++){
       const i=yy*v.width+xx,x=xs[xx],y=ys[yy];if(!grid&&controlOpticalOutside(surface,x,y))continue;
       const g=axes?null:controlOpticalField(surface,x,y,field),d=axes?axes.distance(xx,yy):g.distance;
       if(d>0||d<b.foreground.edgeStart)continue;
       const off=used*8,u=(x-sr[0])/sr[2],vv=(y-sr[1])/sr[3];
       if(axes)axes.writeNormal(xx,yy,rows,off+2);else{const n=g.opticalNormal??g.gradient??[0,0];rows[off+2]=n[0];rows[off+3]=n[1];}
       if(!Number.isFinite(u)||!Number.isFinite(vv)||!Number.isFinite(d)||!Number.isFinite(rows[off+2])||!Number.isFinite(rows[off+3]))throw RangeError("Invalid foreground point");
       rows[off]=u;rows[off+1]=vv;rows[off+4]=d;rows[off+5]=0;rows[off+6]=1;rows[off+7]=0;
       indices.push(i);used++;if(used===capacity)await flush();
      }
      await flush();return {indices,chunks};
     }
     let qs=[];
     const flush=async()=>{
      if(!qs.length)return;
      const result=evaluator?await evaluator.evaluateForeground(qs,b.foreground):qs.map(q=>evaluateAirForeground(q,b.foreground,(uv,lod)=>src.source.sample(uv,lod)));
      colors.push(...result);qs=[];
     };
     const grid=controlOpticalGrid(surface,view),[x0,y0,x1,y1]=grid??[0,0,v.width,v.height];
     for(let yy=y0;yy<y1;yy++)for(let xx=x0;xx<x1;xx++){
      const i=yy*v.width+xx,[x,y]=point(i);if(!grid&&controlOpticalOutside(surface,x,y))continue;const g=controlOpticalField(surface,x,y,field);
      if(g.distance>0||g.distance<b.foreground.edgeStart)continue;
      qs.push({uv:[(x-sr[0])/sr[2],(y-sr[1])/sr[3]],normal:g.opticalNormal??g.gradient??[0,0],distance:g.distance,fwidth:0,fieldOpacity:1});indices.push(i);if(qs.length===4096)await flush();
     }
     await flush();return {indices,colors};
    }:parallel&&optical.profile==="menu"&&preparedLayers&&preparedLayers[1].some(l=>l.id==="menu-highlight")?async evaluator=>{
     // The menu highlight samples the immutable source and optical material;
     // it does not read the destination. Prepare its overwrite in parallel.
     if(!evaluator||typeof evaluator[controlAirRows]!=="function")return null;
     const selected=preparedLayers[1].filter(l=>l.id==="menu-highlight");
     const layers=[];
     for(const l of selected){
      const key=memoAllowed?controlExactKey([l,surface.rect,surface.geometry,b.uniforms,b.bleed,b.sourceRect??src.sourceRect,menuClip,view.width,view.height,view.origin,view.rate]):null;
      if(key===null){
       const pixels=new Float32Array(n*4);
       await menuSelection(pixels,l,point,n,surface,src.source,b,b.sourceRect??src.sourceRect,evaluator,menuClip,v.width,execution);
       layers.push({layer:l,pixels,rect:[0,0,v.width,v.height]});
       continue;
      }
      // The exact canonical coverage mask bounds every possible overwrite.
      // Keep a compact tile, not an entire transparent menu-sized plane.
      const mask=controlMatrixCoverage(l,view);let x0=v.width,y0=v.height,x1=0,y1=0;
      for(let i=0;i<mask.length;i++)if(mask[i]){
       const x=i%v.width,y=Math.floor(i/v.width);x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x+1);y1=Math.max(y1,y+1);
      }
      if(x1<=x0||y1<=y0){layers.push({layer:l,pixels:new Float32Array(0),rect:[0,0,0,0]});continue;}
      const tw=x1-x0,th=y1-y0;
      const pixels=await execution.memoPlane(evaluator,"menu-highlight",key,tw*th*16,async()=>{
       const full=new Float32Array(n*4),tile=new Float32Array(tw*th*4);
       await menuSelection(full,l,point,n,surface,src.source,b,b.sourceRect??src.sourceRect,evaluator,menuClip,v.width,execution);
       for(let y=0;y<th;y++){const j=((y+y0)*v.width+x0)*4;tile.set(full.subarray(j,j+tw*4),y*tw*4);}
       return tile;
      });
      layers.push({layer:l,pixels,rect:[x0,y0,tw,th]});
     }
     return {menuLayers:layers};
    }:null;
    const l=paintTemplates?shellLayer("button-overlay",optical.rect,optical.radius,layout.scheme,"solid",[1,1,1,1]):null;
    const paint=paintTemplates?{templates:paintTemplates,prepare(xs,ys){
     const [rx,ry,rw,rh]=src.sourceRect,us=xs.map(x=>(x-rx)/rw),vs=ys.map(y=>(y-ry)/rh),sample=src.source[prepareSourceLattice](us,vs),sampled=new Float64Array(4);
     const [lx,ly,lw,lh]=l.rect,r=l.radius,qx=xs.map(x=>Math.abs(x-lx-lw/2)-lw/2+r),qy=ys.map(y=>Math.abs(y-ly-lh/2)-lh/2+r);
     return (i,xi,yi,x,y,rows,off)=>{
     const a=qx[xi],b=qy[yi],d=Math.hypot(Math.max(0,a),Math.max(0,b))+Math.min(Math.max(a,b),0)-r;
     if(d>0)return;
     let active=false;
     for(let j=0;j<paintRoles.length;j++){
      const alpha=paintRoles[j]==="text"?foregroundCoverage(x,y,i,sx,sy):1;
      if(!unit(alpha))throw RangeError("Invalid host foreground coverage");
      if(alpha===0)continue;
      rows[off+4+j]=alpha;rows[off+8+j]=1;active=true;
     }
     if(active){
      if(sample)sample(xi,yi,sampled,0);else sampled.set(src.source.sample([us[xi],vs[yi]],0));
      if(!sampled.every(v=>Number.isFinite(v)&&Math.abs(v)<=65504)||!unit(sampled[3]))throw RangeError("Invalid vibrant operands");
      rows.set(sampled,off);
     }
    };}}:null;
    const f=await renderAirFrame(surface,src.source,b.uniforms,view,{sourceRect:b.sourceRect??src.sourceRect,backend,bleed:b.bleed,[controlExecution]:execution,[controlAirSidecar]:sidecar,[controlAirPaintPlan]:paint,[controlAirMemo]:memoAllowed&&optical.profile==="menu"});
    return {b,surface,f};
   };
   let earlyOptical=null;
   if(backdrop){
    const b=wrapperBinding;
    const wrapper=()=>renderAirFrame(wrapperSurface,src.source,b.uniforms,view,{sourceRect:b.sourceRect??src.sourceRect,backend,bleed:b.bleed,[controlExecution]:execution,[controlAirMemo]:memoAllowed});
    let f;
    if(parallel&&optical&&stableOptical){
     const results=await Promise.allSettled([wrapper(),opticalFrame()]);
     for(const r of results)if(r.status==="rejected")throw r.reason;
     f=results[0].value;earlyOptical=results[1].value;
    }else f=await wrapper();
    plane=backdrop.opacity===1?f.rgba:f.rgba.map(v=>v*backdrop.opacity);
    if(toolbarHighlight){
     const r=src.sourceRect;
     let row=-1,rowAlpha;
     for(let i=0;i<n;i++){
      const p=point(i),jrow=Math.floor(i/v.width);
      if(jrow!==row){row=jrow;rowAlpha=undefined;}
      const a=toolbarStraightRow(backdrop.rect,p)?(rowAlpha??=toolbarHighlightAlpha(backdrop.rect,p)):toolbarHighlightAlpha(backdrop.rect,p);
      if(!a)continue;
      const j=i*4,d=Array.from(plane.subarray(j,j+4)),b=src.source.sample([(p[0]-r[0])/r[2],(p[1]-r[1])/r[3]],0);
      const sampled=over(b,d);
      const c=vibrantColorMatrix({sourceAlpha:a,sampled,destination:d,matrix:toolbarHighlightMatrix,clampLimit:1});
      plane.set(c,j);
     }
    }
   }
   // The dropdown trigger is below the popup; native popup highlight is above it.
   const [below,above]=preparedLayers??[paintLayers.filter(l=>!isAbove(l)),paintLayers.filter(isAbove)];
   const solids=async layers=>{
    if(!layers.length)return;
    if(layout.kind==="glass-segmented"||layout.kind==="glass-toggle"){
     // Native measured matrix/coverage order; current composed logical
     // destination is the portable host-selected sampled backdrop.
     let chainStart=0;
     if(execution&&gpu&&preparedMatrices&&layers.length>1){
      const matrices=layers.map(l=>{
       if(!preparedMatrices.has(l))preparedMatrices.set(l,controlLayerMatrix(layout.kind,layout.scheme,l.id));
       return preparedMatrices.get(l);
      });
      // Every wrapper stage already has its own canonical f32 store.
      // Save only a validated static prefix on the exact same lattice,
      // never across a source replacement or changed optical binding.
      let prefixLength=0,prefixKey=null;
      if(memoAllowed&&layout.kind==="glass-toggle"&&backdrop&&layers===below){
       prefixLength=layers.findIndex(l=>l.id==="toggle-press"||l.id==="toggle-thumb-shadow"||l.id==="thumb");
       if(prefixLength>=2)prefixKey=controlExactKey([wrapperSurface.rect,wrapperSurface.geometry,wrapperBinding.uniforms,wrapperBinding.bleed,wrapperBinding.sourceRect??src.sourceRect,backdrop.opacity,layers.slice(0,prefixLength),matrices.slice(0,prefixLength),view.width,view.height,view.origin,view.rate]);
      }
      if(prefixKey!==null){
       const hit=execution.lookupPlane(gpu,"wrapper-prefix",prefixKey,plane.byteLength);
       if(hit){plane=hit;chainStart=prefixLength;}
      }
      const start=chainStart,remaining=layers.slice(start),snapshotStage=start===0&&prefixKey!==null?prefixLength:0;
      const chained=await gpu.evaluateChain(remaining,matrices.slice(start),plane,view,{snapshotStage});
      if(chained!==null){
       plane=chained.plane;chainStart=start+chained.completed;
       if(chained.prefix)execution.rememberPlane(gpu,"wrapper-prefix",prefixKey,chained.prefix);
       if(chainStart===layers.length)return;
      }
     }
     for(let layerIndex=chainStart;layerIndex<layers.length;layerIndex++){
      const l=layers[layerIndex];
      let m;
      if(preparedMatrices){
       if(!preparedMatrices.has(l))preparedMatrices.set(l,controlLayerMatrix(layout.kind,layout.scheme,l.id));
       m=preparedMatrices.get(l);
      }else m=controlLayerMatrix(layout.kind,layout.scheme,l.id);
      if(!m){
       if(gpu&&execution&&preparedMatrices){
        const group=[l];
        for(let j=layerIndex+1;j<layers.length;j++){
         const next=layers[j];
         if(!preparedMatrices.has(next))preparedMatrices.set(next,controlLayerMatrix(layout.kind,layout.scheme,next.id));
         if(preparedMatrices.get(next))break;
         group.push(next);
        }
        if(group.length>1){
         const result=await gpu.evaluate(group,plane,view,{strictGrouped:true});
         if(result!==null){plane=result;layerIndex+=group.length-1;continue;}
        }
       }
       if(gpu)plane=await gpu.evaluate([l],plane,view);else for(let i=0;i<n;i++){const [x,y]=point(i);overPlaneAt(plane,i*4,controlSolidSample(l,x,y),0);}continue;}
      let qs=[],indices=[];
      const flush=async()=>{if(!qs.length)return;const a=appearance?await appearance.evaluate(qs):qs.map(q=>({rgba:vibrantColorMatrix(q)}));a.forEach((r,j)=>plane.set(r.rgba,indices[j]*4));qs=[];indices=[];};
      if(gpu&&!appearance)appearance=await appearanceEvaluator();
      for(let i=0;i<n;i++){const [x,y]=point(i),mask=controlSolidSample(l,x,y)[3];if(!mask)continue;const dest=Array.from(plane.subarray(i*4,i*4+4));qs.push({kind:"vibrant",sourceAlpha:l.opacity,sampled:dest,destination:dest,matrix:m.matrix,clampLimit:m.clampLimit});indices.push(i);if(qs.length===4096)await flush();}
      await flush();
     }return;
    }
    if(gpu){
     // A complete solid-only trigger on its original blank input can be
     // reused independently of a changing popup or a settled track.
     const key=memoAllowed&&!backdrop&&layers===below&&(!optical||optical.profile==="menu")?controlExactKey([layers,view.width,view.height,view.origin,view.rate]):null;
     plane=key===null?await gpu.evaluate(layers,plane,view):await execution.memoPlane(gpu,"blank-solid-trigger",key,plane.byteLength,()=>gpu.evaluate(layers,plane,view));return;
    }
    // Keep every intermediate layer in binary64 and store only after the
    // whole ordered solid stack, just as the predecessor's array chain.
    for(let i=0;i<n;i++){
     const [x,y]=point(i),j=i*4;
     let r=plane[j],g=plane[j+1],b=plane[j+2],a=plane[j+3];
     for(const l of layers){const c=controlSolidSample(l,x,y),keep=1-c[3]*1;r=c[0]*1+r*keep;g=c[1]*1+g*keep;b=c[2]*1+b*keep;a=c[3]*1+a*keep;}
     plane[j]=r;plane[j+1]=g;plane[j+2]=b;plane[j+3]=a;
    }
   };
   let opticalResult=earlyOptical;
   // The explicit optical source does not read the solid trigger plane.
   // Both branches can finish independently; preserve source-over ordering.
   if(!opticalResult&&parallel&&optical&&below.length&&stableOptical){
    const results=await Promise.allSettled([solids(below),opticalFrame()]);
    for(const r of results)if(r.status==="rejected")throw r.reason;
    opticalResult=results[1].value;
   }else await solids(below);
   if(optical){
    const {b,surface,f}=opticalResult??await opticalFrame();
    // Optical output is premultiplied. Group opacity is applied once.
    const trigger=plane;plane=f.rgba;
    if(!backgroundOnly&&optical.profile==="slider-thumb"&&b.foreground){
     if(f.sidecar){
      if(f.sidecar.chunks){let j=0;for(const chunk of f.sidecar.chunks)for(let k=0;k<chunk.length;k+=4)overPlaneAt(plane,f.sidecar.indices[j++]*4,chunk,k);}
      else f.sidecar.colors.forEach((c,j)=>overPlaneAt(plane,f.sidecar.indices[j]*4,c,0));
     }else{
     if(f.backend==="gpu"&&!liftSource&&!rowGpu)rowGpu=await airEvaluator();
     const sr=liftSource?.sourceRect??b.sourceRect??src.sourceRect;
     const fg=liftSource?{...b.foreground,displacementMatrix:[1/sr[2],0,0,-1/sr[3]]}:b.foreground;
     const evaluator=liftSource?liftGpu:rowGpu,texture=liftSource?.source??src.source;
     let qs=[],indices=[];
     const flush=async()=>{if(!qs.length)return;const result=evaluator?await evaluator.evaluateForeground(qs,fg):qs.map(q=>evaluateAirForeground(q,fg,(uv,lod)=>texture.sample(uv,lod)));
      result.forEach((c,j)=>overPlaneAt(plane,indices[j]*4,c,0));qs=[];indices=[];};
     for(let i=0;i<n;i++){const [x,y]=point(i),g=execution?controlOpticalField(surface,x,y,field):field(surface,x,y);if(g.distance>0||g.distance<b.foreground.edgeStart)continue;
      qs.push({uv:[(x-sr[0])/sr[2],(y-sr[1])/sr[3]],normal:g.opticalNormal??g.gradient??[0,0],distance:g.distance,fwidth:0,fieldOpacity:1});indices.push(i);if(qs.length===4096)await flush();}
     await flush();}
    }

    for(const role of f.painted?[]:foregroundCoverage===undefined?["tint","overlay"]:["tint","overlay","text"]){if(!layout.appearance?.[role])continue;
     const l=shellLayer("button-overlay",optical.rect,optical.radius,layout.scheme,"solid",[1,1,1,1]);
     const m=layout.appearance[role];
     if(execution&&appearance&&stablePaint&&Object.isFrozen(m)&&Object.isFrozen(m.matrix)&&typeof appearance[controlAppearanceRows]==="function"){
      // Use the exact canonical row layout. The constant matrix and clamp
      // are validated once; each original sampled/destination channel and
      // source alpha is checked before Float32 narrowing.
      const template=new Float32Array(40),limit=m.clampLimit===undefined?0:m.clampLimit;
      vibrantColorMatrix({sourceAlpha:1,sampled:[0,0,0,0],destination:[0,0,0,0],matrix:m.matrix,clampLimit:limit});
      template[2]=limit;template.set(m.matrix,12);
      const [rx,ry,rw,rh]=src.sourceRect,capacity=Math.min(n,4096),rows=new Float32Array(capacity*40),indices=new Uint32Array(capacity);
      let used=0;
      const flushPacked=async()=>{
       if(!used)return;
       const rgba=await appearance[controlAppearanceRows](rows.slice(0,used*40));
       for(let j=0;j<used;j++)plane.set(rgba.subarray(j*4,j*4+4),indices[j]*4);
       used=0;
      };
      for(let i=0;i<n;i++){
       const [x,y]=point(i);if(shellSolidSample(l,x,y)[3]===0)continue;
       const alpha=role==="text"?foregroundCoverage(x,y,i,sx,sy):1;
       if(!unit(alpha))throw RangeError("Invalid host foreground coverage");if(alpha===0)continue;
       const sampled=src.source.sample([(x-rx)/rw,(y-ry)/rh],0),j=i*4,off=used*40;
       if(!sampled.every(v=>Number.isFinite(v)&&Math.abs(v)<=65504)||!unit(sampled[3])||!unit(plane[j+3]))throw RangeError("Invalid vibrant operands");
       rows.set(template,off);rows[off+1]=alpha;rows.set(sampled,off+4);
       for(let k=0;k<4;k++){const d=plane[j+k];if(!Number.isFinite(d)||Math.abs(d)>65504)throw RangeError("Invalid vibrant operands");rows[off+8+k]=d;}
       indices[used++]=i;if(used===capacity)await flushPacked();
      }
      await flushPacked();continue;
     }
     let qs=[],indices=[];
     const flush=async()=>{if(!qs.length)return;const a=appearance?await appearance.evaluate(qs):qs.map(q=>({rgba:vibrantColorMatrix(q)}));a.forEach((r,j)=>plane.set(r.rgba,indices[j]*4));qs=[];indices=[];};
     for(let i=0;i<n;i++){const [x,y]=point(i);if(shellSolidSample(l,x,y)[3]===0)continue;const sourceAlpha=role==="text"?foregroundCoverage(x,y,i,sx,sy):1;if(!unit(sourceAlpha))throw RangeError("Invalid host foreground coverage");if(sourceAlpha===0)continue;const [rx,ry,rw,rh]=src.sourceRect,operands={sourceAlpha,sampled:src.source.sample([(x-rx)/rw,(y-ry)/rh],0),destination:Array.from(plane.subarray(i*4,i*4+4))},m=layout.appearance[role],q=execution&&appearance&&stablePaint&&Object.isFrozen(m)&&Object.isFrozen(m.matrix)?{...operands,kind:"vibrant",matrix:m.matrix,clampLimit:m.clampLimit}:nativeControlForegroundQuery(layout,role,operands);qs.push(q);indices.push(i);if(qs.length===4096)await flush();}await flush();
    }
    if(optical.profile==="menu"&&above.length){
     if(f.backend==="gpu"&&!rowGpu)rowGpu=await airEvaluator();
     for(const l of above){
      if(l.id==="menu-highlight"){
       const ready=f.sidecar?.menuLayers?.find(x=>x.layer===l);
       if(ready){
        const [x0,y0,w,h]=ready.rect,p=ready.pixels;
        for(let y=0;y<h;y++)for(let x=0;x<w;x++){
         const i=(y*w+x)*4;if(p[i+3]===1){const j=((y+y0)*v.width+x+x0)*4;plane[j]=p[i];plane[j+1]=p[i+1];plane[j+2]=p[i+2];plane[j+3]=p[i+3];}
        }
       }
       else await menuSelection(plane,l,point,n,surface,src.source,b,b.sourceRect??src.sourceRect,rowGpu,menuClip,v.width,execution);
      }else await solids([l]);
     }
    }else await solids(above);
    for(let i=0;i<n;i++)overPlaneAt(trigger,i*4,plane,i*4,optical.opacity);
    plane=trigger;
   }
   return plane;
  };
  const accumulate=plane=>{for(let i=0;i<out.length;i++)out[i]+=plane[i]/count;};
  // Independent exact subsamples; preserve original Float32 accumulation order.
  // Bound total in-flight raster memory; host callbacks stay strictly serial.
  const parallel=execution&&gpu&&stablePaint&&Object.isFrozen(layout)&&(foregroundCoverage===undefined||isControlCoverage(foregroundCoverage))&&n*16*count<=16*1024*1024;
  if(parallel){
   for(let start=0;start<count;start+=4){
    const jobs=Array.from({length:Math.min(4,count-start)},(_,j)=>{const i=start+j;return renderSample(i%v.samples,Math.floor(i/v.samples));});
    const done=await Promise.allSettled(jobs);
    for(const r of done)if(r.status==="rejected")throw r.reason;
    for(const r of done)accumulate(r.value);
   }
  }else for(let sy=0;sy<v.samples;sy++)for(let sx=0;sx<v.samples;sx++)accumulate(await renderSample(sx,sy));
  return out;
 }finally{if(!liftCapture)liftGpu?.dispose();if(!execution){rowGpu?.dispose();appearance?.dispose();gpu?.dispose();}}
}
import {createControlSolidEvaluator,controlSolidSample,controlMatrixCoverage} from "./control-gpu.mjs";
export {CONTROL_EVIDENCE};

// Host scheduling only: derive liveness from the same curves and endpoints
// as nativeControlPose. No independent animation or optical approximation.
export function nativeControlAnimationPending(s,time=s.time){
 checkState(s);
 if(!Number.isFinite(time)||time<s.time)throw RangeError("Control clock must be monotonic");
 if(s.phase==="closing"||s.motion!=="none")return true;
 if(s.reduceMotion||!(isToggle(s.kind)||s.kind==="slider"))return false;
 const age=time-s.thumbStart,active=thumbActive(s),target=Number(active),sw=isToggle(s.kind);
 if(s.thumbCarry!==null)return age<(sw?toggleGrow.at(-1)[0]-.02:sliderLiftReleaseEnd);
 const geometry=sw?(active||!s.thumbSpring?toggleGrow:togglePosition):(active?thumbPressShape:thumbShape);
 const material=sw?geometry:(active?thumbLift:thumbUnlift);
 return (s.thumbFrom.some(v=>v!==target)&&age<geometry.at(-1)[0])||
  (s.thumbMaterialFrom!==target&&age+(sw&&!active?1/60:0)<material.at(-1)[0]);
}
