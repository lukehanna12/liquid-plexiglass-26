// Fail closed: missing or model-only measurements never count as wins.
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {fileURLToPath} from "node:url";
const root=new URL("../",import.meta.url);
const read=async p=>JSON.parse(await readFile(new URL(p,root),"utf8"));
export const STAGES=Object.freeze(["geometry","normal","refraction","blur","sampling","material","interaction","transition","display","container"]);
export const METRICS=Object.freeze(["fidelity","renderSpeed","startupLatency","storageSize"]);
export function qualifiesCell(metric,c){
 if(!METRICS.includes(metric))return false;
 if(c?.status==="not-shared")return typeof c.sourceReceipt==="string"&&!!c.sourceReceipt&&typeof c.reason==="string"&&!!c.reason;
 if(c?.status!=="measured-comparable"||!["evidence","workload","units"].every(k=>typeof c[k]==="string"&&c[k]))return false;
 if(![c.lp26,c.competitor].every(x=>Number.isFinite(x)&&x>=0))return false;
 return metric==="fidelity"?(c.lp26<c.competitor||(c.lp26===0&&c.competitor===0&&typeof c.exactNativeReceipt==="string"&&!!c.exactNativeReceipt)):c.lp26<=c.competitor;
}
export function qualifiesMatrix(rows,pinned){
 if(rows.length!==30||pinned.length!==30)return false;
 const expected=new Map(pinned.map(r=>[r.repository,r.revision]));
 return expected.size===30&&new Set(rows.map(r=>r.repository)).size===30&&rows.every(r=>expected.get(r.repository)===r.revision&&STAGES.every(s=>METRICS.every(m=>qualifiesCell(m,r.stages?.[s]?.[m]))));
}
export function buildMatrix(mappings,report,runtime=null){
 if(mappings.length!==30||new Set(mappings.map(r=>r.repository)).size!==30)throw Error("Exactly thirty pinned peers required");
 const rows=mappings.map(m=>{
  const c=report.results.find(r=>r.repository===m.repository&&r.revision===m.revision&&r.status==="measured-model-operator");
  if(!c)throw Error("Unverified pinned operator: "+m.repository);
  const stages=Object.fromEntries(STAGES.map(s=>[s,Object.fromEntries(METRICS.map(k=>[k,{status:"unresolved",reason:"No qualified matched independent measurement"}]))]));
  stages.geometry.fidelity={status:"diagnostic",reason:"AIR model-relative distance and native public silhouette are separate, not full native optical geometry",airRelative:c.score,publicPath:{lp26:report.publicPathDiagnostic.lp26,competitor:c.publicPathDiagnostic}};
  if(c.normalScore?.points)stages.normal.fidelity={status:"diagnostic",reason:"Identified normal operator against recovered model",measurement:c.normalScore};
  const r=report.refractionStageComparisons.find(r=>r.repository===m.repository);
  if(r)stages.refraction.fidelity={status:"diagnostic",reason:"Normalized scalar component, not full displacement",measurement:r};
  const blur=report.blurStageComparisons?.find(r=>r.repository===m.repository);
  if(blur)stages.blur.fidelity={status:"diagnostic",reason:"Isolated impulse response, not equivalent full blur pipeline",measurement:blur};
  if(report.materialStageComparison?.repository===m.repository)stages.material.fidelity={status:"diagnostic",reason:"Isolated low-alpha arithmetic",measurement:report.materialStageComparison};
  return {repository:m.repository,revision:m.revision,stages,scaleCovariance:c.scaleCovariance,runtimePilot:runtime?.results?.find(r=>r.repository===m.repository&&r.revision===m.revision)??null};
 });
 const summary=Object.fromEntries(STAGES.map(s=>[s,Object.fromEntries(METRICS.map(m=>[m,Object.fromEntries(["diagnostic","unresolved","measured-comparable","not-shared"].map(k=>[k,rows.filter(r=>r.stages[s][m].status===k).length]))]))]));
 return {schema:1,requiredCompetitors:30,criteria:"Strict fidelity win or independently evidenced exact zero-error native tie; performance, startup and size win or tie; only evidence-backed non-shared exclusions.",reference:report.reference,rows,summary,fullComparativeGate:qualifiesMatrix(rows,mappings)};
}
export async function run(){
 const {mappings}=await read("benchmarks/operator-mappings.json");
 const operators=await read("benchmark-output/operator-comparison.json");
 let runtime=null;
 try{runtime=await read("benchmark-output/capture/exploratory/report.json");}catch(e){if(e.code!=="ENOENT")throw e;}
 const report=buildMatrix(mappings,operators,runtime);
 await mkdir(new URL("benchmark-output/",root),{recursive:true});
 await writeFile(new URL("benchmark-output/release-matrix.json",root),JSON.stringify(report,null,2)+"\n");
 console.log(JSON.stringify({requiredCompetitors:30,summary:report.summary,fullComparativeGate:report.fullComparativeGate}));
 return report;
}
if(process.argv[1]===fileURLToPath(import.meta.url))await run();
