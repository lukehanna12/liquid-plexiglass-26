import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import {nativeControlState as state,advanceNativeControl as advance,nativeControlLayout as layout,nativeControlHitTest as hit} from "../web/index.mjs";
const rows=JSON.parse(readFileSync(new URL("../evidence/qualification/control-segment-motion-v4/layout.json",import.meta.url),"utf8"));
test("owned ordinary and wrapped segment commit geometry, explicit widths and resolved directions",()=>{
 let exact=0,rejected=0;
 for(const x of rows){
  const s=state(x.kind,{scheme:x.dark?"dark":"light",rtl:x.rtl,enabled:x.enabled,count:4});
  const n=advance(s,"set",.03,{index:x.selected,animate:true});
  assert.equal(n.selected,x.selected);assert.equal(n.activate,false);assert.equal(n.motion,"none");
  const options={rect:x.rect,appKitGeometry:{kind:"segmented",widths:x.widths}};
  if(!x.qualifiedWidths){assert.throws(()=>layout(n,options));rejected++;continue;}
  for(const time of [.03,.33]){
   const l=layout(n,{...options,time});
   assert.deepEqual(l.regions.items,x.items,x.run);
   const selected=l.solid.filter(r=>r.id.startsWith("selected-"));
   assert.equal(selected.length,4);
   for(const r of selected){assert.deepEqual(r.rect,x.selection);assert.equal(r.radius,x.radius);assert.equal(r.opacity,x.enabled?1:.25);}
   const dividers=l.solid.filter(r=>r.id.startsWith("divider-"));
   assert.deepEqual(dividers.map(r=>r.rect).sort((a,b)=>a[0]-b[0]),x.dividers,x.run);
   assert.ok(dividers.every(r=>r.radius===.5&&r.opacity===1));
   x.items.forEach((r,i)=>assert.equal(hit(l,[r[0]+r[2]/2,r[1]+r[3]/2]).index,i));
  }
  exact++;
 }
 assert.deepEqual([exact,rejected],[32,8]);
});
test("ordinary and glass-segmented default dividers use observed intrinsic dimensions",()=>{
 for(const kind of ["segmented","glass-segmented"])for(const [h,dy,dh] of [[16,3,10],[20,4,12],[24,5,14],[28,5,18]]){
  const l=layout(state(kind,{count:4}),{rect:[0,0,160,h]});
  const ds=l.solid.filter(r=>r.id.startsWith("divider-"));
  assert.deepEqual(ds.map(r=>r.rect),[[80,dy,1,dh],[120,dy,1,dh]]);
  assert.ok(ds.every(r=>r.radius===.5));
 }
});
