// Diagnostic conditional arithmetic, independently observed on 25F80/M2.
// q is a supplied brightness scalar, NOT a scene pixel or a recovered native reducer.
// The polarity is an independent input. Selection, precise float instruction order,
// native half-matrix encoding and arbitrary backdrop behavior remain unresolved.
const f=Math.fround;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function conditionalFace(q,polarity){
 if(!Number.isFinite(q)||q<0||q>1||!["black","white"].includes(polarity))throw RangeError("Finite unit brightness and explicit polarity required");
 q=f(q);
 const light=polarity==="white";
 const black=clamp(f(q-f(light?.2:.1)),f(.1),f(.8));
 const white=clamp(f(q+f(light?.4:.5)),f(.5),f(light?.97:.9));
 const fillAlpha=f(clamp(light?.75-.5*q:.25+q*5/14,.25,light?.6:.5));
 return Object.freeze({black,white,fillRGBA:Object.freeze([+light,+light,+light,fillAlpha])});
}
const bits=new DataView(new ArrayBuffer(4));
function word(x){bits.setFloat32(0,x);return bits.getUint32(0);}
export function faceErrors(predicted,observed){
 const a=[predicted.black,predicted.white,...predicted.fillRGBA];
 const b=[observed.inputFaceColorMatrixBlack,observed.inputFaceColorMatrixWhite,...observed.fillRGBA];
 if(a.length!==b.length||b.some(x=>!Number.isFinite(x)||x<0||x>1))throw RangeError("Finite native face controls required");
 return {absolute:a.map((x,i)=>Math.abs(x-b[i])),float32ULP:a.map((x,i)=>Math.abs(word(x)-word(b[i])))};
}
// Hypothesis only: selection observed on the held-out 1/32 grayscale lattice.
// The boundary inputs do not establish the true brightness reducer.
export function latticePolarity(q,scheme){
 if(!Number.isInteger(q*32)||q<0||q>1||!["dark","light"].includes(scheme))throw RangeError("Only unit 1/32 grayscale lattice");
 return q>=(scheme==="dark"?29:7)/32?"white":"black";
}
