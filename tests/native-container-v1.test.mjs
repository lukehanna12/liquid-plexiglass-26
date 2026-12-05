import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {Glass,glassEffect,glassEffectUnion,GlassEffectContainer,nativeResolvedContainerGroup,nativeResolvedContainerOwnership,nativeInactiveContainerFilterScalars} from "../web/index.mjs";
const dir=new URL("../evidence/qualification/native-container-v1/",import.meta.url);
const receipt=JSON.parse(readFileSync(new URL("receipt.json",dir)));
const rows=file=>readFileSync(new URL(file,dir),"utf8").trim().split("\n");
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6, a+" != "+b);
const vec=(a,b)=>{assert.equal(a.length,b.length);a.forEach((v,i)=>close(v,b[i]));};
const cursor=line=>{const t=line.split(" ");let i=0;return {s:()=>t[i++],n:()=>Number(t[i++]),v:n=>Array.from({length:n},()=>Number(t[i++])),done:()=>assert.equal(i,t.length)};};
const style=i=>["regular","clear","identity"][i],tint=i=>[null,[1,0,0,1],[0,0,1,1],[1,0,0,0]][i];
const fields=["blurRadius","innerAmount","innerHeight","outerAmount","outerHeight","bleedAmount","bleedHeight","bleedBlurRadius","bleedOpacity","shadowAmount","shadowHeight","shadowRadius","shadowBlurRadius","shadowOpacity","shadowVibrancyContribution","sdrShadowOpacity","blurDistance0","blurDistance4"];
test("model-layer source ownership, ordered elements and explicit material profile replay",()=>{
 let groups=0,elements=0,empty=0,qualified=0,residual=0,matching=0;
 for(const line of rows("groups.tsv")){
  const q=cursor(line),file=q.s(),stage=q.n(),frame=q.n(),scheme=q.s(),groupId=q.n(),sourceId=q.n(),spacing=q.n(),bounds=q.v(4),n=q.n();
  const es=Array.from({length:n},()=>({id:q.n(),rect:q.v(4)}));const status=q.n();
  const material=status?{style:style(q.n()),scheme,profile:"inactive",minDimension:q.n(),maxDimension:q.n(),progress:q.n()}:null,expected=status?q.v(fields.length):[];
  const d=nativeResolvedContainerGroup({groupId,sourceId,spacing,elements:es,material});
  assert.equal(d.groupId,groupId);assert.equal(d.sourceId,sourceId);assert.equal(d.spacing,spacing);
  assert.deepEqual(d.elements,es);assert.deepEqual(d.material,material);vec(d.bounds,bounds);
  if(n){const ds=es.map(e=>Math.min(...e.rect.slice(2)));vec(d.geometryDimensions,[Math.min(...ds),Math.max(...ds)]);}else {empty++;assert.equal(d.geometryDimensions,null);}
  if(status){let errors=0;fields.forEach((k,i)=>Math.abs(d.filter[k]-expected[i])<1e-6?matching++:errors++);assert.equal(errors===0,status===1,file+" "+stage+" "+frame);if(status===1)qualified++;residual+=errors;}
  else assert.equal(d.filter,null);
  assert.ok(Object.isFrozen(d)&&Object.isFrozen(d.elements)&&Object.isFrozen(d.bounds));groups++;elements+=n;q.done();
 }
 const c=receipt.counts;assert.deepEqual([groups,elements,empty,qualified,residual,matching],[c.groups,c.elements,c.emptyGroups,c.qualifiedMaterialGroups,c.materialResidualFields,c.materialMatchingFields]);
});
test("public-input grouping and first-member union geometry independently match native mounted plans",()=>{
 let frames=0,elements=0,hframes=0,helements=0;
 let prior=[],lastFile=null;
 for(const line of [...rows("plans.tsv"),...rows("history-plans.tsv")]){
  const q=cursor(line),file=q.s(),stage=q.n(),frame=q.n(),scheme=q.s(),spacing=q.n(),n=q.n(),c=new GlassEffectContainer({spacing}),ss=[];
  for(let i=0;i<n;i++){
   const id=q.s(),rect=q.v(4),g=style(q.n()),t=q.n(),u=q.n(),shape=["capsule","rounded-rectangle","circle"][q.n()];
   const history=(file.startsWith("history-")||file.startsWith("group-order-")),effectId=history?q.s():id,namespace=history?q.s():"test",unionNs=history?q.s():"test",interactive=history?!!q.n():false;
   let glass=Glass[g].appearance(scheme);if(t)glass=glass.tint(tint(t));if(interactive)glass=glass.interactive();
   let s=glassEffect({id:effectId,rect,glass,shape,radii:[7,7,7,7],namespace});
   if(u>=0)s=glassEffectUnion(s,u,unionNs);ss.push(s);c.add(s);
  }
  const history=(file.startsWith("history-")||file.startsWith("group-order-"));if(file!==lastFile)prior=[];lastFile=file;
  const ds=c.backdropDescriptors(history?prior:[],{replacement:file.startsWith("group-order-")&&[9,10].includes(stage)?"remove-append":"reject"}),legacy=c.backdropBatches();if(history)prior=ds;assert.equal(ds.length,q.n(),file+" "+stage+" "+frame);assert.equal(ds.length,legacy.length);
  ds.forEach((d,j)=>{
   const st=style(q.n()),b=q.v(4),ne=q.n();assert.equal(d.style,st);assert.equal(d.scheme,scheme);assert.equal(d.spacing,spacing);vec(d.bounds,b);assert.equal(d.elements.length,ne);
   d.elements.forEach((e,k)=>{
    vec(e.surface.rect,q.v(4));close(e.surface.geometry.radius,q.n());const indices=q.v(q.n());assert.deepEqual(e.members,indices.map(i=>({index:i,id:ss[i].id,namespace:ss[i].namespace})));
    assert.deepEqual(e.materialOwner,e.members[0]);assert.equal(e.surface.glass,ss[indices[0]].glass);if(!history)assert.deepEqual(e.surface,legacy[j][k]);
    const s=ss[indices[0]];assert.deepEqual(e.unionIdentity,s.union===null?null:{id:s.union,namespace:s.unionNamespace??s.namespace});if(history)helements++;else elements++;
   });
  });
  if(history)hframes++;else frames++;q.done();
 }
 assert.deepEqual([frames,elements,hframes,helements],[receipt.counts.staticGeometryFrames,receipt.counts.staticElements,receipt.counts.historyGeometryFrames,receipt.counts.historyElements]);
});
test("semantic group IDs are style/scheme local; native lifetime is explicitly resolved",()=>{
 const surface=(id,x,glass=Glass.regular)=>glassEffect({id,rect:[x,0,32,24],glass,namespace:"a"});
 const a=surface("a",0),b=surface("b",100),c=surface("c",20,Glass.clear);
 const make=ss=>ss.reduce((g,s)=>g.add(s),new GlassEffectContainer());
 const p=make([a,b,c]).backdropDescriptors(),q=make([c,b,a]).backdropDescriptors();
 assert.deepEqual(p.map(x=>[x.style,x.scheme]),q.map(x=>[x.style,x.scheme]).reverse());
 assert.deepEqual(p[0].elements.map(x=>x.materialOwner.id),["a","b"]);
 assert.deepEqual(q[1].elements.map(x=>x.materialOwner.id),["b","a"]);
 const same=make([glassEffectUnion(a,1,"a"),glassEffectUnion(b,1,"b")]).backdropDescriptors()[0];assert.equal(same.elements.length,2);
 const equal=make([glassEffectUnion(a,1,"a"),glassEffectUnion(b,1,"a")]).backdropDescriptors()[0];assert.equal(equal.elements.length,1);assert.deepEqual(equal.elements[0].members.map(m=>m.id),["a","b"]);
 const geometry=[{id:"a",rect:[0,0,40,32]},{id:"b",rect:[90,0,64,24]}];
 const explicit=nativeResolvedContainerGroup({groupId:"generation-2",sourceId:"sdf-2",spacing:16,elements:geometry,material:{style:"regular",scheme:"dark",profile:"inactive",minDimension:24,maxDimension:24}});
 vec(explicit.geometryDimensions,[24,32]);assert.equal(explicit.filter.maxDimension,24);assert.equal(explicit.filter.bleedAmount,.35*24);
 assert.throws(()=>nativeResolvedContainerGroup({groupId:"g",sourceId:"s",spacing:0,elements:[geometry[0],geometry[0]]}),/duplicate/);
 assert.throws(()=>nativeResolvedContainerGroup({groupId:"g",sourceId:"s",spacing:0,elements:[{id:"bad",rect:[0,0,0,2]}]}),/rect/);
 assert.throws(()=>nativeResolvedContainerGroup({groupId:"g",sourceId:"s",spacing:0,elements:[{id:"a",rect:[-Number.MAX_VALUE,0,1,1]},{id:"b",rect:[Number.MAX_VALUE,0,1,1]}]}),/overflow/);
 assert.throws(()=>nativeInactiveContainerFilterScalars("clear",.5,40),/measured/);
 assert.throws(()=>nativeInactiveContainerFilterScalars("regular",8,201),/measured/);
});

