import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {planHiddenControlMaterialV1 as plan,constructResolvedSampledBackgroundV1 as construct,constructHiddenSampledControlBindingV1 as bind} from "../../web/index.mjs";
const root=fileURLToPath(new URL("../../",import.meta.url)),base="evidence/qualification/control-graph-scale-v1",uvbase="evidence/qualification/control-uv-webgpu-v1";
const read=p=>JSON.parse(p.endsWith(".gz")?gunzipSync(fs.readFileSync(path.join(root,p))):fs.readFileSync(path.join(root,p),"utf8"));
const sha=b=>createHash("sha256").update(b).digest("hex");
const rows=read(base+"/observations.json.gz");assert.equal(rows.length,120);
const scalarMap={inputBlurRadius:"blurRadius",inputInnerRefractionAmount:"innerAmount",inputInnerRefractionHeight:"innerHeight",inputOuterRefractionAmount:"outerAmount",inputOuterRefractionHeight:"outerHeight",inputBleedAmount:"bleedAmount",inputBleedHeight:"bleedHeight",inputBleedBlurRadius:"bleedBlurRadius",inputBleedOpacity:"bleedOpacity",inputShadowAmount:"shadowAmount",inputShadowHeight:"shadowHeight",inputShadowRadius:"shadowRadius",inputShadowBlurRadius:"shadowBlurRadius",inputShadowOpacity:"shadowOpacity",inputShadowVibrancyContribution:"shadowVibrancyContribution",inputSDRShadowOpacity:"sdrShadowOpacity"};
function scalarFields(m){return {...Object.fromEntries(Object.entries(scalarMap).map(([k,v])=>[k,m.filter[v]])),inputRefractionDistance0:m.refractionDistance0,inputRefractionDistance1:m.refractionDistance1,inputRefractionOpacity:m.refractionOpacity,inputSDRGradientDistance0:m.sdrGradientDistances[0],inputSDRGradientDistance1:m.sdrGradientDistances[1],inputSDRHoldingToneEnabled:Number(m.sdrHoldingToneEnabled),inputSDRHoldingToneWhite:m.sdrHoldingToneWhite,inputShadowDistanceOffset:m.shadowDistanceOffset,inputFaceOpacity:m.faceOpacity,inputBleedDistance0:m.bleedDistances[0],inputBleedDistance1:m.bleedDistances[1],inputClampPreserveHue:Number(m.clampPreserveHue),inputMaxHeadroom:m.maxHeadroom,...Object.fromEntries(m.blurDistances.map((v,i)=>["inputBlurDistance"+i,v])),...Object.fromEntries(m.blurOpacities.map((v,i)=>["inputBlurOpacity"+i,v]))};}
function inspect(run){
 const r=run["result.json"],g=run["after.json"],e=run.events;assert.ok(!r.visible&&!r.key&&!r.active);assert.deepEqual(g,run["before.json"]);
 const l=g.find(l=>l.filters.some(f=>f.type==="glassBackground")),f=l.filters.find(f=>f.type==="glassBackground");
 const a=e.filter(x=>x.event==="snapshot"&&x.kind==="attachment"&&x.texture.label==="com.apple.coreanimation.surface");assert.equal(a.length,1);
 const s=a[0],b=Buffer.from(run.words[s.file],"hex");assert.equal(b.length,s.width*s.height*8);
 const ev=e.filter(x=>x.enc===s.enc),draws=ev.filter(x=>["draw","indexed"].includes(x.event)).map(x=>x.count);
 assert.ok(ev.some(x=>x.event==="end"&&x.seq<s.seq));
 const p=e.filter(x=>x.event==="texture"&&x.stage==="fragment"&&x.index===4&&x.texture.id===s.texture.id&&x.seq>s.seq);
 assert.ok(p.length);
 return {r,l,f,size:[s.width,s.height],draws,hash:sha(b),joins:p.length};
}
const snap=x=>Math.abs(x-Math.round(x))<1e-9?Math.round(x):x;
const extent=(rect,fn)=>[Math.ceil(fn(rect[0]+rect[2]))-Math.floor(fn(rect[0])),Math.ceil(fn(rect[1]+rect[3]))-Math.floor(fn(rect[1]))];
const alloc=a=>[64*Math.ceil((a[0]+20)/64),64*Math.ceil((a[1]+28)/64)];
let scalar=0,appearance=0,topology=0,rawAllocation=0,canonicalAllocation=0,frameMatches=0,textureRepeats=0,joins=0;
const misses=[],rawMisses=[],repeatMisses=[],details=[],fixtures=[];
for(const row of rows){
 const a=inspect(row.a),r=a.r,l=a.l,f=a.f,s=f.scalars;
 const style=r.kind.includes("clear")?"clear":"regular",scheme=r.dark?"dark":"light",geometry={style,scheme,localSize:l.bounds,displayScale:r.displayScale,profile:"settled-hidden-swiftui"};
 const p=plan(geometry),sf=scalarFields(p.material);assert.equal(Object.keys(sf).length,39);
 for(const [k,v] of Object.entries(sf)){assert.equal(s[k],v,row.case+" "+k);scalar++;}
 for(const part of ["Face","Bleed","Shadow"]){
  const m=p[part.toLowerCase()],key="input"+part+"ColorMatrix",color=f.extra[key+"FillColor"];
  if(color)assert.equal(color.space,"kCGColorSpaceExtendedSRGB");
  const c=color?.components??[0,0,0,0],observed=[...c.slice(0,3).map(v=>Math.fround(v*c[3])),c[3]];
  assert.deepEqual([s[key+"White"],s[key+"Black"],s[key+"Saturation"],...observed],[m.white,m.black,m.saturation,...m.premultipliedFill],row.case+" "+part);appearance+=7;
 }
 assert.deepEqual(f.extra.inputShadowOffset,p.modelShadowOffset);assert.equal(s.inputClamp,p.modelClamp);assert.equal(s.inputBleedDarkenBlend,Number(p.bleedDarken));appearance+=4;
 const radius=["button","clear","prominent"].includes(r.kind)?[4,5,6,14,18][r.levelIndex]:r.radius,d=Math.min(...l.bounds),whole=Math.min(radius,d/2)*1.528665>=Math.max(...l.bounds)/2;
 assert.deepEqual(a.draws,whole?[6]:[24,30]);topology++;
 const pred=alloc(extent(l.rootRect,snap)),raw=alloc(extent(l.rootRect,x=>x)),ok=(v)=>v.every((x,i)=>x===a.size[i]);
 if(ok(raw))rawAllocation++;else rawMisses.push({group:row.group,case:row.case,pred:raw,actual:a.size});
 if(ok(pred))canonicalAllocation++;else misses.push({group:row.group,case:row.case,pred,actual:a.size,local:l.bounds,root:l.rootRect,scale:r.requestedScale});
 joins+=a.joins;
 if(row.b){
  const b=inspect(row.b),c=row.baseline["result.json"];assert.ok(!c.visible&&!c.key&&!c.active);assert.deepEqual(row.a["after.json"],row.b["after.json"]);assert.deepEqual(row.a["after.json"],row.baseline["after.json"]);
  const n=r.hashes.filter((x,i)=>x===b.r.hashes[i]&&x===c.hashes[i]).length;frameMatches+=n;if(n!==7)repeatMisses.push({case:row.case,frames:n});
  assert.equal(a.hash,b.hash);assert.deepEqual(a.size,b.size);assert.deepEqual(a.draws,b.draws);textureRepeats++;joins+=b.joins;
  fixtures.push([style,scheme,...l.bounds,r.displayScale,...["face","bleed","shadow"].flatMap(k=>[p[k].white,p[k].black,p[k].saturation,...p[k].premultipliedFill]),Number(p.bleedDarken)].join("\t"));
 }
 details.push({group:row.group,case:row.case,geometry,texture:a.size,hash:a.hash,draws:a.draws,allocation:pred});
}
assert.equal(scalar,4680);assert.equal(appearance,3000);assert.equal(topology,120);assert.equal(canonicalAllocation,116);assert.equal(rawAllocation,112);assert.equal(textureRepeats,48);
const oldbase="evidence/qualification/native-binding-v1",old=read(oldbase+"/draw-joins.json"),replays=read(oldbase+"/replay.json");
let bindings=0,semanticBytes=0;const bindingDetails=[];
for(const row of old.filter(r=>r.inputs)){
 const prior=replays.find(r=>r.group==="owned-draw"&&r.case===row.case);assert.ok(prior);
 const expected=Buffer.from(prior.hex,"hex");assert.equal(sha(expected),row.rawSHA256);
 // This one explicitly resolved term was not recovered from model graphs.
 const shadowFaceOpacity=expected.readFloatLE(156);
 const b=construct(row.inputs,row.scalars,shadowFaceOpacity);
 assert.deepEqual(Buffer.from(b.bytes.subarray(0,210)),expected.subarray(0,210));
 assert.ok(b.bytes.subarray(210).every(v=>v===0));bindings++;semanticBytes+=210;
 bindingDetails.push({case:row.case,shadowFaceOpacity,semanticHash:sha(b.bytes.subarray(0,210)),nativePadding:expected.subarray(210).toString("hex")});
}
assert.equal(bindings,10);
const b=bind({edr:1,sourceDimensions:[64,64],transformScale:1,selectedSurfaceScale:.25,shadowOffset:[0,0],gamma:1,shadowFaceOpacity:0},{style:"regular",scheme:"light",localSize:[74.5,24],displayScale:2,profile:"settled-hidden-swiftui"});
assert.equal(b.bytes.length,224);assert.equal(new DataView(b.bytes.buffer).getFloat32(16,true),Math.fround(-19.2));
assert.throws(()=>plan({style:"regular",scheme:"light",localSize:[24,24],displayScale:2,profile:"active"}),RangeError);
const nativeUv=read("evidence/qualification/control-uv-topology-v1/observations.json.gz"),gpuUv=read(uvbase+"/observations.json.gz");
let uv=0,deriv=0;assert.equal(gpuUv.length,90);
for(const row of gpuUv){const n=nativeUv.find(x=>x.name===row.name);assert.ok(n);assert.equal(n.a,n.b);assert.equal(row.bytes,n.a);if(row.name.includes("-uv."))uv+=row.bytes.length/8;else deriv+=row.bytes.length/8;}
assert.equal(uv,1857432);assert.equal(deriv,1857432);
const optical=read("evidence/qualification/control-sampled-mip-foreground-v1/observations.json.gz"),seen=new Set();let opticalUv=0;
for(const row of optical.cases){const c=row.case;if(seen.has(c.geometryHash))continue;seen.add(c.geometryHash);const g=gpuUv.find(r=>r.name===c.width+"x"+c.height+"-0-uv.bin");assert.ok(g);assert.equal(g.bytes,optical.coordinates[c.geometryHash].uva);opticalUv+=g.bytes.length/8;}
assert.equal(opticalUv,245760);
const sources=[...["web/hidden-control-material-v1.mjs","web/public-scalars.mjs","web/native-filter.mjs","native/compositor-lineage-v1/Trace.m","native/compositor-lineage-v1/Trace.h",oldbase+"/draw-joins.json",oldbase+"/replay.json","evidence/qualification/control-uv-topology-v1/observations.json.gz","evidence/qualification/control-sampled-mip-foreground-v1/observations.json.gz"],...fs.readdirSync(path.join(root,base)).filter(x=>!["receipt.json","held.tsv"].includes(x)).map(x=>base+"/"+x),...fs.readdirSync(path.join(root,uvbase)).map(x=>uvbase+"/"+x)];
const receipt={cases:120,scalar,appearance,topology,rawAllocation,canonicalAllocation,frameMatches,textureRepeats,joins,bindings,semanticBytes,uv,deriv,opticalUv,misses,rawMisses,repeatMisses,bindingDetails,details,sourceHashes:Object.fromEntries(sources.map(p=>[p,sha(fs.readFileSync(path.join(root,p)))]))};
const dest=path.join(root,base,"receipt.json"),tsv=path.join(root,base,"held.tsv"),text=fixtures.join("\n")+"\n";
if(process.argv.includes("--record")){fs.writeFileSync(dest,JSON.stringify(receipt,null,2)+"\n");fs.writeFileSync(tsv,text);}else{assert.deepEqual(receipt,JSON.parse(fs.readFileSync(dest,"utf8")));assert.equal(fs.readFileSync(tsv,"utf8"),text);}
const {details:_,sourceHashes:__,bindingDetails:___,rawMisses:____,...summary}=receipt;console.log(summary);
