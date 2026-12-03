import test from "node:test";
import assert from "node:assert/strict";
import {planPresentation,presentationRGBA8,ContinuousScene,Glass,glassEffect,renderReference,renderContainerReference,GlassEffectContainer,desktopWidget,renderShellFrame,nativeControlLayout,nativeControlState,renderNativeControlFrame} from "../web/index.mjs";
test("visible destination samples retain a common pixel phase at every zoom",()=>{
 for(const z of [1,1.25,8,1000,1e6]){
  const plan=planPresentation({rect:[-10*z,-5*z,20*z,15*z],clip:[.25,.125,16,12],logicalWidth:20,pixelRatio:2.5,tileSize:7,samples:2});
  assert.ok(plan.pixels<=41*31);
  for(const tile of plan.tiles){
   assert.equal(tile.viewport.density,2.5*z);
   const [x,y,w,h]=tile.pixel;
   assert.ok(w<=7&&h<=7);
   assert.ok(Math.abs(tile.viewport.origin[0]-(10+.25/z+x/(2.5*z)))<1e-12);
   assert.ok(Math.abs(tile.viewport.origin[1]-(5+.125/z+y/(2.5*z)))<1e-12);
  }
 }
 assert.equal(planPresentation({rect:[-100,-100,10,10],clip:[0,0,16,12],logicalWidth:10}).pixels,0);
 assert.throws(()=>planPresentation({rect:[0,0,100,100],clip:[0,0,100,100],logicalWidth:100,maxPixels:100}),/budget/);
});
test("tile boundaries do not change optical samples for surfaces and containers",()=>{
 const scene=new ContinuousScene(2,2,[.1,.2,.3,1,.2,.3,.4,1,.3,.4,.5,1,.4,.5,.6,1],{step:[32,32]});
 const a=glassEffect({id:"a",rect:[0,0,40,40],glass:Glass.clear,shape:"circle"});
 const b=glassEffect({id:"b",rect:[20,0,40,40],glass:Glass.clear,shape:"capsule"});
 const container=new GlassEffectContainer({spacing:8}).add(a).add(b);
 const options={rect:[0,0,12,8],clip:[0,0,12,8],origin:[15,0],logicalWidth:12,pixelRatio:1.5,samples:2};
 for(const render of [v=>renderReference(a,scene,v),v=>renderContainerReference(container,scene,v)]){
  const whole=planPresentation({...options,tileSize:64}),tiled=planPresentation({...options,tileSize:5});
  const expected=render(whole.tiles[0].viewport),out=new Float32Array(expected.length);
  for(const tile of tiled.tiles){const [x,y,w,h]=tile.pixel,r=render(tile.viewport);for(let j=0;j<h;j++)out.set(r.subarray(j*w*4,(j+1)*w*4),((y+j)*18+x)*4);}
  assert.ok(out.every((v,i)=>Math.abs(v-expected[i])<2e-6));
 }
});
test("shell and control frame providers accept the same logical presentation coordinates",async()=>{
 const scene=new ContinuousScene(1,1,[.2,.4,.6,1]);
 const shell=desktopWidget(),control=nativeControlLayout(nativeControlState("slider"),{rect:[0,0,240,16]});
 const o={rect:[0,0,4,2],clip:[0,0,4,2],origin:[20,5],logicalWidth:4,pixelRatio:2,tileSize:4,samples:1};
 for(const render of [v=>renderShellFrame(shell,scene,v,{backend:"cpu"}),v=>renderNativeControlFrame(control,scene,v,{backend:"cpu"})]){
  const full=await render(planPresentation({...o,tileSize:32}).tiles[0].viewport);
  for(const tile of planPresentation(o).tiles){const [x,y,w,h]=tile.pixel,f=await render(tile.viewport);for(let j=0;j<h;j++)for(let i=0;i<w*4;i++)assert.ok(Math.abs(f[j*w*4+i]-full[((y+j)*8+x)*4+i])<2e-6);}
 }
});
test("explicit SDR presentation unpremultiplies once and validates samples",()=>{
 assert.deepEqual([...presentationRGBA8(new Float32Array([.125,.25,0,.5,0,0,0,0]),2,1)],[137,188,0,128,0,0,0,0]);
 const bytes=new Uint8ClampedArray([1,2,3,4]);assert.deepEqual(presentationRGBA8(bytes,1,1),bytes);assert.notEqual(presentationRGBA8(bytes,1,1),bytes);
 assert.throws(()=>presentationRGBA8(new Float32Array([1,0,0,2]),1,1),/sample/);
});
