// Sparse form of the target-observed native affine matrix constructor.
// Resolved inputs only; adaptive selection is not inferred.
const f=Math.fround,buf=new DataView(new ArrayBuffer(4));
function word(x){buf.setFloat32(0,x,true);return buf.getUint32(0,true)}
function float(w){buf.setUint32(0,w,true);return buf.getFloat32(0,true)}
// Exact fused binary32 operation for finite binary32 inputs. A binary32
// product is exactly representable in binary64, so TwoSum recovers the
// residual lost by its binary64 addition. Correct the double-rounding
// midpoint, including the finite/infinite boundary. No FMA is inferred for
// operations whose retained instruction sequence uses separate arithmetic.
export function nativeFma32(a,b,c){
 const p=a*b,s=p+c,q=f(s);
 if(s===q)return q;
 if(!Number.isFinite(s))return q;
 const z=s-p,e=(p-(s-z))+(c-z);
 if(e===0)return q;
 if(!Number.isFinite(q)){
  // The spacing to the hypothetical next finite number is 2^104.
  // IEEE overflow is at 2^128 - 2^103, not at Infinity.
  if(Math.abs(s)===2**128-2**103 && Math.sign(s)*e<0)
   return Math.sign(s)*float(0x7f7fffff);
  return q;
 }
 const d=Math.sign(e);
 if((s-q)*d<=0)return q;
 const n=q===0?d*2**-149:float(word(q)+(q>0?d:-d));
 // At the last finite word the adjacent mathematical value is 2^128.
 const adjacent=Number.isFinite(n)?n:Math.sign(n)*2**128;
 return s===(q+adjacent)/2?n:q;
}
const mad=nativeFma32;
const [lr,lg,lb,cbr,cbg,crg,crb,rr,gb,gr,bb]=[0x3e59b3d0,0x3f371759,0x3d93dd98,0xbdeab368,0xbec55326,0xbee88ce7,0xbd3b98c8,0x3fc9930c,0xbe3fd1dd,0xbeefadf3,0x3fed844d].map(float);
const [rbias,gbias,bbias]=[0xbf49930c,0x3ea7cb71,0xbf6d844d].map(float);
export function nativeAffineMatrix(white,black,saturation){
 if(!(white>=0&&white<=1&&black>=0&&black<=1&&saturation>=0&&saturation<=2)||typeof white!=="number"||typeof black!=="number"||typeof saturation!=="number")throw RangeError("Invalid resolved face operands");
 white=f(white);black=f(black);saturation=f(saturation);
 const t=f(white-black),q=f(.5-.5*saturation),h=mad(saturation,.5,q);
 const a=mad(t,lr,0),b=mad(t,lg,0),c=mad(t,lb,0);
 const u=mad(saturation,cbr,0),v=mad(saturation,cbg,0),w=mad(saturation,.5,0);
 const x=w,y=mad(saturation,crg,0),z=mad(saturation,crb,0);
 return [
  mad(1,a,mad(rr,x,0)),mad(1,b,mad(rr,y,0)),mad(1,c,mad(rr,z,0)),0,mad(1,black,mad(rr,h,rbias)),
  mad(1,a,mad(gb,u,mad(gr,x,0))),mad(1,b,mad(gb,v,mad(gr,y,0))),mad(1,c,mad(gb,w,mad(gr,z,0))),0,mad(1,black,mad(gb,h,mad(gr,h,gbias))),
  mad(1,a,mad(bb,u,0)),mad(1,b,mad(bb,v,0)),mad(1,c,mad(bb,w,0)),0,mad(bb,h,mad(1,black,bbias)),
  0,0,0,1,0
 ];
}
