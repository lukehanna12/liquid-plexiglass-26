// Explicit retained C-stage successors. Not active-display output or a replacement
// for continuous optical geometry. Inputs are native binary16 transport words.
import {binary16Bits as bits,decodeBinary16 as value} from "./binary16.mjs";
const word=v=>Number.isInteger(v)&&v>=0&&v<=65535&&(v&0x7c00)!==0x7c00;
function color(a){if(a?.length!==4||!Array.from(a).every(word))throw RangeError("Four finite half words required");return Array.from(a);}
const clamp=x=>Math.max(0,Math.min(1,x));
const quant=x=>value(bits(x));
// The first successor witness uses a flat source and a pixel-center rectangle.
export function nativeFirstSuccessor(source,destination){
 const s=color(source).map(value),d=color(destination).map(value);
 const inverse=quant(Math.fround(1-s[3]));
 return d.map((v,i)=>{const x=Math.fround(Math.fround(v*inverse)+s[i]);return bits(i===3?clamp(x):x);});
}
// Exact dyadic half FMA: every finite half is an integer multiple of 2^-24.
// Products share a 2^-48 grid; BigInt preserves a tie even with unequal exponents.
function units(w){const e=(w>>>10)&31,m=BigInt((w&1023)+(e?1024:0));const a=m<<BigInt(e?e-1:0);return w&0x8000?-a:a;}
function nearest(n,shift){const d=1n<<BigInt(shift),q=n/d,r=n%d;return q+(2n*r>d||2n*r===d&&(q&1n)?1n:0n);}
function pack48(n){
 if(!n)return 0;
 const sign=n<0n?0x8000:0,a=n<0n?-n:n,e=a.toString(2).length-1-48;
 if(e< -14)return sign|Number(nearest(a,24));
 let exp=e,m=nearest(a,e+38);
 if(m===2048n){exp++;m=1024n;}
 if(exp>15)return sign|0x7c00;
 return sign|((exp+15)<<10)|Number(m-1024n);
}
export function nativeSecondSuccessor(source,dest0,dest1,maskWord,{covered=true}={}){
 const s=color(source),d=color(dest0),other=color(dest1);
 if(!word(maskWord)||value(maskWord)<0||value(maskWord)>1||typeof covered!=="boolean")throw RangeError("Finite unit half mask required");
 if(!covered)return {color0:d,color1:other};
 const m=value(maskWord),src=s.map(w=>bits(m*value(w))),inv=bits(1-value(src[3]));
 if(!src.every(word)||!word(inv))throw RangeError("Half source transport overflow");
 const a=units(inv),out=d.map((w,i)=>pack48(a*units(w)+(units(src[i])<<24n)));
 out[3]=bits(clamp(value(out[3])));
 return {color0:out,color1:other};
}

// Resolved RGBA16Float attachment blend, not automatic native rasterization.
export function nativeFiniteBlend(mode,source,destination,secondary,covered=true){
 const s=color(source),d=color(destination),other=color(secondary);
 if(![s,d,other].every(c=>value(c[3])>=0&&value(c[3])<=1)||typeof covered!=="boolean"||!["over","in"].includes(mode))throw RangeError("Invalid finite blend operands");
 const out=!covered?d:mode==="over"?nativeFirstSuccessor(s,d):d.map(w=>bits(value(w)*value(s[3])));
 if(!out.every(word))throw RangeError("Finite blend overflow");
 return {color0:out,color1:other};
}
