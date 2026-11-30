// Continuous counterparts of target QuartzCore fixed_frag_lph_cph AIR helpers.
// Explicit operands; shader selection, native half packing and fast-math execution are unproved.
import {AIR_LPH_EPSILON as EPS} from "./air-material.mjs";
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
export function vibrantColorMatrix({sourceAlpha,sampled,destination=sampled,matrix,clampLimit=0,preserveHue=false}){
 if(!unit(sourceAlpha)||!rgba(sampled)||!rgba(destination)||!finite(matrix,20)||!Number.isFinite(clampLimit)||clampLimit<0||clampLimit>65504||typeof preserveHue!=="boolean")throw RangeError("Invalid vibrant operands");
 const a=sampled[3],rgb=sampled.slice(0,3).map(v=>v/Math.max(a,EPS)),v=[...rgb,a,1];
 const m=Array.from({length:4},(_,i)=>matrix.slice(5*i,5*i+5).reduce((s,x,j)=>s+x*v[j],0));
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
export function keyFillHighlight({field,key,fill,shaping,keyColor,fillColor,fwidth}){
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
  vibrantColorMatrix(q);a.set([0,q.sourceAlpha,q.clampLimit??0,Number(q.preserveHue??false)],0);
  a.set(q.sampled,4);a.set(q.destination??q.sampled,8);a.set(q.matrix,12);
 }else if(q.kind==="highlight"){
  keyFillHighlight(q);a.set([1,q.fwidth,0,0],0);
  for(const [i,k] of ["field","key","fill","shaping","keyColor","fillColor"].entries())a.set(q[k],4+i*4);
 }else throw RangeError("Unknown appearance query");
 return a;
}
