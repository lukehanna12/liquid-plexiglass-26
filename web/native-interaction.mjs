// Native measured stable button appearance, separated from authored optical interaction.
import {binary16Bits,decodeBinary16} from "./binary16.mjs";
import {nativeBackdropFace} from "./backdrop-feedback.mjs";
const validScheme=s=>s==="dark"||s==="light";
function matrix(sign,a){
 return Object.freeze([1,0,0,0,sign,0,1,0,0,sign,0,0,1,0,sign,0,0,0,Math.fround(a),0]);
}
// Resolved observed signed bias, not a recovered backdrop or focus producer.
// Pressed alpha follows the observed endpoint law; idle alpha must be supplied.
export function nativeButtonAppearance(scheme,pressed,resolved){
 if(!validScheme(scheme)||typeof pressed!=="boolean")throw RangeError("Invalid button appearance");
 let sign=scheme==="dark"?1:-1,a=pressed?(scheme==="dark"?.95:1):(scheme==="dark"?.28:.3);
 if(resolved!==undefined){
  if(!resolved||!Number.isFinite(resolved.bias)||Math.abs(resolved.bias)>1)throw RangeError("Invalid resolved button bias");
  sign=Math.fround(resolved.bias);
  a=resolved.textAlpha===undefined&&pressed?1-.025*(sign+1):resolved.textAlpha;
  if(!Number.isFinite(a)||a<0||a>1)throw RangeError("Explicit finite idle alpha or valid pressed alpha required");
 }
 const text=matrix(sign,a);
 return Object.freeze({textMatrix:text,overlay:pressed?Object.freeze({rgba:Object.freeze([1,1,1,1]),opacity:1,matrix:matrix(sign,.08),backdropAware:true,clamp:true}):null,backdropScalarsUnchanged:null});
}
// Host supplies hit testing. Measured mouse down, drag out/in, and release
// behavior. Cancel is an explicit host policy, not a recovered native event.
export function nativeButtonState(state={tracking:false,pressed:false},event,inside){
 if(typeof state.tracking!=="boolean"||typeof state.pressed!=="boolean"||state.pressed&&!state.tracking||typeof inside!=="boolean"||!["down","move","up","cancel"].includes(event))throw RangeError("Invalid button event");
 let tracking=state.tracking,pressed=state.pressed,activate=false;
 if(event==="down"){tracking=inside;pressed=inside;}
 else if(event==="move"){pressed=tracking&&inside;}
 else {activate=event==="up"&&tracking&&inside;tracking=false;pressed=false;}
 return Object.freeze({tracking,pressed,activate});
}

// Resolved, axis-aligned owned AppKit hierarchy, not a native event source.
// Children are supplied in back-to-front NSView order; contentWrapper is
// explicitly selected only for a full-size public Glass content view.
export function nativeOwnedViewHitTest(root,point,parentFlipped=false){
 const finitePair=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
 const rect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&
  r[2]>0&&r[3]>0&&Number.isFinite(r[0]+r[2])&&Number.isFinite(r[1]+r[3]);
 if(!finitePair(point)||typeof parentFlipped!=="boolean")throw RangeError("Invalid owned hit point");
 const ids=new Set(),pending=[root];
 while(pending.length){
  const n=pending.pop();
  if(!n||typeof n.id!=="string"||!n.id||ids.has(n.id)||!rect(n.frame)||!rect(n.bounds)||
    typeof n.flipped!=="boolean"||typeof n.hidden!=="boolean"||typeof n.contentWrapper!=="boolean"||
    !Array.isArray(n.children))throw RangeError("Invalid owned hit hierarchy");
  if(n.contentWrapper&&(n.children.length!==1||!n.children[0]||n.children[0].hidden||
    !rect(n.children[0].frame)||!n.children[0].frame.every((x,i)=>x===n.bounds[i])))
   throw RangeError("Unqualified owned content wrapper");
  ids.add(n.id);
  for(const c of n.children)pending.push(c);
 }
 // A depth-first last-sibling-first search. A fallback is evaluated only
 // after the descendants. The explicit stack avoids recursion limits.
 const stack=[{n:root,p:point,flip:parentFlipped,returnSelf:false}];
 while(stack.length){
  const {n,p,flip,returnSelf}=stack.pop();
  if(returnSelf)return Object.freeze({id:n.id,local:Object.freeze(p)});
  const [x,y,w,h]=n.frame;
  if(n.hidden||p[0]<x||p[0]>=x+w||
    (flip?(p[1]<y||p[1]>=y+h):(p[1]<=y||p[1]>y+h)))continue;
  const [bx,by,bw,bh]=n.bounds;
  const dy=p[1]-y;
  const q=[bx+(p[0]-x)*bw/w,by+(n.flipped!==flip?h-dy:dy)*bh/h];
  if(!finitePair(q))throw RangeError("Nonfinite owned hit conversion");
  if(!n.contentWrapper)stack.push({n,p:q,flip:n.flipped,returnSelf:true});
  for(const c of n.children)stack.push({n:c,p:q,flip:n.flipped,returnSelf:false});
 }
 return null;
}

