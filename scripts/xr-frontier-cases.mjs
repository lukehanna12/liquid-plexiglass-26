// Full finite binary16 domain, exact Float32 neighbors of each rounding
// midpoint, both signs, overflow boundary, independent mixed-channel words.
import {decodeBinary16} from "../web/binary16.mjs";
const view=new DataView(new ArrayBuffer(4));
export function word(x){view.setFloat32(0,x,true);return view.getUint32(0,true);}
export function float(w){view.setUint32(0,w,true);return view.getFloat32(0,true);}
export function xrFrontierCases(){
 const positive=[];
 for(let h=0;h<0x7c00;h++){
  const x=decodeBinary16(h);positive.push(word(x));
  const next=h===0x7bff?65536:decodeBinary16(h+1);
  const mid=word((x+next)/2);positive.push(mid-1,mid,mid+1);
 }
 positive.push(0x7f7fffff,0x477ff000,0x47800000);
 const signed=[...positive,...positive.map(w=>(w|0x80000000)>>>0)];
 const rows=signed.map(w=>[w,w,w,0x3f800000]);
 const grayscale=rows.length;
 let state=0x12626fea;
 const next=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state;};
 const finite=()=>{let w=next();if((w&0x7f800000)===0x7f800000)w^=0x00800000;return w>>>0;};
 for(let i=0;i<32768;i++){
  const a=positive[next()%positive.length],b=positive[next()%positive.length];
  rows.push([finite(),(a|(i&1?0x80000000:0))>>>0,(b|(i&2?0x80000000:0))>>>0,i&4?finite():word((next()%200001-50000)/100000)]);
 }
 return {rows,grayscale};
}
