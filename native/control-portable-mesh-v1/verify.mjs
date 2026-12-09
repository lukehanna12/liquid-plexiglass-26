import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {planSampledControlMeshV1 as plan} from "../../web/index.mjs";
const root=fileURLToPath(new URL("../../",import.meta.url)),base="evidence/qualification/control-portable-mesh-v1",dir=path.join(root,base);
const read=p=>JSON.parse(gunzipSync(fs.readFileSync(path.join(root,p)))),sha=b=>createHash("sha256").update(b).digest("hex");
const prior=read("evidence/qualification/control-compressed-mesh-v1/assembly.json.gz"),geo=read(base+"/geometry.json.gz"),meta=JSON.parse(fs.readFileSync(path.join(dir,"package-metadata.json")));
assert.equal(geo.length,106);assert.equal(prior.length,66);assert.equal(meta.cases,101);
assert.deepEqual(fs.readFileSync(path.join(dir,"MeshRender.wgsl")),fs.readFileSync(path.join(root,"web/sampled-control-mesh-v1.wgsl")));
const groups={prior:{cases:0,rawWords:0,admitted:0,words:0,rejected:0},fresh:{cases:0,rawWords:0,admitted:0,words:0,rejected:0}},details=[];
for(const r of geo){
 const c=r.case,q=plan(c.input),fresh=c.name.startsWith("fresh-"),st=groups[fresh?"fresh":"prior"];
 assert.deepEqual(q.textureSize,[c.width,c.height]);assert.deepEqual(Array.from(q.vertices),c.vertices);
 assert.deepEqual(q.draws.map(d=>({op:d.op,indices:Array.from(d.indices)})),c.draws);
 const ref=fresh?r["metal-a0"]:prior.find(p=>p.case.name===c.name).a0,raw=Buffer.from(ref,"hex");
 assert.equal(raw.length,c.width*c.height*8);
 if(fresh){assert.equal(r["metal-a0"],r["metal-b0"]);assert.equal(r["metal-a1"],r["metal-b1"]);}
 else{assert.equal(r["raw-0"],r["raw-1"]);assert.equal(r["raw-0"],ref);st.rawWords+=raw.length/2;}
 st.cases++;const nonfinite=[];
 for(let j=0;j<raw.length;j+=2)if((raw.readUInt16LE(j)&0x7c00)===0x7c00)nonfinite.push([j/2,raw.readUInt16LE(j)]);
 if(r["package-a"]!==undefined){
  assert.equal(r["package-a"],r["package-b"]);assert.equal(r["package-a"],ref);assert.equal(nonfinite.length,0);st.admitted++;st.words+=raw.length/2;
 }else{assert.ok(nonfinite.length);assert.ok(meta.failures.some(f=>f.name===c.name&&f.error==="Undefined/nonfinite sampled control geometry"));st.rejected++;}
 details.push({name:c.name,hash:sha(raw),nonfinite});
}
assert.equal(groups.prior.rawWords,1949696);assert.equal(groups.prior.words,1900544);assert.equal(groups.fresh.words,1654784);assert.equal(groups.prior.rejected,2);assert.equal(groups.fresh.rejected,3);
const readRun=r=>{assert.equal(r.input,r.a0);assert.equal(r.a0,r.b0);assert.equal(r.a1,r.b1);const a=Buffer.from(r.a1,"hex");assert.equal(a.length,r.width*r.height*8);return a;};
function locality(tag){
 const rows=read(base+"/"+tag+".json.gz"),bases=new Map(),st={cases:rows.length,words:0,interventions:0,silent:0,changed:0,maxDisplacement:[0,0],violations:{},cross:{},details:[]};
 for(const bx of [2,4,8,16])for(const by of [2,4,8,16])st.violations[bx+"x"+by]=0;
 for(const r of rows){
  const a=readRun(r);st.words+=a.length/2;
  if(r.name.endsWith("-base")){bases.set(r.name.slice(0,-5),{r,a});continue;}
  const m=r.name.match(/^(.*)-(\d+)-(\d+)-(\d+)$/),[,prefix,sx,sy,sl]=m,x=+sx,y=+sy,lane=+sl,b=bases.get(prefix);
  const input=Buffer.from(r.input,"hex"),original=Buffer.from(b.r.input,"hex"),pos=(y*r.width+x)*8+lane*2;
  // Ensure only the declared authored input word can differ.
  const adjusted=Buffer.from(original);adjusted.writeUInt16LE(input.readUInt16LE(pos),pos);assert.deepEqual(input,adjusted);
  st.interventions++;const effects=[],lanes=new Set(),blocks=new Set();
  for(let j=0;j<a.length;j+=2){const u=b.a.readUInt16LE(j),v=a.readUInt16LE(j);if(u===v)continue;const i=Math.floor(j/8),xx=i%r.width,yy=Math.floor(i/r.width),k=j/2%4;
   effects.push([xx,yy,k,u,v]);lanes.add(k);st.maxDisplacement[0]=Math.max(st.maxDisplacement[0],Math.abs(xx-x));st.maxDisplacement[1]=Math.max(st.maxDisplacement[1],Math.abs(yy-y));
   for(const bx of [2,4,8,16])for(const by of [2,4,8,16])if(Math.floor(xx/bx)!==Math.floor(x/bx)||Math.floor(yy/by)!==Math.floor(y/by))blocks.add(bx+"x"+by);
  }
  for(const k of lanes)st.cross[lane+"-"+k]=(st.cross[lane+"-"+k]??0)+1;
  for(const k of blocks)st.violations[k]++;
  st.changed+=effects.length;st.silent+=Number(!effects.length);st.details.push({name:r.name,effects});
 }
 assert.equal(st.violations["8x4"],0);assert.ok(st.violations["4x4"]&&st.violations["8x2"]);
 return st;
}
const first=locality("locality"),held=locality("locality-held");
assert.equal(first.words,2555904);assert.equal(held.words,3407872);assert.equal(first.changed,1880);assert.equal(held.changed,989);
const block=read(base+"/block.json.gz"),repeat=read(base+"/block-repeat.json.gz"),stored=new Map(),blocks=new Map(),blockStats={cases:0,placements:0,words:0,reencodeDifferences:0,details:[]};
for(const r of block){
 const a=readRun(r),b=Buffer.from(r.input,"hex"),rep=repeat.find(x=>x.name===r.name),ra=readRun(rep);assert.equal(rep.input,r.a1);
 blockStats.cases++;blockStats.words+=a.length/2;
 const changes=[];for(let j=0;j<a.length;j+=2){let u=a.readUInt16LE(j),v=ra.readUInt16LE(j);if(u!==v)changes.push([j/2,u,v]);}
 blockStats.reencodeDifferences+=changes.length;blockStats.details.push({name:r.name,changes});stored.set(r.name,a);
 for(const q of r.placements){
  const {x,y,block:id}=q;assert.equal(x%8,0);assert.equal(y%4,0);
  const take=raw=>Buffer.concat(Array.from({length:4},(_,j)=>raw.subarray(((y+j)*r.width+x)*8,((y+j)*r.width+x+8)*8)));
  const pair={input:take(b).toString("hex"),output:take(a).toString("hex")};
  if(blocks.has(id))assert.deepEqual(pair,blocks.get(id));else blocks.set(id,pair);
  blockStats.placements++;
 }
}
assert.equal(blockStats.placements,144);assert.equal(blockStats.words,393216);assert.equal(blockStats.reencodeDifferences,224);assert.equal(blocks.size,12);
assert.notEqual(blocks.get(4).output,blocks.get(5).output);
blockStats.unchanged=[...blocks].filter(([id,b])=>b.input===b.output).map(([id])=>id).sort((a,b)=>a-b);
assert.deepEqual(blockStats.unchanged,[0,1,4,5]);
const sources=["web/sampled-control-mesh-v1.mjs","web/sampled-control-mesh-v1.wgsl","web/sampled-control-mesh-gpu-v1.mjs","native/control-portable-mesh-v1/live.mjs","evidence/qualification/control-compressed-mesh-v1/PlannedAssembly.swift","evidence/qualification/control-compressed-mesh-v1/CompressionProbe.swift","evidence/qualification/control-compressed-mesh-v1/assembly.json.gz",...fs.readdirSync(dir).filter(p=>p!=="receipt.json").map(p=>base+"/"+p)];
const receipt={groups,details,first,held,blockStats,sourceHashes:Object.fromEntries(sources.map(p=>[p,sha(fs.readFileSync(path.join(root,p==="web/sampled-control-mesh-gpu-v1.mjs"?"benchmarks/baselines/control-successor/web-sampled-control-mesh-gpu-v1.mjs.initial":p)))]))};
const dest=path.join(dir,"receipt.json");if(process.argv.includes("--record"))fs.writeFileSync(dest,JSON.stringify(receipt,null,2)+"\n");else assert.deepEqual(receipt,JSON.parse(fs.readFileSync(dest,"utf8")));
const compact=({details,...s})=>s;console.log(JSON.stringify({groups,first:compact(first),held:compact(held),blocks:compact(blockStats)},null,2));
