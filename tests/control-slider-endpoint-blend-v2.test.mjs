import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeControlState as state,nativeControlLayout as layout,advanceNativeControl as advance,nativeControlHitTest as hit,renderNativeControlFrame,AirMipSource} from "../web/index.mjs";
const rows=readFileSync(new URL("../evidence/qualification/control-slider-endpoint-blend-v2/heldout.tsv",import.meta.url),"utf8").trim().split("\n").slice(1).map(l=>l.split("\t"));
const heights={mini:12,small:14,regular:16,large:20};
const roundHalf=v=>Math.round(2*v)/2;
test("resting slider default consumes held-out native endpoint geometry, retaining the rounding counterexample",()=>{
 const misses=[];
 for(const [size,width,dark,rtl,enabled,value,native,projected] of rows){
  const w=+width,h=heights[size],v=+value,s=state("slider",{scheme:+dark?"dark":"light",rtl:!!+rtl,enabled:!!+enabled,value:v});
  const a=layout(s,{rect:[0,0,w,h],windowActive:false}),b=layout(s,{rect:[16,32,w,h],windowActive:false});
  const f=a.solid.find(x=>x.id.startsWith("fill-")),g=b.solid.find(x=>x.id.startsWith("fill-"));
  const fw=f?.rect[2]??0,p=+rtl?w-roundHalf(w-fw):roundHalf(fw);
  assert.equal(p,+projected,[size,w,v,rtl].join("/"));
  if(p!==+native)misses.push([size,w,v,p,+native]);
  assert.ok(Math.abs((g?.rect[2]??0)-fw)<1e-12);
  if(f){assert.ok(Math.abs(f.rect[0]-(+rtl?w-fw:0))<1e-12);assert.ok(Math.abs(g.rect[0]-f.rect[0]-16)<1e-12);}
 }
 assert.equal(rows.length,1072);
 assert.deepEqual(misses,[["large",86.5,.98,73.5,73]]);
});
test("slider endpoint geometry remains continuous and zoom invariant",async()=>{
 const source={source:new AirMipSource([{width:1,height:1,values:[.3,.4,.5,1]}]),sourceRect:[-32,-32,400,128]};
 for(const rtl of [false,true])for(const value of [.002,.011,.989,.998]){
  const l=layout(state("slider",{value,rtl}),{rect:[0,0,240,16],windowActive:true});
  const f=l.solid.find(x=>x.id.startsWith("fill-"));
  const edge=rtl?f.rect[0]:f.rect[0]+f.rect[2];
  // Probe inside, on, and outside the curved cap at fixed logical points.
  for(const dx of [-.3,0,.3]){
   const p=[edge+dx,f.rect[1]+f.rect[3]/2];
   let ref;
   for(const magnification of [1,10,100,1000]){
    const origin=p.map(x=>x-.5/magnification);
    const r=await renderNativeControlFrame(l,null,{width:1,height:1,origin,samples:1,magnification},{backend:"cpu",source});
    if(ref)assert.ok(r.every((x,i)=>Math.abs(x-ref[i])<2e-6),[rtl,value,dx,magnification]);
    else ref=r;
   }
  }
 }
});

test("standard slider endpoint blend survives real press/drag/release operands",()=>{
 const active=readFileSync(new URL("../evidence/qualification/control-slider-endpoint-blend-v2/active.tsv",import.meta.url),"utf8").trim().split("\n").slice(1);
 for(const line of active){
  const [kind,size,width,dark,rtl,stage,elapsed,value,native]=line.split("\t");
  const w=+width,h=[12,14,16,20][+size],v=+value,rect=[0,0,w,h],R=[16,18,20,24][+size];
  let s=state("slider",{scheme:+dark?"dark":"light",rtl:!!+rtl,value:v}),time=0;
  if(!stage.startsWith("baseline")){
   const pos=R/2+(w-R)*(+rtl?1-v:v);
   s=advance(s,"down",0,hit(layout(s,{rect}),[pos,h/2]));
   if(stage.startsWith("release")){
    s=advance(s,"cancel",1);time=1+ +elapsed;
   }else time=kind==="held-slider"?1:+elapsed;
  }
  const l=layout(s,{rect,time}),layers=l.solid.filter(x=>x.id.startsWith("fill-"));
  const fw=layers[0]?.rect[2]??0,p=+rtl?w-roundHalf(w-fw):roundHalf(fw);
  assert.equal(p,+native,line);
  assert.ok(layers.every(x=>x.rect[2]===fw));
 }
 assert.equal(active.length,1208);
});
