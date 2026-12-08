import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {nativeDockCrowdedLayout,nativeNotificationIntrinsic,nativeNotificationLayout,notificationState,advanceNotification,nativeAppsView,nativeSquareWidgetHost,nativeNotificationObservation} from "../web/index.mjs";
import {inputs,project} from "../scripts/native-shell-v2-fixtures.mjs";
const rows=n=>readFileSync(new URL("../evidence/qualification/native-shell-v2/"+n+".txt",import.meta.url),"utf8").trim().split("\n").map(s=>s.split(" ").map(Number));
const items=(n,s1,s2)=>Array.from({length:n},(_,i)=>({id:String(i),separator:i===s1||i===s2}));
test("crowded Dock: observed counts determine settled bounds independently",()=>{
 let max=0;
 for(const [n,s1,s2,...r] of rows("dock-rows")){
  const q=nativeDockCrowdedLayout({items:items(n,s1,s2),radius:20});
  assert.deepEqual(q.rect,r.slice(0,4));
  q.regions.hits.forEach((h,i)=>h.rect.forEach((v,j)=>{max=Math.max(max,Math.abs(v-r[4+4*i+j]));}));
 }
 assert.ok(max<=2*2**-13&&max>0);
 for(const o of [{magnification:true},{orientation:"left"},{configuredTile:45},{screen:[0,0,1700,1107]},{items:items(38,1,2)},{items:items(39,1,1)}])assert.throws(()=>nativeDockCrowdedLayout({items:items(39,1,2),radius:20,...o}));
});
test("banner line metrics and mixed overflow exclusion",()=>{
 let n=0;
 for(const [titleLines,bodyLines,bodyPrefixHardBreaks,admitted,h,th,bh] of rows("notification-rows")){
  const m={titleLines,bodyLines,bodyPrefixHardBreaks};
  if(!admitted){assert.throws(()=>nativeNotificationIntrinsic(m));continue;}
  const s=advanceNotification(advanceNotification(notificationState(),"show"),"arrive");
  const q=nativeNotificationLayout(s,m);assert.deepEqual(q.rect,[1350,50,344,h]);
  assert.equal(q.intrinsic.titleHeight,th);assert.equal(q.intrinsic.bodyHeight,bh);n++;
 }
 assert.equal(n,24);assert.throws(()=>nativeNotificationLayout(notificationState("alert"),{titleLines:1,bodyLines:1}));
});
test("Apps viewport mode and all observed cell bounds; widget host visibility",()=>{
 for(const [mode,contentHeight,...r] of rows("apps-rows")){
  const q=nativeAppsView({mode:mode?"category":"catalog",sectionCounts:mode?[16]:[7,28],contentHeight});
  assert.deepEqual(q.regions.gallery,r.slice(0,4));assert.deepEqual(q.grid.slots.flatMap(s=>s.rect),r.slice(4));
  assert.equal(q.categoryStripVisible,!mode);assert.equal(q.scrollbarVisible,!mode);
 }
 for(const [x,y,w,h,v] of rows("widget-rows")){
  const q=nativeSquareWidgetHost({host:[x,y,w,h],onscreen:!!v,subdued:false,radius:20});
  assert.deepEqual(q.rect,[x+8,y+8,164,164]);assert.equal(q.layers.length,v);
 }
 assert.throws(()=>nativeSquareWidgetHost({host:[0,0,200,180],onscreen:true,subdued:false,radius:20}));
});
test("55 integrated projected shell frames",async()=>{
 const expected=rows("projected-render");assert.equal(expected.length,inputs.length);assert.equal(inputs.length,55);
 let nonzero=0,zero=0;
 for(const [i,row] of inputs.entries()){
  const a=await project({row,index:i});assert.equal(a.length,24);
  a.forEach((v,j)=>assert.ok(Math.abs(v-expected[i][j+1])<=2e-5));
  if(a.some(v=>v!==0))nonzero++;else zero++;
 }
 assert.ok(nonzero>40&&zero>0);
});

test("public notification samples classify occurrence state without a scheduler",()=>{
 const phases=["unseen","before-settlement","settled","after-settlement","absent"];
 for(const [t,b,k,p,e,present,...r] of rows("notification-observations")){
  const q=nativeNotificationObservation(phases[p],{titleLines:t,bodyLines:b,bodyPrefixHardBreaks:k},present?r:null);
  assert.equal(q.phase,phases[e]);assert.equal(q.layout.layers.length,present);
  if(present)assert.ok(Math.abs(q.layout.rect[0]-r[0])<=2**-40);
 }
 assert.throws(()=>nativeNotificationObservation("absent",{titleLines:1,bodyLines:1},[1350,50,344,57]));
});
