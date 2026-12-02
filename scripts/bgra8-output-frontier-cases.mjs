import {xrFrontierCases,word} from "./xr-frontier-cases.mjs";
export function bgra8OutputFrontierCases(thresholds){
 const {rows,grayscale}=xrFrontierCases();
 for(const t of thresholds)for(let j=-4;j<=4;j++){
  const v=t+j;rows.push([v,v,v,word(.25)]);
 }
 let state=0x57cb0d14;
 const next=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return word(state/2**32);};
 for(let i=0;i<65536;i++)rows.push([next(),next(),next(),word(i/65535)]);
 return {rows,grayscale};
}
