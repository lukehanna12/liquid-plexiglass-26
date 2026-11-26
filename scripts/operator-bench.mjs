// A matched mathematical operator benchmark, not screenshot ranking.
// Every compared expression has a reviewed source-to-algebra mapping and a
// verified pinned source blob. No competitor code is executed here.
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {mode4Field} from "../web/native-field.mjs";
import {OPERATORS,circularField} from "../benchmarks/operators.mjs";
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
  results.push({repository:c.repository,revision:c.revision,status:"measured-model-operator",source:m,score:measure((...a)=>OPERATORS[m.operator](...a).distance),normalScore:m.normal?measureNormal(OPERATORS[m.operator]):null});
 }
 const measured=results.filter(x=>x.status==="measured-model-operator");
 const distinct=new Set(measured.map(x=>x.source.operator)).size;
 const report={schema:1,reference:"Recovered AIR mode4 continuous geometry; not an independently executed native GPU reference",metric:"radius-normalized distance-field error on common explicit valid rounded-rectangle inputs",scope:"matched distance and identified optical normal operators; recovered AIR real-arithmetic reference; helpers and coverage fields separately scoped; not full-library fidelity or performance",sourceMappedRepositories:measured.length,distinctMathematicalOperators:distinct,requiredCompetitors:30,fullComparativeGate:false,results};
 await mkdir(new URL("benchmark-output/",root),{recursive:true});
 await writeFile(new URL("benchmark-output/operator-comparison.json",root),JSON.stringify(report,null,2)+"\n");
 console.log(JSON.stringify({mapped:measured.length,corpus:results.length,pointsPerOperator:cases().length,operatorClasses:Object.fromEntries([...new Set(measured.map(x=>x.source.operator))].map(k=>[k,measured.find(x=>x.source.operator===k).score])),fullComparativeGate:false}));
 return report;
}
if(process.argv[1]===fileURLToPath(import.meta.url))await run();
