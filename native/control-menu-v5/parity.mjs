import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {AirMipSource,nativeControlState as state,advanceNativeControl as advance,nativeControlLayout as layout,renderNativeControlFrame} from "../../web/index.mjs";
const rows=JSON.parse(readFileSync(new URL("../../evidence/qualification/control-menu-v5/layout.json",import.meta.url),"utf8"));
const source={source:new AirMipSource([{width:1,height:1,values:[.3,.4,.5,1]}]),sourceRect:[-30,-40,300,300]};
const out=execFileSync("cargo",["test","--quiet","--test","control_menu_v5","menu_layout_and_frames","--","--nocapture"],{encoding:"utf8",maxBuffer:2*1024*1024});
const frames=new Map(out.split("\n").filter(s=>s.startsWith("MENU_FRAME ")).map(s=>{const a=s.split(" ");return [Number(a[1]),a.slice(2).map(Number)];}));
let channels=0,max=0;
for(const [i,r] of rows.entries()){
 const s=advance(state("dropdown",{scheme:r.dark?"dark":"light",rtl:r.rtl,count:r.rows.length,disabledItems:r.disabled}),"open",0);
 const n=r.highlight<0?s:advance(s,"move",0,{index:r.highlight});
 const l=layout(n,{rect:[-30,-40,r.button[2],r.button[3]],menuWidth:r.width,appKitGeometry:{kind:"menu-rows",separators:r.separators,origin:[0,0],separatorColor:[.1,.2,.3,.5]}});
 const origin=r.lines.length?[r.lines[0][1][0]+1,r.lines[0][1][1]-1]:[6,6];
 const a=await renderNativeControlFrame(l,null,{width:4,height:3,origin,density:1,magnification:1,samples:2},{backend:"cpu",source}),b=frames.get(i);
 assert.equal(a.length,b.length);
 for(let j=0;j<a.length;j++){const e=Math.abs(a[j]-b[j]);assert.ok(Number.isFinite(e)&&e<2e-6,r.run+" "+j+" "+e);channels++;max=Math.max(max,e);}
}
assert.equal(frames.size,48);assert.equal(channels,2304);
console.log(JSON.stringify({frames:frames.size,channels,maxAbsoluteError:max,scope:"Portable projections with native-readback geometry and explicit host separator color; not native framebuffer equivalence"}));
