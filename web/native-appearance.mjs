// Continuous counterparts of target QuartzCore fixed_frag_lph_cph AIR helpers.
// Explicit operands; shader selection, native half packing and fast-math execution are unproved.
import {binary16Bits,decodeBinary16} from "./binary16.mjs";
import {AIR_LPH_EPSILON as EPS} from "./air-material.mjs";
import {nativeFma32} from "./native-field.mjs";
import {nativeStaticTintGraph} from "./native-tint.mjs";
import {nativeButtonAppearance} from "./native-interaction.mjs";
const sat=x=>Math.max(0,Math.min(1,x));
const finite=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(x=>Number.isFinite(x)&&Math.abs(x)<=65504);
const unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
const rgba=a=>finite(a,4)&&unit(a[3]);
function checked(v){if(!v.every(Number.isFinite))throw RangeError("Nonfinite appearance result");return v;}
// AIR %0 alpha is the source shape coverage. %1 is the matrix's sampled
// premultiplied color; %2 (backdrop-aware) is the separate composition destination.
// The public row-major 4x5 matrix is transposed mathematically to AIR's five
// half4 columns. Its native producer packing is NOT inferred.
export function vibrantColorMatrix({sourceAlpha,sampled,destination=sampled,matrix,clampLimit=0,preserveHue=false,nativeFiniteAppearance=false}){
 if(nativeFiniteAppearance===true)return finiteVibrant({sourceAlpha,sampled,destination,matrix,clampLimit,preserveHue});
 if(nativeFiniteAppearance!==false)throw RangeError("Unknown appearance execution");
 if(!unit(sourceAlpha)||!rgba(sampled)||!rgba(destination)||!finite(matrix,20)||!Number.isFinite(clampLimit)||clampLimit<0||clampLimit>65504||typeof preserveHue!=="boolean")throw RangeError("Invalid vibrant operands");
 const a=sampled[3],denom=Math.max(a,EPS),v=[sampled[0]/denom,sampled[1]/denom,sampled[2]/denom,a,1];
 // Keep the leading +0, each multiply, and the original reduction order.
 // Eliminate per-row slices, callback allocations and repeated denominators.
 const m=[0,0,0,0];
 for(let i=0;i<4;i++){let t=0;for(let j=0;j<5;j++)t+=matrix[5*i+j]*v[j];m[i]=t;}
 const alpha=sat(m[3])*sourceAlpha;
 let color=m.slice(0,3).map(x=>x*alpha);
 if(clampLimit>0){
  const straight=color.map(x=>x/Math.max(alpha,EPS));
  if(preserveHue){const peak=Math.max(...straight);if(peak>clampLimit)for(let i=0;i<3;i++)straight[i]*=clampLimit/peak;}
  else for(let i=0;i<3;i++)straight[i]=Math.max(-.75,Math.min(clampLimit,straight[i]));
  color=straight.map(x=>x*alpha);
 }
 return checked([...color.map((x,i)=>x+(1-alpha)*destination[i]),alpha+(1-alpha)*destination[3]]);
}
// The measured graph matrices now have a numerical consumer. The host still
// supplies layer order, source coverage, sampled backdrop, destination and
// clamp selection. No new claim of observed CAFilter->AIR runtime binding.
export function buttonVibrantLayer({scheme,pressed,layer,...operands}){
 const a=nativeButtonAppearance(scheme,pressed);
 if(layer==="text")return vibrantColorMatrix({...operands,matrix:Array.from(a.textMatrix)});
 if(layer==="overlay")return a.overlay?vibrantColorMatrix({...operands,matrix:Array.from(a.overlay.matrix)}):null;
 throw RangeError("Unknown button layer");
}
export function tintVibrantLayer({style,scheme,opacity=null,interactive=false,layer,...operands}){
 const a=nativeStaticTintGraph({style,scheme,opacity,interactive});
 if(layer==="vibrancy")return vibrantColorMatrix({...operands,matrix:Array.from(a.vibrancy)});
 if(layer==="tint")return a.tintMatrix?vibrantColorMatrix({...operands,matrix:Array.from(a.tintMatrix)}):null;
 throw RangeError("Unknown tint layer");
}
// AIR sdf_key_fill_highlight: all six vector operands supplied explicitly.
// field=[distance,normalX,normalY,unused]; key=[width,threshold,gain,dirX];
// fill=[dirY,width,threshold,gain]; shaping=[fillDirX,fillDirY,falloff,offset].
// fwidth is a supplied final-sample derivative, not an optical resolution.
export function keyFillHighlight({field,key,fill,shaping,keyColor,fillColor,fwidth,nativeFiniteAppearance=false,quadNormalConstant=false,quadDerivativeResolved=false}){
 if(nativeFiniteAppearance===true)return finiteHighlight({field,key,fill,shaping,keyColor,fillColor,fwidth,quadNormalConstant,quadDerivativeResolved,contractNormal:false});
 if(nativeFiniteAppearance!==false)throw RangeError("Unknown appearance execution");
 if(![field,key,fill,shaping,keyColor,fillColor].every(a=>finite(a,4))||!Number.isFinite(fwidth)||fwidth<0||fwidth>65504||key[0]<=0||fill[1]<=0)throw RangeError("Invalid key/fill operands");
 const n=Math.hypot(field[1],field[2]);if(n===0)throw RangeError("Unresolved highlight normal");
 const d=-(field[0]+shaping[3])/n,nx=field[1]/n,ny=field[2]/n,w=Math.max(fwidth,Math.fround(.0001));
 const weight=(width,threshold,x,y)=>{
  const q=sat(d/width),gate=(q<1?1:0)*(1-shaping[2])+(1-q)*shaping[2];
  return d< -5?0:sat(d/w+.5)*gate*sat((width-d)/w+.5)*sat((x*nx+y*ny-threshold)/Math.max(1-threshold,EPS));
 };
 const a=weight(key[0],key[1],key[3],fill[0]),b=weight(fill[1],fill[2],shaping[0],shaping[1]);
 if(a+b<EPS)return {rgba:[0,0,0,0],discarded:true};
 const u=a/Math.max(1+(1-a)*key[2],EPS),v=b/Math.max(1+(1-b)*fill[3],EPS);
 return {rgba:checked(keyColor.map((x,i)=>x*u+fillColor[i]*v)),discarded:false};
}
export function appearanceQueryLanes(q){
 const a=new Float64Array(40);
 if(q.kind==="vibrant"){
  // Validate with the independent logical reference before f32 transport.
  vibrantColorMatrix(q);a.set([q.nativeFiniteAppearance===true?2:0,q.sourceAlpha,q.clampLimit??0,Number(q.preserveHue??false)],0);
  a.set(q.sampled,4);a.set(q.destination??q.sampled,8);a.set(q.matrix,12);
 }else if(q.kind==="highlight"){
  keyFillHighlight(q);a.set([q.nativeFiniteAppearance===true?3:1,q.fwidth,0,0],0);
  for(const [i,k] of ["field","key","fill","shaping","keyColor","fillColor"].entries())a.set(q[k],4+i*4);
 }else throw RangeError("Unknown appearance query");
 return a;
}

