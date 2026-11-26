// Independent numerical transcriptions of reviewed source expressions.
// No competitor modules are executed. All arguments are logical points;
// this deliberately separates real arithmetic from upstream runtime precision.
import {half} from "../web/native-field.mjs";
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function circularField(x,y,w,h,r){
 const a=Math.abs(x)-w/2+r,b=Math.abs(y)-h/2+r,px=Math.max(a,0),py=Math.max(b,0),l=Math.hypot(px,py);
 return {distance:l+Math.min(Math.max(a,b),0)-r,normal:l?[px/l*Math.sign(x),py/l*Math.sign(y)]:a>b?[Math.sign(x),0]:[0,Math.sign(y)]};
}
export function pnormField(x,y,w,h,r){
 const a=Math.abs(x)-w/2+r,b=Math.abs(y)-h/2+r;
 const exponent=2+Math.min(.6,Math.max(0,Math.min(w,h)/2/r-1))*(10/3);
 const p=Math.max(a,0),q=Math.max(b,0);
 return {distance:(p**exponent+q**exponent)**(1/exponent)+Math.min(Math.max(a,b),0)-r};
}
export function halfNormalizedField(x,y,w,h,r){
 // The pinned competitor has the same recovered rational curve constants.
 // Preserve its different intermediate binary16 cast. This is its scalar
 // algebra, not an emulation of all of its f32 shader operation rounding.
 const k=r*1.5286649465560913;
 const a=Math.abs(x)-w/2+k,b=Math.abs(y)-h/2+k;
 const u=Math.max(a/k,0),v=Math.max(b/k,0),z=Math.hypot(u,v);
 const t=Math.max(u,v)===0?0:Math.min(u,v)/Math.max(u,v);
 const poly=((((-0.9260540008544922*t+3.1560099124908447)*t-3.6412200927734375)*t+1.268030047416687)*t+0.2685309946537018);
 const d=Math.min(Math.max(a,b),0)+k*half(z-1/(1-t*t*Math.min(z,1)*poly));
 const l=Math.hypot(Math.max(a,0),Math.max(b,0));
 const n=l?[Math.max(a,0)/l,Math.max(b,0)/l]:a>b?[1,0]:[0,1];
 return {distance:d,normal:n.map((v,i)=>v*([x,y][i]>=0?1:-1))};
}
function polarTransition(s,angle){
 const halfPi=1.5707963,lo=halfPi-.7853982*s,range=halfPi+Math.atan(s)-lo;
 if(s<.001||angle<=lo)return [1,0];
 const t=clamp((angle-lo)/range,0,1),u=1-t,root=Math.hypot(1,s),m=s*root*range;
 const k1=s*s*(-.76417+s*(.00658+s*(1.63745-.77474*s)));
 const k2=s*s*(.29963+s*(-.15395+s*(.60184+.57503*s)));
 const b=t*t*u*u,db=2*t*u*(1-2*t);
 const y=1+(root-1)*t*t*(3-2*t)-m*t*t*u+b*(k1+k2*t);
 const dy=6*t*u*(root-1)+m*(3*t*t-2*t)+db*(k1+k2*t)+b*k2;
 return [y,dy/range];
}
export function hermiteField(x,y,w,h,r){
 const sx=clamp(w/2/r-1,0,.8125),sy=clamp(h/2/r-1,0,.8125);
 const a=Math.abs(x)-w/2+r,b=Math.abs(y)-h/2+r,edge=Math.max(a,b)-r;
 const l=Math.hypot(a,b),phi=Math.atan2(b,a);
 if(r<=.001||l<=.0001||phi< -Math.atan(sy)||phi>1.5707963+Math.atan(sx))return {distance:edge};
 const [rho,derivative]=phi>.7853982?polarTransition(sx,phi):polarTransition(sy,1.5707963-phi);
 return {distance:Math.max((l-r*rho)/Math.hypot(1,derivative/rho),edge)};
}
export const OPERATORS=Object.freeze({
 "circular-rounded-rectangle-distance":circularField,
 "pnorm-rounded-rectangle-distance":pnormField,
 "air-mode4-half-normalized":halfNormalizedField,
 "hermite-polar-rounded-rectangle-distance":hermiteField
});
