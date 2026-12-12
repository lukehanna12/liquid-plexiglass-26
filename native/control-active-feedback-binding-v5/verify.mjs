import assert from "node:assert/strict";
import {readFileSync,writeFileSync,readdirSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {windowAppearanceBytes} from "../../web/native-filter.mjs";
import {decodeSRGB} from "../../web/output-color.mjs";
import {binary16Bits,decodeBinary16} from "../../web/binary16.mjs";
import {discriminate} from "./discriminators.mjs";
import {observedBlurWord} from "../../web/public-scalars.mjs";
import {nativeControlOptics} from "../../web/native-controls.mjs";
const root=new URL("../../",import.meta.url),e="evidence/qualification/control-active-feedback-binding-v5/";
const read=p=>readFileSync(new URL(p,root)),json=p=>JSON.parse(read(p)),gz=p=>JSON.parse(gunzipSync(read(p)));
const f=Math.fround,offsets=[[80,24],[104,24],[128,24],[156,4],[184,4],[200,2]];
function graph(g){const a=g.flatMap(x=>x.filters).filter(x=>x.type==="glassBackground");assert.equal(a.length,1);return a[0];}
function project(g,b,layout,linear=true){
 const a=g.scalars;
 function matrix(k,shadow=false){
  const color=g.colors["input"+k+"ColorMatrixFillColor"];
  if(color)assert.equal(color.space,"kCGColorSpaceExtendedSRGB");
  const [r,gc,c,alpha]=color?.components??[0,0,0,0],t=shadow?f(alpha+a.inputSDRShadowOpacity):alpha;
  return {white:a["input"+k+"ColorMatrixWhite"],black:a["input"+k+"ColorMatrixBlack"],saturation:a["input"+k+"ColorMatrixSaturation"],premultipliedFill:[...[r,gc,c].map(x=>f((linear?decodeSRGB(x):x)*alpha)),f(t)]};
 }
 const appearance={face:matrix("Face"),bleed:matrix("Bleed"),shadow:matrix("Shadow",true),clamp:a.inputClamp,bleedDarken:!!a.inputBleedDarkenBlend};
 return {appearance,bytes:windowAppearanceBytes(b,layout,appearance,1)};
}
const checks=(a,b,shift)=>offsets.map(([i,n])=>a.subarray(shift+i,shift+i+n).equals(Buffer.from(b.subarray(shift+i,shift+i+n))));
// Direct scalar graph-to-binding joins. Preserve the native infinite dead
// inverse-height/radius lanes. Bleed height in this corpus uses the reciprocal
// of the graph's double operand, unlike the other observed reciprocal lanes.
function scalarChecks(g,b,shift){
 const d=new DataView(b.buffer,b.byteOffset+shift,b.byteLength-shift),s=g.scalars;
 const floats=[[16,"InnerRefractionAmount"],[20,"InnerRefractionHeight"],[24,"OuterRefractionAmount"],[28,"OuterRefractionHeight"],[32,"RefractionDistance0"],[36,"RefractionDistance1"],[48,"BleedAmount"],[52,"BleedHeight"],[56,"ShadowAmount"],[60,"ShadowHeight"],[76,"ShadowRadius"],[152,"ShadowVibrancyContribution"]];
 const halves=[[168,"BlurDistance0"],[170,"BlurDistance1"],[172,"BlurDistance2"],[174,"BlurDistance3"],[176,"BleedDistance0"],[178,"BleedDistance1"],[180,"BleedOpacity"],[182,"FaceOpacity"],[188,"ShadowDistanceOffset"],[190,"ShadowOpacity"],[192,"RefractionOpacity"],[194,"SDRHoldingToneEnabled"],[196,"SDRGradientDistance0"],[198,"SDRGradientDistance1"],[202,"ClampPreserveHue"],[204,"SDRHoldingToneWhite"]];
 const inv=new Set([20,28,52,60,76]);
 for(const [o,k] of floats){const v=s["input"+k];assert.equal(d.getFloat32(o,true),f(inv.has(o)?1/(o===52?v:f(v)):v),k);}
 for(const [o,k] of halves)assert.equal(d.getUint16(o,true),binary16Bits(f(s["input"+k])),k);
 for(let i=0;i<4;i++){const v=i===0?s.inputBlurOpacity0:s["inputBlurOpacity"+(i-1)]-s["inputBlurOpacity"+i];assert.equal(d.getUint16(160+2*i,true),binary16Bits(f(v)));}
 return floats.length+halves.length+4;
}
const corpus=gz(e+"binding-corpus.json.gz"),routes=["regular","clear","prominent","glass-toggle","glass-segment"];
const expected=routes.flatMap(k=>["light","dark"].flatMap(s=>["active","hidden"].flatMap(v=>["trace","baseline"].map(t=>[k,s,v,t].join("-"))))).sort();
assert.deepEqual(Object.keys(corpus).sort(),expected);
let paired=0,matching=0,hiddenMatching=0,draws=0,sdf=0,sampled=0,encodedMiss=0,changes=0,faceChecks=0,scalarJoins=0,sourceJoins=0;const sourceScales={};
const cases=[],faceFixtures=new Map();
for(const key of expected.filter(k=>k.endsWith("-trace"))){
 const r=corpus[key],base=corpus[key.replace(/-trace$/,"-baseline")],a=r.result,b=base.result,c=r.checkpoints,active=key.includes("-active-");
 assert.equal(a.active,active);assert.equal(b.active,active);assert.equal(a.key,active);assert.equal(b.key,active);assert.equal(a.hashes.length,40);assert.equal(b.hashes.length,40);assert.equal(c.length,40);assert.equal(base.checkpoints.length,40);
 assert.ok(a.states.every(s=>s[0]===active&&s[1]===active&&s[2]===active));
 assert.ok(b.states.every(s=>s[0]===active&&s[1]===active&&s[2]===active));
 const matches=a.hashes.filter((v,i)=>v===b.hashes[i]).length;paired+=40;matching+=matches;if(!active)hiddenMatching+=matches;
 let fr=-1,n=0,rawMiss=0,prev=null,changed=0;const enc=new Map(),resources=new Map(),writers=new Map();
 for(const cp of c){const g=JSON.stringify(graph(cp.model));if(prev!==null&&g!==prev)changed++;prev=g;}
 changes+=changed;
 for(const [i,x] of r.events.entries()){
  assert.equal(x.seq,i);
  if(x.event==="frame"){fr=x.index;continue;}
  if(x.event==="compute"||x.event==="render"||x.event==="blit")resources.set(x.enc,{textures:new Map(),label:""});
  const re=resources.get(x.enc);
  if(re&&x.event==="pipeline")re.label=x.label;
  if(re&&x.event==="texture")re.textures.set(x.stage+"/"+x.index,x.texture);
  if(re&&x.event==="dispatch"&&re.label.includes("variable_blur_")){
   const t=re.textures.get("compute/1");if(t&&t.id)writers.set(t.id,x.seq);
  }
  if(x.event==="binding-unavailable")throw Error(key+" unavailable binding");
  if(x.event==="pipeline"){const old=enc.get(x.enc);enc.set(x.enc,{fragment:x.program?.fragment,slots:old?.slots??new Map()});}
  if(!enc.has(x.enc)&&x.stage==="fragment"&&x.event==="buffer")enc.set(x.enc,{fragment:null,slots:new Map()});
  const state=enc.get(x.enc);
  if(!state)continue;
  if(x.stage==="fragment"&&x.event==="buffer")state.slots.set(x.index,{id:x.buffer,offset:x.offset,length:x.length});
  if(x.stage==="fragment"&&x.event==="offset"){const v=state.slots.get(x.index);if(v)v.offset=x.offset;}
  if(x.event!=="glass-binding")continue;
  assert.equal(state.fragment,x.fragment);assert.equal(r.events[i+1].enc,x.enc);assert.ok(["draw","indexed"].includes(r.events[i+1].event));assert.ok(fr>=0&&fr<40);
  const bytes=Buffer.from(x.base64,"base64"),shift=x.fragment.includes("_sdf_")?48:0,layout=shift?"sdf264":"base224";
  assert.equal(bytes.length,shift?264:224);assert.equal(x.length,bytes.length);assert.equal(Buffer.from(x.edrBase64,"base64").toString("hex"),"003c");
  for(const [slot,id,offset,length] of [[1,x.buffer,x.offset,x.length],[6,x.edrBuffer,x.edrOffset,2]]){const v=state.slots.get(slot);assert.ok(v,key+"/"+fr+"/"+i+"/"+slot);assert.equal(v.id,id);assert.equal(v.offset,offset);assert.ok(offset+length<=v.length);}
  for(const k of ["model","presentation","afterModel"]){const z=project(graph(c[fr][k]),bytes,layout);assert.ok(checks(bytes,z.bytes,shift).every(Boolean),key+"/"+fr+"/"+k);}
  scalarJoins+=scalarChecks(graph(c[fr].model),bytes,shift);
  const tex=re.textures.get("fragment/3");
  assert.ok(tex&&writers.has(tex.id)&&writers.get(tex.id)<i,key+" source writer");
  assert.deepEqual([tex.width,tex.height,tex.levels],[64,64,2]);
  const d=new DataView(bytes.buffer,bytes.byteOffset+shift,bytes.byteLength-shift);
  const scale=d.getFloat32(0,true)*tex.width;
  assert.equal(scale,-d.getFloat32(12,true)*tex.height);assert.ok([.25,.5].includes(scale));
  assert.equal(d.getFloat32(40,true),observedBlurWord(graph(c[fr].model).scalars.inputBlurRadius,1,scale));
  sourceJoins++;sourceScales[scale]=(sourceScales[scale]??0)+1;
  const old=project(graph(c[fr].model),bytes,layout,false);
  if(!checks(bytes,old.bytes,shift).every(Boolean)){rawMiss++;encodedMiss++;}
  const {face}=project(graph(c[fr].model),bytes,layout).appearance;
  const scheme=key.includes("-dark-")?"dark":"light",profile=key.startsWith("glass-")?"control-wrapper":a.kind;
  const resolved=nativeControlOptics(profile,scheme,{sourceRect:[0,0,240,112],size:[74.5,24],face:{white:face.white,black:face.black,saturation:face.saturation,fill:face.premultipliedFill}});
  const words=resolved.uniforms.faceRows.map(binary16Bits);
  const actual=Array.from({length:12},(_,j)=>bytes.readUInt16LE(shift+80+j*2));
  assert.deepEqual(words,actual,key+"/"+fr+" portable face");faceChecks++;
  faceFixtures.set(JSON.stringify(face),[face.white,face.black,face.saturation,...face.premultipliedFill,...actual].join("\t"));
  n++;draws++;if(shift)sdf++;else sampled++;
 }
 cases.push({key,draws:n,matches,encodedMiss:rawMiss,graphChanges:changed});
}
assert.deepEqual([paired,matching,hiddenMatching,draws,sdf,sampled,encodedMiss,changes,faceChecks],[800,568,400,1182,603,579,60,102,1182]);
const faces=[...faceFixtures.values()].sort().join("\n")+"\n";
if(process.argv.includes("--record"))writeFileSync(new URL(e+"resolved-faces.tsv",root),faces);
else assert.equal(read(e+"resolved-faces.tsv").toString(),faces);
for(const scheme of ["light","dark"]){
 const dark=scheme==="dark",a=f(dark?.4620535969734192:.46875),rgb=dark?0:a,alpha=dark?f(.08):f(f(.2645454704761505)+f(.08));
 const matrix=(white,black,saturation,premultipliedFill)=>({white:f(white),black:f(black),saturation:f(saturation),premultipliedFill});
 const face=matrix(dark?.9:1.0125,dark?.44375:.4125,1,[rgb,rgb,rgb,a]),shadow=matrix(dark?.5:1,0,dark?1:1.8,[0,0,0,alpha]);
 const v=Buffer.from(windowAppearanceBytes(new Uint8Array(224),"base224",{face,shadow,bleed:matrix(1,0,1,[0,0,0,0]),bleedDarken:!dark,clamp:1},1));
 const b=nativeControlOptics("control-wrapper",scheme,{sourceRect:[0,0,240,112]});
 for(const [off,rows] of [[80,b.uniforms.faceRows],[128,b.uniforms.shadowRows]])assert.deepEqual(rows.map(binary16Bits),Array.from({length:12},(_,j)=>v.readUInt16LE(off+j*2)));
 assert.equal(b.uniforms.shadowBaseAlpha,alpha);
}
const discriminators=discriminate(gz(e+"uniform-discriminators.json.gz"),gz(e+"persistent-discriminators.json.gz"),json(e+"screen-color-operands.json"),gz(e+"slider-ties.json.gz"),gz(e+"slider-near-ties.json.gz"),gz(e+"neutral-discriminators.json.gz"));
assert.equal(scalarJoins,1182*32);
assert.equal(sourceJoins,1182);assert.deepEqual(sourceScales,{"0.25":1064,"0.5":118});
const mountedKeys=["components","comparison","zooms","analyticZoom","nativeGeometryWitnesses","nativePlacementWitnesses","nativeKeyWitnesses","nativeButtonActionWitnesses","pixels","sameScene","disposal"];
const priorBrowser=json(e+"ui-software.json"),browserChecks=[];
for(const file of ["ui-metal.json","ui-v5-session.json","ui-v5-metal.json","ui-v5-cpu.json"]){
 const r=json(e+file);
 assert.equal(r.browser,"passed");assert.equal(r.components.length,63);
 assert.deepEqual(r.comparison,{frames:137,channels:1139636});
 for(const k of mountedKeys)assert.deepEqual(r[k],priorBrowser[k],file+"/"+k);
 browserChecks.push({file,backend:r.backend,adapter:r.adapter,comparison:r.comparison});
}
const summary={browserChecks,discriminators,scalarJoins,sourceJoins,sourceScales,runs:40,pairedFrames:paired,matchingFrames:matching,hiddenMatchingFrames:hiddenMatching,actualDraws:draws,analyticDraws:sdf,sampledDraws:sampled,appearanceGroupsPerDraw:offsets.length,exactAppearanceGroups:draws*offsets.length,exactAppearanceBytes:draws*offsets.reduce((s,x)=>s+x[1],0),modelPresentationAfterMatches:draws*3,encodedPremultiplicationMisses:encodedMiss,modelChanges:changes,portableFaceChecks:faceChecks,uniqueFaceFixtures:faceFixtures.size,cases};
const files=[...readdirSync(new URL(e,root)).filter(p=>p!=="receipt.json").map(p=>e+p),"native/control-active-feedback-binding-v5/verify.mjs","native/control-active-feedback-binding-v5/discriminators.mjs","tests/control_active_feedback_binding_v5.rs","web/backdrop-feedback.mjs","web/api-core.mjs","web/public-scalars.mjs","web/binary16.mjs","web/native-filter.mjs","web/native-affine.mjs","web/output-color.mjs","benchmarks/baselines/control-active-feedback-binding-successor/web-native-controls.mjs.reviewed","benchmarks/baselines/control-active-feedback-binding-successor/rust-native_controls.rs.reviewed"].sort();
const receipt={...summary,sourceHashes:Object.fromEntries(files.map(p=>[p,createHash("sha256").update(read(p==="web/api-core.mjs"?"benchmarks/baselines/control-interactive-execution-successor/web-api-core.mjs.prior":p)).digest("hex")]))};
if(process.argv.includes("--record"))writeFileSync(new URL(e+"receipt.json",root),JSON.stringify(receipt,null,2)+"\n");else assert.deepEqual(json(e+"receipt.json"),receipt);
console.log(JSON.stringify(summary));