// Explicit public programmatic target-action route in the observed enabled
// owned SwiftUI host. This is not a pointer/keyboard event dispatcher.
export function nativeOwnedControlAction({kind,previous,requested,eventID,enabled}){
 const valid=v=>kind==="switch"?typeof v==="boolean":
  kind==="slider"?Number.isFinite(v)&&v>=0&&v<=1:
  kind==="picker"?Number.isInteger(v)&&v>=0&&v<=2:false;
 if(enabled!==true||!Number.isSafeInteger(eventID)||eventID<0||
   !valid(previous)||!valid(requested))throw RangeError("Unqualified owned control action");
 const delivered=kind!=="slider"||previous!==requested;
 return Object.freeze({eventID,kind,value:delivered?requested:previous,
  bindingTransaction:delivered?Object.freeze({animation:null,disablesAnimations:false}):null});
}

// Observed two-style Regular light-host face route. The supplied binary64
// dark weight is already resolved from the mixed spring. Black and fill
// remain explicit: their candidate weighted laws have native residuals.
export function nativeResolvedBackdropStyleFace(luminance,darkWeight,black,fill){
 const unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
 if(!unit(luminance)||!unit(darkWeight)||!unit(black)||!Array.isArray(fill)||fill.length!==4||
    !fill.every(unit)||fill.slice(0,3).some(x=>x>fill[3]))throw RangeError("Invalid resolved style face");
 const f=Math.fround,light=nativeBackdropFace(luminance,"light"),dark=nativeBackdropFace(luminance,"dark");
 const white=f(f(light.white*f(1-darkWeight))+f(dark.white*f(darkWeight)));
 return Object.freeze({white,black:f(black),saturation:1,fill:Object.freeze(fill.map(f))});
}

// Resolved enabled active/key Regular or Clear button text operands. The host
// establishes window state and supplies the signed bias; no focus/backdrop
// producer or disabled/activation-transition law is inferred.
export function nativeActiveButtonOperands(bias){
 if(!Number.isFinite(bias)||Math.abs(bias)>1)throw RangeError("Invalid active button bias");
 const b=Math.fround(bias);
 return Object.freeze({bias:b,textAlpha:Math.fround(1-.025*(b+1))});
}

// Explicit frame-space hit rectangle and separate local-space conversion.
// Affines are [a,b,c,d,tx,ty] in window logical points. Bounds rotation
// changes the delivered local coordinate, not the tested frame footprint.
export function nativeOwnedAffineHitTest(root,point){
 const pair=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
 const rect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0&&Number.isFinite(r[0]+r[2])&&Number.isFinite(r[1]+r[3]);
 const affine=m=>Array.isArray(m)&&m.length===6&&m.every(Number.isFinite)&&Number.isFinite(m[0]*m[3]-m[1]*m[2])&&m[0]*m[3]-m[1]*m[2]!==0;
 const inverse=(m,p)=>{
  const [a,b,c,d,x,y]=m,u=p[0]-x,v=p[1]-y,det=a*d-b*c;
  const q=[(d*u-c*v)/det,(a*v-b*u)/det];
  if(!pair(q))throw RangeError("Nonfinite affine conversion");
  return q;
 };
 if(!pair(point))throw RangeError("Invalid owned affine point");
 const ids=new Set(),pending=[root];
 while(pending.length){
  const n=pending.pop();
  if(!n||typeof n.id!=="string"||!n.id||ids.has(n.id)||!rect(n.hitRect)||!affine(n.frameToWindow)||!affine(n.localToWindow)||typeof n.flipped!=="boolean"||typeof n.hidden!=="boolean"||typeof n.contentWrapper!=="boolean"||!Array.isArray(n.children))throw RangeError("Invalid owned affine hierarchy");
  if(n.contentWrapper&&(n.children.length!==1||!n.children[0]||n.children[0].hidden||n.children[0].flipped!==n.flipped||!rect(n.children[0].hitRect)||!affine(n.children[0].frameToWindow)||!n.children[0].hitRect.every((x,i)=>x===n.hitRect[i])||!n.children[0].frameToWindow.every((x,i)=>x===n.frameToWindow[i])))throw RangeError("Unqualified owned affine content wrapper");
  ids.add(n.id);pending.push(...n.children);
 }
 const stack=[{n:root,self:false}];
 while(stack.length){
  const {n,self}=stack.pop();
  if(self)return Object.freeze({id:n.id,local:Object.freeze(inverse(n.localToWindow,point))});
  const [x,y,w,h]=n.hitRect,[u,v]=inverse(n.frameToWindow,point);
  if(n.hidden||u<x||u>=x+w||(n.flipped?(v<y||v>=y+h):(v<=y||v>y+h)))continue;
  if(!n.contentWrapper)stack.push({n,self:true});
  for(const c of n.children)stack.push({n:c,self:false});
 }
 return null;
}

