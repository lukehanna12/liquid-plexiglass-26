import {query,pointReference,createEvaluator,renderTile} from "./gpu-evaluator.mjs";
import {ContinuousScene} from "./sampling.mjs";
import {resolveGlassSurface,projectFiniteNativeClearGlass,glassSpring} from "./dashboard-glass-model.js";
import {resolveRegularMaterial} from "./dashboard-glass-material.js";
import {nativePublicBlurRadius,observedBlurWord,airTextureMipLOD} from "./public-scalars.mjs";
import {mode4Field,mode5Field} from "./native-field.mjs";
import {roundedBoxField} from "./reference.mjs";
import {prepareVectorPath,contourField} from "./vector-field.mjs";
export {ContinuousScene,createEvaluator,renderTile,prepareVectorPath,contourField,nativePublicBlurRadius,observedBlurWord,airTextureMipLOD};
export const TARGET="macOS 26.5.1 / 25F80 / M2 / G14G";
export const SCOPE="finite native geometry and blur evidence; browser optical projection; not native pixel equivalence";
const finite=(a)=>Array.isArray(a)&&a.every(Number.isFinite);
const unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
export class Glass {
 constructor({style="regular",tint=[0,0,0,0],interactive=false,scheme="dark"}={}){
  if(!["regular","clear","identity"].includes(style)||!finite(tint)||tint.length!==4||!tint.every(unit)||typeof interactive!=="boolean"||!["dark","light"].includes(scheme))throw RangeError("Invalid glass state");
  this.style=style;this.rgba=Object.freeze(tint.slice());this.isInteractive=interactive;this.scheme=scheme;Object.freeze(this);
 }
 static get regular(){return new Glass();}
 static get clear(){return new Glass({style:"clear"});}
 static get identity(){return new Glass({style:"identity"});}
 tint(rgba){return new Glass({style:this.style,tint:rgba,interactive:this.isInteractive,scheme:this.scheme});}
 interactive(enabled=true){return new Glass({style:this.style,tint:this.rgba,interactive:enabled,scheme:this.scheme});}
 appearance(scheme){return new Glass({style:this.style,tint:this.rgba,interactive:this.isInteractive,scheme});}
}
export function glassEffect({id,rect,glass=Glass.regular,shape="rounded-rectangle",radii=[12,12,12,12],path=null,union=null,namespace="default"}){
 if(typeof id!=="string"||!id||!finite(rect)||rect.length!==4||rect[2]<=0||rect[3]<=0||!(glass instanceof Glass)||typeof namespace!=="string")throw RangeError("Invalid surface");
 if((shape==="path"&&!path)||(path&&(!path.curves||shape!=="path")))throw RangeError("Use a prepared vector path with shape=path");
 const geometry=resolveGlassSurface({width:rect[2],height:rect[3],shape:shape==="path"?"rectangle":shape,radii,material:glass.style==="regular"?"regular":"clear"});
 return Object.freeze({id,rect:Object.freeze(rect.slice()),glass,shape,geometry,path,union,namespace});
}
export function material(surface){
 const {glass,rect}=surface;const [, ,w,h]=rect;
 if(glass.style==="identity")return null;
 const m=glass.style==="regular"?resolveRegularMaterial({width:w,height:h,scheme:glass.scheme}):projectFiniteNativeClearGlass(w,h);
 const radius=nativePublicBlurRadius(glass.style,w,h),word=observedBlurWord(radius,1,glass.style==="regular"?.25:.5);
 // Continuous footprint extension of retained diamond weights, not recovered final public scale.
 const pitch=Math.max(.125,2**airTextureMipLOD(word,1)/4);
 return {amount:m.innerAmount,depth:m.innerHeight,regular:glass.style==="regular",rows:m.faceRows??[1,0,0,0,0,1,0,0,0,0,1,0],face:glass.style==="clear"?[0,1]:[m.faceBlack,m.faceWhite],film:1,pitch,scope:SCOPE};
}
export function field(surface,x,y){
 const [left,top,w,h]=surface.rect,px=x-left-w/2,py=y-top-h/2,g=surface.geometry;
 if(surface.path)throw Error("Use contourField with original contours, or the prepared WebGPU path.");
 if(g.renderMode===6||g.radius===0&&g.nativeMode===4)return roundedBoxField(px,py,w,h,g.radius);
 return g.nativeMode===4?mode4Field(px,py,w,h,g.radius):mode5Field(px,py,w,h,g.cornerLanes);
}
export function makeQuery(surface,x,y,{pointer=[0,0,0,0],hover=0,press=0}={}){
 const m=material(surface);if(!m)throw RangeError("Identity has no optical query");
 if(!finite(pointer)||pointer.length!==4||!unit(hover)||!unit(press))throw RangeError("Invalid interaction");
 const [left,top,w,h]=surface.rect,g=surface.geometry,px=x-left-w/2,py=y-top-h/2;
 return query({x:px,y:py,w,h,r:g.radius,mode:surface.path?7:g.renderMode===6||g.radius===0&&g.nativeMode===4?6:g.nativeMode,radii:g.cornerLanes,amount:m.amount,depth:m.depth,sceneX:x,sceneY:y,blur:[m.pitch,m.pitch],diamondStep:[m.pitch,m.pitch],regular:m.regular,face:m.face,tint:surface.glass.rgba,film:m.film,rows:m.rows,pointer:[pointer[0]-left-w/2,pointer[1]-top-h/2,pointer[2],pointer[3]],hover:surface.glass.isInteractive?hover:0,press:surface.glass.isInteractive?press:0});
}
export function sample(surface,scene,x,y,state){
 if(surface.glass.style==="identity")return [0,0,0,0];
 if(surface.path)throw Error("Vector paths use the WebGPU evaluator; CPU contour evaluation is separately exported.");
 const a=pointReference(makeQuery(surface,x,y,state),scene,{kernel:"diamond"});return a[11]===0?[0,0,0,0]:a.slice(8,12);
}
export async function render(surface,scene,viewport,state){
 if(surface.glass.style==="identity")return new Float32Array(viewport.width*viewport.height*4);
 const gpu=await createEvaluator(scene,{path:surface.path,kernel:"diamond"});
 try{return await renderTile(gpu,{...viewport,makeQuery:(x,y)=>makeQuery(surface,x,y,state)});}
 finally{gpu.dispose();}
}
// Public semantic counterparts. Union planning and transition interpolation are
// portable authored behavior, not native morph/merge equations.
export class GlassEffectContainer {
 constructor({spacing=0}={}){if(!Number.isFinite(spacing)||spacing<0)throw RangeError("Invalid spacing");this.spacing=spacing;this.surfaces=[];}
 add(surface){if(this.surfaces.some(s=>s.id===surface.id&&s.namespace===surface.namespace))throw Error("Duplicate glass identity");this.surfaces.push(surface);return this;}
 groups(){
  const g=new Map();for(const s of this.surfaces){const key=JSON.stringify([s.namespace,s.union??s.id,s.union!==null]);if(!g.has(key))g.set(key,[]);g.get(key).push(s);}return [...g.values()];
 }
}
export function glassEffectID(surface,id,namespace=surface.namespace){return glassEffect({...surface,id,namespace,radii:surface.geometry.radii});}
export function glassEffectUnion(surface,union){return glassEffect({...surface,union,radii:surface.geometry.radii});}
export function glassEffectTransition(from,to,t,style="matchedGeometry"){
 if(!unit(t)||!["matchedGeometry","materialize","identity"].includes(style))throw RangeError("Invalid transition");
 if(style==="identity")return {surface:t<1?from:to,opacity:1};
 if(style==="materialize")return {surface:to,opacity:t};
 if(from.id!==to.id||from.namespace!==to.namespace)throw Error("Matched geometry requires matching identity");
 const mix=(a,b)=>a+(b-a)*t;
 return {surface:glassEffect({...to,rect:from.rect.map((v,i)=>mix(v,to.rect[i])),radii:from.geometry.radii.map((v,i)=>mix(v,to.geometry.radii[i]))}),opacity:1};
}
export function glassButtonStyle(prominent=false,tint=[0,0,0,0]){return Glass.regular.tint(prominent&&tint[3]===0?[.15,.4,.9,.75]:tint).interactive();}
export function stepInteraction(value,velocity,target,dt,rate=26){return glassSpring(value,velocity,target,dt,rate);}

export {createCanvasRenderer} from "./canvas.mjs";
