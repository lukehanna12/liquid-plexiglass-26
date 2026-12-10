import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {nativeControlState as state,nativeControlLayout as layout,renderNativeControlFrame,AirMipSource} from "../../web/index.mjs";
const source={source:new AirMipSource([{width:1,height:1,values:[.3,.4,.5,1]}]),sourceRect:[-16,-16,320,160]};
const run=spawnSync("cargo",["test","--quiet","--test","control_constituents_v1","constituent_parity_cases","--","--nocapture"],{encoding:"utf8",maxBuffer:4*1024*1024});
assert.equal(run.status,0,run.stderr);
const layouts=run.stdout.split("\n").filter(x=>x.startsWith("CONSTITUENT_LAYOUT")).map(x=>x.split(" ").slice(1));
const frames=run.stdout.split("\n").filter(x=>x.startsWith("CONSTITUENT_FRAME")).map(x=>x.split(" ").slice(1).map(Number));
const fword=v=>new Uint32Array(new Float32Array([v]).buffer)[0];
let n=0,channels=0,max=0;
for(const kind of ["slider","toggle","glass-toggle","segmented","glass-segmented"])for(const scheme of ["light","dark"])for(const windowActive of [false,true])for(const enabled of [false,true])for(const rtl of [false,true])for(const value of kind==="slider"?[0,.002,.37,.998,1]:[0,1]){
 const rect=[0,0,kind==="slider"?240:kind.includes("toggle")?54:90,kind==="slider"?16:24],s=state(kind,{scheme,enabled,rtl,value,selected:Math.floor(value)});
 const l=layout(s,{rect,windowActive}),layers=l.solid.filter(x=>x.id==="track"||x.id.startsWith("fill-")||x.id==="toggle-off"||x.id.startsWith("toggle-on-")||x.id==="toggle-inactive-1"||x.id.startsWith("selected-"));
 assert.equal(layers.length,layouts[n].length);
 layers.forEach((x,i)=>{const [id,w,a,o]=layouts[n][i].split(":");assert.equal(id,x.id);assert.ok(Math.abs(+w-x.rect[2])<1e-12);assert.equal(+a,fword(x.color[3]));assert.ok(Math.abs(+o-x.opacity)<1e-12);});
 const origin=kind==="slider"?[29,6]:kind.includes("toggle")?[4,11]:[40,11];
 const rgba=await renderNativeControlFrame(l,null,{width:3,height:2,origin,samples:2},{backend:"cpu",source});
 assert.equal(rgba.length,frames[n].length);
 rgba.forEach((c,i)=>{const e=Math.abs(c-frames[n][i]);assert.ok(e<2e-6,JSON.stringify({n,kind,scheme,windowActive,enabled,rtl,value,i,e}));max=Math.max(max,e);channels++;});n++;
}
assert.equal(n,208);assert.equal(n,layouts.length);assert.equal(n,frames.length);
console.log(JSON.stringify({cases:n,channels,maxAbsoluteError:max,scope:"Independent Rust and JavaScript constituent layout and logical rendering, not native framebuffer equivalence"}));
