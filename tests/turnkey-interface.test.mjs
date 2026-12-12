import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {LP26_CONTROL_KINDS,createLP26UI,ContinuousScene,nativeControlState,nativeControlPose,advanceNativeControl,nativeControlLayout,renderNativeControlFrame,nativeControlForegroundQuery,vibrantColorMatrix,shellSourceFromScene} from "../web/index.mjs";
import {controlSolidBounds,controlShadowMask} from "../web/control-gpu.mjs";
import {nativeControlAnimationPending} from "../web/native-controls.mjs";
import * as entry from "../web/ui.mjs";
test("ready-to-use inventory covers every engine control kind",()=>{
 const source=readFileSync(new URL("../types/index.d.mts",import.meta.url),"utf8");
 const declaration=source.match(/export type NativeControlKind\s*=\s*([^;]+);/)[1];
 const kinds=[...declaration.matchAll(/"([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual([...LP26_CONTROL_KINDS].sort(),[...kinds,"command-menu"].sort());
 assert.equal(entry.createLP26UI,createLP26UI);
 const scene=new ContinuousScene(1,1,[.1,.2,.3,1]),ui=createLP26UI({scene});
 for(const name of ["button","segmented","glassSegmented","toolbarSegmented","slider","dropdown","toggle","glassToggle","commandMenu","frame","glass","shell","widget","apps","dock","notification","window","clock"])assert.equal(typeof ui[name],"function");
 assert.equal(ui.scene,scene);ui.dispose();assert.throws(()=>ui.setScene(scene),/disposed/);
});
test("idle state never starts animation; engine owns all animation liveness",()=>{
 for(const kind of LP26_CONTROL_KINDS.filter(k=>k!=="command-menu")){
  const state=nativeControlState(kind);
  assert.equal(nativeControlAnimationPending(state,0),false,kind);
  const layout=nativeControlLayout(state,{rect:[0,0,120,24]});
  assert.equal(layout.kind,kind);
 }
 for(const kind of ["slider","toggle","glass-toggle"]){
  const initial=nativeControlState(kind,{value:0});
  const state=advanceNativeControl(initial,"down",.01,{inside:true,thumb:true,position:0});
  const poses=Array.from({length:70},(_,i)=>nativeControlPose(state,.01+i*.01));
  if(poses.some(p=>JSON.stringify(p)!==JSON.stringify(poses[0])))assert.equal(nativeControlAnimationPending(state,.01),true);
 }
});
test("every audited portable SDK row has an assembled route or canonical value operand",()=>{
 const inventory=JSON.parse(readFileSync(new URL("../evidence/qualification/public-sdk-audit/inventory.json",import.meta.url),"utf8"));
 const mapping=JSON.parse(readFileSync(new URL("../evidence/turnkey-public-interface.json",import.meta.url),"utf8"));
 const rows=inventory.rows.filter(r=>r.web!==null);
 assert.deepEqual(mapping.map(r=>r.id),rows.map(r=>r.id));
 const ui=createLP26UI({scene:new ContinuousScene(1,1,[0,0,0,1])});
 for(const row of mapping){assert.equal(typeof ui[row.route],"function",row.id);assert.ok(row.operand);}
 ui.dispose();
});
test("the original manifest entrypoints and root declarations are preserved additively",()=>{
 const get=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const before=JSON.parse(get("benchmarks/baselines/turnkey-interface-successor/package.json.prior")),after=JSON.parse(get("package.json"));
 for(const [name,entry] of Object.entries(before.exports))assert.deepEqual(after.exports[name],entry,name);
 const strip=x=>x.replace(/\nexport \* from "\.\/ui\.mjs";\n$/,"").replace("maxPixels?:number;retainLastFrame?:boolean;trackGeometry?:boolean;","maxPixels?:number;").replace("invalidate():void;whenIdle():Promise<PresentationPlan|null>;dispose():void}","invalidate():void;dispose():void}").replace("foregroundCoverage?:(x:number,y:number,index:number,sampleX:number,sampleY:number)=>number;","");
 const v6=JSON.parse(get("evidence/control-solid-menu-successor.json"));
 const lens=JSON.parse(get("evidence/control-segment-lens-v1-successor.json"));
 for(const path of ["web/index.mjs","types/index.d.mts"]){
  const historical=v6.changes.find(r=>r.path===path)?.baselineSource??lens.changes.find(r=>r.path===path)?.baselineSource??path;
  assert.equal(strip(get(historical)),get("benchmarks/baselines/turnkey-interface-successor/"+path.replaceAll("/","-")+".prior"));
 }
 // Replay the exact mounted predecessor. The additive frontier review
 // separately checks current bytes and links them to this archived source.
 const frontier=JSON.parse(get("evidence/control-frontier-successor.json"));
 const controlReview=frontier.changes.find(r=>r.path==="web/native-controls.mjs");
 assert.ok(controlReview);
 const native=get(controlReview.baselineSource).split("\n// Host scheduling only:")[0].replace("const sliderLiftReleaseEnd=.4;\n","").replace("t>=sliderLiftReleaseEnd","t>=.4")
  .replace(",foregroundCoverage}={})","}={})")
  .replace(' if(foregroundCoverage!==undefined&&(layout.kind!=="button"||typeof foregroundCoverage!=="function"))throw TypeError("Button foreground requires a host coverage function");\n',"")
  .replace("+Number(foregroundCoverage!==undefined)","")
  .replace("||foregroundCoverage!==undefined","")
  .replace('foregroundCoverage===undefined?["tint","overlay"]:["tint","overlay","text"]','["tint","overlay"]')
  .replace('const sourceAlpha=role==="text"?foregroundCoverage(x,y,i,sx,sy):1;if(!unit(sourceAlpha))throw RangeError("Invalid host foreground coverage");if(sourceAlpha===0)continue;',"")
  .replace("{sourceAlpha,sampled:src.source.sample","{sourceAlpha:1,sampled:src.source.sample");
 assert.equal(native,get("benchmarks/baselines/turnkey-interface-successor/web-native-controls.mjs.prior"));
});

test("host foreground is additive, preserves zero coverage, and consumes the recovered matrix",async()=>{
 const scene=new ContinuousScene(1,1,[.2,.4,.6,1]),source=shellSourceFromScene(scene),viewport={width:12,height:8,origin:[22,8],density:1,samples:1};
 for(const scheme of ["light","dark"])for(const style of ["regular","clear","prominent"]){
  const layout=nativeControlLayout(nativeControlState("button",{style,scheme}),{rect:[0,0,68.5,24]});
  const base=await renderNativeControlFrame(layout,scene,viewport,{backend:"cpu"});
  const empty=await renderNativeControlFrame(layout,scene,viewport,{backend:"cpu",foregroundCoverage:()=>0});
  assert.deepEqual(empty,base);
  const full=await renderNativeControlFrame(layout,scene,viewport,{backend:"cpu",foregroundCoverage:()=>.75});
  const [rx,ry,rw,rh]=source.sourceRect;
  for(let i=0;i<viewport.width*viewport.height;i++){
   const x=viewport.origin[0]+i%viewport.width+.5,y=viewport.origin[1]+Math.floor(i/viewport.width)+.5;
   const q=nativeControlForegroundQuery(layout,"text",{sourceAlpha:.75,sampled:source.source.sample([(x-rx)/rw,(y-ry)/rh],0),destination:Array.from(base.subarray(i*4,i*4+4))});
   const expected=vibrantColorMatrix(q);
   for(let j=0;j<4;j++)assert.ok(Math.abs(expected[j]-full[i*4+j])<2e-7,scheme+" "+style);
  }
  assert.ok(full.some((x,i)=>Math.abs(x-base[i])>1e-5));
  await assert.rejects(renderNativeControlFrame(layout,scene,viewport,{backend:"cpu",foregroundCoverage:()=>2}),/Invalid host foreground coverage/);
 }
});
test("mounted shadow bounds contain the canonical finite shadow support",()=>{
 const l={rect:[10,20,20,16],shadowSigma:6};
 assert.deepEqual(controlSolidBounds(l),[-38,-28,116,112]);
 assert.equal(controlShadowMask(l.rect,l.shadowSigma,-39,28),0);
 assert.deepEqual(controlSolidBounds({rect:[1,2,3,4]}),[1,2,3,4]);
});
