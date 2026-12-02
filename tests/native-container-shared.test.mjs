import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {Glass,glassEffect,glassEffectUnion,GlassEffectContainer,nativeContainerFilterScalars,AirMipSource,renderAirFrame,renderAirUnionFrame,resolveContainerBatchFilter,renderResolvedContainerBatchFrame,sampleContainer,ContinuousScene} from "../web/index.mjs";
import {template,filterInputs} from "../scripts/resolved-filter-fixtures.mjs";
const dir=new URL("../evidence/qualification/native-container-shared/",import.meta.url),m=JSON.parse(readFileSync(new URL("manifest.json",dir)));
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
function glass(mode,i,scheme){
 const red=[1,0,0,1],blue=[0,0,1,1],reg=Glass.regular.appearance(scheme),clear=Glass.clear.appearance(scheme);
 return mode===0?i===1?clear:reg:mode===1?i===1?reg.tint(red):reg:mode===2?reg.tint(i===1?red:blue):mode===3?reg.tint(red):mode===4?i===1?reg.interactive():reg:mode===5?reg.interactive():mode===6?i===1?clear.tint(red):clear:mode===7?i===1?Glass.identity:reg:mode===8?i===1?reg.tint([1,0,0,0]):reg:mode===9?i===1?reg:clear:reg;
}
function plan(mode,u,spacing,gap,scheme){
 const c=new GlassEffectContainer({spacing});for(let i=0;i<3;i++){let s=glassEffect({id:String(i),rect:[[70,110+gap,160+2*gap][i],70,40+i*10,40-i*8],glass:glass(mode,i,scheme),shape:"capsule"});if(u)s=glassEffectUnion(s,u===1?"u":i%2,"test");c.add(s);}return c;
}
const names=["blurRadius","innerAmount","innerHeight","outerAmount","outerHeight","bleedAmount","bleedHeight","bleedBlurRadius","bleedOpacity","shadowAmount","shadowHeight","shadowRadius","shadowBlurRadius","shadowOpacity","shadowVibrancyContribution","sdrShadowOpacity","blurDistance0","blurDistance4"];
test("shared backdrop topology includes tint and interaction, first member wins explicit union",()=>{
 let obs=0,nb=0,els=0,gr=0,empty=0;const compact=[];
 for(const cap of m.captures){const raw=gunzipSync(readFileSync(new URL(cap.file,dir)));assert.equal(createHash("sha256").update(raw).digest("hex"),cap.sha256);
 for(const line of raw.toString().trim().split("\n")){const r=JSON.parse(line);obs++;assert.ok(r.active&&r.key);
  const c=plan(r.mode,r.dy,r.spacing,r.gap,r.scheme),groups=c.backdropBatches(),native=[];
  for(const x of r.graph.filter(a=>a.class==="CABackdropLayer")){
   const f=x.filters.find(a=>"inputInnerRefractionAmount" in (a.inputs??{}))?.inputs,e=r.graph.filter(a=>a.class==="CASDFElementLayer"&&a.path.startsWith(x.path+"/"));
   if(!f||!e.length){empty++;continue;}const pref=x.path.slice(0,x.path.lastIndexOf("/"))+"/";
   native.push({style:f.inputShadowRadius?"regular":"clear",coords:e.map(a=>[...a.model.position,...a.model.bounds.slice(2),a.model.radius]),grad:r.graph.filter(a=>a.class==="CASDFLayer"&&a.extra?.effect==="CASDFGradientEffect"&&a.path.startsWith(pref)).length,f});
  }
  assert.equal(groups.length,native.length);
  for(let j=0;j<groups.length;j++){
   const group=groups[j],n=native[j];nb++;els+=group.length;assert.equal(group[0].glass.style,n.style);assert.equal(group.length,n.coords.length);
   group.forEach((s,i)=>[...s.rect,s.geometry.radius].forEach((v,k)=>close(v,n.coords[i][k])));
   const tints=new Set(group.filter(s=>s.glass.hasTint).map(s=>JSON.stringify(s.glass.rgba)));assert.equal(tints.size,n.grad);gr+=n.grad;
   const dims=group.map(s=>Math.min(...s.rect.slice(2))),p=nativeContainerFilterScalars(n.style,Math.min(...dims),Math.max(...dims),r.scheme);names.forEach((k,i)=>close(p[k],n.f["input"+m.scalarKeys[i]]));
   compact.push([r.scheme,r.mode,r.dy,r.spacing,r.gap,groups.length,n.style,n.coords.length,n.grad,...n.coords.flat(),...m.scalarKeys.map(k=>n.f["input"+k])]);
  }
 }}
 assert.deepEqual([obs,nb,els,gr,empty],[m.observations,m.nonemptyBatches,m.elements,m.gradientLayers,m.emptyIdentityPlaceholders]);
 const fixture=readFileSync(new URL("cases.tsv",dir),"utf8").trim().split("\n").map(l=>l.split(" "));assert.equal(fixture.length,compact.length);compact.forEach((r,i)=>r.forEach((x,j)=>typeof x==="number"?close(x,+fixture[i][j]):assert.equal(x,fixture[i][j])));
});
test("mixed explicit union participates in actual presentation, without misclaiming mixed tint compositor",()=>{
 const c=plan(1,1,0,24,"dark"),g=c.batches();assert.equal(g.length,1);assert.equal(g[0].length,1);assert.equal(g[0][0].glass.hasTint,false);
 assert.equal(sampleContainer(c,new ContinuousScene(1,1,[.2,.3,.4,1]),122,90)[3],1);
});
test("resolved AIR union binds measured geometry operands and preserves single surface route",async()=>{
 const c=new GlassEffectContainer({spacing:16}).add(glassEffect({rect:[0,0,24,24],shape:"capsule"})).add(glassEffect({rect:[31,0,80,80],shape:"capsule"})),g=c.backdropBatches()[0],q=filterInputs(0),t=template(),before=t.slice();
 const b=resolveContainerBatchFilter(g,t,q);assert.deepEqual(t,before);assert.deepEqual(Buffer.from(b.bytes),readFileSync(new URL("portable-binding.bin",dir)));
 close(b.uniforms.innerAmount,-19.2);close(b.uniforms.innerHeight,6);close(b.uniforms.outerAmount,16);close(b.uniforms.outerHeight,10);close(b.bleed.amount,28);assert.ok(Math.abs(b.bleed.height-28)<2e-6);close(b.uniforms.shadowAmount,50);close(b.uniforms.shadowHeight,32);assert.deepEqual(b.uniforms.blurDistances,[-12,-1,0,0]);assert.ok(b.uniforms.outerOpacity>0);assert.ok(b.bleed.opacity>0);
 const source=AirMipSource.fromHalfWords([{width:64,height:64,words:Array.from({length:4096},()=>[0x3400,0x3800,0x3a00,0x3c00]).flat()}]);
 const view={width:16,height:8,origin:[17,7],samples:2},opt={sourceRect:[-8,-8,128,128],backend:"cpu"};
 const frame=await renderResolvedContainerBatchFrame(g,c.spacing,source,t,q,view,opt);
 const explicit=await renderAirUnionFrame(g,c.spacing,source,b.uniforms,view,{...opt,bleed:b.bleed,shadowOffset:b.uniforms.shadowOffset});
 assert.deepEqual(frame.rgba,explicit.rgba);assert.deepEqual(Buffer.from(frame.rgba.buffer),readFileSync(new URL("../native-container-union/portable-frame.bin",dir)));assert.ok(frame.rgba.some(v=>v>0));
 const a=await renderAirFrame(g[0],source,b.uniforms,view,{...opt,bleed:b.bleed}),single=await renderAirUnionFrame([g[0]],16,source,b.uniforms,view,{...opt,bleed:b.bleed});assert.deepEqual(a.rgba,single.rgba);
 await assert.rejects(renderResolvedContainerBatchFrame(g,16,source,t,{...q,sourceDimensions:[128,64]},view,opt),/dimensions mismatch/);
});
