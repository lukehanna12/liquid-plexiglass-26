// Native measured stable button appearance, separated from authored optical interaction.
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
