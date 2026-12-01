import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {Glass,glassEffect,glassEffectUnion,GlassEffectContainer,GlassEffectContainerView,nativeContainerFilterScalars,ContinuousScene,sampleContainer} from "../web/index.mjs";
const dir=new URL("../evidence/qualification/native-container/",import.meta.url),manifest=JSON.parse(readFileSync(new URL("manifest.json",dir)));
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
function plan(kind,scheme,m,spacing,p,q){
 const c=new GlassEffectContainer({spacing});
 const add=(id,rect,style,shape="capsule",r=0,key=null)=>{
  let s=glassEffect({id,rect,glass:new Glass({style,scheme}),shape,radii:Array(4).fill(r)});
  if(key!==null)s=glassEffectUnion(s,key,"test");c.add(s);
 };
 if(kind==="size")add("a",[0,0,220,p],m%2?"clear":"regular");
 else if(kind==="pair"){add("a",[70,70,p,p],"regular");add("b",[74+p,70,q,q],"regular");}
 else {
  const v=kind==="variant",u=v?[1,2,3,9,10].includes(m):m===1;
  add("a",[70,70,40,40],"regular",v&&[1,2].includes(m)?"rounded-rectangle":v&&m===3?"circle":"capsule",7,u||v&&m===8?"u":v&&m===7?"a":null);
  add("b",[110+p,70+q,v?60:40,v?24:40],(v?[4,9].includes(m):m===2)?"clear":"regular",v&&[1,2].includes(m)?"rounded-rectangle":"capsule",m===2?13:7,u?"u":v&&m===7?"b":null);
 }
 return c.batches().sort((a,b)=>a[0].glass.style.localeCompare(b[0].glass.style));
}
test("native container graphs and scalar fields replay across both appearances",()=>{
 let rows=0,total=0;const compact=[];
 const names=["blurRadius","innerAmount","innerHeight","outerAmount","outerHeight","bleedAmount","bleedHeight","bleedBlurRadius","bleedOpacity","shadowAmount","shadowHeight","shadowRadius","shadowBlurRadius","shadowOpacity","shadowVibrancyContribution","sdrShadowOpacity","blurDistance0","blurDistance4"];
 for(const f of manifest.captures){
  const raw=gunzipSync(readFileSync(new URL(f.file,dir)));assert.equal(createHash("sha256").update(raw).digest("hex"),f.sha256);
  for(const line of raw.toString().trim().split("\n")){
   const r=JSON.parse(line),m=r.mode,k=f.kind;total++;assert.ok(r.active&&r.key);
   if(k==="variant"&&[5,6].includes(m)||k==="base"&&m===3)continue;
   rows++;const spacing=r.spacing??(m<2?0:8),p=r.gap??r.dimension,q=r.dy??0;
   const batch=plan(k,r.scheme,m,spacing,p,q),native=r.graph.filter(x=>x.class==="CABackdropLayer").map(x=>{
    const inputs=x.filters.find(a=>"inputInnerRefractionAmount" in (a.inputs??{}))?.inputs;if(!inputs)return null;
    const els=r.graph.filter(a=>a.class==="CASDFElementLayer"&&a.path.startsWith(x.path+"/"));
    const coords=els.map(a=>[...a.model.position,...a.model.bounds.slice(2),a.model.radius]);
    for(const e of els)if(e.extra){assert.equal(e.extra.mode,"bounds");assert.equal(e.extra.operation,"union");assert.deepEqual(e.extra.anchorPoint,[0,0]);}
    for(const a of r.graph.filter(a=>a.class==="CASDFLayer"&&a.path.startsWith(x.path+"/")&&a.extra?.effect==="CASDFOutputEffect")){assert.equal(a.extra.smoothness,spacing);assert.equal(a.extra.mergeElements,false);}
    return {style:inputs.inputShadowRadius?"regular":"clear",coords,inputs};
   }).filter(Boolean).sort((a,b)=>a.style.localeCompare(b.style));
   assert.equal(batch.length,native.length);
   for(let i=0;i<batch.length;i++){
    const g=batch[i],n=native[i];assert.equal(g[0].glass.style,n.style);assert.equal(g.length,n.coords.length);
    g.forEach((s,j)=>[...s.rect,s.geometry.radius].forEach((v,a)=>close(v,n.coords[j][a])));
    const dims=g.map(s=>Math.min(...s.rect.slice(2))),nd=n.coords.map(s=>Math.min(...s.slice(2,4))),lo=Math.min(...dims),hi=Math.max(...dims),f=nativeContainerFilterScalars(n.style,lo,hi,r.scheme);
    names.forEach((name,j)=>close(f[name],n.inputs["input"+manifest.scalarKeys[j]]));
    compact.push([k,r.scheme,m,spacing,p,q,batch.length,n.style,n.coords.length,...n.coords.flat(),Math.min(...nd),Math.max(...nd),...manifest.scalarKeys.map(k=>n.inputs["input"+k])]);
   }
  }
 }
 assert.equal(total,manifest.rawRows);assert.equal(rows,manifest.qualifiedRows);
 const fixture=readFileSync(new URL("cases.tsv",dir),"utf8").trim().split("\n").map(l=>l.split(" "));
 assert.equal(compact.length,fixture.length);compact.forEach((r,i)=>r.forEach((x,j)=>typeof x==="number"?close(x,+fixture[i][j]):assert.equal(x,fixture[i][j])));
});
test("explicit union covers the gap without proximity, while independent keys do not",()=>{
 assert.equal(new GlassEffectContainer().spacing,8);assert.equal(new GlassEffectContainerView().spacing,0);
 const a=glassEffect({id:"a",rect:[0,0,40,40],glass:Glass.clear,shape:"capsule"}),b=glassEffect({...a,id:"b",rect:[100,0,40,40]});
 const scene=new ContinuousScene(1,1,[.2,.3,.4,1]);
 const joined=new GlassEffectContainer({spacing:0}).add(glassEffectUnion(a,"u")).add(glassEffectUnion(b,"u"));
 const split=new GlassEffectContainer({spacing:0}).add(a).add(b);
 assert.equal(joined.batches()[0].length,1);assert.equal(split.batches()[0].length,2);
 assert.equal(sampleContainer(joined,scene,70,20)[3],1);assert.equal(sampleContainer(split,scene,70,20)[3],0);
});
