import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>JSON.parse(readFileSync(new URL("../"+p,import.meta.url)));
test("all thirty pinned peers have two retained diagnostic scenes without pooling environments",()=>{
 const cohort=read("benchmarks/operator-mappings.json").mappings;
 const coverage=read("evidence/comparisons/offscreen-cohort-coverage.json");
 assert.equal(coverage.count,30);
 assert.equal(Object.keys(coverage.peers).length,30);
 for(const p of cohort){
  const row=coverage.peers[p.repository];
  assert.equal(row.revision,p.revision);
  const r=read("evidence/comparisons/"+row.receipt);
  const source=r.rows.find(x=>x.repository===p.repository&&x.revision===p.revision);
  assert.ok(source?.pinned);
  assert.equal(source.frames.length,2);
  assert.ok(source.frames.every(f=>f.status==="diagnostic"));
  assert.deepEqual(row.comparisons,source.frames.map(f=>f.relativeDiagnostic));
  assert.deepEqual(row.environment,r.environment);
 }
});
