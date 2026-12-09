import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {planSampledControlMeshV1 as plan} from "../../web/index.mjs";
import {decodeBinary16 as dec} from "../../web/binary16.mjs";
const root=fileURLToPath(new URL("../../",import.meta.url)),base="evidence/qualification/control-compressed-mesh-v1",dir=path.join(root,base);
const read=p=>JSON.parse(gunzipSync(fs.readFileSync(path.join(root,p)))),sha=b=>createHash("sha256").update(b).digest("hex");
const rows=read(base+"/native.json.gz"),asm=read(base+"/assembly.json.gz"),compression=read(base+"/compression.json.gz"),states=read("evidence/qualification/control-offscreen-state-lineage-v1/observations.json.gz");
assert.equal(rows.length,60);assert.equal(asm.length,66);assert.equal(compression.length,39);
const original=fs.readFileSync(path.join(root,"native/compositor-lineage-v1/Trace.m"),"utf8"),metadata=fs.readFileSync(path.join(dir,"TraceMetadata.m"),"utf8");
assert.equal(metadata.replace('\n @"compressionType":@(t.compressionType),@"allowGPUOptimizedContents":@(t.allowGPUOptimizedContents),',''),original);
const diff=(a,b,retain=false)=>{
 a=Buffer.isBuffer(a)?a:Buffer.from(a,"hex");b=Buffer.isBuffer(b)?b:Buffer.from(b,"hex");assert.equal(a.length,b.length);
 let count=[0,0,0,0],zero=[0,0,0,0],max=[0,0,0,0],nonfinite=[0,0,0,0],residuals=[];
 for(let j=0;j<a.length;j+=2){const x=a.readUInt16LE(j),y=b.readUInt16LE(j),k=(j/2)%4;if(x!==y){count[k]++;if((x&0x7fff)===0&&(y&0x7fff)===0)zero[k]++;const err=Math.abs(dec(x)-dec(y));if(Number.isFinite(err))max[k]=Math.max(max[k],err);else nonfinite[k]++;if(retain)residuals.push([j/2,x,y]);}}
 return {words:a.length/2,count,zero,max,nonfinite,total:count.reduce((a,b)=>a+b,0),...(retain?{residuals}:{})};
};
let storage={cases:0,words:0,changed:[0,0,0,0],max:[0,0,0,0],alphaOvershoot:0};
for(const c of compression){
 assert.equal(c.a0,c.b0);assert.equal(c.a1,c.b1);assert.equal(c.input,c.a0);
 const a=Buffer.from(c.input,"hex"),b=Buffer.from(c.a1,"hex");assert.equal(a.length,c.width*c.height*8);
 const d=diff(a,b);storage.cases++;storage.words+=d.words;
 d.count.forEach((n,i)=>storage.changed[i]+=n);d.max.forEach((n,i)=>storage.max[i]=Math.max(storage.max[i],n));
 for(let j=6;j<a.length;j+=8)if(a.readUInt16LE(j)===0x3c00&&b.readUInt16LE(j)===0x3c40)storage.alphaOvershoot++;
}
assert.equal(storage.words,832512);assert.deepEqual(storage.changed,[80197,77879,83147,910]);assert.equal(storage.alphaOvershoot,910);
function inspect(run){
 const r=run["result.json"],g=run["after.json"],e=run.events;assert.ok(!r.visible&&!r.key&&!r.active);assert.deepEqual(g,run["before.json"]);
 const s=e.filter(x=>x.event==="snapshot"&&x.kind==="attachment"&&x.texture.label==="com.apple.coreanimation.surface");assert.equal(s.length,1);
 const a=s[0],t=a.texture;assert.equal(t.compressionType,1);assert.equal(t.allowGPUOptimizedContents,true);assert.equal(t.storage,2);assert.equal(t.format,115);assert.equal(t.usage,5);
 const bytes=Buffer.from(run.words[a.file],"hex");assert.equal(bytes.length,a.width*a.height*8);
 const ev=e.filter(x=>x.enc===a.enc),draws=ev.filter(x=>["draw","indexed"].includes(x.event)).map(x=>x.count);assert.ok(ev.some(x=>x.event==="end"&&x.seq<a.seq));
 const joins=e.filter(x=>x.event==="texture"&&x.stage==="fragment"&&x.index===4&&x.texture.id===t.id&&x.seq>a.seq);assert.ok(joins.length);assert.ok(joins.every(x=>x.texture.compressionType===1));
 const own=e.filter(x=>x.event==="snapshot"&&x.texture.label==="owned-hidden-control");assert.ok(own.length&&own.every(x=>x.texture.compressionType===0));
 const mip=e.filter(x=>x.event==="snapshot"&&x.kind==="compute-destination"&&x.texture.label==="com.apple.coreanimation.surface");assert.ok(mip.length&&mip.every(x=>[0,1].includes(x.texture.compressionType)));
 const shape=g.find(x=>x.class==="CASDFElementLayer");assert.ok(shape);
 return {r,shape,bytes,width:a.width,height:a.height,draws,joins:joins.length,mips:mip.length,losslessMips:mip.filter(x=>x.texture.compressionType===0).length};
}
const counts={cases:0,resources:0,frames:0,joins:0,mips:0,losslessMips:0,vertexWords:0,indexWords:0,shapeWords:0};
const byName=new Map();
for(const row of rows){
 const a=inspect(row.a);byName.set(row.group+"-"+row.case,a);counts.cases++;counts.resources++;counts.joins+=a.joins;counts.mips+=a.mips;counts.losslessMips+=a.losslessMips;
 if(row.b){
  const b=inspect(row.b),c=row.baseline["result.json"];assert.ok(!c.visible&&!c.key&&!c.active);
  assert.deepEqual(row.a["after.json"],row.b["after.json"]);assert.deepEqual(row.a["after.json"],row.baseline["after.json"]);
  assert.deepEqual(a.r.hashes,b.r.hashes);assert.deepEqual(a.r.hashes,c.hashes);assert.deepEqual(a.bytes,b.bytes);assert.deepEqual(a.draws,b.draws);
  counts.resources++;counts.frames+=a.r.hashes.length;counts.joins+=b.joins;counts.mips+=b.mips;counts.losslessMips+=b.losslessMips;
 }
}
assert.equal(counts.frames,280);assert.equal(counts.resources,100);assert.equal(counts.mips,200);assert.equal(counts.losslessMips,20);
const totals={},details=[],fixture=[];
const word=new DataView(new ArrayBuffer(8)),f32=x=>{word.setFloat32(0,x,true);return word.getUint32(0,true).toString(16)},f64=x=>{word.setFloat64(0,x,true);return word.getBigUint64(0,true).toString(16)};
for(const r of asm){
 const c=r.case,q=c.input,p=plan(q),n=c.name,group=n.startsWith("prior-")?"prior":n.split("-",1)[0],st=totals[group]??={cases:0,words:0,exact:0,independentResiduals:0,genericResiduals:0,genericExact:0,losslessResiduals:0,independentToGeneric:0,independentLosslessToGeneric:0,independentLosslessToGenericZero:0,firstUpResiduals:0,bottomResiduals:0,firstIndependentResiduals:0,initialClearResiduals:0,fixedClearResiduals:0,positiveZeroResiduals:0};
 assert.deepEqual(p.textureSize,[c.width,c.height]);assert.deepEqual(p.faceRect,c.rect);assert.deepEqual(p.halfExtents,c.half);assert.deepEqual(p.shapeLanes,c.lanes);assert.equal(p.cornerExtent,c.extent);assert.deepEqual(Array.from(p.vertices),c.vertices);assert.deepEqual(p.draws.map(d=>({op:d.op,indices:Array.from(d.indices)})),c.draws);
 assert.equal(p.storage,"lossy-rgba16float-required");counts.vertexWords+=p.vertices.length;counts.indexWords+=p.draws.reduce((a,b)=>a+b.indices.length,0);counts.shapeWords+=p.shapeLanes.length;
 let native;
 if(group==="prior"){
  const o=c.origin,s=states.find(s=>s.kind===o.kind),e=s.events.find(x=>x.seq===o.seq);assert.equal(e.file,o.file);assert.equal(e.texture.id,o.id);
  native=Buffer.from(s.words[o.file],"hex");assert.equal(sha(native),o.sha256);
  const l=s.trace.find(t=>t.phase===(o.file==="pass-26.bin"?"large":"initial")).graph.find(l=>l.path==="0/1");
  assert.deepEqual(q.rect,[...l.position,...l.bounds]);
 }else{
  const a=byName.get(n);assert.ok(a);native=a.bytes;assert.equal(a.shape.cornerRadius,q.radius);assert.equal(a.shape.cornerCurve,q.cornerCurve);
  assert.deepEqual(a.shape.rootRect.map(v=>{const x=Math.round(v*2)/2;assert.ok(Math.abs(v-x)<1e-9);return x;}),q.rect);assert.deepEqual(p.draws.map(d=>d.indices.length),a.draws);
 }
 assert.equal(r.a0,r.b0);assert.equal(r.a1,r.b1);
 const d=diff(r.a1,native,true),raw=diff(r.a0,native);st.cases++;st.words+=d.words;st.exact+=Number(d.total===0);st.independentResiduals+=d.total;st.losslessResiduals+=raw.total;
 const item={name:n,nativeHash:sha(native),generatedHash:sha(Buffer.from(r.a1,"hex")),native:d};
 if(group!=="prior"){
  const g=diff(r.generic1,native,true),join=diff(r.a1,r.generic1,true),pre=diff(r.a0,r.generic0,true);
  st.genericResiduals+=g.total;st.genericExact+=Number(g.total===0);st.independentToGeneric+=join.total;st.independentLosslessToGeneric+=pre.total;st.independentLosslessToGenericZero+=pre.zero.reduce((a,b)=>a+b,0);
  st.firstUpResiduals+=diff(r.initialUp1,native).total;st.bottomResiduals+=diff(r.bottom1,native).total;st.firstIndependentResiduals+=diff(r.initialIndependent1,native).total;
  Object.assign(item,{generic:g,independentToGeneric:join,independentLosslessToGeneric:pre});
  if(group==="assembly"){
   st.initialClearResiduals+=diff(r.initial1,native).total;st.fixedClearResiduals+=diff(r.fixed1,native).total;st.positiveZeroResiduals+=diff(r.positivezero1,native).total;
   assert.equal(r.original1,r.fixed1);
   const a=Buffer.from(r.fixed0,"hex"),b=Buffer.from(r.positivezero0,"hex");for(let i=0;i<a.length;i+=2){const w=a.readUInt16LE(i);assert.equal(b.readUInt16LE(i),w===0x8000?0:w);}
  }
 }
 details.push(item);
 fixture.push([...q.rect,q.radius,q.cornerCurve,q.style,q.scheme,c.width,c.height,c.rect[0],c.rect[1],c.lanes.map(f32).join(","),f64(c.extent),c.vertices.map(f32).join(","),c.draws.map(d=>d.op+":"+d.indices.join(",")).join(";")].join("\t"));
}
assert.equal(totals.assembly.independentResiduals,10);assert.equal(totals.held.independentResiduals,187);assert.equal(totals.prior.independentResiduals,47);
assert.equal(totals.assembly.genericResiduals+totals.held.genericResiduals,157);assert.equal(totals.assembly.independentLosslessToGeneric+totals.held.independentLosslessToGeneric,6);
assert.equal(totals.assembly.independentToGeneric+totals.held.independentToGeneric,40);
assert.equal(totals.assembly.exact+totals.held.exact,45);assert.equal(totals.assembly.genericExact+totals.held.genericExact,47);
assert.equal(totals.prior.exact,4);assert.equal(totals.assembly.positiveZeroResiduals,1882);assert.equal(totals.assembly.fixedClearResiduals,6482);
assert.equal(fs.readFileSync(path.join(dir,"mesh.tsv"),"utf8"),fixture.join("\n")+"\n");
assert.throws(()=>plan({...asm[0].case.input,cornerCurve:"other"}),RangeError);
assert.throws(()=>plan({...asm[0].case.input,axisScale:[2,1]}),RangeError);
const sources=["web/sampled-control-mesh-v1.mjs","web/sampled-control-allocation-v2.mjs","web/native-field.mjs","rust/sampled_control_mesh.rs","tests/control_compressed_mesh_v1.rs","native/compositor-lineage-v1/Trace.m","native/compositor-lineage-v1/Trace.h","evidence/qualification/control-offscreen-state-lineage-v1/observations.json.gz",...fs.readdirSync(dir).filter(x=>!["receipt.json","optical-receipt.json","lossless-optical-receipt.json"].includes(x)).map(x=>base+"/"+x)];
const receipt={storage,counts,totals,details,sourceHashes:Object.fromEntries(sources.map(p=>[p,sha(fs.readFileSync(path.join(root,p)))]))};
const dest=path.join(dir,"receipt.json");if(process.argv.includes("--record"))fs.writeFileSync(dest,JSON.stringify(receipt,null,2)+"\n");else assert.deepEqual(receipt,JSON.parse(fs.readFileSync(dest,"utf8")));
console.log(JSON.stringify({storage,counts,totals},null,2));
