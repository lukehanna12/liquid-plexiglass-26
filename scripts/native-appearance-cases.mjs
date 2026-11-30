// Authored numerical inputs to exercise the recovered helper graph, not native captures.
import {nativeStaticTintGraph,nativeButtonAppearance,nativeShellVibrancyQuery} from "../web/index.mjs";
import {vibrantColorMatrix,keyFillHighlight} from "../web/native-appearance.mjs";
export function appearanceCases(){
 const cases=[];
 const matrices=[];
 for(const scheme of ["light","dark"]){
  for(const pressed of [false,true]){
   const a=nativeButtonAppearance(scheme,pressed);
   matrices.push(Array.from(a.textMatrix));
   if(a.overlay)matrices.push(Array.from(a.overlay.matrix));
  }
  for(const style of ["regular","clear"])for(const opacity of [null,0,.25,.75,1]){
   const a=nativeStaticTintGraph({style,scheme,opacity});
   matrices.push(Array.from(a.vibrancy));
   if(a.tintMatrix)matrices.push(Array.from(a.tintMatrix));
  }
 }
 for(const matrix of matrices)for(const a of [0,.0001,.125,.5,1])for(const sourceAlpha of [0,.2,.75,1])for(const [clampLimit,preserveHue] of [[0,false],[1,false],[1,true],[2,true]]){
  const sampled=[a*.2,a*.6,a*1.1,a],destination=[.1,.25,.35,.65];
  cases.push({kind:"vibrant",matrix,sampled,sourceAlpha,clampLimit,preserveHue});
  cases.push({kind:"vibrant",matrix,sampled,destination,sourceAlpha,clampLimit,preserveHue});
 }
 // Captured shell graph matrices with explicit host coverage and destination.
 for(const scheme of ["light","dark"])for(const kind of ["notification","notification-subdued","dock","apps","widget","widget-subdued"])
  for(const sourceAlpha of [0,.25,1])for(const preserveHue of [false,true])
   cases.push(nativeShellVibrancyQuery(kind,scheme,{sourceAlpha,sampled:[.125,.375,.625,.75],destination:[.1,.2,.3,.5],preserveHue}));
 for(const d of [-7,-4,-2,-.1,0,.1,.5,1,2,4,7])for(const n of [[1,0],[0,1],[-1,0],[.6,.8],[1.2,1.6]])for(const fwidth of [0,.1,.5,1])for(const falloff of [0,.5,1]){
  cases.push({kind:"highlight",field:[d,...n,0],key:[2,.15,.6,1],fill:[0,4,.1,.25],shaping:[0,1,falloff,.125],keyColor:[.5,.3,.2,.7],fillColor:[.1,.2,.35,.6],fwidth});
 }
 return cases;
}
export function appearanceExpected(q){return q.kind==="vibrant"?{rgba:vibrantColorMatrix(q),discarded:false}:keyFillHighlight(q);}
