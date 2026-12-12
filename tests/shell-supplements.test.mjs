import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {shellFixtureText} from "../scripts/shell-fixtures.mjs";
import {SHELL_EVIDENCE,desktopWidget,appsGallery,searchApps,dockLayout,dockResize,dockMagnification,notificationState,advanceNotification,notificationLayout,notificationDuration,notificationPose,applyNotificationPose,notificationDragPose,notificationHitTest,clockFontRequest,clockFontPaths,clockFontSVGPaths,ContinuousScene,renderShellFrame,shellLayer,shellLayout,shellGlassSurface,shellSolidSample,nativeShellMaterial,nativeShellBinding,nativeShellCapturedBinding,shellSourceFromScene,nativeShellVibrancy,nativeShellVibrancyQuery,nativeShellVibrantLayer,prepareVectorPath,AirMipSource} from "../web/index.mjs";
const eq=(a,b,t=1e-9)=>{assert.equal(a.length,b.length);a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<=t,JSON.stringify({i,v,expected:b[i]})));};
test("shell observations remain tied to the finite owned target geometry",()=>{
 const receipt=JSON.parse(readFileSync(new URL("../evidence/qualification/shell-supplements/target.json",import.meta.url)));
 assert.equal(receipt.target.build,"25F80");
 assert.deepEqual(SHELL_EVIDENCE.widget,receipt.widget);
 assert.deepEqual(SHELL_EVIDENCE.apps,receipt.apps);
 assert.deepEqual(SHELL_EVIDENCE.appsControls,receipt.appsControls);
 assert.deepEqual(SHELL_EVIDENCE.dock,receipt.dock);
 assert.deepEqual(SHELL_EVIDENCE.notification,receipt.notification);
 assert.equal(receipt.font.samples.find(x=>x.size===63).opticalSize,63);
 assert.deepEqual(receipt.font.samples.map(x=>x.opticalSize),[17,28,51.75,63,69.75,96,96]);
});
test("small blank widgets preserve observed host geometry and four distinct appearances",async()=>{
 const colors=new Set(),scene=new ContinuousScene(1,1,[.2,.4,.6,1]);
 for(const scheme of ["light","dark"])for(const active of [false,true]){
  const w=desktopWidget({origin:[10,20],scheme,active});
  assert.deepEqual(w.rect,[10,20,164,164]);assert.deepEqual(w.regions.host,[2,12,180,180]);
  assert.equal(w.style,active?"full-color":"monochrome");assert.equal(w.layers.length,1);
  const profile=active?"widget":"widget-subdued";
  assert.equal(w.layers[0].nativeProfile,profile);
  colors.add(JSON.stringify(nativeShellBinding(profile,scheme,[0,0,1,1]).uniforms.faceRows));
  const view={width:1,height:1,samples:1};
  const inside=await renderShellFrame(w,scene,{...view,origin:[91.5,101.5]},{backend:"cpu"});
  const outside=await renderShellFrame(w,scene,{...view,origin:[9.5,19.5]},{backend:"cpu"});
  assert.ok(inside[3]>.5);assert.equal(outside[3],0);
 }
 assert.equal(colors.size,4);
 assert.equal(desktopWidget({active:true,style:"monochrome"}).style,"monochrome");
 assert.throws(()=>desktopWidget({size:-1}));
});
test("Apps measured layout, logical reflow, scroll, empty slots and stable host search",()=>{
 const a=appsGallery();
 for(const [name,expected] of Object.entries({search:SHELL_EVIDENCE.apps.search,leading:SHELL_EVIDENCE.apps.leading,trailing:SHELL_EVIDENCE.apps.trailing,divider:SHELL_EVIDENCE.apps.divider,categories:SHELL_EVIDENCE.apps.categoryRegion,gallery:SHELL_EVIDENCE.apps.gallery,scrollThumb:SHELL_EVIDENCE.apps.scrollThumb}))eq(a.regions[name],expected);
 assert.deepEqual(a.regions.tabs,[[20,67,98.5,24],[126.5,67,57.5,24],[192,67,67.5,24]]);
 assert.deepEqual(a.regions.searchButton,[61,17,25,22]);assert.equal(a.controls.placeholder,"Applications");
 assert.equal(a.layers.filter(l=>l.id.startsWith("apps-more-")).length,3);
 const ring=a.layers.find(l=>l.id==="apps-search-ring");assert.equal(shellSolidSample(ring,ring.ring[0],ring.ring[1])[3],0);assert.ok(shellSolidSample(ring,ring.ring[0]+ring.ring[2],ring.ring[1])[3]>0);
 const b=appsGallery({rect:[10,20,1000,700],scroll:1,slots:[{rect:[50,130,70,70],selected:true}]});
 assert.ok(b.layers.some(l=>l.id==="apps-slot-0"));assert.ok(!b.layers.some(l=>l.id.includes("artwork")));
 assert.ok(b.regions.scrollThumb[1]>a.regions.scrollThumb[1]);assert.equal(b.regions.search[2],885);
 const items=[{name:"Photo Craft",category:"Graphics"},{name:"Photo Viewer",category:"Utilities"},{name:"Notes",category:"Utilities"}];
 assert.deepEqual(searchApps(items,"photo"),items.slice(0,2));assert.deepEqual(searchApps(items,"photo craft","Graphics"),[items[0]]);
 assert.throws(()=>appsGallery({rect:[0,0,100,100]}));
});
test("Dock scaling, orientation, logical separators and resize direction",()=>{
 for(const size of [23,46,92,184]){
  const scale=size/46,opts={tileSize:size,length:500*scale,separatorFractions:[.75,.5]};
  const horizontal=dockLayout(opts),vertical=dockLayout({...opts,orientation:"left"}),right=dockLayout({...opts,orientation:"right"});
  eq(horizontal.rect,[0,0,500*scale,59*scale]);eq(vertical.rect,[0,0,59*scale,500*scale]);eq(right.rect,vertical.rect);
  for(let i=0;i<2;i++){const {hit,line}=horizontal.regions.separators[i],b=vertical.regions.separators[i];eq(hit,[b.hit[1],b.hit[0],b.hit[3],b.hit[2]]);eq(line,[b.line[1],b.line[0],b.line[3],b.line[2]]);assert.equal(hit[2],21*scale);}
  assert.equal(dockMagnification(size,size*2,0,100),size*2);assert.equal(dockMagnification(size,size*2,100,100),size);
 }
 assert.equal(dockResize(46,[0,-5],"bottom",16,128),51);
 assert.equal(dockResize(46,[5,0],"left",16,128),51);
 assert.equal(dockResize(46,[-5,0],"right",16,128),51);
 assert.throws(()=>dockLayout({separatorFractions:[.5,.5]}));
});
test("notification grouping, banner/alert timeout, hover, activation and distinct exit causes",()=>{
 const advance=(s,e,inside=true)=>advanceNotification(s,e,{inside});
 let s=notificationState("banner",3);
 s=advance(s,"show");assert.equal(s.phase,"entering");
 eq(notificationPose(s,0,344,88).translation,[344,0]);assert.equal(notificationPose(s,1,344,88).opacity,1);
 s=advance(s,"arrive");s=advance(s,"hover");assert.equal(advance(s,"timeout").phase,"visible");
 assert.deepEqual(notificationLayout(s).rect,[1350,50,344,57]);assert.equal(notificationLayout(s).regions.cards.length,3);assert.ok(notificationLayout(s).layers.some(l=>l.id==="notification-close"));
 const n=notificationLayout(s);assert.equal(notificationHitTest(n,n.regions.close[0]+11,n.regions.close[1]+11),"close");assert.equal(notificationDragPose(172,344,120).dismiss,true);assert.equal(notificationDragPose(172,344,120).opacity,.5);
 s=advance(advance(s,"press"),"release");assert.equal(s.expanded,true);assert.equal(s.activate,false);
 s=advance(s,"collapse");assert.equal(s.expanded,false);
 const cancel=advance(advance(s,"press"),"release",false);assert.equal(cancel.phase,"visible");assert.equal(cancel.pressed,false);
 const close=advance(s,"close"),swipe=advance(s,"swipe"),action=advance(s,"action");
 assert.equal(close.reason,"close");assert.equal(action.activate,true);assert.notDeepEqual(notificationPose(close,.5,344,88),notificationPose(swipe,.5,344,88));assert.equal(notificationDuration("close"),440);
 const layout=notificationLayout(close),transformed=applyNotificationPose(layout,notificationPose(close,.5,344,88));
 assert.equal(transformed.layers[0].opacity,.5);assert.ok(transformed.rect[2]>layout.rect[2]);
 assert.equal(advance(close,"finish").phase,"dismissed");
 assert.equal(advance(advance(advance(notificationState("alert"),"show"),"arrive"),"timeout").phase,"visible");
 assert.equal(advance(advance(advance(notificationState("banner"),"show"),"arrive"),"timeout").reason,"timeout");
});
test("clock outline transport retains native curve controls without interpolation or rasterization",()=>{
 const run={schema:1,font:".SFNS-Regular",size:63,metrics:[10,60,12],glyphs:[{font:".SFNS-Regular",position:[5,0],contours:[[[[0,0],[1,2],[2,0]],[[2,0],[3,1],[4,1],[5,0]],[[5,0],[0,0]]]]}]};
 const request=clockFontRequest("12:34",63);assert.equal(request.family,".SFNS");
 assert.equal(clockFontRequest("abc",1e5).size,1e5);
 assert.deepEqual(clockFontPaths(run,[10,20])[0].contours[0][0],[[15,20],[16,22],[17,20]]);
 assert.equal(clockFontSVGPaths(run,[10,20])[0],"M15 20Q16 22 17 20C18 21 19 21 20 20L15 20Z");
 assert.throws(()=>clockFontPaths({...run,font:"TimesNewRomanPSMT"}));
 assert.throws(()=>clockFontRequest("x",0));
});
test("shell layers render through continuous glass and ordered logical compositing at deep zoom",async()=>{
 const scene=new ContinuousScene(1,1,[.2,.4,.6,1]);
 const l=shellLayer("solid",[0,0,164,164],24,"light","solid",[.5,.25,.75,.5]);
 const g=shellLayer("glass",[0,0,164,164],24,"light");
 const a=shellLayout("custom",[0,0,164,164],[g,l],{}),p=shellGlassSurface(g);
 assert.equal(p.shape,"rounded-rectangle");
 const views=[1,2,8,125000].map(m=>({width:1,height:1,origin:[82-.5/m,82-.5/m],density:1,magnification:m,samples:1}));
 const frames=await Promise.all(views.map(view=>renderShellFrame(a,scene,view,{backend:"cpu"})));
 for(const f of frames)eq(f,frames[0],1e-6);
 const over=shellLayout("custom",[0,0,164,164],[l,shellLayer("over",[0,0,164,164],24,"light","solid",[1,0,0,.5])],{});
 eq(await renderShellFrame(over,scene,views[0],{backend:"cpu"}),[.625,.0625,.1875,.75],1e-7);
 await assert.rejects(renderShellFrame(over,scene,{width:1,height:1,origin:[1e16,1e16],samples:1},{backend:"cpu"}),/precision/);
});

