import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {AirMipSource,nativeControlState as state,advanceNativeControl as advance,nativeControlLayout as layout,renderNativeControlFrame} from "../../web/index.mjs";
const rows=JSON.parse(readFileSync(new URL("../../evidence/qualification/control-segment-motion-v4/layout.json",import.meta.url),"utf8"));
const source={source:new AirMipSource([{width:1,height:1,values:[.3,.4,.5,1]}]),sourceRect:[-12,-8,380,80]};
const raw=execFileSync("cargo",["test","--quiet","--test","control_segment_motion_v4","committed_segment_geometry","--","--nocapture"],{encoding:"utf8",maxBuffer:2*1024*1024});
const frames=new Map(raw.split("\n").filter(s=>s.startsWith("SEGMENT_FRAME ")).map(s=>{const a=s.split(" ");return [Number(a[1]),a.slice(2).map(Number)];}));
let channels=0,max=0;
for(const [i,r] of rows.entries()){
 if(!r.qualifiedWidths){assert.ok(!frames.has(i));continue;}
 const s=advance(state(r.kind,{scheme:r.dark?"dark":"light",rtl:r.rtl,enabled:r.enabled,count:4}),"set",.03,{index:r.selected,animate:true});
 const l=layout(s,{rect:r.rect,appKitGeometry:{kind:"segmented",widths:r.widths}});
 const view={width:4,height:3,origin:[r.dividers[0][0]-1,r.rect[3]/2-1.5],density:1,magnification:1,samples:2};
 const a=await renderNativeControlFrame(l,null,view,{backend:"cpu",source}),b=frames.get(i);
 assert.equal(a.length,b.length);
 for(let k=0;k<a.length;k++){const e=Math.abs(a[k]-b[k]);assert.ok(Number.isFinite(e)&&e<2e-6,r.run+" "+k+" "+e);channels++;max=Math.max(max,e);}
}
assert.equal(frames.size,32);assert.equal(channels,1536);
console.log(JSON.stringify({frames:frames.size,channels,maxAbsoluteError:max,scope:"Independent portable Rust/JS renderer comparisons at native-readback committed segment geometry"}));
