// V21: the observed G14G native destination matrix executes its blue
// accumulator in a different order from red and green. No raster fitting.
import {binary16Bits,decodeBinary16} from "./binary16.mjs";
import {segmentRestMaterialV1} from "./segment-track-v1.mjs";
const h=x=>decodeBinary16(binary16Bits(x));
const half=x=>Number.isFinite(x)&&h(x)===x;
export function segmentRestMatrixBindingV1({scheme}){
 const m=segmentRestMaterialV1({scheme}).matrix;
 return Object.freeze([0,1,2,4].flatMap(j=>[0,1,2].map(i=>binary16Bits(m[i*5+j]))));
}
export function segmentRestMatrixSampleV1({rgba,coefficients,coverage=1}){
 if(!Array.isArray(rgba)||rgba.length!==4||!rgba.every(half)||rgba[3]<0||rgba[3]>1||
 !Array.isArray(coefficients)||coefficients.length!==12||!coefficients.every(x=>Number.isInteger(x)&&x>=0&&x<=65535&&(x&0x7c00)!==0x7c00)||
 !half(coverage)||coverage<0||coverage>1)throw RangeError("Invalid finite UIKit matrix operands");
 const m=coefficients.map(decodeBinary16);
 // Native finite guard: sum in R,G,A,B order; overflow of the guard
 // changes the shader input. This API admits only the finite branch.
 if(!Number.isFinite(h(h(h(rgba[0]+rgba[1])+rgba[3])+rgba[2])))throw RangeError("Unqualified native matrix nonfinite guard");
 const out=[0,1,2].map(c=>{
  let z=h(rgba[0]*m[c]);
  for(const j of c===2?[1,3,2]:[1,2,3])z=h(z+rgba[j]*m[3*j+c]);
  return h(z*coverage);
 });
 out.push(h(rgba[3]*coverage));
 if(!out.every(Number.isFinite))throw RangeError("UIKit matrix arithmetic overflow");
 return Object.freeze(out.map(binary16Bits));
}