test("shell parity fixture is deterministic and Oracle clock bytes remain pinned",async()=>{
 const root=new URL("../evidence/qualification/shell-supplements/",import.meta.url);
 const raw=readFileSync(new URL("clock-oracle.json",root));
 assert.equal(createHash("sha256").update(raw).digest("hex"),"227718476d867a94f217106205b4d2d2b314c7985d679aea4a48b62733e9bf52");
 const oracle=JSON.parse(raw);assert.equal(oracle.target.build,"25F80");
 assert.equal(oracle.cases.filter(c=>c.parameters[2]===".SFNS"&&c.parameters[3]===0).length,5);
 const fixture=readFileSync(new URL("parity.txt",root),"utf8");assert.equal(fixture.trim().split("\n").length,199);assert.equal(await shellFixtureText(),fixture);
});

test("target hardware receipt is bound to the tested supplemental source overlay",()=>{
 const receipt=JSON.parse(readFileSync(new URL("../evidence/qualification/shell-supplements/apple-m2.json",import.meta.url)));
 assert.equal(receipt.target.build,"25F80");assert.equal(receipt.font.requests,7);assert.equal(receipt.webgpu.cases,42);
 assert.equal(receipt.webgpu.adapter.vendor,"apple");assert.equal(receipt.webgpu.adapter.isFallbackAdapter,false);
 assert.equal(receipt.portableParity.cases,199);
 for(const [path,sha] of Object.entries(receipt.sourceOverlay)){
  const prior={"web/shell-native-material.mjs":"benchmarks/baselines/control-interactive-execution-successor/web-shell-native-material.mjs.prior","web/shell-notifications.mjs":"benchmarks/baselines/native-shell-v2/web-shell-notifications.mjs.prior","rust/shell.rs":"benchmarks/baselines/native-shell-v1/rust-shell.rs.prior","web/native-appearance.mjs":"benchmarks/baselines/native-optical-strengthening/web-native-appearance.mjs.prior","web/native-appearance.wgsl":"benchmarks/baselines/native-optical-strengthening/web-native-appearance.wgsl.prior","rust/native_appearance.rs":"benchmarks/baselines/native-optical-strengthening/rust-native_appearance.rs.prior","rust/vector.rs":"benchmarks/baselines/native-public-geometry/rust-vector.rs.prior","web/shell-layout.mjs":"benchmarks/baselines/stable-interface/web-shell-layout.mjs.prior","web/clock-font.mjs":"benchmarks/baselines/native-clock-scale/web-clock-font.mjs.prior","rust/clock_font.rs":"benchmarks/baselines/native-clock-scale/rust-clock_font.rs.prior","docs/native/clock-font.swift":"benchmarks/baselines/native-clock-scale/docs-native-clock-font.swift.prior","types/shell.d.mts":"benchmarks/baselines/native-clock-scale/types-shell.d.mts.prior","rust/lib.rs":"benchmarks/baselines/native-controls/rust-lib.rs.reviewed","web/native-appearance-gpu.mjs":"benchmarks/baselines/appearance/web-native-appearance-gpu.mjs","tests/shell-supplements.test.mjs":"benchmarks/baselines/oracle-public-blit/tests-shell-supplements.test.mjs.prior","web/index.mjs":"benchmarks/baselines/oracle-public-blit/web-index.mjs.prior","types/index.d.mts":"benchmarks/baselines/oracle-public-blit/types-index.d.mts.prior"};
  const b=readFileSync(new URL("../"+(prior[path]??path),import.meta.url));
  assert.equal(createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex"),sha,path);
 }
});


test("all twelve native shell background captures are exact and independently usable",()=>{
 const evidence=JSON.parse(readFileSync(new URL("../evidence/qualification/shell-materials/receipt.json",import.meta.url)));
 assert.equal(evidence.target.build,"25F80");assert.equal(Object.keys(evidence.profiles).length,12);
 for(const [name,v] of Object.entries(evidence.profiles)){
  const scheme=name.endsWith("-light")?"light":"dark",kind=name.slice(0,-scheme.length-1);
  const m=nativeShellMaterial(kind,scheme),bytes=m.bytes;
  assert.equal(bytes.length,264);assert.equal(Buffer.from(bytes).toString("hex"),v.binding.hex);
  assert.ok(v.joins>=8);assert.equal(createHash("sha256").update(bytes).digest("hex"),v.binding.sha256);
  bytes.fill(0);assert.equal(Buffer.from(m.bytes).toString("hex"),v.binding.hex);
  const b=nativeShellBinding(kind,scheme,[10,20,256,128]);eq(b.uniforms.displacementMatrix,[1/256,0,0,-1/128]);
  assert.equal(b.uniforms.innerAmount,new DataView(m.bytes.buffer).getFloat32(64,true));
 }
 assert.equal(evidence.dockGeometry.length,10);
 for(const g of evidence.dockGeometry)for(const key of ["inputInnerRefractionAmount","inputInnerRefractionHeight","inputBlurRadius"])assert.equal(g.values[key],evidence.dockGeometry[0].values[key]);
});
test("fixed input mip adapter is immutable and independent of final density",async()=>{
 const scene=new ContinuousScene(5,3,Array.from({length:60},(_,i)=>i%4===3?1:(i%17)/16),{origin:[0,0],step:[50,50]});
 const native=shellSourceFromScene(scene);assert.equal(native,shellSourceFromScene(scene));
 const q=desktopWidget({scheme:"light",active:true});
 const views=[1,2,125000].map(m=>({width:1,height:1,origin:[82-.5/m,82-.5/m],density:1,magnification:m,samples:1}));
 const frames=await Promise.all(views.map(view=>renderShellFrame(q,scene,view,{backend:"cpu"})));
 for(const frame of frames)eq(frame,frames[0],1e-6);
 eq(await renderShellFrame(q,scene,views[0],{backend:"cpu",nativeSource:native}),frames[0],1e-6);
});

test("shell vibrancy uses the exact observed graph words and explicit host operands",()=>{
 const receipt=JSON.parse(readFileSync(new URL("../evidence/qualification/shell-materials/receipt.json",import.meta.url)));
 const unique=new Set();
 for(const [key,p] of Object.entries(receipt.profiles)){
  const scheme=key.endsWith("-light")?"light":"dark",kind=key.slice(0,-scheme.length-1);
  const g=p.graph,i=g.indexOf("FILTER type=vibrantColorMatrix"),hex=g[i+2].split("hex=")[1];
  const c=nativeShellVibrancy(kind,scheme);
  assert.equal(Buffer.from(c.bytes).toString("hex"),hex);unique.add(hex);
  assert.equal(c.clampLimit,1);assert.equal(c.backdropAware,null);assert.equal(c.preserveHue,null);
  const b=c.bytes;b.fill(0);assert.equal(Buffer.from(c.bytes).toString("hex"),hex);
  const sampled=[.1,.2,.3,.5],destination=[.2,.3,.4,.6];
  eq(nativeShellVibrantLayer(kind,scheme,{sourceAlpha:0,sampled,destination,preserveHue:false}),destination);
  const q=nativeShellVibrancyQuery(kind,scheme,{sourceAlpha:.5,sampled,destination,preserveHue:true});
  assert.equal(q.kind,"vibrant");assert.deepEqual(q.matrix,c.matrix);assert.ok(Object.isFrozen(q.sampled));
  assert.throws(()=>nativeShellVibrancyQuery(kind,scheme,{sourceAlpha:.5,sampled,destination}));
 }
 assert.equal(unique.size,6);
});

test("vibrancy qualification is bound to the measured operator source",()=>{
 const r=JSON.parse(readFileSync(new URL("../evidence/qualification/shell-materials/vibrancy-qualification.json",import.meta.url)));
 assert.equal(r.profiles,12);assert.equal(r.uniqueMatrices,6);assert.equal(r.addedAppearanceCases,72);
 assert.equal(r.portableParity.cases,7452);assert.equal(r.webgpu.cases,7452);
 assert.equal(r.webgpu.adapter.vendor,"apple");assert.equal(r.webgpu.adapter.isFallbackAdapter,false);
 assert.ok(r.webgpu.maxAbsoluteError<2e-4);
 for(const [path,sha] of Object.entries(r.sourceOverlay)){
  const prior={"web/shell-native-material.mjs":"benchmarks/baselines/control-interactive-execution-successor/web-shell-native-material.mjs.prior","rust/vector.rs":"benchmarks/baselines/native-public-geometry/rust-vector.rs.prior","web/shell-layout.mjs":"benchmarks/baselines/stable-interface/web-shell-layout.mjs.prior","web/clock-font.mjs":"benchmarks/baselines/native-clock-scale/web-clock-font.mjs.prior","rust/clock_font.rs":"benchmarks/baselines/native-clock-scale/rust-clock_font.rs.prior","docs/native/clock-font.swift":"benchmarks/baselines/native-clock-scale/docs-native-clock-font.swift.prior","types/shell.d.mts":"benchmarks/baselines/native-clock-scale/types-shell.d.mts.prior","web/native-appearance-gpu.mjs":"benchmarks/baselines/appearance/web-native-appearance-gpu.mjs","tests/shell-supplements.test.mjs":"benchmarks/baselines/oracle-public-blit/tests-shell-supplements.test.mjs.prior","web/index.mjs":"benchmarks/baselines/oracle-public-blit/web-index.mjs.prior","types/index.d.mts":"benchmarks/baselines/oracle-public-blit/types-index.d.mts.prior"};
  const b=readFileSync(new URL("../"+(prior[path]??path),import.meta.url));
  assert.equal(createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex"),sha,path);
 }
});


test("resolved shell foreground composes exact matrix before final sample integration",async()=>{
 const scheme="dark",rect=[0,0,8,8],scene=new ContinuousScene(1,1,[.2,.4,.6,1]);
 const source=new AirMipSource([{width:1,height:1,values:[.1,.2,.3,.5]}]);
 const layers=[shellLayer("under",rect,0,scheme,"solid",[.2,.4,.6,.5]),shellLayer("mark",rect,0,scheme,"solid",[1,0,0,1],.8)];
 const q=shellLayout("test",rect,layers,{}),path=prepareVectorPath([[[[0,0],[8,0]],[[8,0],[8,8]],[[8,8],[0,0]]]]);
 const binding={profile:"apps",source,sourceRect:rect,lod:0,opacity:.5,preserveHue:false,path};
 const expected=nativeShellVibrantLayer("apps",scheme,{sourceAlpha:.4,sampled:[.1,.2,.3,.5],destination:[.1,.2,.3,.5],preserveHue:false});
 const f=async(x,y,m=1,foreground={mark:binding})=>renderShellFrame(q,scene,{width:1,height:1,origin:[x-.5/m,y-.5/m],magnification:m,samples:1},{backend:"cpu",foreground});
 eq(await f(6,2),expected,1e-6);eq(await f(6,2,125000),expected,1e-6);eq(await f(2,6),[.1,.2,.3,.5],1e-6);
 eq(await f(6,2,1,{}),[.82,.04,.06,.9],1e-6);
 await assert.rejects(()=>f(6,2,1,{absent:binding}),/Invalid shell foreground/);
 await assert.rejects(()=>f(6,2,1,{mark:{...binding,opacity:2}}),/Invalid shell foreground/);
 const bad=prepareVectorPath([[[[-1,0],[8,0]],[[8,0],[8,8]],[[8,8],[-1,0]]]]);
 await assert.rejects(()=>f(6,2,1,{mark:{...binding,path:bad}}),/outside layer bounds/);
});


test("captured shell source maps and backdrop scales remain available without host remapping",async()=>{
 const receipt=JSON.parse(readFileSync(new URL("../evidence/qualification/shell-materials/receipt.json",import.meta.url)));
 for(const [name,p] of Object.entries(receipt.profiles)){
  const scheme=name.endsWith("-light")?"light":"dark",kind=name.slice(0,-scheme.length-1),b=nativeShellCapturedBinding(kind,scheme);
  const raw=b.capture.bytes,d=new DataView(raw.buffer);
  eq(b.uniforms.displacementMatrix,Array.from({length:4},(_,i)=>d.getFloat32(48+4*i,true)),0);
  const bounds=p.graph.find(x=>x.startsWith("LAYER 3 CABackdropLayer")).split(" ").slice(-2).map(Number);
  eq(b.geometry.size,bounds,0);
  assert.equal(b.geometry.backdropScale,Number(p.graph.find(x=>x.startsWith("SCALE ")).match(/Optional\(([^)]+)\)/)[1]));
 }
 const q=desktopWidget({scheme:"dark",active:true}),scene=new ContinuousScene(1,1,[.2,.4,.6,1]),source=shellSourceFromScene(scene);
 const view={width:1,height:1,origin:[80,80],samples:1};
 const f=await renderShellFrame(q,scene,view,{backend:"cpu",nativeSource:{...source,mapping:"captured"}});
 assert.ok(f.every(Number.isFinite));
 await assert.rejects(()=>renderShellFrame(q,scene,view,{backend:"cpu",nativeSource:{...source,mapping:"invented"}}),/Invalid shell source mapping/);
});

test("five shell families use the unchanged six-gate evidence standard",()=>{
 const root=new URL("../",import.meta.url);
 const dir=new URL("evidence/qualification/shell-supplements/",root);
 const audit=JSON.parse(readFileSync(new URL("applicability.json",dir)));
 const capture=JSON.parse(readFileSync(new URL("../shell-materials/receipt.json",dir)));
 const hardware=JSON.parse(readFileSync(new URL("apple-m2.json",dir)));
 const appearance=JSON.parse(readFileSync(new URL("../shell-materials/vibrancy-qualification.json",dir)));
 assert.equal(audit.contract,"docs/RELEASE-GATE.md");
 assert.deepEqual(audit.families.map(f=>f.id),["clock-font","notifications","apps","widgets","dock"]);
 assert.equal(audit.target.build,capture.target.build);
 assert.equal(audit.crossComponent.backgroundProfiles,Object.keys(capture.profiles).length);
 assert.equal(audit.crossComponent.bindingJoins,Object.values(capture.profiles).reduce((n,p)=>n+p.joins,0));
 assert.equal(audit.crossComponent.dockGeometryControls,capture.dockGeometry.length);
 assert.equal(audit.crossComponent.fontSizeControls,hardware.font.requests);
 assert.equal(audit.crossComponent.rustJsShellControls,hardware.portableParity.cases);
 assert.equal(audit.crossComponent.appleGpuShellControls,hardware.webgpu.cases);
 assert.equal(audit.crossComponent.appearanceControls,appearance.webgpu.cases);
 assert.equal(audit.crossComponent.vibrancyProfiles,appearance.profiles);
 assert.equal(audit.crossComponent.uniqueVibrancyMatrices,appearance.uniqueMatrices);
 for(const f of audit.families){
  assert.ok(f.portableOrHost.length&&f.operations.length>=2);
  for(const path of f.evidence)assert.ok(readFileSync(new URL(path,dir)).length);
  for(const operation of f.operations)for(const path of operation.consumer)assert.ok(readFileSync(new URL(path,root)).length);
 }
 for(const path of audit.verification)assert.ok(readFileSync(new URL(path,root)).length);
 const gate=JSON.parse(readFileSync(new URL("evidence/release-scope.json",root)));
 assert.equal(gate.gates.length,6);
 assert.ok(gate.gates.find(g=>g.id==="evidence-consistent-fidelity").checks.includes("evidence/qualification/shell-supplements/applicability.json"));
});
