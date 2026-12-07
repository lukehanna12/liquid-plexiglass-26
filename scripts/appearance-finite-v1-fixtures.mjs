import {readFileSync} from "node:fs";
import {decodeBinary16} from "../web/binary16.mjs";
export function fixtures(refined=false){
 const rows=readFileSync(new URL("../evidence/qualification/"+(refined?"native-spatial-highlight-gate-v1":"native-appearance-finite-v1")+"/runtime.tsv",import.meta.url),"utf8").trimEnd().split("\n");
 return rows.map(line=>{
  const [name,index,...rest]=line.split("\t"),a=rest.map(Number),fg=a[0]===3;
  const q=fg?{kind:"highlight",nativeFiniteAppearance:true,quadNormalConstant:!refined,quadDerivativeResolved:refined,fwidth:a[1],field:a.slice(4,8),key:a.slice(8,12),fill:a.slice(12,16),shaping:a.slice(16,20),keyColor:a.slice(20,24),fillColor:a.slice(24,28)}:
   {kind:"vibrant",nativeFiniteAppearance:true,sourceAlpha:a[1],clampLimit:a[2],preserveHue:a[3]>0,sampled:a.slice(4,8),destination:a.slice(8,12),matrix:a.slice(12,32)};
  return {name,index:Number(index),q,discarded:!!a.at(-5),want:a.slice(-4),rgba:a.slice(-4).map(decodeBinary16)};
 });
}