test("resolved generation identities and ownership changes replay every observed frame",()=>{
 const frames=new Map();
 for(const line of rows("groups.tsv")){
  const q=cursor(line),key=[q.s(),q.n(),q.n()].join(" ");q.s();
  const groupId=q.n(),sourceId=q.n(),spacing=q.n();q.v(4);
  const elements=Array.from({length:q.n()},()=>({id:q.n(),rect:q.v(4)}));
  if(!frames.has(key))frames.set(key,[]);
  frames.get(key).push(nativeResolvedContainerGroup({groupId,sourceId,spacing,elements}));
 }
 let previous=[],lastFile=null,count=0;
 for(const line of rows("ownership.tsv")){
  const q=cursor(line),file=q.s(),key=[file,q.n(),q.n()].join(" ");
  if(file!==lastFile)previous=[];lastFile=file;
  const current=frames.get(key)??[],actual=nativeResolvedContainerOwnership(previous,current);
  const owner=(width)=>{const v=q.v(width);return v[0]===-1?null:width===2?{sourceId:v[0],index:v[1]}:{groupId:v[0],sourceId:v[1],index:v[2]};};
  const changes=width=>Array.from({length:q.n()},()=>({id:q.n(),previous:owner(width),current:owner(width)}));
  assert.deepEqual(actual.groups,changes(2),key);assert.deepEqual(actual.elements,changes(3),key);q.done();previous=current;count++;
 }
 assert.equal(count,receipt.counts.frames);
});
test("retained-order domain rejects ambiguous simultaneous replacement and anonymous identities",()=>{
 const make=ids=>ids.reduce((g,id,i)=>g.add(glassEffect({id,rect:[i*30,0,24,24]})),new GlassEffectContainer());
 const p=make(["a","b"]).backdropDescriptors();
 assert.deepEqual(make(["c","b","a"]).backdropDescriptors(p)[0].elements.map(e=>e.materialOwner.id),["a","b","c"]);
 assert.throws(()=>make(["c","b"]).backdropDescriptors(p),/Unresolved/);
 assert.deepEqual(make(["c","b"]).backdropDescriptors(p,{replacement:"remove-append"})[0].elements.map(e=>e.materialOwner.id),["b","c"]);
 assert.throws(()=>make([null,"b"]).backdropDescriptors(p),/named/);
 assert.throws(()=>make(["a","b"]).backdropDescriptors([p[0],p[0]]),/duplicate/);
 assert.throws(()=>make(["a","b"]).backdropDescriptors([{...p[0],elements:[p[0].elements[0],p[0].elements[0]]}]),/Duplicate/);
 assert.throws(()=>nativeResolvedContainerGroup({groupId:"g",sourceId:"s",spacing:0,elements:[{id:"e",rect:[0,0,24,24]}],material:{style:"regular",scheme:"dark",profile:"active",minDimension:24,maxDimension:24,progress:.5}}),/unqualified/);
});
