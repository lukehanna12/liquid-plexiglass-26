// V34: finite track key/fill geometry and destination vibrancy.
// Resolved highlight material is explicit; no inferred adaptive descriptor.
import {keyFillHighlight,heldKeyFillHighlight,vibrantColorMatrix} from "./native-appearance.mjs";
import {decodeBinary16 as dec,binary16Bits as bits} from "./binary16.mjs";
import {NativeHalfTexture,copyHalfTransport} from "./half-sampler.mjs";
const f=Math.fround,T=f(24*1.5286649465560913);
const endIndices=[0,1,5,5,4,0,3,7,6,6,2,3,10,11,15,15,14,10,9,13,12,12,8,9];
const centerIndices=[1,2,6,6,5,1,4,5,9,9,8,4,6,7,11,11,10,6,9,10,14,14,13,9];
export function segmentTrackHighlightMeshV1({rect,scissor,targetSize,targetOrigin},held=false){
 const radius=held?28:24,T=f(radius*1.5286649465560913);
 if(!Array.isArray(rect)||rect.length!==4||!rect.every(Number.isFinite)||rect[2]<=2*T||rect[3]!==2*radius||!Array.isArray(scissor)||scissor.length!==4||!scissor.every(Number.isSafeInteger)||scissor[2]<=0||scissor[3]<=0)throw RangeError("Invalid resolved UIKit highlight geometry");
 const [x,y,w]=rect,xs=[x-1,x+T,x+w-T,x+w+1],ys=[y-1,y+radius,y+radius,y+2*radius+1],cx=[-w/2-1,f(-w/2+T),f(w/2-T),w/2+1],cy=[-radius-1,0,0,radius+1];
 const vertices=Float32Array.from(ys.flatMap((v,j)=>xs.flatMap((u,i)=>[f(u),f(v),-1,1,cx[i],cy[j],0,0])));
 if(held&&(!Array.isArray(targetSize)||targetSize.length!==2||!targetSize.every(n=>Number.isSafeInteger(n)&&n>0&&n<=4096)||!Array.isArray(targetOrigin)||targetOrigin.length!==2||!targetOrigin.every(Number.isFinite)))throw RangeError("Invalid held highlight attachment");
 const projection=held?Object.freeze([f(2/targetSize[0]),0,0,0,0,f(-2/targetSize[1]),0,0,0,0,0,0,f(-1-f(f(2/targetSize[0])*targetOrigin[0])),f(1-f(f(-2/targetSize[1])*targetOrigin[1])),0,1]):undefined;
 return Object.freeze({projection,scissor:Object.freeze(scissor.slice()),draws:Object.freeze([
  Object.freeze({part:21,vertices,indices:Uint16Array.from(endIndices)}),
  Object.freeze({part:20,vertices:vertices.slice(0,15*8),indices:Uint16Array.from(centerIndices)})
 ])});
}
// Only lanes consumed by the portable highlight route are encoded. The
// two resolved native material families are explicit, not a luma guess.
const matrices=Object.freeze({
 "held-bright":Object.freeze([15641,45883,45883,0,47636,14828,47636,0,44263,44265,15793,0,0,0,0,15360,15488,15488,15488,0]),
 held:Object.freeze([15654,45774,45774,0,47545,14919,47545,0,44189,44191,15798,0,0,0,0,15360,14848,14848,14848,0]),
 light:Object.freeze([15567,46275,46275,0,48129,14331,48129,0,44663,44664,15768,0,0,0,0,15360,15155,15155,15155,0]),
 dark:Object.freeze([16716,46492,46493,0,48313,16200,48312,0,44956,44961,16835,0,0,0,0,15360,12493,12493,12493,0])
});
export function segmentTrackHighlightMaterialV1({width,branch,part}){
 if(!Number.isFinite(width)||width<=2*T||!Object.hasOwn(matrices,branch)||![20,21].includes(part))throw RangeError("Invalid resolved UIKit highlight material");
 const bytes=new Uint8Array(256),d=new DataView(bytes.buffer);
 const radius=branch.startsWith("held")?28:24;
 const prefix=[width/2,radius,4,0,1,0,0,1,0,part===21?1:0,part===21?radius:0,0];
 prefix.forEach((v,i)=>d.setFloat32(i*4,v,true));
 matrices[branch].forEach((v,i)=>d.setUint16(96+i*2,v,true));
 d.setUint16(136,bits(1),true);
 const params=[1,-(2**-24),0,-.70703125,-.70703125,1,-(2**-24),0,.70703125,.70703125,(branch.startsWith("held")?.7998046875:.7001953125),0,1,1,1,1,1,1,1,1];
 params.forEach((v,i)=>d.setUint16(208+2*i,bits(v),true));
 return bytes;
}
export function segmentTrackHighlightBindingV1(bytes,part){
 if(!(bytes instanceof Uint8Array)||bytes.length!==256)throw RangeError("Explicit 256-byte highlight binding required");
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),p=Array.from({length:12},(_,i)=>d.getFloat32(i*4,true)),[hw,hh,mode,...lanes]=p;
 if(!Number.isFinite(hw)||hw<24||![24,28].includes(hh)||mode!==4||![20,21].includes(part)||lanes.some((v,i)=>v!==(part===21?[0,1,0,0,1,0,1,hh,0]:[0,1,0,0,1,0,0,0,0])[i]))throw RangeError("Unsupported UIKit highlight geometry");
 const word=i=>dec(d.getUint16(i,true)),matrix=Array.from({length:20},(_,i)=>word(96+2*(4*(i%5)+Math.floor(i/5)))),[key,fill,shaping,keyColor,fillColor]=Array.from({length:5},(_,i)=>Array.from({length:4},(_,j)=>word(208+i*8+j*2)));
 if(word(136)!==1||word(138)!==0)throw RangeError("Unqualified UIKit highlight color transform");
 return Object.freeze({halfExtents:Object.freeze([hw,hh]),matrix:Object.freeze(matrix),key:Object.freeze(key),fill:Object.freeze(fill),shaping:Object.freeze(shaping),keyColor:Object.freeze(keyColor),fillColor:Object.freeze(fillColor),clampLimit:1});
}
export function renderSegmentTrackHighlightsV1({root,draws}){
 if(!(root instanceof NativeHalfTexture)||!Array.isArray(draws)||draws.length!==2)throw RangeError("Two UIKit highlight draws required");
 const w=root.width,height=root.height,out=new Uint16Array(w*height*4);root[copyHalfTransport](out,null,0);
 for(let j=0;j<2;j++){
  const {part,binding,field,derivatives,coverage}=draws[j],a=segmentTrackHighlightBindingV1(binding,part);
  if(part!==[21,20][j]||!(field instanceof Float32Array)||field.length!==out.length||!(derivatives instanceof Float32Array)||derivatives.length!==out.length||!(coverage instanceof Uint8Array)||coverage.length!==w*height)throw RangeError("Invalid explicit UIKit highlight draw");
  for(let i=0;i<coverage.length;i++){
   if(!coverage[i])continue;if(coverage[i]!==1)throw RangeError("Invalid UIKit primitive coverage");
   const k=i*4,q=Array.from(field.subarray(k,k+4)),fwidth=derivatives[k];
   const result=(a.halfExtents[1]===28?heldKeyFillHighlight:keyFillHighlight)({...a,field:q,fwidth,nativeFiniteAppearance:true,quadDerivativeResolved:true});
   if(result.discarded)continue;
   const destination=Array.from(out.subarray(k,k+4),dec);
   out.set(vibrantColorMatrix({sourceAlpha:result.rgba[3],sampled:destination,destination,matrix:a.matrix,clampLimit:1,preserveHue:false,nativeFiniteAppearance:true}).map(bits),k);
  }
 }
 return new NativeHalfTexture(w,height,out);
}
