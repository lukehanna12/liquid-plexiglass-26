import {createInterface} from "node:readline";
import {nativeFirstSuccessor,nativeSecondSuccessor} from "../web/compositor.mjs";
for await(const line of createInterface({input:process.stdin})){
 if(!line.trim())continue;
 const v=line.trim().split(/\s+/).map(Number),s=v.slice(1,5),d=v.slice(5,9);
 const r=v[0]===0?nativeFirstSuccessor(s,d):nativeSecondSuccessor(s,d,v.slice(9,13),v[13],{covered:!!v[14]});
 console.log((Array.isArray(r)?r:[...r.color0,...r.color1]).join(" "));
}
