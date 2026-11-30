import {nativeFirstSuccessor,nativeSecondSuccessor} from "../web/compositor.mjs";
export function compositorCases(){
 let x=0x9464fa2c;const next=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x;};
 const rows=[];
 const rgb=()=>next()%0x4c00|(next()&0x8000),alpha=()=>next()%0x3c01;
 for(let i=0;i<4096;i++){
  const s=[rgb(),rgb(),rgb(),alpha()],d=[rgb(),rgb(),rgb(),alpha()],other=[rgb(),rgb(),rgb(),alpha()],m=alpha(),covered=i%7!==0;
  rows.push([0,...s,...d,0,0,0,0,0,0]);
  rows.push([1,...s,...d,...other,m,+covered]);
 }
 return rows;
}
export function compositorExpected(v){
 const s=v.slice(1,5),d=v.slice(5,9);
 if(v[0]===0)return [...nativeFirstSuccessor(s,d),0,0,0,0];
 const r=nativeSecondSuccessor(s,d,v.slice(9,13),v[13],{covered:!!v[14]});
 return [...r.color0,...r.color1];
}
