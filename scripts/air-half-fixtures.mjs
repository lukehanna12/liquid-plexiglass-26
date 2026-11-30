import {AirMipSource} from "../web/air-mip-source.mjs";
import {binary16Bits} from "../web/binary16.mjs";
export function makeHalfLevels(){
 return [[8,6],[4,3],[2,1],[1,1]].map(([width,height],l)=>({width,height,words:Array.from({length:width*height},(_,i)=>{
  const a=((i*13+l*7)%15+1)/16;
  return [a*((i*29+l*11)%31)/32,a*((i*31+l*13)%29)/32,a*((i*37+l*17)%23)/32,a].map(binary16Bits);
 }).flat()}));
}
export const makeHalfSource=()=>AirMipSource.fromHalfWords(makeHalfLevels());
