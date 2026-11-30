// A matched mathematical operator benchmark, not screenshot ranking.
// Every compared expression has a reviewed source-to-algebra mapping and a
// verified pinned source blob. No competitor code is executed here.
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {mode4Field} from "../web/native-field.mjs";
import {measureBlur} from "../benchmarks/blur-profiles.mjs";
import {measureRefraction} from "../benchmarks/refraction-profiles.mjs";
import {normalProfile} from "../benchmarks/normal-profiles.mjs";
import {measurePublicPath} from "../benchmarks/native-public-path.mjs";
import {OPERATORS,circularField} from "../benchmarks/operators.mjs";
import {airLPHFace,AIR_LPH_EPSILON} from "../web/air-material.mjs";
const root=new URL("../",import.meta.url);
const read=async p=>JSON.parse(await readFile(new URL(p,root),"utf8"));
export function circularDistance(x,y,w,h,r){return circularField(x,y,w,h,r).distance;}
export function cases(){
 const out=[];
 // No calibration, no dense stored data. Each point is an analytic query.
 for(const [w,h,r] of [[120,60,12],[180,100,24],[360,96,32],[1200,740,150]])
 for(let j=0;j<17;j++)for(let i=0;i<17;i++){
  const x=w/2-r*(1.5-i/10),y=h/2-r*(1.5-j/10);
  out.push({x,y,w,h,r});
 }
 return out;
}
export function measure(evaluate,points=cases()){
 let sum=0,square=0,max=0,signMismatch=0;
 for(const p of points){
  const native=mode4Field(p.x,p.y,p.w,p.h,p.r).distance;
  const got=evaluate(p.x,p.y,p.w,p.h,p.r);
  if(!Number.isFinite(got))throw Error("Nonfinite candidate operator");
  const error=Math.abs(got-native)/p.r;
  sum+=error;square+=error*error;max=Math.max(max,error);
  if((got<0)!==(native<0)&&Math.abs(native)>1e-8*p.r&&Math.abs(got)>1e-8*p.r)signMismatch++;
 }
 return {points:points.length,normalizedMae:sum/points.length,normalizedRmse:Math.sqrt(square/points.length),normalizedMaxError:max,signMismatch};
}
export function measureNormal(evaluate,points=cases()){
 let sum=0,max=0,count=0;
 for(const p of points){const n=mode4Field(p.x,p.y,p.w,p.h,p.r).opticalNormal,got=evaluate(p.x,p.y,p.w,p.h,p.r).normal;
 if(!got||!n||Math.hypot(...got)===0||Math.hypot(...n)===0)continue;
 const e=Math.atan2(Math.abs(n[0]*got[1]-n[1]*got[0]),n[0]*got[0]+n[1]*got[1]);sum+=e*e;max=Math.max(max,e);count++;
 }
 return {points:count,rmsRadians:count?Math.sqrt(sum/count):null,maxRadians:count?max:null};
}
export function measureScaleCovariance(evaluate,points=cases(),scales=[.001,.01,1,100,1e4,1e6]){
 const metrics=[];
 for(const scale of scales){
  let max=0,sum=0;
  for(const p of points){
   const a=[p.x,p.y,p.w,p.h,p.r],baseline=evaluate(...a),scaled=evaluate(...a.map(v=>v*scale))/scale;
   const e=Math.abs(scaled-baseline)/p.r;
   if(!Number.isFinite(e))throw Error("Nonfinite scale comparison");
   max=Math.max(max,e);sum+=e*e;
  }
  metrics.push({scale,points:points.length,normalizedRms:Math.sqrt(sum/points.length),normalizedMax:max});
 }
 return metrics;
}
export async function run(){
 const registry=(await read("benchmarks/competitors.json")).competitors;
 const mappings=(await read("benchmarks/operator-mappings.json")).mappings;
 const audit=await read("benchmark-output/source-audit.json");
 const results=[];
 const nativePaths=await read("benchmarks/native-public-paths.json");
 for(const c of registry){
  const m=mappings.find(x=>x.repository===c.repository),source=audit.rows.find(x=>x.repository===c.repository);
  if(!m||source?.status!=="scanned"||source?.operator_mapping_verified!==true||m.revision!==c.revision){
   results.push({repository:c.repository,revision:c.revision,status:"unmapped",score:null,reason:m?"Pinned mapping could not be verified":"No reviewed corresponding operator"});continue;
  }
  results.push({repository:c.repository,revision:c.revision,status:"measured-model-operator",source:m,score:measure((...a)=>OPERATORS[m.operator](...a).distance),scaleCovariance:measureScaleCovariance((...a)=>OPERATORS[m.operator](...a).distance),normalScore:m.normalProfile?measureNormal((...a)=>({normal:normalProfile(m.normalProfile.operator,...a)})):m.normal?measureNormal(OPERATORS[m.operator]):null,publicPathDiagnostic:measurePublicPath((...a)=>OPERATORS[m.operator](...a).distance,cases(),nativePaths.rows)});
 }
 const measured=results.filter(x=>x.status==="measured-model-operator");
 if(measured.length!==mappings.length||mappings.length!==30)throw Error("Not all 30 pinned geometry mappings verified: "+measured.length+"/"+mappings.length);
 const distinct=new Set(measured.map(x=>x.source.operator)).size;
 const peer=measured.find(x=>x.repository==="robinWongM/liquid-glass");
 // Compare a corresponding internal stage under explicit low-alpha controls.
 // The reference is the pinned LPH SSA real-arithmetic counterpart, not
 // native execution. LPF or unknown precision modes are not scored here.
 let materialStageComparison=null;
 if(peer){const rows=[1,0,0,0,0,1,0,0,0,0,1,0];let sum=0,max=0,count=0;
 for(const alpha of [0,1e-7,1e-6,1e-5,AIR_LPH_EPSILON/2,AIR_LPH_EPSILON,2*AIR_LPH_EPSILON,.01,.5,1])for(const v of [-2,-.3,.1,.5,1,2]){const src=[alpha*v,alpha*.7,alpha*.3,alpha],native=airLPHFace(src,rows);for(let i=0;i<3;i++){const got=(Math.abs(src[i])<.000001?0:src[i])/Math.max(alpha,.000001);const e=Math.abs(got-native[i]);sum+=e*e;max=Math.max(max,e);count++;}}
 materialStageComparison={repository:peer.repository,operator:"LPH source snap and unpremultiplication",reference:"pinned AIR source lines 453-470, half epsilon 0x068E",explicitPrecision:"LPH real-arithmetic continuation only",channels:count,rms:Math.sqrt(sum/count),max,scope:"not a full-material or displayed-color score"};}
 const refractionStageComparisons=measured.filter(x=>x.source.refractionProfile).map(x=>({repository:x.repository,source:x.source.refractionProfile,...measureRefraction(x.source.refractionProfile.operator),sourceScope:x.source.refractionProfile.scope}));
 const blurStageComparisons=measured.filter(x=>x.source.blurProfile).map(x=>({repository:x.repository,source:x.source.blurProfile,...measureBlur(x.source.blurProfile.operator)}));
 const coverage=measured.map(r=>({repository:r.repository,revision:r.revision,stages:{geometry:"measured AIR-relative operator",normal:r.normalScore?.points?"measured identified operator":"unqualified",refraction:r.source.refractionProfile?"component-only normalized profile":"unqualified",blur:r.source.blurProfile?"component-only isolated kernel response":"unqualified",sampling:"unqualified",material:r.repository===peer?.repository?"component-only low-alpha control":"unqualified",interaction:"unqualified",transition:"unqualified",display:"unqualified"},fullQualified:false}));
 const report={schema:4,coverage,publicPathDiagnostic:{reference:nativePaths.source,target:nativePaths.target,scope:"Independent public silhouette distance, not native shader optical distance",lp26:measurePublicPath((...a)=>mode4Field(...a).distance,cases(),nativePaths.rows)},referenceScaleCovariance:measureScaleCovariance((...a)=>mode4Field(...a).distance),materialStageComparison,refractionStageComparisons,blurStageComparisons,reference:"Recovered AIR mode4 continuous geometry; not an independently executed native GPU reference",metric:"radius-normalized distance-field error on common explicit valid rounded-rectangle inputs",scope:"matched distance and identified optical normal operators; recovered AIR real-arithmetic reference; helpers and coverage fields separately scoped; not full-library fidelity or performance",sourceMappedRepositories:measured.length,distinctMathematicalOperators:distinct,requiredCompetitors:30,fullComparativeGate:false,results};
 await mkdir(new URL("benchmark-output/",root),{recursive:true});
 await writeFile(new URL("benchmark-output/operator-comparison.json",root),JSON.stringify(report,null,2)+"\n");
 console.log(JSON.stringify({mapped:measured.length,corpus:results.length,pointsPerOperator:cases().length,operatorClasses:Object.fromEntries([...new Set(measured.map(x=>x.source.operator))].map(k=>[k,measured.find(x=>x.source.operator===k).score])),fullComparativeGate:false}));
 console.log(JSON.stringify({publicPathDiagnostic:report.publicPathDiagnostic.lp26,peerPublicPathDiagnostics:measured.map(r=>({repository:r.repository,rmse:r.publicPathDiagnostic.normalizedRmse})),blurStageComparisons}));
 return report;
}
if(process.argv[1]===fileURLToPath(import.meta.url))await run();
