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
// Matched effective radius, explicitly selecting the non-round branch.
export function squircleField(x,y,w,h,r){
 const a=Math.abs(x)-w/2+r,b=Math.abs(y)-h/2+r;
 if(a>0&&b>0){
  const u=a**3,v=b**3,q=(a*u+b*v)**.25,l=Math.hypot(u,v)||1;
  return {distance:(q-r)*q**3/l,normal:[Math.sign(x)*u/l,Math.sign(y)*v/l]};
 }
 return circularField(x,y,w,h,r);
}
// Independent transcription of the cubic/circle transition algorithm, with
// explicit smoothing=1 and the source's own bounded search iterations.
function fitCorner(available){
 const k=a=>{
  if(a<.0001)return [0,0,0,0];
  const sn=Math.sin(a),d=2*Math.sin(a/2)**2,c=d/Math.tan(a),b=3*d*d/(2*sn**3);
  return [b,c,d,3*b+c-sn];
 };
 let lo=0,hi=Math.PI/4;if(k(hi)[3]<=available)return k(hi);
 for(let i=0;i<32;i++){const m=(lo+hi)/2;if(k(m)[3]>available)hi=m;else lo=m;}
 return k(lo);
}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const norm=a=>{const l=Math.hypot(...a);return a.map(x=>x/l);};
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
function cubicCandidate(p,k){
 const [b,c,d]=k,pos=t=>[b*(6*t-3*t*t)+c*t**3,d*t**3],tan=t=>[6*b*(1-t)+3*c*t*t,3*d*t*t];
 let lo=0,hi=1,t=0,best=1e30,prev=[0,0];
 for(let i=0;i<8;i++){
  const from=i/8,next=pos(from+.125),edge=sub(next,prev),u=clamp(dot(sub(p,prev),edge)/Math.max(dot(edge,edge),1e-12),0,1);
  const delta=sub(p,prev.map((v,j)=>v+u*edge[j])),dist=dot(delta,delta);
  if(dist<best){best=dist;t=from+u/8;lo=Math.max(0,from-.125);hi=Math.min(1,from+.25);}
  prev=next;
 }
 for(let i=0;i<10;i++){
  const off=sub(pos(t),p),v=tan(t),f=dot(off,v);if(f>0)hi=t;else lo=t;
  const der=dot(v,v)+dot(off,[-6*b+6*c*t,6*d*t]);let next=t-f/Math.max(der,1e-8);
  if(Math.abs(next-t)<5e-7)break;if(next<=lo||next>=hi||der<=0)next=(lo+hi)/2;t=next;
 }
 const off=sub(p,pos(t)),v=tan(t),end=sub(p,[3*b+c,d]);
 let result=[dot(off,off),dot(off,[v[1],-v[0]])];
 if(dot(p,p)<result[0])result=[dot(p,p),-p[1]];
 if(dot(end,end)<result[0])result=[dot(end,end),dot(end,[d,-c])];
 return result;
}
export function cubicTransitionField(x,y,w,h,r){
 if(r<1e-7)return circularField(x,y,w,h,0);
 const p=[Math.abs(x)/r,Math.abs(y)/r],half=[w/(2*r),h/(2*r)];
 const top=fitCorner(Math.max(0,half[0]-1)),side=fitCorner(Math.max(0,half[1]-1));
 const start=[Math.max(0,half[0]-1-top[3]),Math.max(0,half[1]-1-side[3])];
 const a=sub(p,[clamp(p[0],0,start[0]),half[1]]),b=sub(p,[half[0],clamp(p[1],0,start[1])]);
 let near=[dot(a,a),a[1]];const choose=c=>{if(c[0]<near[0])near=c;};choose([dot(b,b),b[0]]);
 const rad=sub(p,half.map(v=>v-1)),sn=side[2]>0?norm([side[1],side[2]]):[1,0],tn=top[2]>0?norm([top[2],top[1]]):[0,1];
 let cp=rad.map(v=>v/Math.max(Math.hypot(...rad),1e-7));
 if(cross(sn,rad)<0)cp=sn;else if(cross(rad,tn)<0)cp=tn;else if(dot(rad,rad)<1e-12)cp=sn;
 const off=sub(rad,cp);choose([dot(off,off),dot(off,cp)]);
 for(const [q,k] of [[[p[0]-start[0],half[1]-p[1]],top],[[p[1]-start[1],half[0]-p[0]],side]]){
  if(k[2]<=0)continue;const extent=[3*k[0]+k[1],k[2]],bo=q.map((v,i)=>Math.max(-v,v-extent[i],0));
  if(dot(bo,bo)<near[0])choose(cubicCandidate(q,k));
 }
 return {distance:Math.sqrt(Math.max(near[0],0))*(near[1]<0?-1:1)*r};
}
export const OPERATORS=Object.freeze({
 "circular-rounded-rectangle-distance":circularField,
 "pnorm-rounded-rectangle-distance":pnormField,
 "air-mode4-half-normalized":halfNormalizedField,
 "hermite-polar-rounded-rectangle-distance":hermiteField,
 "squircle-first-order-distance":squircleField,
 "cubic-transition-distance":cubicTransitionField
});
