import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {LP26_CONTROL_KINDS,createLP26UI,ContinuousScene,nativeControlState,nativeControlPose,advanceNativeControl,nativeControlLayout} from "../web/index.mjs";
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
 const strip=x=>x.replace(/\nexport \* from "\.\/ui\.mjs";\n$/,"").replace("maxPixels?:number;retainLastFrame?:boolean;trackGeometry?:boolean;","maxPixels?:number;").replace("invalidate():void;whenIdle():Promise<PresentationPlan|null>;dispose():void}","invalidate():void;dispose():void}");
 for(const path of ["web/index.mjs","types/index.d.mts"])assert.equal(strip(get(path)),get("benchmarks/baselines/turnkey-interface-successor/"+path.replaceAll("/","-")+".prior"));
 const native=get("web/native-controls.mjs").split("\n// Host scheduling only:")[0].replace("const sliderLiftReleaseEnd=.4;\n","").replace("t>=sliderLiftReleaseEnd","t>=.4");
 assert.equal(native,get("benchmarks/baselines/turnkey-interface-successor/web-native-controls.mjs.prior"));
});
