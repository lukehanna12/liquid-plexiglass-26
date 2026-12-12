import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeControlState as state,advanceNativeControl as advance,nativeControlLayout as layout,nativeControlHitTest as hit,nativeCommandMenuState as command,advanceNativeCommandMenu as advanceCommand,nativeCommandMenuLayout as commandLayout,renderNativeControlFrame as render,AirMipSource} from "../web/index.mjs";
import {binary16Bits} from "../web/binary16.mjs";
import {decodeSRGB} from "../web/output-color.mjs";
const read=n=>JSON.parse(readFileSync(new URL("../evidence/qualification/control-solid-menu-v6/"+n+".json",import.meta.url)));
test("actual slider writer paint: all 458 RGBA half-word witnesses through the ordinary renderer",async()=>{
 const l=layout(state("slider",{value:.5}),{rect:[0,0,100,16]});
 const track=l.solid.find(x=>x.id==="track");
 for(const row of read("paint")){
  const [r,g,b,a,opacity,...words]=row;
  const solid=[{...track,rect:[0,0,100,6],radius:3,color:[r,g,b].map(x=>decodeSRGB(Math.min(x,1))).concat(a),opacity}];
  const result=await render({...l,solid,glass:[],backdrop:null},null,{width:1,height:1,origin:[49.5,2.5],samples:1},{backend:"cpu"});
  assert.deepEqual(Array.from(result,binary16Bits),words,row.join(","));
 }
 assert.equal(read("paint").length,458);
 assert.equal(l.solid.find(x=>x.id==="fill-0").color[1],decodeSRGB(.4784314036369324));
 const custom=layout(state("slider",{value:.5}),{rect:[0,0,100,16],accent:[.2,.3,.4,1]});
 assert.deepEqual(custom.solid.find(x=>x.id==="fill-0").color,[.2,.3,.4,1]);
});
test("680 native popup checkpoints: resolved document, clip, scroll slots, glyph boxes and hit testing",()=>{
 let clipped=0,arrows=0;
 for(const r of read("popup-layout")){
  const s=advance(state("dropdown",{count:r.count,scheme:r.scheme,rtl:r.rtl}),"open",0);
  const o={rect:[0,-50,90,24],menuWidth:r.width,appKitGeometry:{kind:"menu-rows",separators:[],origin:[7,11],viewport:{height:r.height,offset:r.offset,up:r.up,down:r.down}}};
  const l=layout(s,o),clip=[7,11+24*Number(r.up),r.width,r.clipHeight];
  assert.deepEqual(l.regions.popup,[7,11,r.width,r.height]);
  assert.deepEqual(l.regions.menuClip,clip);
  assert.deepEqual(l.regions.items,Array.from({length:r.count},(_,i)=>[12,16+24*Number(r.up)-r.offset+24*i,r.width-10,24]));
  for(const [i,b] of l.regions.items.entries()){
   const y0=Math.max(b[1],clip[1]),y1=Math.min(b[1]+24,clip[1]+clip[3]);
   if(y1>y0)assert.equal(hit(l,[7+r.width/2,(y0+y1)/2]).index,i);
  }
  const expected=[];
  for(const [direction,show,dy] of [["up",r.up,0],["down",r.down,r.height-24]])if(show){
   expected.push({direction,rect:[7,11+dy,r.width,24],glyph:[7+Math.floor((r.width-13)/2),19+dy,13,8]});
   assert.equal(hit(l,[7+r.width/2,23+dy]).index,null);
  }
  assert.deepEqual(l.regions.menuScrollArrows,expected);arrows+=expected.length;
  if(r.up||r.down)clipped++;
  if(r.command){const c=advanceCommand(command({count:r.count,scheme:r.scheme,rtl:r.rtl}),"open",0);assert.deepEqual(commandLayout(c,o).regions,l.regions);}
 }
 assert.equal(read("popup-layout").length,680);assert.equal(clipped,274);assert.equal(arrows,286);
});
test("popup highlight cannot paint outside the scroll clip",async()=>{
 const s=advance(state("dropdown",{count:5}),"open",0);
 const o={rect:[0,-50,90,24],menuWidth:80,appKitGeometry:{kind:"menu-rows",separators:[],origin:[0,0],viewport:{height:80,offset:0,up:false,down:true}}};
 const a=layout(s,o),b=layout(advance(s,"move",0,{index:2}),o);
 const source={source:new AirMipSource([{width:1,height:1,values:[.3,.4,.5,1]}]),sourceRect:[-30,-50,200,300]};
 const frame=(l,y)=>render(l,null,{width:1,height:1,origin:[39.5,y-.5],samples:1},{backend:"cpu",source});
 assert.deepEqual(await frame(a,65),await frame(b,65));
 assert.notDeepEqual(await frame(a,54),await frame(b,54));
 for(const viewport of [{height:80,offset:0,up:true,down:true},{height:80,offset:-1,up:false,down:true},{height:80,offset:0,up:false,down:false}])assert.throws(()=>layout(s,{...o,appKitGeometry:{...o.appKitGeometry,viewport}}));
});
test("28 native toolbar settled graphs: selection and divider insets, disabled opacity",()=>{
 for(const r of read("toolbar-layout")){
  const l=layout(state("toolbar-segmented",{count:r.count,scheme:r.case.startsWith("dark")?"dark":"light",selected:r.selected,enabled:r.enabled}),{rect:[0,0,r.width,36],windowActive:r.active});
  const p=l.solid.find(x=>x.id==="selected");
  assert.deepEqual(p.rect,r.pill);assert.equal(p.opacity,1);
  const d=l.solid.filter(x=>x.id.startsWith("divider-"));
  assert.deepEqual(d.map(x=>x.rect),r.dividers);assert.ok(d.every(x=>x.opacity===1));
 }
 assert.equal(read("toolbar-layout").length,28);
});
