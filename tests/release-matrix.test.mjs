import test from "node:test";
import assert from "node:assert/strict";
import {qualifiesCell,qualifiesMatrix,STAGES,METRICS} from "../scripts/release-matrix.mjs";
const cell=(lp26,competitor)=>({status:"measured-comparable",lp26,competitor,evidence:"matched receipt",workload:"pinned scene",units:"common unit"});
test("only independently evidenced exact native ties pass; performance losses fail",()=>{
 assert.equal(qualifiesCell("fidelity",cell(0,0)),false);
 assert.equal(qualifiesCell("fidelity",{...cell(0,0),exactNativeReceipt:"independent native execution receipt"}),true);
 assert.equal(qualifiesCell("fidelity",{...cell(1,1),exactNativeReceipt:"not zero error"}),false);
 assert.equal(qualifiesCell("fidelity",cell(0,.1)),true);
 for(const m of METRICS.slice(1)){assert.equal(qualifiesCell(m,cell(1,1)),true);assert.equal(qualifiesCell(m,cell(2,1)),false);}
 assert.equal(qualifiesCell("fidelity",{status:"diagnostic",lp26:0,competitor:1}),false);
 assert.equal(qualifiesCell("fidelity",{status:"not-shared"}),false);
 assert.equal(qualifiesCell("fidelity",{status:"not-shared",sourceReceipt:"pinned receipt",reason:"no matching operator"}),true);
 assert.equal(qualifiesCell("fidelity",cell(NaN,1)),false);
});
test("every metric on all thirty pinned peers is required",()=>{
 const pinned=Array.from({length:30},(_,i)=>({repository:"peer/"+i,revision:"rev"+i}));
 const rows=pinned.map(p=>({...p,stages:Object.fromEntries(STAGES.map(s=>[s,Object.fromEntries(METRICS.map(m=>[m,cell(1,2)]))]))}));
 assert.equal(qualifiesMatrix(rows,pinned),true);
 rows[3].stages.blur.fidelity=cell(1,1);
 assert.equal(qualifiesMatrix(rows,pinned),false);
 rows[3].stages.blur.fidelity=cell(1,2);
 rows[5].revision="changed";
 assert.equal(qualifiesMatrix(rows,pinned),false);
 assert.equal(qualifiesMatrix(rows.slice(0,29),pinned),false);
});

test("exact matched affine evidence remains a distinct subcomponent, not a full material gate",async()=>{
 const {readFile}=await import("node:fs/promises");
 const {nativeAffineSubcomponent}=await import("../scripts/release-matrix.mjs");
 const read=async p=>JSON.parse(await readFile(new URL("../"+p,import.meta.url),"utf8"));
 const {mappings}=await read("benchmarks/operator-mappings.json");
 const receipt=await read("evidence/comparisons/apple-m2-native-affine-peer.json");
 const mapping=mappings.find(x=>x.repository===receipt.peer.repository);
 const row=nativeAffineSubcomponent(mapping,receipt);
 assert.equal(row.allMeasuredOperatorMetricsWon,true);
 assert.equal(row.wholeStageQualified,false);
 assert.equal(row.metrics.fidelity.lp26,0);
 assert.ok(row.metrics.operatorExecution.lp26<row.metrics.operatorExecution.competitor);
 assert.throws(()=>nativeAffineSubcomponent(mapping,{...receipt,distinctInputs:1}));
 assert.throws(()=>nativeAffineSubcomponent({...mapping,revision:"wrong"},receipt));
});
