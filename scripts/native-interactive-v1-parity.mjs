import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {readFile} from "node:fs/promises";
import {AirMipSource,nativeControlState as state,advanceNativeControl as advance,nativeControlLayout as layout,nativeControlOptics as optics,renderNativeControlFrame as render} from "../web/index.mjs";
const rows=(await readFile(new URL("../evidence/qualification/native-interactive-v1/replay.tsv",import.meta.url),"utf8")).trim().split("\n").map(x=>x.split("\t"));
const rust=spawnSync("cargo",["test","--locked","--test","native_interactive_v1","--","--nocapture"],{encoding:"utf8",maxBuffer:4*1024*1024});
assert.equal(rust.status,0,rust.stderr);
const expected=Object.fromEntries(rust.stdout.split("\n").filter(x=>x.startsWith("INTERACTIVE_FRAME ")).map(x=>{const [,id,values]=x.split(" ");return [id,values.split(",").map(Number)];}));
assert.equal(Object.keys(expected).length,48);
const sr=[-16,-16,320,160],view={width:4,height:3,origin:[30.125,8.125],density:2,magnification:1,samples:2};
let s,suite,frames=0,channels=0,changed=0,overlayChanged=0,max=0;
const colors=new Set();
for(const r of rows){
 if(suite!==r[0]){suite=r[0];s=state("button",{style:r[1],scheme:r[2],enabled:r[3]==="1"});}
 s=advance(s,r[6],+r[4]*3+ +r[5],{inside:r[7]==="1"});
 const id=[suite,r[4],r[5]].join(":");
 if(!(id in expected))continue;
 const resolved={bias:+r[20],...(s.pressed?{}:{textAlpha:+r[21]})};
 const l=layout(s,{rect:[0,0,94,24],resolvedButtonAppearance:resolved}),normal=layout(s,{rect:[0,0,94,24]});
 const gray=+r[11],source={source:new AirMipSource([{width:1,height:1,values:[gray,gray,gray,1]}]),sourceRect:sr};
 const fill=r.slice(15,18).map(x=>Math.fround(+x*+r[18]));fill.push(+r[18]);
 const b=optics(r[1],r[2],{sourceRect:sr,size:[94,24],pressed:s.pressed,face:{white:+r[12],black:+r[13],saturation:+r[14],fill}});
 const bindings={button:b},a=await render(l,null,view,{backend:"cpu",source,bindings});
 const base=await render(normal,null,view,{backend:"cpu",source}),baselineOverlay=await render(normal,null,view,{backend:"cpu",source,bindings});
 if(a.some((x,i)=>x!==base[i]))changed++;
 if(a.some((x,i)=>x!==baselineOverlay[i]))overlayChanged++;
 colors.add([...a].join(","));
 assert.equal(a.length,expected[id].length);
 for(let i=0;i<a.length;i++){
  const e=Math.abs(a[i]-expected[id][i]);assert.ok(Number.isFinite(e)&&e<=2e-6,JSON.stringify({id,i,e,js:a[i],rust:expected[id][i]}));
  max=Math.max(max,e);channels++;
 }
 frames++;
}
assert.equal(frames,48);assert.equal(channels,2304);assert.ok(changed>0&&overlayChanged>0&&colors.size>3);
console.log(JSON.stringify({frames,channels,changed,overlayChanged,distinctFrames:colors.size,maxAbsoluteError:max,scope:"Independent Rust/JS projected template, measured explicit appearance and face, authored uniform source, not native pixels or private timing."}));