// Serial constructed NSEvent delivery to an owned NSWindow. Explicit hit
// and first-responder identities; no OS event source, gesture arbitration,
// concurrency, arbitrary click count, cancellation or scheduler inference.
export function nativeOwnedDirectEvent(state,event){
 const id=x=>x===null||(typeof x==="string"&&x.length>0);
 const s=state===undefined?{capture:null,button:null,lastLeft:null,clickCount:0}:state;
 if(!s||!id(s.capture)||!id(s.lastLeft)||![null,"left","right"].includes(s.button)||(s.capture===null)!==(s.button===null)||!(s.capture===null?s.clickCount===0:s.clickCount===1||s.button==="left"&&s.clickCount===2)||!event||!id(event.hit)||!id(event.firstResponder))throw RangeError("Invalid owned event state");
 let {capture,button,lastLeft}=s,target=null,count=s.clickCount;
 const {kind,clickCount}=event;
 if(kind==="move"){
  if(capture!==null||clickCount!==0)throw RangeError("Unqualified move");
  target=event.firstResponder;
 }else if(kind==="down"||kind==="rightDown"){
  const left=kind==="down";
  if(capture!==null||!(clickCount===1||(left&&clickCount===2)))throw RangeError("Unqualified down");
  target=left&&clickCount===2?lastLeft:event.hit;
  if(target===null)throw RangeError("Missing owned down target");
  capture=target;button=left?"left":"right";count=clickCount;
 }else if(["drag","up","rightDrag","rightUp"].includes(kind)){
  const left=kind==="drag"||kind==="up";
  if(capture===null||button!==(left?"left":"right")||clickCount!==count||kind==="drag"&&count!==1)throw RangeError("Unqualified captured event");
  target=capture;
  if(kind==="up"||kind==="rightUp"){if(left)lastLeft=capture;capture=null;button=null;count=0;}
 }else throw RangeError("Unqualified event kind");
 return Object.freeze({state:Object.freeze({capture,button,lastLeft,clickCount:count}),target});
}

// Observed active SwiftUI rectangular hover callback ordering. The resolved
// window rect is not the painted capsule contour, and the host supplies the
// pointer or layout observation; this does not produce private focus optics.
export function nativeOwnedHover(previous,rect,pointer){
 const pair=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
 if(!(previous===null||pair(previous))||!Array.isArray(rect)||rect.length!==4||
  !rect.every(Number.isFinite)||!pair(pointer)||rect[2]<=0||rect[3]<=0||
  !Number.isFinite(rect[0]+rect[2])||!Number.isFinite(rect[1]+rect[3]))throw RangeError("Invalid resolved owned hover input");
 const [x,y,w,h]=rect,[u,v]=pointer;
 const point=u>=x&&u<x+w&&v>y&&v<=y+h?Object.freeze([u-x,y+h-v]):null;
 let callbacks=[];
 if(point!==null){
  if(previous===null)callbacks=[{kind:"active",point},{kind:"enter"}];
  else if(previous[0]!==point[0]||previous[1]!==point[1])callbacks=[{kind:"active",point}];
 }else if(previous!==null)callbacks=[{kind:"exit"},{kind:"ended"}];
 return Object.freeze({point,callbacks:Object.freeze(callbacks.map(Object.freeze))});
}

// Explicit half transport of observed enabled active Regular/Clear matrices.
// Native layer selection, coverage, sampled/destination textures remain resolved.
export function nativeActiveButtonFiniteMatrix(scheme,pressed,layer){
 if(!validScheme(scheme)||typeof pressed!=="boolean"||!["text","overlay"].includes(layer))throw RangeError("Invalid active button matrix input");
 const a=nativeButtonAppearance(scheme,pressed,nativeActiveButtonOperands(scheme==="dark"?1:-1));
 const matrix=layer==="text"?a.textMatrix:a.overlay?.matrix;
 return matrix?Object.freeze(matrix.map(x=>decodeBinary16(binary16Bits(x)))):null;
}

// Direct owned-window interruption boundary. Escape/key loss do not cancel
// the observed serial route; other keyboard/gesture cancellation is unresolved.
export function nativeOwnedPress(state,event,inside){
 const s=state??{enabled:true,tracking:false,pressed:false,activate:false};
 if(typeof s.enabled!=="boolean"||typeof s.tracking!=="boolean"||typeof s.pressed!=="boolean"||
  s.pressed&&!s.tracking||!s.enabled&&(s.tracking||s.pressed)||typeof inside!=="boolean"||
  !["down","move","up","disable","enable","directEscape","keyLost","keyRestored"].includes(event))throw RangeError("Invalid owned press state");
 if(event==="disable")return Object.freeze({enabled:false,tracking:false,pressed:false,activate:false});
 if(event==="enable")return Object.freeze({enabled:true,tracking:s.tracking,pressed:s.pressed,activate:false});
 if(s.enabled&&["down","move","up"].includes(event))return Object.freeze({enabled:true,...nativeButtonState(s,event,inside)});
 return Object.freeze({...s,activate:false});
}
