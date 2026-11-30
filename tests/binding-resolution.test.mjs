import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {Glass,glassEffect,ContinuousScene,nativeRegularCapsuleNotificationBinding,sample,renderReference,renderRebasedReference} from "../web/index.mjs";
const rows=readFileSync(new URL("../evidence/qualification/native-luma-notification/half-rows.txt",import.meta.url),"utf8").trim().split("\n");
test("all retained notification-derived material bindings remain logical across output scale and both supported optical projections",()=>{
 const scene=new ContinuousScene(1,1,[.375,.375,.375,1]);
 let count=0;
 for(const row of rows){
  const [,scheme,notification,hex]=row.split(" ");
  assert.equal(nativeRegularCapsuleNotificationBinding(Number(notification)/64,scheme),hex);
  for(const projection of ["presentation","air-background"]){
   const s=glassEffect({rect:[0,0,320,64],shape:"capsule",glass:Glass.regular.appearance(scheme),nativeFaceBinding:hex,projection});
   for(const [density,magnification] of [[1,1],[2,.5],[2,16],[8,125000]]){
    const pixel=1/(density*magnification),origin=[160-pixel/2,32-pixel/2],v={width:1,height:1,origin,density,magnification,samples:1};
    const ref=sample(s,scene,160,32);
    const expected=[ref[0]*ref[3],ref[1]*ref[3],ref[2]*ref[3],ref[3]];
    const frame=renderReference(s,scene,v);
    for(let k=0;k<4;k++)assert.ok(Math.abs(frame[k]-expected[k])<2e-6);
    const rebased=renderRebasedReference(s,scene,v);
    for(let k=0;k<4;k++)assert.ok(Math.abs(rebased[k]-frame[k])<2e-6);
    count++;
   }
  }
 }
 assert.equal(count,64);
});
