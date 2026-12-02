import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {Glass,glassEffect,glassEffectUnion,GlassEffectContainer,nativeContainerAppearancePlan,nativeContainerTintMatrix,nativeContainerTintWeight,nativeContainerTintCurve,AirMipSource,renderResolvedContainerBatchFrame} from "../web/index.mjs";
import {template,filterInputs} from "../scripts/resolved-filter-fixtures.mjs";
const dir=new URL("../evidence/qualification/native-container-appearance/",import.meta.url);
const manifest=JSON.parse(readFileSync(new URL("manifest.json",dir)));
function plan(mode,u,spacing,gap,scheme){
 const reg=Glass.regular.appearance(scheme),clear=Glass.clear.appearance(scheme);
 const c=new GlassEffectContainer({spacing});
 for(let i=0;i<3;i++){
  const red=[1,0,0,1],blue=[0,0,1,1];
  const glass=mode===0?i===1?clear:reg:mode===1?i===1?reg.tint(red):reg:mode===2?reg.tint(i===1?red:blue):mode===3?reg.tint(red):mode===6?i===1?clear.tint(red):clear:mode===8?i===1?reg.tint([1,0,0,0]):reg:reg;
  let s=glassEffect({id:String(i),rect:[[70,110+gap,160+2*gap][i],70,40+i*10,40-i*8],glass,shape:"capsule"});
  if(u)s=glassEffectUnion(s,u===1?"u":i%2,"test");c.add(s);
 }return c.backdropBatches();
}
const hex=a=>Buffer.from(Float32Array.from(a).buffer).toString("hex");
test("native gradient visibility, clipping and captured interpolation parameters replay",()=>{
 let obs=0,layers=0,hidden=0,highlights=0,clips=0,words=0;const masks=[],alphas=[];
 for(const cap of manifest.captures){
  const raw=gunzipSync(readFileSync(new URL(cap.file,dir)));assert.equal(createHash("sha256").update(raw).digest("hex"),cap.sha256);
  const rows=raw.toString().trim().split("\n");assert.equal(rows.length,cap.rows);obs+=rows.length;
  if(!["masks","alpha"].includes(cap.kind))continue;
  for(const line of rows){const r=JSON.parse(line);assert.ok(r.active&&r.key);
   for(const x of r.graph){
    const e=x.extra?.effect,o=x.extra?.operands;
    if(e==="CASDFKeyFillHighlightEffect"&&o.keyColor.components[3]===1){
     const p=nativeContainerAppearancePlan(plan(0,0,0,0,r.scheme)[0]).highlight;
     for(const k of Object.keys(p))assert.equal(o[k],p[k],k);highlights++;
    }
    if(e==="CASDFFillEffect"&&x.extra.compositingFilter==="destIn")clips++;
    if(e!=="CASDFGradientEffect")continue;
    assert.deepEqual(o.distances,[-1,0,10]);assert.deepEqual(o.colors.map(c=>c.components[3]),[1,1,0]);
    assert.equal(o.premultiplied,true);
    assert.deepEqual(o.interpolations[1].slice(1,3).flat(),nativeContainerTintCurve);
    const el=r.graph.filter(a=>a.class==="CASDFElementLayer"&&a.path.startsWith(x.path+"/"));
    const mask=el.map(a=>a.model.hidden?"0":"1").join("");
    if(cap.kind==="masks"){
     const gs=plan(r.mode,r.dy,r.spacing,r.gap,r.scheme);
     const style=r.mode===6?"clear":"regular",group=gs.find(g=>g[0].glass.style===style),p=nativeContainerAppearancePlan(group);
     const siblings=r.graph.filter(a=>a.extra?.effect==="CASDFGradientEffect"),idx=siblings.indexOf(x);
     assert.equal(p.clip,"destIn");assert.equal(p.tints.length,siblings.length);
     assert.deepEqual(p.tints.map(t=>t.visible.map(v=>v?"1":"0").join("")).sort(),siblings.map(s=>r.graph.filter(a=>a.class==="CASDFElementLayer"&&a.path.startsWith(s.path+"/")).map(a=>a.model.hidden?"0":"1").join("")).sort());
     masks.push([r.scheme,r.mode,r.dy,r.spacing,r.gap,style,mask].join(" "));layers++;hidden+=mask.split("0").length-1;
    }else if(!(r.mode===0&&r.dy===0)){
     const alpha=[0,.125,.25,.5,.75,1][r.mode%6],rgba=r.mode<6?[1,0,0,alpha]:[0,0,1,alpha];
     const h=x.filters[0].inputs.inputColorMatrix;assert.equal(hex(nativeContainerTintMatrix(r.scheme,rgba)),h);words+=20;
     alphas.push([r.scheme,r.mode,r.dy,h].join(" "));
    }
   }
  }
 }
 assert.deepEqual([obs,layers,hidden,highlights,clips,words],[manifest.observations,manifest.maskLayers,manifest.hiddenElements,manifest.highlightObservations,manifest.clipObservations,manifest.matrixWords]);
 assert.equal(masks.join("\n")+"\n",readFileSync(new URL("masks.tsv",dir),"utf8"));assert.equal(alphas.join("\n")+"\n",readFileSync(new URL("alpha.tsv",dir),"utf8"));
 assert.equal(nativeContainerTintMatrix("dark",[0,1,0,1]),null);
});
test("continuous native tint falloff follows measured parametric cubic",()=>{
 const [a,b,c,d]=nativeContainerTintCurve;
 const cubic=(t,x,y)=>3*(1-t)**2*t*x+3*(1-t)*t*t*y+t**3;
 for(let i=0;i<=1024;i++){const t=i/1024;assert.ok(Math.abs(nativeContainerTintWeight(10*cubic(t,a,c))-(1-cubic(t,b,d)))<2e-13);}
 assert.equal(nativeContainerTintWeight(-100),1);assert.equal(nativeContainerTintWeight(10),0);assert.equal(nativeContainerTintWeight(100),0);
});
test("resolved shared backdrop uses measured tint masks with continuous projected color",async()=>{
 const c=new GlassEffectContainer({spacing:16}).add(glassEffect({rect:[0,0,24,24],shape:"capsule"})).add(glassEffect({rect:[24,0,80,80],shape:"capsule",glass:Glass.regular.tint([1,0,0,.5])})),g=c.backdropBatches()[0];
 const source=AirMipSource.fromHalfWords([{width:64,height:64,words:Array.from({length:4096},()=>[0x3400,0x3800,0x3a00,0x3c00]).flat()}]),q=filterInputs(0),t=template(),view={width:24,height:8,origin:[10,8],samples:2},opt={sourceRect:[-8,-8,128,128],backend:"cpu"};
 const base=await renderResolvedContainerBatchFrame(g,16,source,t,q,view,opt);
 const tinted=await renderResolvedContainerBatchFrame(g,16,source,t,q,view,{...opt,tintProjection:true});
 assert.notDeepEqual(base.rgba,tinted.rgba);assert.deepEqual(Buffer.from(tinted.rgba.buffer),readFileSync(new URL("../native-container-union/portable-tint-frame.bin",dir)));
 for(let i=3;i<base.rgba.length;i+=4)assert.equal(base.rgba[i],tinted.rgba[i]);
 assert.deepEqual(tinted.rgba.slice(0,4),base.rgba.slice(0,4));
 const unknown=[g[0],glassEffect({...g[1],glass:Glass.regular.tint([0,1,0,1])})];
 await assert.rejects(renderResolvedContainerBatchFrame(unknown,16,source,t,q,view,{...opt,tintProjection:true}),/Unqualified/);
});
