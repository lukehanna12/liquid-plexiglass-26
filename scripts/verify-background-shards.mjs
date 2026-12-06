// Exact aggregate coverage, independent of runner completion order.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {createHash} from "node:crypto";
import {backgroundGroups} from "./background-v1-fixtures.mjs";
const root=process.argv[2];if(!root)throw Error("Qualification directory required");
const sha=createHash("sha256").update(readFileSync(new URL("../web/air-optics.wgsl",import.meta.url))).digest("hex");
const seen=new Set();let cases=0,words=0;
for(const [kind,constant,shardCount,expectedCases,expectedWords] of [["constant",true,2,320,327680],["spatial",false,3,886,907264]]){
 const groups=backgroundGroups(constant);
 for(let shard=0;shard<shardCount;shard++){
  const r=JSON.parse(readFileSync(join(root,"background-webgpu-"+kind+"-"+shard,"native-background-v1-gpu.json"),"utf8"));
  const selected=groups.filter((_,i)=>i%shardCount===shard).flat(),ids=selected.map(x=>x.name),n=selected.reduce((n,x)=>n+4*x.points.length,0);
  assert.equal(r.native,false);assert.equal(r.constant,constant);assert.equal(r.shard,shard);assert.equal(r.shardCount,shardCount);
  assert.equal(r.totalCases,expectedCases);assert.equal(r.totalWords,expectedWords);
  assert.equal(r.shaderSHA256,sha);assert.deepEqual(r.caseIds,ids);assert.equal(r.cases,ids.length);assert.equal(r.words,n);assert.equal(r.exact,n);assert.deepEqual(r.residuals,[]);
  for(const id of ids){assert.ok(!seen.has(id),"Duplicate case "+id);seen.add(id);}
  cases+=r.cases;words+=r.words;
 }
}
assert.equal(cases,1206);assert.equal(seen.size,1206);assert.equal(words,1234944);
console.log(JSON.stringify({cases,words,exact:words,shards:5,shaderSHA256:sha,qualified:true}));
