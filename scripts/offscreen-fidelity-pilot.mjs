import assert from "node:assert/strict";
import {readFile,writeFile} from "node:fs/promises";
import {resolve,join,relative,isAbsolute} from "node:path";
import {createHash} from "node:crypto";
import {PNG} from "pngjs";
import {roiError,replicateRange} from "../benchmarks/offscreen-fidelity.mjs";
const dir=resolve(process.argv[2]??"benchmark-output/capture/exploratory-1x");
const refdir=resolve("evidence/qualification/offscreen-reference");
const sha=b=>createHash("sha256").update(b).digest("hex");
const read=async p=>JSON.parse(await readFile(p,"utf8"));
const manifest=await read(join(refdir,"report.json")),capture=await read(join(dir,"report.json"));
assert.equal(capture.density,1);assert.equal(manifest.density,1);assert.equal(manifest.replicates,2);
const cohort=(await read("benchmarks/operator-mappings.json")).mappings;
const refs=new Map();
for(const f of manifest.frames){
 const images=[];
 for(let i=0;i<2;i++){
  const png=await readFile(join(refdir,f.files[i]));assert.equal(sha(png),f.glassPNG256[i]);
  const decoded=PNG.sync.read(png);assert.equal(decoded.width,f.width);assert.equal(decoded.height,f.height);assert.equal(sha(decoded.data),f.glassRGBA256[i]);images.push(decoded.data);
 }
 refs.set(f.case,{...f,images,nativeReplicateError:roiError(images[0],images[1],f.width,f.height,f.roi)});
}
const rows=[];
for(const r of capture.results){
 const row={repository:r.repository,revision:r.revision,pinned:cohort.some(m=>m.repository===r.repository&&m.revision===r.revision),status:r.status,frames:[]};rows.push(row);
 for(const f of r.frames){
  const ref=refs.get(f.case);if(!ref)continue;
  try{
   assert.equal(f.sourceSha256,ref.sourceSHA256);
   assert.equal(f.baselineRGBA256,ref.identityRGBA256,"Browser baseline differs from native identity");
   const [x,y,w,h]=ref.roi;assert.deepEqual(f.bounds,{x,y,width:w,height:h});
   const path=resolve(dir,f.file),rel=relative(dir,path);assert.ok(!rel.startsWith("..")&&!isAbsolute(rel));
   const png=await readFile(path);assert.equal(sha(png),f.sha256);
   const frame=PNG.sync.read(png);assert.equal(frame.width,ref.width);assert.equal(frame.height,ref.height);
   row.frames.push({case:f.case,status:"diagnostic",...replicateRange(frame.data,ref.images,ref.width,ref.height,ref.roi),outsideExpandedROIFraction:f.outsideExpandedROIFraction});
  }catch(e){row.frames.push({case:f.case,status:"unresolved",reason:String(e).slice(0,300)});}
 }
}
const own=rows.find(r=>r.repository==="lp26-webgpu");
assert.ok(own?.frames.length===refs.size&&own.frames.every(f=>f.status==="diagnostic"),"LP26 identity and aligned native fixture required");
for(const r of rows)for(const f of r.frames){
 if(r===own||f.status!=="diagnostic")continue;
 const a=own.frames.find(x=>x.case===f.case).rmseRange,b=f.rmseRange;
 f.relativeDiagnostic=a[1]<b[0]?"lp26 lower for both witnesses":b[1]<a[0]?"peer lower for both witnesses":"overlapping measured ranges";
}
const report={scope:"1x whole-lens RGB code error against two native CARenderer witnesses; not WindowServer, private component equivalence, equivalent workload, or a release gate. Native and browser routes differ; peer default material may differ.",nativeTarget:manifest.target,environment:capture.environment,referenceReplicateErrors:[...refs.values()].map(f=>({case:f.case,error:f.nativeReplicateError})),rows};
await writeFile(join(dir,"offscreen-fidelity-diagnostic.json"),JSON.stringify(report,null,2)+"\n");
console.log(JSON.stringify({own:own.frames,peers:rows.filter(r=>r.pinned).map(r=>({repository:r.repository,frames:r.frames.map(f=>({case:f.case,status:f.status,rmseRange:f.rmseRange,relativeDiagnostic:f.relativeDiagnostic,reason:f.reason}))}))}));
