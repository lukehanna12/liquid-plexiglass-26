import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {planSampledControlAssemblyV1 as plan,resolveSampledControlBackgroundBindingV1 as bind,unpackNativeBindingV1} from "../../web/index.mjs";
const root=fileURLToPath(new URL("../../",import.meta.url)),base="evidence/qualification/control-assembly-v1",dir=path.join(root,base);
const hash=b=>createHash("sha256").update(b).digest("hex");
const rows=JSON.parse(gunzipSync(fs.readFileSync(path.join(dir,"observations.json.gz"))));assert.equal(rows.length,191);
const sc="TimgA2Xhfcu_Iscd",rc="TimgA2Xhfcu_Irsd",mask="glass_background_no_bleed_lph";
const canonical=v=>{const z=Math.round(v*2)/2;assert.ok(Math.abs(v-z)<1e-9);return z;};
function inspect(run){
 const r=run["result.json"],g=run["after.json"],ev=run.events;assert.ok(!r.visible&&!r.key&&!r.active);
 assert.deepEqual(r.requested,Array.from({length:7},(_,i)=>i*.5));assert.equal(r.hashes.length,7);
 assert.deepEqual(run["before.json"],g);
 const layers=g.filter(l=>l.filters.some(f=>f.type==="glassBackground"));assert.equal(layers.length,r.kind==="none"?0:1);
 assert.deepEqual(ev.map(x=>x.seq),Array.from({length:ev.length},(_,i)=>i));
 const target=ev[0].texture.id,enc=new Map(),writers=new Map(),joins=[],commands=new Set(),commits=new Set(),complete=new Set();let frame=-1;
 for(const e of ev){
  const t=e.event;
  if(t==="frame"){frame=e.index;continue;}
  if(t==="command"){commands.add(e.cb);continue;}
  if(t==="commit"){commits.add(e.cb);continue;}
  if(t==="status"&&e.status===4){complete.add(e.cb);continue;}
  if(["render","compute","blit"].includes(t)){enc.set(e.enc,{attachments:e.attachments??[],program:null,tex:new Map(),buf:new Map(),draws:[],scissor:null,viewport:null,end:false});continue;}
  const s=enc.get(e.enc);if(!s)continue;
  if(t==="pipeline")s.program=e.program;
  if(t==="texture")s.tex.set(e.stage+":"+e.index,e.texture.id);
  if(t==="buffer")s.buf.set(e.stage+":"+e.index,[e.buffer,e.offset]);
  if(t==="offset"&&s.buf.has(e.stage+":"+e.index))s.buf.set(e.stage+":"+e.index,[s.buf.get(e.stage+":"+e.index)[0],e.offset]);
  if(t==="scissor"||t==="viewport")s[t]=e.rect;
  if(t==="end")s.end=true;
  if(t==="indexed"||t==="draw"){
   const frag=s.program?.fragment,dest=s.attachments.find(a=>a.slot===0)?.texture.id;
   if([sc,rc].includes(frag)){
    assert.equal(t,"indexed");assert.equal(s.tex.size,0);assert.equal(s.program.vertex,"VfxU10Xh");
    assert.equal(s.program.color[0].blend,false);assert.equal(s.program.color[0].writeMask,15);
    assert.ok(s.buf.has("fragment:1")&&s.buf.has("vertex:1"));
    s.draws.push({fragment:frag,count:e.count,seq:e.seq,vertex:s.buf.get("vertex:1"),uniform:s.buf.get("fragment:1")});
   }
   if(frag===mask){
    const id=s.tex.get("fragment:4");assert.equal(dest,target);assert.ok(writers.has(id)&&writers.get(id).seq<e.seq);
    joins.push({frame,seq:e.seq,id});
   }
  }
  if(t==="snapshot"&&Object.hasOwn(run.words,e.file)){
   assert.ok(s.end&&s.draws.length);assert.equal(e.kind,"attachment");assert.equal(e.texture.label,"com.apple.coreanimation.surface");
   assert.ok(s.attachments.some(a=>a.slot===0&&a.texture.id===e.texture.id&&a.store===1));
   const b=Buffer.from(run.words[e.file],"hex");assert.equal(b.length,e.width*e.height*8);
   assert.ok(!writers.has(e.texture.id));
   writers.set(e.texture.id,{seq:e.seq,frame,id:e.texture.id,size:[e.width,e.height],hash:hash(b),scissor:s.scissor,viewport:s.viewport,draws:s.draws});
  }
 }
 assert.deepEqual([...commands].sort(),[...commits].sort());assert.deepEqual([...commands].sort(),[...complete].sort());
 assert.equal(writers.size,layers.length);assert.equal(Object.keys(run.words).length,layers.length);
 if(!layers.length){assert.equal(joins.length,0);return {noControl:true};}
 assert.ok(joins.length);
 const aux=[...writers.values()][0];assert.deepEqual(aux.viewport,[0,0,...aux.size,0,1]);
 return {layer:layers[0],aux,joins};
}
const scalarMap={inputBlurRadius:"blurRadius",inputInnerRefractionAmount:"innerAmount",inputInnerRefractionHeight:"innerHeight",inputOuterRefractionAmount:"outerAmount",inputOuterRefractionHeight:"outerHeight",inputBleedAmount:"bleedAmount",inputBleedHeight:"bleedHeight",inputBleedBlurRadius:"bleedBlurRadius",inputBleedOpacity:"bleedOpacity",inputShadowAmount:"shadowAmount",inputShadowHeight:"shadowHeight",inputShadowRadius:"shadowRadius",inputShadowBlurRadius:"shadowBlurRadius",inputShadowOpacity:"shadowOpacity",inputShadowVibrancyContribution:"shadowVibrancyContribution",inputSDRShadowOpacity:"sdrShadowOpacity"};
function scalarFields(m){return {...Object.fromEntries(Object.entries(scalarMap).map(([k,v])=>[k,m.filter[v]])),inputRefractionDistance0:m.refractionDistance0,inputRefractionDistance1:m.refractionDistance1,inputRefractionOpacity:m.refractionOpacity,inputSDRGradientDistance0:m.sdrGradientDistances[0],inputSDRGradientDistance1:m.sdrGradientDistances[1],inputSDRHoldingToneEnabled:Number(m.sdrHoldingToneEnabled),inputSDRHoldingToneWhite:m.sdrHoldingToneWhite,inputShadowDistanceOffset:m.shadowDistanceOffset,inputFaceOpacity:m.faceOpacity,inputBleedDistance0:m.bleedDistances[0],inputBleedDistance1:m.bleedDistances[1],inputClampPreserveHue:Number(m.clampPreserveHue),inputMaxHeadroom:m.maxHeadroom,...Object.fromEntries(m.blurDistances.map((v,i)=>["inputBlurDistance"+i,v])),...Object.fromEntries(m.blurOpacities.map((v,i)=>["inputBlurOpacity"+i,v]))};}
let discovery=0,held=0,topology=0,scalars=0,frameMatches=0,joins=0,repeatResources=0,details=[],fixture=[];
const byName=new Map();
for(const row of rows){
 const a=inspect(row.a),r=row.a["result.json"];
 if(a.noControl){assert.equal(r.kind,"none");continue;}
 const [w,h]=a.layer.bounds.map(canonical),style=r.kind.includes("clear")?"clear":"regular",scheme=r.dark?"dark":"light";
 const radius=r.kind==="toggle"?Math.min(w,h)/2:r.kind==="button"&&r.levelIndex===undefined?(h===28?14:6):["button","clear","prominent"].includes(r.kind)?[4,5,6,14,18][r.levelIndex]:r.radius;
 let p,rect;
 if(row.group==="held-a"){
  rect=a.layer.rootRect.map(canonical);p=plan({rect,radius,style,scheme});assert.deepEqual(p.textureSize,a.aux.size);held++;
  const b=inspect(row.b),rb=row.b["result.json"],base=row.baseline["result.json"];
  assert.deepEqual(row.a["after.json"],row.b["after.json"]);assert.deepEqual(row.a["after.json"],row.baseline["after.json"]);
  assert.deepEqual(r.hashes,rb.hashes);assert.deepEqual(r.hashes,base.hashes);assert.ok(!base.active&&!base.visible&&!base.key);frameMatches+=7;
  assert.deepEqual([a.aux.hash,a.aux.size,a.aux.scissor],[b.aux.hash,b.aux.size,b.aux.scissor]);
  assert.deepEqual(a.aux.draws.map(x=>[x.fragment,x.count]),b.aux.draws.map(x=>[x.fragment,x.count]));
  repeatResources++;joins+=b.joins.length;
  fixture.push([...rect,radius,style,scheme,...p.textureSize,p.route].join("\t"));
 }else{
  // Discovery used the declared centered geometry/offset; not an asserted
  // automatic SwiftUI position producer. The held-out rootRect is independent.
  rect=[160+r.offset[0]-w/2,96+r.offset[1]-h/2,w,h];
  const [x,y]=rect,expected=[64*Math.ceil((Math.ceil(x+w)-Math.floor(x)+20)/64),64*Math.ceil((Math.ceil(y+h)-Math.floor(y)+28)/64)];
  assert.deepEqual(expected,a.aux.size);discovery++;p=plan({rect:[0,0,w,h],radius,style,scheme});
 }
 const want=p.draws.map(x=>[x.program==="Iscd"?sc:rc,x.indexCount]);assert.deepEqual(a.aux.draws.map(x=>[x.fragment,x.count]),want);topology++;
 const s=a.layer.filters.find(f=>f.type==="glassBackground").scalars,fields=scalarFields(p.material);
 assert.equal(Object.keys(fields).length,39);
 for(const [k,v] of Object.entries(fields)){assert.equal(s[k],v,row.group+"/"+row.case+" "+k);scalars++;}
 joins+=a.joins.length;
 const d={group:row.group,case:row.case,rect,radius,style,scheme,route:p.route,texture:a.aux.size,hash:a.aux.hash,scissor:a.aux.scissor,frame:a.aux.frame,draws:a.aux.draws,joins:a.joins.length};
 details.push(d);byName.set(row.group+"/"+row.case,d);
}
assert.deepEqual([discovery,held,topology,scalars,repeatResources,frameMatches],[151,39,190,7410,39,273]);
const same=(a,b)=>assert.equal(byName.get(a).hash,byName.get(b).hash);
for(const k of ["21","23","24","25","27","28","29"])same("a/22-rect","a/"+k+"-rect");
assert.notEqual(byName.get("a/22-rect").hash,byName.get("a/26-rect").hash);
assert.deepEqual(byName.get("top-a/27-rect").texture,[64,64]);assert.deepEqual(byName.get("top-a/50-rect").texture,[128,64]);
assert.throws(()=>plan({rect:[.25,0,44,24],radius:12,style:"regular",scheme:"light"}),RangeError);
assert.throws(()=>plan({rect:[0,0,0,24],radius:0,style:"clear",scheme:"light"}),RangeError);
assert.throws(()=>bind({layout:"sdf264"},{layout:"sdf264"},{rect:[0,0,24,24],radius:12,style:"regular",scheme:"light"}),RangeError);
// Explicit constructed binding test: no actual sampled-control ABI byte claim.
const identity={white:1,black:0,saturation:1,premultipliedFill:[0,0,0,0]};
const context={layout:"base224",edr:1,sourceDimensions:[64,64],transformScale:1,selectedSurfaceScale:.25,shadowOffset:[0,0],face:identity,bleed:identity,shadow:identity,bleedDarken:true,clamp:1,gamma:1,resolvedAuxiliaryBlurWords:[0,0]};
const b=bind(unpackNativeBindingV1(new Uint8Array(224),"base224"),context,{rect:[0,0,24,24],radius:12,style:"regular",scheme:"light"});
assert.equal(b.bytes.length,224);const v=new DataView(b.bytes.buffer);assert.equal(v.getFloat32(16,true),Math.fround(-19.2));assert.equal(v.getFloat32(20,true),Math.fround(1/6));
const files=["web/sampled-control-assembly-v1.mjs","web/public-scalars.mjs","web/native-filter.mjs","native/compositor-lineage-v1/Trace.m","native/compositor-lineage-v1/Trace.h",...fs.readdirSync(dir).filter(x=>!["receipt.json","held.tsv"].includes(x)).map(x=>base+"/"+x)];
const receipt={cases:rows.length,discovery,held,topology,scalars,repeatResources,frameMatches,joins,details,sourceHashes:Object.fromEntries(files.map(p=>[p,hash(fs.readFileSync(path.join(root,p)))]))};
const receiptPath=path.join(dir,"receipt.json"),tsv=path.join(dir,"held.tsv"),text=fixture.join("\n")+"\n";
if(process.argv.includes("--record")){fs.writeFileSync(receiptPath,JSON.stringify(receipt,null,2)+"\n");fs.writeFileSync(tsv,text);}else{assert.deepEqual(receipt,JSON.parse(fs.readFileSync(receiptPath,"utf8")));assert.equal(fs.readFileSync(tsv,"utf8"),text);}
const {details:_,sourceHashes:__,...summary}=receipt;console.log(summary);
