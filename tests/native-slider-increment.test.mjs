import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {nativeControlState as state,advanceNativeControl as advance,nativeControlPose as pose} from "../web/native-controls.mjs";
const root=new URL("../evidence/qualification/native-controls/slider-increment/",import.meta.url),read=n=>readFileSync(new URL(n,root));
test("configured slider keyboard increments match native values and actions",()=>{
 const manifest=JSON.parse(read("manifest.json"));
 for(const [n,h] of Object.entries(manifest.files))assert.equal(createHash("sha256").update(read(n)).digest("hex"),h);
 let count=0;
 for(const row of read("slider-increment.txt").toString().trim().split("\n")){
  const [i,rtl,ticks,k,before,increment,want,actions]=row.split(/\s+/).map(Number);
  const requested=[0,.01,.02,.3,1.5,-.1,1,1.0000000000000002,.9999999999999999][i];
  assert.equal(increment,requested>1?0:requested);
  const s=advance(state("slider",{rtl:!!rtl,steps:Math.max(0,ticks-1),increment:requested,value:before}),"key",0,{key:["left","right","up","down"][k]});
  assert.equal(s.value,want,row);assert.equal(pose(s).value,want,row);assert.equal(s.activate,!!actions);assert.equal(s.changed,before!==want);count++;
 }
 assert.equal(count,3600);
 for(const v of [Infinity,NaN])assert.throws(()=>state("slider",{increment:v}));
 assert.throws(()=>state("toggle",{increment:.1}));
});
