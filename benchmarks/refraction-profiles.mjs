// Reviewed source expressions; no upstream code executed or native parameters fitted.
// Compare only shape of scalar displacement vs inward depth, normalized by edge limit.
import {refractionEnvelope} from "../web/reference.mjs";
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const circle=x=>Math.sqrt(1-(1-x)**2),squircle=x=>(1-(1-x)**4)**.25;
const tableAt=(table,t)=>{const f=clamp(t,0,1)*(table.length-1),i=Math.floor(f);return table[i]+(table[Math.min(i+1,table.length-1)]-table[i])*(f-i);};
export function profile(operator,bezel,thickness,ior=1.5){
 if(operator==="squircle-snell-table"){
  const values=Float32Array.from({length:65},(_,i)=>{const t=i/64;if(t>=1)return 0;const t0=Math.max(t,.001),t1=Math.min(t0+.001,1),slope=(squircle(t1)-squircle(t0))/.001*thickness/bezel,a=Math.atan(slope);return thickness*Math.tan(a-Math.asin(Math.sin(a)/ior));});
  return t=>t<=0?0:tableAt(values,t);
 }
 if(operator==="squircle-snell-selection"){
  const values=Float32Array.from({length:128},(_,i)=>{const t=Math.max(.001,i/127),s=squircle(t),a=Math.atan((1-t)**3/s**3);return Math.tan(a-Math.asin(Math.sin(a)/1.5))*(thickness+s*bezel);});
  return t=>t>=1?0:tableAt(values,t);
 }
 if(operator==="squircle-snell-table-256"){
  const values=Float32Array.from({length:256},(_,i)=>{
   const q=1-Math.max(.002,i/255),base=1-q**4,height=base**.25;
   const a=Math.atan(q**3/Math.max(1e-4,base**.75));
   return Math.tan(a-Math.asin(Math.sin(a)/ior))*thickness*(.35+.65*height);
  });
  return t=>t<0||t>=1?0:tableAt(values,t);
 }
 if(operator==="smoothstep-edge-intensity"){
  return t=>{const x=clamp(1-t,0,1);return x*x*(3-2*x);};
 }
 if(operator==="shallow-refraction-power")return t=>(1-clamp(t,0,1))**2.2;
 if(operator==="circle-snell-ray")return t=>{
  const l=Math.max(0,t-.001),r=Math.min(1,t+.001),d=(circle(r)-circle(l))/Math.max(r-l,.000001),mag=Math.hypot(d,1),nx=-d/mag,ny=-1/mag,eta=1/ior,k=1-eta*eta*(1-ny*ny);
  if(k<0)return 0;const rx=-(eta*ny+Math.sqrt(k))*nx,ry=eta-(eta*ny+Math.sqrt(k))*ny;
  return Math.abs(ry)<.001?0:rx*(circle(t)*bezel+thickness)/ry;
 };
 throw RangeError("Unknown reviewed profile");
}
export function measureRefraction(operator){
 const controls=[[10,8],[10,20],[20,20]],metrics=[];
 for(const [bezel,thickness] of controls){
  const evaluate=profile(operator,bezel,thickness),edge=evaluate(1e-6);
  if(!Number.isFinite(edge)||Math.abs(edge)<1e-12)throw Error("Invalid edge limit");
  let square=0,max=0;
  for(let i=1;i<=128;i++){const t=i/128,n=refractionEnvelope(-t*bezel,1,bezel).displacement,v=evaluate(t)/edge,e=Math.abs(v-n);if(!Number.isFinite(e))throw Error("Nonfinite profile");square+=e*e;max=Math.max(max,e);}
  metrics.push({bezel,thickness,ior:1.5,points:128,normalizedRms:Math.sqrt(square/128),normalizedMax:max,edgeReference:edge});
 }
 return {operator,points:384,metrics,scope:"shape-only profile, edge normalization; amplitude, direction, host sampling, and native execution excluded"};
}
