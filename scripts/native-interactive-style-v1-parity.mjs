import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {readFile} from "node:fs/promises";
import {AirMipSource,nativeControlState,nativeControlLayout,nativeControlOptics,nativeResolvedBackdropStyleFace,nativeBackdropFace,renderNativeControlFrame} from "../web/index.mjs";
const rows=(await readFile(new URL("../evidence/qualification/native-interactive-style-v1/replay.tsv",import.meta.url),"utf8")).trim().split("\n").map(x=>x.split(" "));
const rust=spawnSync("cargo",["test","--locked","--test","native_interactive_style_v1","--","--nocapture"],{encoding:"utf8",maxBuffer:4*1024*1024});
assert.equal(rust.status,0,rust.stderr);
const expected=Object.fromEntries(rust.stdout.split("\n").filter(x=>x.startsWith("STYLE_FRAME ")).map(x=>{const [,id,values]=x.split(" ");return [id,values.split(",").map(Number)];}));
assert.equal(Object.keys(expected).length,96);
const sourceRect=[-16,-16,320,160],layout=nativeControlLayout(nativeControlState("button",{style:"regular",scheme:"light"}),{rect:[0,0,94,24]});
let frames=0,channels=0,max=0,nonvacuous=0;
for(const [suite,stage,time,q,w,black,white,sat,r,g,b,a] of rows){
 const fill=[r,g,b].map(x=>Math.fround(+x*+a));fill.push(+a);
 const face=nativeResolvedBackdropStyleFace(+q,+w,+black,fill);
 assert.equal(face.white,+white);
 const options={sourceRect,size:[94,24],pressed:false};
 const binding=nativeControlOptics("regular","light",{...options,face});
 const fixed=nativeControlOptics("regular","light",{...options,face:{...face,white:nativeBackdropFace(+q,"light").white}});
 const gray=+q,source={source:new AirMipSource([{width:1,height:1,values:[gray,gray,gray,1]}]),sourceRect};
 for(const density of [1,2]){
  const id=[suite,stage,time,density].join(":");
  const view={width:4,height:3,origin:[30.125,8.125],density,magnification:1,samples:2};
  const rendered=await renderNativeControlFrame(layout,null,view,{backend:"cpu",source,bindings:{button:binding}});
  const base=await renderNativeControlFrame(layout,null,view,{backend:"cpu",source,bindings:{button:fixed}});
  nonvacuous+=Number(rendered.some((x,i)=>x!==base[i]));
  assert.equal(rendered.length,expected[id].length);
  for(let i=0;i<rendered.length;i++){
   const e=Math.abs(rendered[i]-expected[id][i]);
   assert.ok(Number.isFinite(e)&&e<=2e-6,JSON.stringify({id,i,e}));
   max=Math.max(max,e);channels++;
  }
  frames++;
 }
}
assert.equal(frames,96);assert.equal(channels,4608);assert.ok(nonvacuous>0);
console.log(JSON.stringify({frames,channels,nonvacuous,maxAbsoluteError:max,scope:"Explicit measured black/fill and mixed-style white coefficient; projected logical template at 1x and 2x with authored uniform source; independent Rust/JS CPU, not native pixels."}));
