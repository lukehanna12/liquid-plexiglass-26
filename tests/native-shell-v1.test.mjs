import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolvedClockFlushOffset,clockGlassAlignedPlan,clockGlassUnionPath,resolvedShellLayout,resolvedShellHitTest,nativeShellMaterial,renderShellFrame,resolvedAppsGrid,appsGallery,notificationState,advanceNotification,notificationLayout} from "../web/index.mjs";
import {shellCases,projectedShellCase,projectedShellRows} from "../scripts/native-shell-v1-fixtures.mjs";
const root=new URL("../evidence/qualification/native-shell-v1/",import.meta.url);
const json=p=>JSON.parse(readFileSync(new URL(p,root),"utf8"));
const text=p=>readFileSync(new URL(p,root),"utf8");
test("CoreText tab-free alignment across discovery and independent held-out cases",()=>{
 const rows=text("clock-align.txt").trim().split("\n");
 assert.equal(rows.length,5850);
 for(const row of rows){
  const [a,t,w,f,expected]=row.split(" ").map(Number);
  assert.equal(resolvedClockFlushOffset(a,t,w,f),expected===0?0:expected);
 }
 for(const args of [[1,2,10,.5],[1,0,-1,.5],[1,0,1,1.1],[NaN,0,1,.5]])assert.throws(()=>resolvedClockFlushOffset(...args));
 const a=[0,0],b=[3,0],c=[0,4],outline=[[[a,b],[b,c],[c,a]]];
 const run={schema:1,font:".SFNS-Regular",size:63,opticalSize:63,pathMode:"normalized-winding",metrics:[12,60,12],alignment:{mode:"tab-free",trailingWhitespace:2},glyphs:[{font:".SFNS-Regular",position:[5,0],contours:outline}],unionContours:outline};
 const plan=clockGlassAlignedPlan(run,63,"settled",{width:30,flush:.5,baselineOrigin:[8,10]});
 assert.equal(plan.flushOffset,10);assert.deepEqual(plan.baselineOrigin,[18,10]);
 assert.deepEqual(plan.glyphs[0].contours[0][0],[[23,10],[26,10]]);
 assert.ok(clockGlassUnionPath(run,63,plan.baselineOrigin));
 assert.throws(()=>clockGlassAlignedPlan({...run,alignment:undefined},63,"settled",{width:30,flush:.5,baselineOrigin:[8,10]}));
 assert.throws(()=>clockGlassAlignedPlan(run,64,"settled",{width:30,flush:.5,baselineOrigin:[8,10]}));
});
test("all six observed declarations route through existing native shell profiles, not AX mask inference",()=>{
 assert.equal(shellCases.length,80);
 for(const c of shellCases){
  const {q}=projectedShellCase(c);
  assert.deepEqual(q.layers[0].rect,[5.25,-3.5,c.width,c.height]);
  assert.equal(q.layers[0].nativeProfile,c.profile);
  assert.equal(nativeShellMaterial(q.layers[0].nativeProfile,c.scheme).bytes.length,264);
  assert.equal(q.geometry,"host-resolved");
 }
 const d=json("dock-regions.json"),r=d.rect;
 const q=resolvedShellLayout({kind:"dock",scheme:"dark",rect:r,panels:[{id:"platter",rect:r,radius:20,subdued:false}],regions:d.regions});
 assert.equal(q.regions.hits.length,39);
 for(const h of q.regions.hits)assert.equal(resolvedShellHitTest(q,h.rect[0]+h.rect[2]/2,h.rect[1]+h.rect[3]/2),h.id);
 const base={kind:"notification",scheme:"light",rect:[0,0,40,30],panels:[{id:"back",rect:[0,0,40,30],radius:8,subdued:true},{id:"front",rect:[4,4,36,26],radius:8,subdued:false}],regions:[{id:"base",rect:[0,0,40,30],enabled:true},{id:"front",rect:[4,4,10,10],enabled:true},{id:"disabled",rect:[4,4,10,10],enabled:false}]};
 const n=resolvedShellLayout(base);
 assert.deepEqual(n.layers.map(x=>x.nativeProfile),["notification-subdued","notification"]);
 assert.equal(resolvedShellHitTest(n,5,5),"front");assert.equal(resolvedShellHitTest(n,14,5),"base");assert.equal(resolvedShellHitTest(n,40,5),null);
 assert.throws(()=>resolvedShellLayout({...base,kind:"dock"}));
 assert.throws(()=>resolvedShellLayout({...base,panels:[base.panels[0],base.panels[0]]}));
 assert.throws(()=>resolvedShellLayout({...base,regions:[base.regions[0],base.regions[0]]}));
});
test("native-profile projected shell sequences repeat and discriminate background changes",async()=>{
 const rows=await projectedShellRows(),expected=text("projected-render.txt").trim().split("\n").map(x=>x.split(" ").map(Number));
 assert.equal(rows.length,104);assert.deepEqual(rows,expected);
 for(let i=0;i<shellCases.length;i+=5){
  const f=p=>rows.find(r=>r[0]===i+p&&r[1]===0).slice(2);
  assert.deepEqual(f(0),f(4));assert.ok(f(1).some((v,j)=>Math.abs(v-f(2)[j])>1e-5));
 }
 assert.equal(rows.filter(r=>r[1]===2).length,5);
 assert.equal(rows.filter(r=>r[1]===3).length,3);
 const c=shellCases.find(c=>c.kind==="notification"),{q,scene,viewport}=projectedShellCase(c);
 const front={id:"front",rect:q.rect,radius:c.radius,subdued:!c.subdued,opacity:.5};
 const grouped=resolvedShellLayout({kind:"notification",scheme:c.scheme,rect:q.rect,panels:[{id:"back",rect:q.rect,radius:c.radius,subdued:c.subdued},front]});
 const a=await renderShellFrame(q,scene,viewport,{backend:"cpu"}),b=await renderShellFrame(grouped,scene,viewport,{backend:"cpu"});
 assert.ok(a.some((v,i)=>Math.abs(v-b[i])>1e-5));
});

test("actual Apps cell geometry and owned synthetic notification placement",()=>{
 const expected=text("apps-grid.txt").trim().split("\n").map(s=>s.split(" ").map(Number));
 const grid=resolvedAppsGrid({sectionCounts:[7,28],selected:[0,34]});
 assert.deepEqual(grid.sections,[[20,113,804,92],[20,230,804,398]]);
 assert.equal(expected.length,35);assert.deepEqual(grid.slots.map(s=>s.rect),expected);
 const q=appsGallery({slots:grid.slots});
 assert.ok(q.layers.some(l=>l.id==="apps-slot-0"));
 assert.ok(!q.layers.some(l=>l.id==="apps-slot-34"));
 const rtl=resolvedAppsGrid({sectionCounts:[7,28],direction:"rtl"});
 assert.equal(rtl.slots[0].rect[0],grid.slots[6].rect[0]);assert.equal(rtl.slots[6].rect[0],grid.slots[0].rect[0]);
 assert.throws(()=>resolvedAppsGrid({sectionCounts:[513]}));
 assert.throws(()=>resolvedAppsGrid({sectionCounts:[1],selected:[1]}));
 let n=notificationState("banner");for(const e of ["show","arrive"])n=advanceNotification(n,e);
 for(const c of json("receipt.json").publicSystemGeometry.notification){
  assert.deepEqual(notificationLayout(n,{screen:[0,0,1710,1107],height:c.size[1]}).rect,c.settledRect);
 }
});
