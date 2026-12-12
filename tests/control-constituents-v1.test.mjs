import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {nativeControlState as state,nativeControlLayout as layout,nativeControlMatrix,glassSegmentLayerMatrix,renderNativeControlFrame,AirMipSource} from "../web/index.mjs";
const graphs=JSON.parse(gunzipSync(readFileSync(new URL("../evidence/qualification/control-constituents-v1/owned-graphs.json.gz",import.meta.url))));
const roundHalf=v=>Math.round(2*v)/2;
const fword=v=>new Uint32Array(new Float32Array([v]).buffer)[0];
const words=a=>a.map(fword);
const trackLayers=r=>r.graph.filter(x=>/^0\/1\/0\/0\/\d+$/.test(x.path)&&x.background.components);
const active=r=>r.status.key;
const alphaWords=a=>a.map(x=>[fword(x.color[3]),x.opacity]);
const nativeAlphaWords=a=>a.map(x=>[fword(x.background.components[3]),x.opacity]);
test("resting slider constituents and explicit window activity, with improved bounded endpoint blend",()=>{
 let samples=0,exact=0,alphas=0,legacyExact=0;const residuals=[];
 for(const [name,rs] of Object.entries(graphs)){
  if(!name.startsWith("graph")&&!name.startsWith("ramp"))continue;
  for(const r of rs.slice(1,-1)){
   const h={mini:12,small:14,regular:16,large:20}[r.size],w=r.width;
   const l=layout(state("slider",{scheme:r.dark?"dark":"light",rtl:r.rtl,enabled:r.enabled,value:r.value}),{rect:[0,0,w,h],windowActive:active(r)});
   const solid=l.solid.filter(x=>x.id==="track"||x.id.startsWith("fill-")),fill=solid[1];
   const native=trackLayers(r),width=native[1]?.bounds[0]??0,fw=fill?.rect[2]??0;
   const predicted=r.rtl?w-roundHalf(w-fw):roundHalf(fw);
   samples++;
   const R={12:16,14:18,16:20,20:24}[h],v=r.value,c=t=>Math.min(1,Math.max(0,t));
   const legacy=(w-R)*v+R/2*(c(50.75*v)+c(1-50.75*(1-v)));
   if((r.rtl?w-roundHalf(w-legacy):roundHalf(legacy))===width)legacyExact++;
   if(predicted===width)exact++;
   else {assert.equal(Math.abs(predicted-width),.5);residuals.push([name,r.value,predicted,width]);}
   assert.equal(l.regions.track[3],native[0].bounds[1]);
   if(width>0&&fw>0){assert.deepEqual(alphaWords(solid),nativeAlphaWords(native),name+":"+r.value);alphas++;}
   if(r.value===0)assert.equal(fill,undefined);
   if(r.value===1)assert.equal(fill.rect[2],w);
  }
 }
 assert.equal(samples,568);assert.equal(legacyExact,560);assert.equal(exact,568);assert.equal(residuals.length,0);
 assert.ok(alphas>450);
 assert.throws(()=>layout(state("slider"),{rect:[0,0,180,16],windowActive:"inactive"}));
});
test("ordinary switch and segment selected constituent alpha and opacity words",()=>{
 let n=0;
 for(const [name,rs] of Object.entries(graphs)){
  if(name.startsWith("graph")||name.startsWith("ramp"))continue;
  for(const r of rs.slice(1,-1)){
   if(r.wrapped||!["toggle","segmented","dropdown"].includes(r.control))continue;
   const stem="0/1/0/0/",base=trackLayers(r);
   const [w,h]=base[0].bounds;
   const opt={scheme:r.dark?"dark":"light",rtl:r.rtl,enabled:r.enabled,...(r.control==="toggle"?{value:r.value}:{selected:r.value})};
   const l=layout(state(r.control,opt),{rect:[0,0,w,h],windowActive:active(r)});
   if(r.control==="toggle"){
    const solids=l.solid.filter(x=>(x.id==="toggle-off"||x.id.startsWith("toggle-on-")||x.id==="toggle-inactive-1")&&x.opacity>0);
    assert.deepEqual(alphaWords(solids),nativeAlphaWords(base),name);
   }else if(r.control==="segmented"){
    const sel=r.graph.filter(x=>x.path.startsWith(stem+"2/0/0/")&&x.background.components);
    const actual=l.solid.filter(x=>x.id.startsWith("selected-"));
    assert.deepEqual(alphaWords(actual),nativeAlphaWords(sel),name);
    assert.deepEqual(alphaWords(l.solid.filter(x=>x.id==="base"||x.id==="base-2")),nativeAlphaWords(base.slice(0,2)),name);
   }else{
    assert.deepEqual(alphaWords(l.solid.filter(x=>x.id==="base"||x.id==="base-2")),nativeAlphaWords(base),name);
   }n++;
  }
 }
 assert.ok(n>=180,n);
});
test("wrapped matrix operators replay exact native words",()=>{
 let n=0;
 const prefix="0/1/0/0/0/0/0/0/";
 for(const [name,rs] of Object.entries(graphs)){
  if(!name.startsWith("matrix"))continue;
  for(const r of rs.slice(1,-1)){
   if(!r.wrapped)continue;
   const scheme=r.dark?"dark":"light";
   for(const l of r.graph){
    if(!l.path.startsWith(prefix)||!l.background.components)continue;
    const f=l.filters.find(x=>x.matrixWords?.inputColorMatrix);if(!f)continue;
    const path=l.path.slice(prefix.length);let m;
    if(r.control==="segmented"){
     const role=path==="0"?"base":path==="1"?"base-2":path==="2/0/0/0"?"selected-inactive-0":path==="2/0/0/1"?(active(r)?"selected-1":"selected-inactive-1"):"divider-1";
     m=glassSegmentLayerMatrix(scheme,role);
    }else if(r.control==="toggle"){
     m=nativeControlMatrix("glass-toggle",scheme,0);
     m={...m,matrix:[...m.matrix]};m.matrix[18]=Math.fround(path==="1"&&!active(r)&&scheme==="light"?.04:.08);
    }else continue;
    assert.deepEqual(words(m.matrix),f.matrixWords.inputColorMatrix,name+":"+path);
    assert.equal(m.clampLimit,f.scalars.inputClamp??0);
    n++;
   }
  }
 }
 assert.equal(n,256);
});
test("ordinary rendering consumes window-resolved layers without display-density dependency",async()=>{
 const source={source:new AirMipSource([{width:1,height:1,values:[.3,.4,.5,1]}]),sourceRect:[-16,-16,320,160]};
 for(const kind of ["slider","toggle","glass-toggle","segmented","glass-segmented"])for(const scheme of ["light","dark"]){
  const opts={rect:[0,0,kind==="slider"?240:kind.includes("toggle")?54:90,kind==="slider"?16:24]},s=state(kind,{scheme,value:kind==="slider"?.37:1,selected:1});
  const a=layout(s,{...opts,windowActive:true}),b=layout(s,{...opts,windowActive:false});
  const origin=kind==="slider"?[29,6]:kind.includes("toggle")?[4,11]:[40,11];
  const v={width:1,height:1,origin,samples:1};
  const x=await renderNativeControlFrame(a,null,v,{backend:"cpu",source}),y=await renderNativeControlFrame(b,null,v,{backend:"cpu",source});
  assert.ok(x.some((c,i)=>Math.abs(c-y[i])>1e-4),kind+scheme);
  const z=await renderNativeControlFrame(b,null,{...v,origin:origin.map(x=>x+.5-.5e-6),magnification:1e6},{backend:"cpu",source});
  assert.ok(y.every((c,i)=>Math.abs(c-z[i])<2e-6),kind+scheme);
 }
});
