import {readFileSync} from "node:fs";
export function fixture(){return JSON.parse(readFileSync(new URL("../evidence/qualification/native-window-appearance-v2/fixtures.json",import.meta.url),"utf8"));}
export function frameCases(api,raw){
 const obs=(r,active)=>({appActive:true,frontmost:true,key:active,main:active,visible:true,scheme:r.scheme,displayScale:2});
 const opts=r=>({style:r.style,dimension:r.dimension,feedback:r.q===null?null:{luminance:r.q,...(r.freshMount?{freshMount:true}:{branch:r.branch}),shadowFillAlpha:r.shadowAlpha,inactiveFaceBlack:r.inactiveFaceBlack}});
 const map=new Map(),out=[];
 for(const r of raw.frames){
  let s=map.get(r.sequence)??api.nativeWindowMaterialState(obs(r,true));
  s=api.requestNativeWindowMaterial(s,obs(r,r.requested));
  if(s.committed.active!==r.active)s=api.commitNativeWindowMaterial(s,s.revision);
  if(s.committed.active!==r.active)throw Error("Observation/commit mismatch");
  map.set(r.sequence,s);
  out.push({r,s,options:opts(r)});
 }
 // Remount controls across geometry, style, source and material branch.
 for(const r of raw.rows.filter(r=>r.id.startsWith("remount")))out.push({r,s:api.nativeWindowMaterialState(obs(r,r.active)),options:opts(r)});
 return out;
}
export function makeFrame(api,c,pattern=false){
 const {r,s,options}=c,sourceRect=[-16,-16,320,160];
 const {size,rgb}=r;
 const prefix=api.nativeSdfResolvedPrefix({mode:4,radius:options.dimension/2,size,inset:0,shapeFlags:0,normalBlend:1,faceEnabled:true});
 // Authored explicit padding/Context, original requested solid RGB, not the
 // native source texture or compositor footprint.
 const bytes=new Uint8Array(264);bytes.set(prefix);
 const binding=api.resolveNativeWindowMaterialBindingV2(api.unpackNativeBindingV1(bytes,"sdf264"),{layout:"sdf264",edr:1,sourceDimensions:[8,6],transformScale:1,selectedSurfaceScale:.25,shadowOffset:[0,0],gamma:2.2,resolvedAuxiliaryBlurWords:null},s,options);
 const linear=api.resolvedMaterialColor("srgb",[...rgb.map(Math.fround),1]).linearRGBA;
 const source=new api.AirMipSource([[8,6],[4,3],[2,1],[1,1]].map(([width,height],l)=>({width,height,values:Array.from({length:width*height},(_,i)=>{
  const f=pattern?((i*13+l*7)%19+1)/20:1;
  return [linear[0]*f,linear[1]*f,linear[2]*f,1];
 }).flat()})));
 const surface=api.glassEffect({rect:[0,0,...size],shape:"capsule",glass:new api.Glass({style:r.style,scheme:r.scheme})});
 const view={width:5,height:4,origin:[1,size[1]/2-2],density:1,magnification:1,samples:2};
 return {binding,source,surface,sourceRect,view};
}
