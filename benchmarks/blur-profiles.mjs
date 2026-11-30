// Corresponding isolated spatial smoothing kernels, not equivalent full blur pipelines.
// Native reference is the recovered continuous diamond in logical source units.
// Compare normalized spatial response on a centered impulse. No fitting to pixels.
import {GROUPS,WEIGHTS} from "../web/native-diamond.mjs";
const add=(map,x,y,w)=>{const k=x+","+y;map.set(k,(map.get(k)??0)+w);};
function nativeKernel(pitch){
 const k=new Map();
 for(let g=0;g<GROUPS.length;g++)for(const [x,y] of GROUPS[g])add(k,2*x*pitch,2*y*pitch,WEIGHTS[g]);
 return k;
}
function axis(operator,pitch){
 const a=new Map();
 if(operator==="separable-integer-gaussian"){
  // Same source-axis support as the native diamond, with explicit sigma.
  const taps=4*pitch,sigma=2*pitch;
  for(let i=-taps;i<=taps;i++)a.set(i,Math.exp(-.5*i*i/(sigma*sigma)));
 }else if(operator==="separable-fractional-gaussian"){
  const radius=4*pitch,sigma=Math.max(radius*.4,1);
  for(let i=-12;i<=12;i++){
   const x=i*radius/12,w=Math.exp(-.5*x*x/(sigma*sigma)),lo=Math.floor(x),f=x-lo;
   a.set(lo,(a.get(lo)??0)+w*(1-f));
   a.set(lo+1,(a.get(lo+1)??0)+w*f);
  }
 }else throw RangeError("Unknown blur operator");
 const total=[...a.values()].reduce((s,v)=>s+v,0);
 return new Map([...a].map(([x,w])=>[x,w/total]));
}
function peerKernel(operator,pitch){
 const a=axis(operator,pitch),k=new Map();
 for(const [x,u] of a)for(const [y,v] of a)add(k,x,y,u*v);
 return k;
}
function normalize(k){
 const mass=[...k.values()].reduce((s,v)=>s+v,0);
 return {mass,weights:new Map([...k].map(([p,w])=>[p,w/mass]))};
}
export function measureBlur(operator){
 const metrics=[];
 for(const pitch of [1,2,4]){
  const native=normalize(nativeKernel(pitch)),peer=normalize(peerKernel(operator,pitch));
  const keys=new Set([...native.weights.keys(),...peer.weights.keys()]);
  let l1=0,sq=0,max=0;
  for(const key of keys){const e=Math.abs((native.weights.get(key)??0)-(peer.weights.get(key)??0));l1+=e;sq+=e*e;max=Math.max(max,e);}
  metrics.push({pitch,points:keys.size,nativeMass:native.mass,peerMass:peer.mass,l1,rmse:Math.sqrt(sq/keys.size),max});
 }
 return {operator,metrics,scope:"Mass-normalized impulse shape at three matched axis-support widths; explicit Gaussian parameters; no absolute blur-radius, native mip selection, finite precision or end-to-end ranking"};
}
