import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {planSampledControlAssemblyV2 as plan,planHiddenControlMaterialV1 as material} from "../../web/index.mjs";
const root=fileURLToPath(new URL("../../",import.meta.url)),base="evidence/qualification/control-transformed-allocation-v2",dir=path.join(root,base);
const read=p=>JSON.parse(gunzipSync(fs.readFileSync(path.join(root,p)))),sha=b=>createHash("sha256").update(b).digest("hex");
const rows=read(base+"/observations.json.gz"),prior=read("evidence/qualification/control-graph-scale-v1/observations.json.gz");
assert.equal(rows.length,290);assert.equal(prior.length,120);
const snap=x=>Math.abs(x-Math.round(x))<1e-9?Math.round(x):x;
const canonical=(v,n)=>{const a=Math.round(v*n)/n;assert.ok(Math.abs(v-a)<1e-9);return a;};
const extent=(r,a,b)=>{const [x,y,w,h]=r.rect,[sx,sy]=r.scale;return [Math.ceil(snap(x+w+9*sx))-Math.floor(snap(x-9*sx))+2,Math.ceil(snap(y+h+b*sy))-Math.floor(snap(y-a*sy))+2];};
const tile=e=>e.map(v=>64*Math.ceil(v/64));
const rawExtent=r=>{const [x,y,w,h]=r.rect;return [Math.ceil(snap(x+w))-Math.floor(snap(x)),Math.ceil(snap(y+h))-Math.floor(snap(y))];};
function inspect(run){
 const r=run["result.json"],g=run["after.json"],e=run.events;assert.ok(!r.visible&&!r.key&&!r.active);assert.deepEqual(g,run["before.json"]);
 const l=g.find(l=>l.filters.some(f=>f.type==="glassBackground")),f=l.filters.find(f=>f.type==="glassBackground");
 assert.deepEqual(f.extra.inputShadowOffset,[0,8]);
 const a=e.filter(x=>x.event==="snapshot"&&x.kind==="attachment"&&x.texture.label==="com.apple.coreanimation.surface");assert.equal(a.length,1);
 const s=a[0],bytes=Buffer.from(run.words[s.file],"hex");assert.equal(bytes.length,s.width*s.height*8);
 const ev=e.filter(x=>x.enc===s.enc),draws=ev.filter(x=>["draw","indexed"].includes(x.event)).map(x=>x.count);
 assert.ok(ev.some(x=>x.event==="end"&&x.seq<s.seq));
 const joins=e.filter(x=>x.event==="texture"&&x.stage==="fragment"&&x.index===4&&x.texture.id===s.texture.id&&x.seq>s.seq).length;assert.ok(joins);
 const style=r.kind.includes("clear")?"clear":"regular",scheme=r.dark?"dark":"light",radius=["button","clear","prominent"].includes(r.kind)?[4,5,6,14,18][r.levelIndex]:r.radius;
 const transforms=g.filter(x=>x.affine.some((v,i)=>v!==[1,0,0,1,0,0][i]));
 if(r.requestedScale.some(v=>v!==1)){assert.ok(transforms.some(t=>t.affine[0]===r.requestedScale[0]&&t.affine[3]===r.requestedScale[1]));}
 return {r,l,f,style,scheme,radius,rect:l.rootRect,scale:r.requestedScale,localSize:l.bounds,size:[s.width,s.height],hash:sha(bytes),draws,joins};
}
let details=[],fixtures=[],matches=0,frames=0,textureRepeats=0,joins=0,topology=0,matrix=0,scalar=0;
const counts={},bad={},priorCounts={positive:0,negative:0,symmetric:0};
const variants={fixed:r=>tile(rawExtent(r).map((x,i)=>x+[20,28][i])),scaled:r=>tile(rawExtent(r).map((x,i)=>x+[20,28][i]*r.scale[i])),linear:r=>tile(rawExtent(r).map((x,i)=>x+[18,26][i]*r.scale[i]+2)),symmetric:r=>tile(extent(r,13,13)),positive:r=>tile(extent(r,9,17)),negative:r=>tile(extent(r,17,9))};
const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
for(const row of prior){const a=inspect(row.a);for(const k of Object.keys(priorCounts))priorCounts[k]+=Number(eq(variants[k](a),a.size));}
for(const row of rows){
 const a=inspect(row.a),r=a.r,{style,scheme,radius,localSize,scale,rect}=a;
 const geometry={style,scheme,localSize,displayScale:r.displayScale,profile:"settled-hidden-swiftui"};
 const m=material(geometry);
 const s=a.f.scalars;
 for(const [part,p] of [["Face",m.face],["Bleed",m.bleed],["Shadow",m.shadow]]){
  const key="input"+part+"ColorMatrix",color=a.f.extra[key+"FillColor"]?.components??[0,0,0,0];
  assert.deepEqual([s[key+"White"],s[key+"Black"],s[key+"Saturation"],...color.slice(0,3).map(v=>Math.fround(v*color[3])),color[3]],[p.white,p.black,p.saturation,...p.premultipliedFill]);matrix+=7;
 }
 const scalars={inputRefractionDistance0:m.material.refractionDistance0,inputRefractionDistance1:m.material.refractionDistance1,inputBlurRadius:m.material.filter.blurRadius,inputInnerRefractionAmount:m.material.filter.innerAmount,inputInnerRefractionHeight:m.material.filter.innerHeight,inputShadowAmount:m.material.filter.shadowAmount,inputShadowHeight:m.material.filter.shadowHeight};
 for(const [k,v] of Object.entries(scalars)){assert.equal(s[k],v);scalar++;}
 const whole=Math.min(radius,Math.min(...localSize)/2)*1.528665>=Math.max(...localSize)/2;
 assert.deepEqual(a.draws,whole?[6]:[24,30]);topology++;
 const st=counts[row.group]??={cases:0,qualified:0,...Object.fromEntries(Object.keys(variants).map(k=>[k,0]))};st.cases++;
 const candidates=Object.fromEntries(Object.entries(variants).map(([k,v])=>[k,v(a)]));
 for(const [k,v] of Object.entries(candidates)){if(eq(v,a.size))st[k]++;else (bad[k]??=[]).push({group:row.group,case:row.case,predicted:v,observed:a.size});}
 if(row.group!=="dir-a"){
  const q={...geometry,rect:rect.map(v=>canonical(v,32)),localSize:localSize.map(v=>canonical(v,2)),axisScale:scale,radius};
  const p=plan(q);assert.deepEqual(p.textureSize,a.size);assert.deepEqual(p.draws.map(d=>d.indexCount),a.draws);
  assert.deepEqual(tile(extent(a,9,17)),tile(extent(a,17,9)));
  st.qualified++;matches++;
  if(row.group==="held-a")fixtures.push([...q.rect,...q.localSize,...q.axisScale,radius,style,scheme,...a.size,p.route].join("\t"));
 }else assert.throws(()=>plan({...geometry,rect,axisScale:scale,radius}),RangeError);
 if(row.b){
  const b=inspect(row.b),c=row.baseline["result.json"];assert.ok(!c.visible&&!c.key&&!c.active);assert.deepEqual(row.a["after.json"],row.b["after.json"]);assert.deepEqual(row.a["after.json"],row.baseline["after.json"]);assert.deepEqual(a.r.hashes,b.r.hashes);assert.deepEqual(a.r.hashes,c.hashes);
  frames+=a.r.hashes.length;assert.equal(a.hash,b.hash);assert.deepEqual(a.size,b.size);textureRepeats++;joins+=b.joins;
 }
 joins+=a.joins;
 details.push({group:row.group,case:row.case,rect,localSize,scale,radius,size:a.size,hash:a.hash,draws:a.draws,candidates});
}
assert.equal(matches,234);assert.equal(frames,490);assert.equal(textureRepeats,70);assert.equal(topology,290);
assert.equal(counts["held-a"].positive,70);assert.equal(counts["held-a"].negative,70);assert.equal(counts["held-a"].symmetric,58);
assert.equal(counts["dir-a"].positive,55);assert.equal(counts["dir-a"].negative,55);
const sample={rect:[0,0,44,24],localSize:[44,24],axisScale:[1,1],radius:6,style:"regular",scheme:"light",displayScale:2,profile:"settled-hidden-swiftui"};
assert.throws(()=>plan({...sample,axisScale:[.9,1]}),RangeError);
assert.throws(()=>plan({...sample,rect:[.001,0,44,24]}),RangeError);
assert.throws(()=>plan({...sample,rect:[0,0,43,24]}),RangeError);
assert.throws(()=>plan({...sample,profile:"active"}),RangeError);
const sources=["web/sampled-control-allocation-v2.mjs","web/hidden-control-material-v1.mjs","web/public-scalars.mjs","rust/sampled_control_allocation.rs","native/compositor-lineage-v1/Trace.m","native/compositor-lineage-v1/Trace.h","evidence/qualification/control-graph-scale-v1/observations.json.gz",...fs.readdirSync(dir).filter(x=>!["receipt.json","held.tsv"].includes(x)).map(x=>base+"/"+x)];
const receipt={cases:rows.length,qualified:matches,frames,textureRepeats,joins,topology,matrix,scalar,counts,priorCounts,bad,details,sourceHashes:Object.fromEntries(sources.map(p=>[p,sha(fs.readFileSync(path.join(root,p)))]))};
const dest=path.join(dir,"receipt.json"),tsv=path.join(dir,"held.tsv"),text=fixtures.join("\n")+"\n";
if(process.argv.includes("--record")){fs.writeFileSync(dest,JSON.stringify(receipt,null,2)+"\n");fs.writeFileSync(tsv,text);}else{assert.deepEqual(receipt,JSON.parse(fs.readFileSync(dest,"utf8")));assert.equal(fs.readFileSync(tsv,"utf8"),text);}
const {details:_,sourceHashes:__,bad:___,...summary}=receipt;console.log(JSON.stringify(summary,null,2));
