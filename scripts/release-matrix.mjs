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
// Whole-stage cells and narrow operator results must remain separate.
export function nativeAffineSubcomponent(mapping,receipt){
 const expected="robinWongM/liquid-glass";
 if(mapping.repository!==expected||receipt.peer.repository!==expected||mapping.revision!==receipt.peer.revision||
 !mapping.support.some(x=>x.path===receipt.peer.path&&x.blob===receipt.peer.blob))throw Error("Native affine peer provenance mismatch");
 if(receipt.target!=="macOS 25F80 / Apple M2"||receipt.words!==1200||receipt.nativeWitnesses!==60||receipt.distinctInputs!==2||
 !receipt.scope.startsWith("Matched unfilled 20-lane affine constructor"))throw Error("Native affine workload mismatch");
 const [own,peer]=receipt.entries;
 const median=a=>{if(a.length!==12||!a.every(x=>Number.isFinite(x)&&x>0))throw Error("Unmatched affine timings");const b=[...a].sort((x,y)=>x-y);return (b[5]+b[6])/2;};
 if(own.id!=="lp26"||peer.id!=="peer"||own.mismatches!==0||!(peer.mismatches>0&&peer.mismatches<=receipt.words)||own.rmse!==0||!(peer.rmse>0))throw Error("Native affine fidelity receipt invalid");
 for(const e of [own,peer])if(e.medianUs!==median(e.drawUs)||e.medianStartupMs!==median(e.startupMs)||!Number.isSafeInteger(e.bytes)||e.bytes<1)throw Error("Native affine receipt totals mismatch");
 const cell=(a,b,units)=>({lp26:a,competitor:b,units,lowerOrEqual:a<=b});
 return {stage:"material",component:"unfilled affine YCC CPU matrix constructor",scope:receipt.scope,evidence:"evidence/comparisons/apple-m2-native-affine-peer.json",
 nativeWitnesses:receipt.nativeWitnesses,distinctInputs:receipt.distinctInputs,
 metrics:{fidelity:{...cell(own.rmse,peer.rmse,"float32 coefficient RMS error"),strictWin:own.rmse<peer.rmse},operatorExecution:cell(own.medianUs,peer.medianUs,"microseconds per CPU call"),operatorStartup:cell(own.medianStartupMs,peer.medianStartupMs,"milliseconds import plus first call"),operatorStorage:cell(own.bytes,peer.bytes,"minified isolated bytes")},
 allMeasuredOperatorMetricsWon:own.rmse<peer.rmse&&own.medianUs<=peer.medianUs&&own.medianStartupMs<=peer.medianStartupMs&&own.bytes<=peer.bytes,
 wholeStageQualified:false};
}
export function buildMatrix(mappings,report,runtime=null,{audit=null,nonShared=[],affine=null,cohort=null}={}){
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
  for(const receipt of nonShared.filter(x=>x.repository===m.repository)){
   const source=audit?.rows.find(x=>x.repository===m.repository&&x.revision===m.revision);
   if(receipt.revision!==m.revision||!STAGES.includes(receipt.stage)||source?.status!=="scanned"||!source.verified_non_shared_stages?.includes(receipt.stage))throw Error("Unverified non-shared receipt: "+m.repository);
   if(METRICS.some(k=>stages[receipt.stage][k].status!=="unresolved"))throw Error("Exclusion conflicts with shared stage evidence");
   for(const metric of METRICS)stages[receipt.stage][metric]={status:"not-shared",reason:receipt.reason,sourceReceipt:"benchmarks/non-shared-components.json#"+m.repository+"/"+receipt.stage};
  }
  const subcomponents=affine?.peer.repository===m.repository?[nativeAffineSubcomponent(m,affine)]:[];
  const lens=cohort?.peers?.[m.repository];
  if(lens&&lens.revision!==m.revision)throw Error("Whole-lens receipt revision mismatch");
  return {repository:m.repository,revision:m.revision,stages,subcomponents,wholeLensDiagnostic:lens?{...lens,scope:"Two 1x whole-lens scenes; separate environments, no stage inference"}:null,scaleCovariance:c.scaleCovariance,runtimePilot:runtime?.results?.find(r=>r.repository===m.repository&&r.revision===m.revision)??null};
 });
 const summary=Object.fromEntries(STAGES.map(s=>[s,Object.fromEntries(METRICS.map(m=>[m,Object.fromEntries(["diagnostic","unresolved","measured-comparable","not-shared"].map(k=>[k,rows.filter(r=>r.stages[s][m].status===k).length]))]))]));
 return {schema:1,requiredCompetitors:30,criteria:"Strict fidelity win or independently evidenced exact zero-error native tie; performance, startup and size win or tie; only evidence-backed non-shared exclusions.",reference:report.reference,rows,summary,fullComparativeGate:qualifiesMatrix(rows,mappings)};
}
export async function run(){
 const {mappings}=await read("benchmarks/operator-mappings.json");
 const operators=await read("benchmark-output/operator-comparison.json");
 let runtime=null;
 try{runtime=await read("benchmark-output/capture/exploratory/report.json");}catch(e){if(e.code!=="ENOENT")throw e;}
 const audit=await read("benchmark-output/source-audit.json");
 const {records:nonShared}=await read("benchmarks/non-shared-components.json");
 const affine=await read("evidence/comparisons/apple-m2-native-affine-peer.json");
 const cohort=await read("evidence/comparisons/offscreen-cohort-coverage.json");
 const report=buildMatrix(mappings,operators,runtime,{audit,nonShared,affine,cohort});
 await mkdir(new URL("benchmark-output/",root),{recursive:true});
 await writeFile(new URL("benchmark-output/release-matrix.json",root),JSON.stringify(report,null,2)+"\n");
 console.log(JSON.stringify({requiredCompetitors:30,summary:report.summary,subcomponentResults:report.rows.flatMap(r=>r.subcomponents.map(s=>({repository:r.repository,...s}))),wholeLensDiagnostics:report.rows.filter(r=>r.wholeLensDiagnostic).length,fullComparativeGate:report.fullComparativeGate}));
 return report;
}
if(process.argv[1]===fileURLToPath(import.meta.url))await run();
