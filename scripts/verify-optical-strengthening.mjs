import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {createHash} from "node:crypto";
import {sourceGroups} from "./optical-bgra-v1-fixtures.mjs";
const root=process.argv[2];if(!root)throw Error("Qualification directory required");
const sha=p=>createHash("sha256").update(readFileSync(new URL("../web/"+p,import.meta.url))).digest("hex");
let cases=0,words=0;
for(const [family,wantCases,wantWords] of [["foreground",98,100352],["background",412,421888]]){
 const groups=sourceGroups(family),seen=new Set();let n=0,w=0;
 for(let shard=0;shard<4;shard++){
  const r=JSON.parse(readFileSync(join(root,"optical-bgra-webgpu-"+family+"-"+shard,"optical-bgra.json"),"utf8"));
  const selected=groups.filter((_,i)=>i%4===shard).flat(),ids=selected.map(x=>x.name),len=selected.reduce((n,x)=>n+4*x.points.length,0);
  assert.equal(r.native,false);assert.equal(r.family,family);assert.equal(r.shard,shard);assert.equal(r.count,4);
  assert.equal(r.shaderSHA256,sha("air-optics.wgsl"));assert.deepEqual(r.caseIds,ids);assert.equal(r.cases,ids.length);assert.equal(r.words,len);assert.equal(r.exact,len);assert.deepEqual(r.residuals,[]);
  for(const id of ids){assert.ok(!seen.has(id));seen.add(id);}n+=ids.length;w+=len;
 }
 assert.equal(n,wantCases);assert.equal(seen.size,wantCases);assert.equal(w,wantWords);cases+=n;words+=w;
}
const r=JSON.parse(readFileSync(join(root,"appearance-finite-webgpu","appearance-finite.json"),"utf8"));
assert.equal(r.native,false);assert.equal(r.shaderSHA256,sha("native-appearance.wgsl"));assert.equal(r.points,50176);assert.equal(r.words,200704);assert.equal(r.discarded,14211);assert.deepEqual(r.residuals,[]);
console.log(JSON.stringify({qualified:true,bgraCases:cases,bgraWords:words,appearancePoints:r.points,appearanceWords:r.words,appearanceDiscarded:r.discarded}));
