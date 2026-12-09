import {half,nativeFma32 as fma} from "./native-field.mjs";
const f=Math.fround,sat=x=>Math.max(0,Math.min(1,x)),K=f(1.5286649465560913),C=f(.9260540008544922),B=f(3.1560099124908447),D=f(-3.6412200927734375),E=f(1.268030047416687),F=f(.2685309946537018),L=f(.5286650061607361),M=f(.6541655659675598),N=f(.3458344340324402);
// Finite explicit geometry-image diagnostic. No automatic provider or native
// hardware equivalence claim. Preserve the independently observed operation order.
// Inputs to these two arithmetic candidates are already binary16 values.
export const explicitHalfDot2V2=(a,b)=>half(half(a*a)+b*b);
export const explicitHalfMixV2=(a,b,t)=>half(half(a*(1-t))+b*t);
export function explicitSdfImageCandidateV2(op,p,h,lanes,mat,blend=0){
 const vec=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isFinite(x)&&Number.isFinite(f(x)));
 if(![20,21,22].includes(op)||!vec(p,2)||!vec(h,2)||!h.every(x=>x>0)||!vec(lanes,4)||!vec(mat,4)||!Number.isFinite(blend)||blend<0||blend>1||
    (op===21&&(lanes[2]===0||lanes.slice(0,2).some(x=>x<0||x>1)))||(op===22&&lanes.some(x=>x===0)))
  throw RangeError("Invalid explicit geometry operands");
 if(blend!==0&&p[0]===0&&p[1]===0)throw RangeError("Degenerate radial normal");
 p=p.map(f);h=h.map(f);lanes=lanes.map(f);mat=mat.map(f);
 const add=(a,b)=>f(a+b),mul=(a,b)=>f(a*b),sub=(a,b)=>f(a-b),div=(a,b)=>f(a/b);
 const madd=fma;
 const mix=(a,b,t)=>madd(sub(b,a),t,a);
 const dot=(a,b)=>add(mul(a,a),mul(b,b));
 const sqrt=x=>f(Math.sqrt(x));
 const norm=(a,b)=>{const l=dot(a,b),s=f(1/Math.sqrt(l));return [mul(a,s),mul(b,s)]};
 const corner=(x,y,r,bx,by)=>{
  r=Math.abs(r);const k=mul(r,K),adj=mix(k,r,Math.max(bx,by)),qx=sub(x,h[0]),qy=sub(y,h[1]),hx=add(qx,adj),hy=add(qy,adj);
  const nx=Math.max(0,div(add(qx,k),k)),ny=Math.max(0,div(add(qy,k),k)),rad=sqrt(dot(nx,ny)),big=Math.max(nx,ny),u=big===0?0:sat(div(Math.min(nx,ny),big));
  const poly=madd(madd(madd(madd(-C,u,B),u,D),u,E),u,F);
  const den=fma(-mul(mul(u,u),sat(rad)),poly,1);
  const round=add(add(rad,1),div(-1,den));
  const sx=Math.max(0,madd(nx,K,-L)),sy=Math.max(0,madd(ny,K,-L)),smooth=madd(sqrt(dot(sx,sy)),M,N);
  const a=mix(round,smooth,bx),b=mix(round,smooth,by),sign=ny>nx?1:-1;
  const v=mix(a,b,sat(madd(sign,u,sub(.5,sign))));
  const d=half(Math.min(0,Math.max(half(hx),half(hy)))+half(mul(k,half(sub(v,1)))));
  const px=Math.max(0,hx),py=Math.max(0,hy);
  const n=px||py?norm(px,py).map(half):hx>hy?[1,0]:[0,1];
  return [d,...n];
 };
 const [x,y]=p;let q;
 if(op===20){const a=half(Math.abs(x)-h[0]),b=half(Math.abs(y)-h[1]);q=[Math.max(a,b),a>b?(x>=0?1:-1):0,a>b?0:(y>=0?1:-1)];}
 else if(op===21){q=corner(Math.abs(x),Math.abs(y),lanes[2],lanes[0],lanes[1]);q[1]*=x>=0?1:-1;q[2]*=y>=0?1:-1;}
 else {const [a,b,c,d]=lanes,fac=(r,h)=>r>=0?1:sat(mul(sub(-K,div(h,r)),f(-1.891557216644287))),avg=(a,b)=>mul(add(a,b),.5),bx=fac(avg(a,b),h[0]),by=fac(avg(a,d),h[1]),cx=fac(avg(d,c),h[0]),cy=fac(avg(b,c),h[1]);
 const v=[[1,1,b,bx,cy],[-1,1,a,bx,by],[1,-1,c,cx,cy],[-1,-1,d,cx,by]].map(([sx,sy,r,bx,by])=>{const z=corner(x*sx,y*sy,r,bx,by);return[z[0],z[1]*sx,z[2]*sy]});q=v[0];for(const z of v.slice(1))if(z[0]>q[0])q=z;}
 let [d,a,b]=q;
 if(blend!==0){const radial=norm(x,div(mul(y,h[0]),h[1])).map(half),t=half(blend);a=explicitHalfMixV2(a,radial[0],t);b=explicitHalfMixV2(b,radial[1],t);}
 const l=explicitHalfDot2V2(a,b);
 if(!(l>0))throw RangeError("Degenerate optical normal");
 const inv=half(1/Math.sqrt(l));a=half(a*inv);b=half(b*inv);
 return [d,half(madd(mat[0],a,mul(mat[1],b))),half(madd(mat[2],a,mul(mat[3],b))),1];
}
