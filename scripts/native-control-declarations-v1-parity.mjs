import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {AirMipSource,nativeControlState as state,nativeControlLayout as layout,renderNativeControlFrame} from "../web/index.mjs";
const rows=JSON.parse(readFileSync(new URL("../evidence/qualification/native-control-declarations-v1/fixtures.json",import.meta.url),"utf8"));
let si=0,li=0;
const expected=[],source={source:new AirMipSource([{width:1,height:1,values:[.3,.4,.5,1]}]),sourceRect:[-16,-16,320,160]};
for(const x of rows){
 let l,origin;
 if(x.case==="segment-layout"){
  if(si++%5!==0)continue;
  l=layout(state("segmented",{scheme:x.scheme,rtl:x.rtl,count:x.widths.length,selected:x.selected}),{rect:x.rect,appKitGeometry:{kind:"segmented",widths:x.widths}});
  const r=l.regions.items[x.selected];origin=[r[0]+.125,r[3]/2-1.5];
 }else if(x.case==="slider-layout"){
  if(li++%38!==0)continue;
  l=layout(state("slider",{scheme:x.scheme,rtl:x.rtl,value:x.input}),{rect:x.rect,appKitGeometry:{kind:"slider-rest",displayScale:2}});
  const r=l.regions.thumb;origin=[r[0]-1.125,r[3]/2-1.5];
 }else continue;
 expected.push([...await renderNativeControlFrame(l,null,{width:4,height:3,origin,samples:2},{backend:"cpu",source})]);
}
const r=spawnSync("cargo",["test","--quiet","--test","native_control_declarations_v1","projected_frames","--","--nocapture"],{encoding:"utf8",maxBuffer:1024*1024});
assert.equal(r.status,0,r.stderr);
const actual=r.stdout.split("\n").filter(l=>l.startsWith("DECL_FRAME ")).map(l=>l.slice(11).split(" ").map(Number));
assert.equal(actual.length,32);assert.equal(expected.length,32);
let max=0,channels=0;
for(let i=0;i<actual.length;i++){assert.equal(actual[i].length,48);for(let j=0;j<48;j++){const e=Math.abs(actual[i][j]-expected[i][j]);assert.ok(Number.isFinite(e)&&e<2e-6);max=Math.max(max,e);channels++;}}
assert.ok(new Set(expected.map(a=>JSON.stringify(a))).size>=8);
console.log(JSON.stringify({frames:actual.length,channels,maxAbsoluteError:max,scope:"Projected native-readback geometry; independent Rust and JS renderers, not native framebuffer identity"}));
