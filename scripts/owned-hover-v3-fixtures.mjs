import {readFileSync} from "node:fs";
export const rows=name=>readFileSync(new URL("../evidence/qualification/native-owned-hover-v3/"+name+".tsv",import.meta.url),"utf8").trimEnd().split("\n").map(s=>s.split("\t"));
export function shaderInputs(api, optical=rows("optical"), shader=rows("shader-runtime")){
 const states=new Map();
 let suite="",state,clicks=0;
 for(const [s,stage,scheme,event,inside,pressed,count] of optical){
  if(s!==suite){suite=s;state=undefined;clicks=0;}
  state=api.nativeOwnedPress(state,event,inside==="1");
  clicks+=Number(state.activate);
  if(Number(state.pressed)!==Number(pressed)||clicks!==Number(count))throw Error("press state mismatch "+s+"/"+stage);
  states.set(s+"/"+stage,state.pressed);
 }
 return shader.map(([s,stage,scheme,layer,...nums])=>{
  const pressed=states.get(s+"/"+stage);
  if(typeof pressed!=="boolean")throw Error("missing press state");
  const matrix=[...api.nativeActiveButtonFiniteMatrix(scheme,pressed,layer==="text"?"text":"overlay")];
  if(layer==="counter")matrix[18]=0;
  const a=nums.map(Number),h=api.decodeBinary16;
  return {q:{kind:"vibrant",nativeFiniteAppearance:true,sourceAlpha:h(a[0]),clampLimit:h(a[1]),preserveHue:h(a[2])!==0,sampled:a.slice(3,7).map(h),destination:a.slice(7,11).map(h),matrix},want:a.slice(11,15)};
 });
}
