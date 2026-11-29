// Explicit standalone color operations. Not a recovered runtime compositor chain.
import {binary16Bits,decodeBinary16} from "./binary16.mjs";
const finite=x=>Array.isArray(x)&&x.length===4&&x.every(Number.isFinite);
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const even=x=>{const i=Math.floor(x),f=x-i;return i+(f>.5||(f===.5&&i%2!==0)?1:0);};
export function decodeSRGB(x){
 if(!Number.isFinite(x))throw RangeError("Finite color channel required");
 const a=Math.abs(x);return Math.sign(x)*(a<=.04045?a/12.92:((a+.055)/1.055)**2.4);
}
export function encodeSRGB(x){
 if(!Number.isFinite(x))throw RangeError("Finite color channel required");
 const a=Math.abs(x);return Math.sign(x)*(a<=.0031308?12.92*a:1.055*a**(1/2.4)-.055);
}
// Retained standalone ColorSync seven-stage parameter model, real arithmetic.
// No claim of bit-exact private pow or fused matrix arithmetic.
const DECODE=[2.4000000953674316,.9478672742843628,.05213269963860512,.07739938050508499,.040449999272823334,0,0];
const ENCODE=[.4166666567325592,1.1371190547943115,0,12.920000076293945,.003130804980173707,-.054999999701976776,0];
const MATRIX=[[.8224260807037354,.17755700647830963,.000016891721315914765],[.0332198292016983,.9667982459068298,-.00001806962609407492],[.01707417704164982,.07237478345632553,.9105510711669922]];
function curve(v,[g,a,b,c,d,e,f]){
 const x=Math.abs(v);return Math.sign(v)*(x>=d?(a*x+b)**g+e:c*x+f);
}
export function standaloneDisplayConversion(rgba){
 if(!finite(rgba))throw RangeError("Four finite channels required");
 const a=rgba.slice(0,3).map(v=>curve(v,DECODE));
 const out=[...MATRIX.map(r=>curve(r.reduce((s,v,i)=>s+v*a[i],0),ENCODE)),rgba[3]];
 if(!out.every(Number.isFinite))throw RangeError("Nonfinite color conversion");return out;
}
// Explicit truncation toward zero on a finite f32 render-target operand.
// Distinct from IEEE nearest-even binary16 serialization used elsewhere.
export function halfTowardZeroBits(value){
 if(!Number.isFinite(value))throw RangeError("Finite channel required");
 let x=Math.fround(value);
 if(!Number.isFinite(x))throw RangeError("Outside finite f32 domain");
 let bits=binary16Bits(x);
 if(Math.abs(decodeBinary16(bits))>Math.abs(x))bits--;
 return bits;
}
export const OUTPUT_FORMATS=Object.freeze(["rgba16Float","bgra8Unorm","bgra8Unorm_sRGB","bgra10XR","bgra10XR_sRGB"]);
// Mathematical encoding candidate. A half-quantized linear XR intermediate
// and a measured half/Q13 sRGB XR candidate match retained finite rows.
// The independently swept XR control domain still contains one-code residuals.
export function encodeFixedOutput(rgba,format){
 if(!finite(rgba)||!OUTPUT_FORMATS.includes(format))throw RangeError("Invalid explicit output");
 const src=rgba.map(Math.fround);
 if(!src.every(Number.isFinite))throw RangeError("Outside finite f32 domain");
 if(format==="rgba16Float"){
  const out=new Uint8Array(8),view=new DataView(out.buffer);
  src.forEach((x,i)=>view.setUint16(i*2,halfTowardZeroBits(x),true));return out;
 }
 const bgra=[src[2],src[1],src[0],src[3]];
 if(format.startsWith("bgra10"))bgra[3]=clamp(bgra[3],0,1);
 if(format==="bgra10XR_sRGB"){
  for(let i=0;i<4;i++){
   const h=decodeBinary16(binary16Bits(bgra[i])),v=Number.isFinite(h)?h:bgra[i];
   bgra[i]=i===3?v:encodeSRGB(even(v*8192)/8192);
  }
 }else if(format.endsWith("_sRGB"))for(let i=0;i<3;i++)bgra[i]=encodeSRGB(bgra[i]);
 if(format.startsWith("bgra10")){
  const out=new Uint8Array(8),view=new DataView(out.buffer);
  bgra.forEach((x,i)=>{const v=format==="bgra10XR"?decodeBinary16(binary16Bits(x)):x;view.setUint16(i*2,clamp(even(384+510*v),0,1023)*64,true);});return out;
 }
 return Uint8Array.from(bgra,x=>clamp(even(255*x),0,255));
}
