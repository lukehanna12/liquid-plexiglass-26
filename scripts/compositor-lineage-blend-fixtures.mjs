import {readFileSync} from "node:fs";
export function blendFixtures(){
 const cases=new Map();
 for(const file of ["blend-runtime.tsv","optical-runtime.tsv"])for(const line of readFileSync(new URL("../evidence/qualification/native-compositor-lineage-v1/"+file,import.meta.url),"utf8").trimEnd().split("\n")){
  const [name,stage,pixel,mode,...tail]=line.split("\t");
  const a=tail.map(Number);
  if(!cases.has(name))cases.set(name,[]);
  const c=cases.get(name),i=Number(stage);
  if(!c[i])c[i]=[];
  c[i].push({pixel:Number(pixel),mode,covered:!!a[0],source:a.slice(1,5),destination:a.slice(5,9),secondary:a.slice(9,13),want:a.slice(13,17)});
 }
 return [...cases.entries()];
}
