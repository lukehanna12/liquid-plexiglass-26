import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import {nativeControlState as state,advanceNativeControl as advance,nativeControlLayout as layout,nativeControlHitTest as hit,nativeAppKitMenuPlacement as placement,nativeCommandMenuState as command,advanceNativeCommandMenu as advanceCommand,nativeCommandMenuLayout as commandLayout,renderNativeControlFrame,AirMipSource} from "../web/index.mjs";
const rows=JSON.parse(readFileSync(new URL("../evidence/qualification/control-menu-v5/layout.json",import.meta.url),"utf8"));
test("owned menu row layout, separators, disabled indices and centered placement",()=>{
 let total=0,sep=0,placed=0;
 for(const r of rows){
  const opts={scheme:r.dark?"dark":"light",rtl:r.rtl,count:r.rows.length,disabledItems:r.disabled};
  const geom={kind:"menu-rows",separators:r.separators,origin:[0,0],separatorColor:[.1,.2,.3,.5]};
  const o={rect:[-30,-40,r.button[2],r.button[3]],menuWidth:r.width,appKitGeometry:geom};
  const s=advance(state("dropdown",opts),"open",0),n=r.highlight<0?s:advance(s,"move",0,{index:r.highlight});
  const l=layout(n,o);
  assert.deepEqual(l.regions.popup,[0,0,r.width,r.height]);assert.deepEqual(l.regions.items,r.rows);
  assert.deepEqual(l.regions.menuSeparators,r.lines.map(([index,rect])=>({index,rect})));
  for(const [i,rect] of r.lines){
   const p=hit(l,[rect[0]+rect[2]/2,rect[1]+.5]);assert.equal(p.index,null);
   assert.deepEqual(l.solid.find(x=>x.id==="menu-separator-"+i).rect,rect);
   assert.equal(advance(n,"choose",0,{index:i}).activate,false);
   sep++;
  }
  const h=l.solid.find(x=>x.id==="menu-highlight");
  assert.deepEqual(h?.rect,r.highlight<0?undefined:r.rows[r.highlight]);
  if(r.mode==="command"){
   const c=advanceCommand(command(opts),"open",0);
   assert.deepEqual(commandLayout(c,o).regions,l.regions);
  }
  if(r.screen){assert.deepEqual(placement(r.button,[r.width,r.height],r.screen,r.rtl,r.rowTop),r.placement);placed++;}
  total+=r.rows.length;
 }
 assert.deepEqual([rows.length,total,sep,placed],[48,256,28,16]);
});
test("separator lines are composed inside popup opacity, using explicit host color",async()=>{
 const r=rows.find(x=>x.separators.length);
 const s=advance(state("dropdown",{count:r.rows.length,disabledItems:r.disabled}),"open",0);
 const o={rect:[-30,-40,94,24],menuWidth:r.width,appKitGeometry:{kind:"menu-rows",separators:r.separators,origin:[0,0]}};
 const view={width:4,height:3,origin:[r.lines[0][1][0]+1,r.lines[0][1][1]-1],density:1,magnification:1,samples:2};
 const source={source:new AirMipSource([{width:1,height:1,values:[.3,.4,.5,1]}]),sourceRect:[-30,-40,300,300]};
 const a=await renderNativeControlFrame(layout(s,o),null,view,{backend:"cpu",source});
 const b=await renderNativeControlFrame(layout(s,{...o,appKitGeometry:{...o.appKitGeometry,separatorColor:[.1,.2,.3,.5]}}),null,view,{backend:"cpu",source});
 assert.notDeepEqual(a,b);assert.ok(b.every(Number.isFinite));
 assert.throws(()=>layout(state("dropdown",{count:3}),{rect:[0,0,94,24],appKitGeometry:{kind:"menu-rows",separators:[1]}}));
 assert.throws(()=>placement([0,0,80,24],[80,82],[0,0,300,300],true,5));
});
