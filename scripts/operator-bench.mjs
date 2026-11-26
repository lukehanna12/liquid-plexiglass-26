// A matched mathematical operator benchmark, not screenshot ranking.
// Every compared expression has a reviewed source-to-algebra mapping and a
// verified pinned source blob. No competitor code is executed here.
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {mode4Field} from "../web/native-field.mjs";
const root=new URL("../",import.meta.url);
const read=async p=>JSON.parse(await readFile(new URL(p,root),"utf8"));
export function circularDistance(x,y,w,h,r){
 const qx=Math.abs(x)-w/2+r,qy=Math.abs(y)-h/2+r;
 return Math.hypot(Math.max(qx,0),Math.max(qy,0))+Math.min(Math.max(qx,qy),0)-r;
}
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
export async function run(){
 const registry=(await read("benchmarks/competitors.json")).competitors;
 const mappings=(await read("benchmarks/operator-mappings.json")).mappings;
 const audit=await read("benchmark-output/source-audit.json");
 const results=[];
 for(const c of registry){
  const m=mappings.find(x=>x.repository===c.repository),source=audit.rows.find(x=>x.repository===c.repository);
  if(!m||source?.status!=="scanned"||source?.operator_mapping_verified!==true||m.revision!==c.revision){
   results.push({repository:c.repository,revision:c.revision,status:"unmapped",score:null,reason:m?"Pinned mapping could not be verified":"No reviewed corresponding operator"});continue;
  }
  results.push({repository:c.repository,revision:c.revision,status:"measured-model-operator",source:m,score:measure(circularDistance)});
 }
 const measured=results.filter(x=>x.status==="measured-model-operator");
 const report={schema:1,reference:"Recovered AIR mode4 continuous geometry; not an independently executed native GPU reference",metric:"radius-normalized distance-field error on common explicit valid rounded-rectangle inputs",scope:"single mathematical primitive; helpers, optical fields and coverage fields distinguished; not full-library fidelity or performance",sourceMappedRepositories:measured.length,distinctMathematicalOperators:measured.length?1:0,requiredCompetitors:30,fullComparativeGate:false,results};
 await mkdir(new URL("benchmark-output/",root),{recursive:true});
 await writeFile(new URL("benchmark-output/operator-comparison.json",root),JSON.stringify(report,null,2)+"\n");
 console.log(JSON.stringify({mapped:measured.length,corpus:results.length,pointsPerOperator:cases().length,score:measured[0]?.score??null,fullComparativeGate:false}));
 return report;
}
if(process.argv[1]===fileURLToPath(import.meta.url))await run();
