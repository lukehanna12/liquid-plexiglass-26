// Explicit finite, noncontracted coordinate candidate; not a native fast-math proof.
import {binary16Bits,decodeBinary16} from '../../web/binary16.mjs';
const f=Math.fround,h=x=>decodeBinary16(binary16Bits(x)),sat=x=>Math.max(0,Math.min(1,x));
function envelope(d,a,inv){
 const t=sat(h(-h(d)*h(inv))),root=sat(h(Math.sqrt(h(h(2-t)*t))));
 return h(h(a)-h(root*h(a)));
}
export function coordinateReference(row){
 if(row.length<18||!row.slice(0,18).every(Number.isFinite))throw RangeError('Finite explicit diagnostic operands required');
 const [d,u,v,nx,ny,a,b,c,e,ia,ii,oa,oi,start,end,op,complex]=row;
 if(ii<0||oi<0||op<0||op>1||(complex!==0&&complex!==1)||(complex&&op>0&&start===end))throw RangeError('Unsupported explicit diagnostic operands');
 const n=[h(f(f(a*nx)+f(b*ny))),h(f(f(c*nx)+f(e*ny)))];
 const coords=(amount,inv)=>{
  const s=envelope(d,amount,inv);
  return [s,h(h(u)+h(s*n[0])),h(h(v)+h(s*n[1]))];
 };
 const w=complex&&op>0?h(op*h(sat(f(h(d)*f(1/f(end-start))+f(-start/f(end-start)))))):0;
 return [...coords(ia,ii),...coords(oa,oi),w].map(binary16Bits);
}