// Explicit finite arithmetic for direct target selectors 42/43 and 66.
// Inputs are already resolved half values; no silent quantization of a public
// matrix, no automatic derivative or native resource lineage claim.
const h=x=>decodeBinary16(binary16Bits(x)),f=Math.fround;
const exactHalf=(a,n)=>finite(a,n)&&a.every(x=>h(x)===x);
function finiteVibrant({sourceAlpha,sampled,destination,matrix,clampLimit,preserveHue}){
 if(!unit(sourceAlpha)||!unit(sampled?.[3])||!unit(destination?.[3])||!exactHalf([sourceAlpha,clampLimit],2)||!exactHalf(sampled,4)||!exactHalf(destination,4)||!exactHalf(matrix,20)||typeof preserveHue!=="boolean"||Math.abs(clampLimit)>4||matrix.some(v=>Math.abs(v)>4)||[sampled,destination].some(c=>c.slice(0,3).some(v=>Math.abs(v)>4*Math.max(c[3],EPS))))throw RangeError("Invalid finite vibrant operands");
 const a=sampled[3],v=[...sampled.slice(0,3).map(x=>h(x/Math.max(a,EPS))),a];
 const m=Array.from({length:4},(_,r)=>{
  let s=matrix[5*r+4];for(const j of [1,0,2,3])s=h(s+v[j]*matrix[5*r+j]);return s;
 });
 const alpha=h(sat(m[3])*sourceAlpha);
 let color=m.slice(0,3).map(x=>h(x*alpha));
 if(clampLimit>0){
  let straight=color.map(x=>h(x/Math.max(alpha,EPS)));
  if(preserveHue){const peak=Math.max(...straight);if(peak>clampLimit){const scale=h(clampLimit/peak);straight=straight.map(x=>h(x*scale));}}
  else straight=straight.map(x=>Math.max(-.75,Math.min(clampLimit,x)));
  color=straight.map(x=>h(x*alpha));
 }
 const out=[...color,alpha].map((x,i)=>h(x+h(1-alpha)*destination[i]));
 out[3]=sat(out[3]);return checked(out);
}
function finiteHighlight({field,key,fill,shaping,keyColor,fillColor,fwidth,quadNormalConstant,quadDerivativeResolved,contractNormal}){
 if((quadNormalConstant!==true&&quadDerivativeResolved!==true)||![field,key,fill,shaping,keyColor,fillColor].every(a=>exactHalf(a,4))||!Number.isFinite(fwidth)||fwidth<0||f(fwidth)!==fwidth||key[0]<=0||fill[1]<=0||!unit(shaping[2])||field.some(v=>Math.abs(v)>1024)||field.slice(1,3).some(v=>Math.abs(v)>4)||[key,fill,shaping].some(a=>a.some(v=>Math.abs(v)>64))||key[2]<0||key[2]>16||fill[3]<0||fill[3]>16||[keyColor,fillColor].some(a=>a.some(v=>Math.abs(v)>4))||fwidth>65504)throw RangeError("Invalid finite key/fill operands");
 const nx=field[1],ny=field[2],dot=h(h(nx*nx)+(contractNormal?ny*ny:h(ny*ny)));
 if(!(dot>0)||!Number.isFinite(dot))throw RangeError("Unresolved finite highlight normal");
 const inv=h(1/Math.sqrt(dot)),d=f(-h(field[0]+shaping[3])*inv),n=[h(nx*inv),h(ny*inv)],w=Math.max(fwidth,f(.0001));
 const weight=(width,threshold,x,y)=>{
  const t=sat(f(d/width)),gate=f((t<1?1:0)*(1-shaping[2])+f(1-t)*shaping[2]);
  const recip=f(1/w),lo=sat(nativeFma32(d,recip,.5)),hi=sat(nativeFma32(f(width-d),recip,.5));
  const dir=sat(f(f(h(h(x*n[0])+y*n[1])-threshold)/Math.max(h(1-threshold),EPS)));
  return d< -5?0:h(f(f(f(lo*gate)*hi)*dir));
 };
 const a=weight(key[0],key[1],key[3],fill[0]),b=weight(fill[1],fill[2],shaping[0],shaping[1]);
 if(h(a+b)<EPS)return {rgba:[0,0,0,0],discarded:true};
 const u=h(a/Math.max(h(f(1+f(f(1-a)*key[2]))),EPS)),v=h(b/Math.max(h(f(1+f(f(1-b)*fill[3]))),EPS));
 return {rgba:checked(keyColor.map((x,i)=>h(h(x*u)+fillColor[i]*v))),discarded:false};
}

// Internal UIKit held specialization: same contracted half normalization as its quad depth derivative.
export function heldKeyFillHighlight(q){return finiteHighlight({...q,contractNormal:true});}
