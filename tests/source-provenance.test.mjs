import test from "node:test";
import assert from "node:assert/strict";
import {readFile,readdir,access} from "node:fs/promises";
import {createHash} from "node:crypto";
import {runtimeFiles} from "../scripts/extension-layout.mjs";
import {fileURLToPath} from "node:url";
const root=new URL("../",import.meta.url);
const lensV18Read=p=>readFile(new URL(p,root));
const lensV18Review=JSON.parse(await lensV18Read("evidence/control-segment-lens-v18-successor.json"));
const lensV18Changes=new Map(lensV18Review.changes.map(r=>[r.path,r]));
const lensV17Read=p=>lensV18Read(lensV18Changes.get(p)?.baselineSource??p);
const lensV17Review=JSON.parse(await lensV17Read("evidence/control-segment-lens-v17-successor.json"));
const lensV17Changes=new Map(lensV17Review.changes.map(r=>[r.path,r]));
const lensV16Read=p=>lensV17Read(lensV17Changes.get(p)?.baselineSource??p);
const lensV16Review=JSON.parse(await lensV16Read("evidence/control-segment-lens-v16-successor.json"));
const lensV16Changes=new Map(lensV16Review.changes.map(r=>[r.path,r]));
const lensV12Read=p=>lensV16Read(lensV16Changes.get(p)?.baselineSource??p);
const lensV12Review=JSON.parse(await lensV12Read("evidence/control-segment-lens-v12-successor.json"));
const lensV12Changes=new Map(lensV12Review.changes.map(r=>[r.path,r]));
const lensV11Read=p=>lensV12Read(lensV12Changes.get(p)?.baselineSource??p);
const lensV11Review=JSON.parse(await lensV11Read("evidence/control-segment-lens-v11-successor.json"));
const lensV11Changes=new Map(lensV11Review.changes.map(r=>[r.path,r]));
const lensV10Read=p=>lensV11Read(lensV11Changes.get(p)?.baselineSource??p);
const lensV10Review=JSON.parse(await lensV10Read("evidence/control-segment-lens-v10-successor.json"));
const lensV10Changes=new Map(lensV10Review.changes.map(r=>[r.path,r]));
const lensV9Read=p=>lensV10Read(lensV10Changes.get(p)?.baselineSource??p);
const lensV9Review=JSON.parse(await lensV9Read("evidence/control-segment-lens-v9-successor.json"));
const lensV9Changes=new Map(lensV9Review.changes.map(r=>[r.path,r]));
const lensV8Read=p=>lensV9Read(lensV9Changes.get(p)?.baselineSource??p);
const lensV8Review=JSON.parse(await lensV8Read("evidence/control-segment-lens-v8-successor.json"));
const lensV8Changes=new Map(lensV8Review.changes.map(r=>[r.path,r]));
const lensV7Read=p=>lensV8Read(lensV8Changes.get(p)?.baselineSource??p);
const lensV7Review=JSON.parse(await lensV7Read("evidence/control-segment-lens-v7-successor.json"));
const lensV7Changes=new Map(lensV7Review.changes.map(r=>[r.path,r]));
const lensV6Read=p=>lensV7Read(lensV7Changes.get(p)?.baselineSource??p);
const lensV6Review=JSON.parse(await lensV6Read("evidence/control-segment-lens-v6-successor.json"));
const lensV6Changes=new Map(lensV6Review.changes.map(r=>[r.path,r]));
const lensV5Read=p=>lensV6Read(lensV6Changes.get(p)?.baselineSource??p);
const lensV5Review=JSON.parse(await lensV5Read("evidence/control-segment-lens-v5-successor.json"));
const lensV5Changes=new Map(lensV5Review.changes.map(r=>[r.path,r]));
const lensV4Read=p=>lensV5Read(lensV5Changes.get(p)?.baselineSource??p);
const lensV4Review=JSON.parse(await lensV4Read("evidence/control-segment-lens-v4-successor.json"));
const lensV4Changes=new Map(lensV4Review.changes.map(r=>[r.path,r]));
const lensV3Read=p=>lensV4Read(lensV4Changes.get(p)?.baselineSource??p);
const lensV3Review=JSON.parse(await lensV3Read("evidence/control-segment-lens-v3-successor.json"));
const lensV3Changes=new Map(lensV3Review.changes.map(r=>[r.path,r]));
const lensV2Read=p=>lensV3Read(lensV3Changes.get(p)?.baselineSource??p);
const lensV2Review=JSON.parse(await lensV2Read("evidence/control-segment-lens-v2-successor.json"));
const lensV2Changes=new Map(lensV2Review.changes.map(r=>[r.path,r]));
const lensRead=p=>lensV2Read(lensV2Changes.get(p)?.baselineSource??p);
const lensReview=JSON.parse(await lensRead("evidence/control-segment-lens-v1-successor.json"));
const lensChanges=new Map(lensReview.changes.map(r=>[r.path,r]));
const liftOptRead=p=>lensRead(lensChanges.get(p)?.baselineSource??p);
const liftOptReview=JSON.parse(await liftOptRead("evidence/control-lift-portal-optimization.json"));
const liftOptChanges=new Map(liftOptReview.changes.map(r=>[r.path,r]));
const liftV3Read=p=>liftOptRead(liftOptChanges.get(p)?.baselineSource??p);
const liftV3Review=JSON.parse(await liftV3Read("evidence/control-lift-portal-v3-successor.json"));
const liftV3Changes=new Map(liftV3Review.changes.map(r=>[r.path,r]));
const liftV2Read=p=>liftV3Read(liftV3Changes.get(p)?.baselineSource??p);
const liftV2Review=JSON.parse(await liftV2Read("evidence/control-lift-portal-v2-successor.json"));
const liftV2Changes=new Map(liftV2Review.changes.map(r=>[r.path,r]));
const liftRead=p=>liftV2Read(liftV2Changes.get(p)?.baselineSource??p);
const liftReview=JSON.parse(await liftRead("evidence/control-lift-portal-v1-successor.json"));
const liftChanges=new Map(liftReview.changes.map(r=>[r.path,r]));
const interactiveRead=p=>liftRead(liftChanges.get(p)?.baselineSource??p);
const interactive=JSON.parse(await interactiveRead("evidence/control-interactive-execution-successor.json"));
const interactiveChanges=new Map(interactive.changes.map(r=>[r.path,r]));
const renderRead=p=>interactiveRead(interactiveChanges.get(p)?.baselineSource??p);
const renderReview=JSON.parse(await renderRead("evidence/control-render-performance-v6-successor.json"));
const renderChanges=new Map(renderReview.changes.map(r=>[r.path,r]));
const v6Read=p=>renderRead(renderChanges.get(p)?.baselineSource??p);
const v6Review=JSON.parse(await v6Read("evidence/control-solid-menu-successor.json"));
const v6Changes=new Map(v6Review.changes.map(r=>[r.path,r]));
const performanceRead=p=>v6Read(v6Changes.get(p)?.baselineSource??p);
const performanceReview=JSON.parse(await performanceRead("evidence/control-package-performance-successor.json"));
const performanceChanges=new Map(performanceReview.changes.map(r=>[r.path,r]));
const bindingRead=p=>performanceRead(performanceChanges.get(p)?.baselineSource??p);
const bindingReview=JSON.parse(await bindingRead("evidence/control-active-feedback-binding-successor.json"));
const bindingChanges=new Map(bindingReview.changes.map(r=>[r.path,r]));
const frontierRead=p=>bindingRead(bindingChanges.get(p)?.baselineSource??p);
const frontier=JSON.parse(await frontierRead("evidence/control-frontier-successor.json"));
const frontierChanges=new Map(frontier.changes.map(r=>[r.path,r]));
const fidelityRead=p=>frontierRead(frontierChanges.get(p)?.baselineSource??p);
const fidelityUI=JSON.parse(await fidelityRead("evidence/turnkey-fidelity-successor.json"));
const fidelityChanges=new Map(fidelityUI.changes.map(r=>[r.path,r]));
const latestRead=p=>fidelityRead(fidelityChanges.get(p)?.baselineSource??p);
const zoomUI=JSON.parse(await latestRead("evidence/turnkey-zoom-successor.json"));
const zoomChanges=new Map(zoomUI.changes.map(r=>[r.path,r]));
const currentRead=p=>latestRead(zoomChanges.get(p)?.baselineSource??p);
const publicUI=JSON.parse(await currentRead("evidence/turnkey-public-successor.json"));
const publicChanges=new Map(publicUI.changes.map(r=>[r.path,r]));
const actualRead=p=>currentRead(publicChanges.get(p)?.baselineSource??p);
const turnkey=JSON.parse(await actualRead("evidence/turnkey-interface-successor.json"));
const turnkeyChanges=new Map(turnkey.changes.map(r=>[r.path,r]));
const liveRead=p=>actualRead(turnkeyChanges.get(p)?.baselineSource??p);
const portableHost=JSON.parse(await liveRead("evidence/portable-host-successor.json"));
const hostChanges=new Map(portableHost.changes.map(r=>[r.path,r]));
const rawRead=p=>liveRead(hostChanges.get(p)?.baselineSource??p);
const menu=JSON.parse(await rawRead("evidence/control-menu-successor.json"));
const menuChanges=new Map(menu.changes.map(r=>[r.path,r]));
const preMenuRead=p=>rawRead(menuChanges.get(p)?.baselineSource??p);
const segment=JSON.parse(await preMenuRead("evidence/control-segment-motion-successor.json"));
const segmentChanges=new Map(segment.changes.map(r=>[r.path,r]));
const preSegmentRead=p=>preMenuRead(segmentChanges.get(p)?.baselineSource??p);
const feedback=JSON.parse(await preSegmentRead("evidence/control-feedback-successor.json"));
const feedbackChanges=new Map(feedback.changes.map(r=>[r.path,r]));
const preFeedbackRead=p=>preSegmentRead(feedbackChanges.get(p)?.baselineSource??p);
const motion=JSON.parse(await preFeedbackRead("evidence/control-motion-successor.json"));
const motionChanges=new Map(motion.changes.map(r=>[r.path,r]));
const preMotionRead=p=>preFeedbackRead(motionChanges.get(p)?.baselineSource??p);
const constituent=JSON.parse(await preMotionRead("evidence/control-constituent-successor.json"));
const constituentChanges=new Map(constituent.changes.map(r=>[r.path,r]));
const read=p=>preMotionRead(constituentChanges.get(p)?.baselineSource??p);
const json=async p=>JSON.parse(await read(p));
const blob=b=>createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex");
test("mounted execution successor preserves and binds exact predecessor and candidate bytes",async()=>{
 assert.equal(interactive.parent,"9d4366469ec102db266171737b1bddc95d0b2ade");
 assert.equal(interactive.previousReview,"evidence/control-render-performance-v6-successor.json");
 assert.deepEqual([...interactiveChanges.keys()].sort(),["web/air-mip-source.mjs","web/air-optics-gpu.mjs","web/api-core.mjs","web/control-gpu.mjs","web/gpu-batch.mjs","web/native-appearance-gpu.mjs","web/native-controls.mjs","web/presentation.mjs","web/shell-native-material.mjs","web/ui.mjs"]);
 assert.deepEqual(interactive.additions.map(r=>r.path),["web/control-execution.mjs"]);
 assert.equal(interactive.changes.length,interactiveChanges.size);
 for(const r of [...interactive.changes,...interactive.additions]){
  const bytes=await interactiveRead(r.path);
  assert.equal(blob(bytes),r.gitBlob,r.path);assert.deepEqual(bytes,await interactiveRead(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor),r.path);
  assert.ok(r.scope.length>40);assert.ok((await interactiveRead(r.evidence)).length>0);
  if(r.baselineSource){assert.equal(blob(await renderRead(r.path)),r.priorGitBlob,r.path);assert.equal(r.classification,"lossless-optimization");}
  else assert.equal(r.classification,"portable");
 }
});
test("frame-local control optimization retains the v6 native-fidelity source and exact predecessor oracle",async()=>{
 assert.equal(renderReview.parent,"2fdec7ced06483a8034c03a16707bd2e557527de");
 assert.equal(renderReview.previousReview,"evidence/control-solid-menu-successor.json");
 assert.deepEqual([...renderChanges.keys()].sort(),["rust/native_controls.rs","web/native-controls.mjs"]);
 assert.equal(renderReview.changes.length,renderChanges.size);
 for(const r of renderReview.changes){
  const prior=v6Review.changes.find(x=>x.path===r.path);
  assert.equal(r.priorGitBlob,prior.gitBlob);assert.equal(r.baselineSource,prior.reviewedSource);
  assert.equal(blob(await renderRead(r.baselineSource)),r.priorGitBlob,r.path);
  const bytes=await renderRead(r.path);assert.equal(blob(bytes),r.gitBlob,r.path);
  assert.deepEqual(bytes,await renderRead(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor));
  assert.equal(r.classification,"lossless-optimization");assert.ok(r.scope.length>40);
  assert.ok((await renderRead(r.evidence)).length>0);
 }
 const old=(await renderRead(renderChanges.get("rust/native_controls.rs").baselineSource)).toString("utf8");
 const hit=old.slice(old.indexOf("pub fn hit_test("),old.indexOf("fn decode_hex(",old.indexOf("pub fn hit_test("))).replace("pub fn hit_test","pub(super) fn hit_test");
 const frame=old.slice(old.indexOf("fn render_frame_impl("),old.indexOf("#[cfg(test)]\nmod adaptive_button_face_tests")).replace("fn render_frame_impl","pub(super) fn render_frame_impl");
 const reviewed=(await renderRead("rust/native_controls.rs")).toString("utf8");
 const marker="mod control_render_predecessor_test {\n",start=reviewed.indexOf(marker)+marker.length,end=reviewed.indexOf("\n}\n#[cfg(test)]\nmod prepared_render_tests",start);
 assert.ok(start>=marker.length&&end>start);
 const extracted=reviewed.slice(start,end).split("\n").map(l=>l.startsWith("    ")?l.slice(4):l).join("\n");
 assert.equal(extracted.trimEnd(),("// Exact predecessor functions, test-only; source archive verified by JS.\nuse super::*;\n"+hit+frame).trimEnd());
});
test("solid paint and menu viewport successor preserves the complete historical chain",async()=>{
 assert.equal(v6Review.parent,"112fdf7d13a86010c400009fcc922ae0f0f1c6d0");
 assert.equal(v6Review.previousReview,"evidence/control-package-performance-successor.json");
 assert.deepEqual([...v6Changes.keys()].sort(),["rust/native_controls.rs","types/index.d.mts","web/native-controls.mjs","web/ui.mjs"]);
 assert.equal(v6Review.changes.length,v6Changes.size);
 for(const r of v6Review.changes){
  const prior=performanceReview.changes.find(x=>x.path===r.path);
  if(prior){assert.equal(r.priorGitBlob,prior.gitBlob);assert.equal(r.baselineSource,prior.reviewedSource);}
  assert.equal(blob(await v6Read(r.baselineSource)),r.priorGitBlob,r.path);
  const bytes=await v6Read(r.path);assert.equal(blob(bytes),r.gitBlob,r.path);
  assert.deepEqual(bytes,await v6Read(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor));
  assert.equal(r.classification,"bounded-native");assert.ok(r.scope.length>40);
  assert.ok((await v6Read(r.evidence)).length>0);
 }
});
test("control preparation optimization preserves all preceding reviewed sources",async()=>{
 assert.equal(performanceReview.parent,"60556486f619d625b5ddecb30f2be6add7c27aa8");
 assert.equal(performanceReview.previousReview,"evidence/control-active-feedback-binding-successor.json");
 assert.deepEqual([...performanceChanges.keys()].sort(),["rust/native_controls.rs","web/native-controls.mjs"]);
 assert.equal(performanceReview.changes.length,performanceChanges.size);
 for(const r of performanceReview.changes){
  const prior=bindingReview.changes.find(x=>x.path===r.path);
  assert.equal(r.priorGitBlob,prior.gitBlob);assert.equal(r.baselineSource,prior.reviewedSource);
  assert.equal(blob(await performanceRead(r.baselineSource)),r.priorGitBlob,r.path);
  const bytes=await performanceRead(r.path);assert.equal(blob(bytes),r.gitBlob,r.path);
  assert.deepEqual(bytes,await performanceRead(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor));
  assert.equal(r.classification,"lossless-optimization");assert.ok(r.scope.length>40);
  assert.ok((await performanceRead(r.evidence)).length>0);
 }
});
test("active feedback binding preserves all preceding reviewed sources",async()=>{
 assert.equal(bindingReview.parent,"1a22493c52f1a10463dc24c5f94b32664c56ac28");
 assert.equal(bindingReview.previousReview,"evidence/control-frontier-successor.json");
 assert.deepEqual([...bindingChanges.keys()].sort(),["rust/native_controls.rs","web/native-controls.mjs"]);
 assert.equal(bindingReview.changes.length,bindingChanges.size);
 for(const r of bindingReview.changes){
  const prior=frontier.changes.find(x=>x.path===r.path);
  assert.equal(r.priorGitBlob,prior.gitBlob);assert.equal(r.baselineSource,prior.reviewedSource);
  assert.equal(blob(await bindingRead(r.baselineSource)),r.priorGitBlob,r.path);
  const bytes=await bindingRead(r.path);assert.equal(blob(bytes),r.gitBlob,r.path);
  assert.deepEqual(bytes,await bindingRead(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor));
  assert.equal(r.classification,"bounded-native");assert.ok(r.scope.length>40);
  assert.ok((await bindingRead(r.evidence)).length>0);
 }
});
test("native control frontier preserves all preceding reviewed sources",async()=>{
 assert.equal(frontier.parent,"701c03bb605d25c8dd4c6e88e60c4fd9db8214b3");
 assert.equal(frontier.previousReview,"evidence/turnkey-fidelity-successor.json");
 assert.deepEqual([...frontierChanges.keys()].sort(),["rust/native_controls.rs","web/native-controls.mjs"]);
 assert.equal(frontier.changes.length,frontierChanges.size);
 for(const r of frontier.changes){
  const prior=[...fidelityUI.changes,...menu.changes].find(x=>x.path===r.path);
  assert.equal(r.priorGitBlob,prior.gitBlob);assert.equal(r.baselineSource,prior.reviewedSource);
  assert.equal(blob(await frontierRead(r.baselineSource)),r.priorGitBlob,r.path);
  const bytes=await frontierRead(r.path);assert.equal(blob(bytes),r.gitBlob,r.path);
  assert.deepEqual(bytes,await frontierRead(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor));
  assert.equal(r.classification,"bounded-native");assert.ok(r.scope.length>40);
  assert.ok((await frontierRead(r.evidence)).length>0);
 }
});
test("mounted native-fidelity successor preserves all previous reviews",async()=>{
 assert.equal(fidelityUI.parent,"6318d62f09230792920f602ca777130517fe20d5");
 assert.equal(fidelityUI.previousReview,"evidence/turnkey-zoom-successor.json");
 assert.deepEqual([...fidelityChanges.keys()].sort(),["types/index.d.mts","types/ui.d.mts","web/control-gpu.mjs","web/native-controls.mjs","web/ui.mjs"]);
 assert.equal(fidelityUI.changes.length,fidelityChanges.size);
 for(const r of fidelityUI.changes){
  const prior=[...zoomUI.changes,...publicUI.changes,...turnkey.changes,...turnkey.additions].find(x=>x.path===r.path);
  if(prior){assert.equal(r.priorGitBlob,prior.gitBlob);assert.equal(r.baselineSource,prior.reviewedSource);}
  else{assert.equal(r.path,"web/control-gpu.mjs");assert.equal(r.priorGitBlob,"fd50e08ec2c56a650f1ed24621d17c57f57494be");}
  assert.equal(blob(await fidelityRead(r.baselineSource)),r.priorGitBlob,r.path);
  const bytes=await fidelityRead(r.path);
  assert.equal(blob(bytes),r.gitBlob,r.path);assert.deepEqual(bytes,await fidelityRead(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor));assert.ok(r.scope.length>40);
  assert.equal(r.classification,"maintenance");assert.ok((await fidelityRead(r.evidence)).length>0);
 }
});
test("mounted zoom successor preserves the earlier reviewed interfaces",async()=>{
 assert.equal(zoomUI.parent,"4e7dfd22f2392f1d354ec92aa52d705d931af2d3");
 assert.equal(zoomUI.previousReview,"evidence/turnkey-public-successor.json");
 assert.deepEqual([...zoomChanges.keys()].sort(),["types/index.d.mts","types/ui.d.mts","web/presentation.mjs","web/ui.mjs"]);
 assert.equal(zoomUI.changes.length,zoomChanges.size);
 for(const r of zoomUI.changes){
  const previous=[...publicUI.changes,...turnkey.changes,...turnkey.additions].find(x=>x.path===r.path);
  assert.equal(r.priorGitBlob,previous.gitBlob);assert.equal(r.baselineSource,previous.reviewedSource);
  assert.equal(blob(await latestRead(r.baselineSource)),r.priorGitBlob,r.path);
  const bytes=await latestRead(r.path);
  assert.equal(blob(bytes),r.gitBlob,r.path);assert.deepEqual(bytes,await latestRead(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor));assert.ok(r.scope.length>40);
  assert.equal(r.classification,"maintenance");assert.ok((await latestRead(r.evidence)).length>0);
 }
});
test("public mounted interface successor preserves the first turnkey review",async()=>{
 assert.equal(publicUI.parent,"5d78cbf790fafea2ae20be46fdf6978d2b5d747d");
 assert.equal(publicUI.previousReview,"evidence/turnkey-interface-successor.json");
 assert.deepEqual([...publicChanges.keys()].sort(),["types/ui.d.mts","web/ui.mjs"]);
 assert.equal(publicUI.changes.length,publicChanges.size);
 for(const r of publicUI.changes){
  const previous=turnkey.additions.find(x=>x.path===r.path);
  assert.equal(r.priorGitBlob,previous.gitBlob);assert.equal(r.baselineSource,previous.reviewedSource);
  assert.equal(blob(await currentRead(r.baselineSource)),r.priorGitBlob,r.path);
  const bytes=await currentRead(r.path);
  assert.equal(blob(bytes),r.gitBlob,r.path);assert.deepEqual(bytes,await currentRead(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor));assert.ok(r.scope.length>40);
  assert.equal(r.classification,"maintenance");assert.ok((await currentRead(r.evidence)).length>0);
 }
});
test("turnkey successor covers exactly the new host modules and reviewed updates",async()=>{
 assert.equal(turnkey.parent,"aa9499d1301a39f6a9083a826bb95616905337e2");
 assert.equal(turnkey.previousReview,"evidence/portable-host-successor.json");
 assert.equal(turnkeyChanges.size,turnkey.changes.length);
 assert.deepEqual([...turnkeyChanges.keys()].sort(),["package.json","types/index.d.mts","web/index.mjs","web/native-controls.mjs","web/presentation.mjs"]);
 assert.deepEqual(turnkey.additions.map(r=>r.path).sort(),["types/ui.d.mts","web/ui.mjs"]);
 const previous=await json("evidence/source-provenance.json");
 const history=[...previous.modules,...(await json("evidence/control-successor.json")).additions,...portableHost.additions];
 for(const r of [...turnkey.changes,...turnkey.additions]){
  const bytes=await actualRead(r.path),lines=bytes.toString("utf8").split("\n");
  assert.equal(blob(bytes),r.gitBlob,r.path);
  assert.deepEqual(bytes,await actualRead(r.reviewedSource),r.path);
  assert.ok(r.anchor&&lines[r.line-1].includes(r.anchor),r.path);
  assert.ok(r.scope.length>40,r.path);await access(new URL(r.evidence,root));
  assert.equal(r.classification,r.baselineSource?"maintenance":"portable");
  assert.equal(history.some(m=>m.path===r.path),!!r.baselineSource,r.path);
  if(r.baselineSource)assert.equal(blob(await actualRead(r.baselineSource)),r.priorGitBlob,r.path);
 }
});
test("portable host successor admits exact reviewed additive API and preserves preceding reviews",async()=>{
 assert.equal(portableHost.parent,"e079e8544be1dd94803c40686a2be7308331edef");
 assert.equal(portableHost.previousReview,"evidence/control-menu-successor.json");
 assert.deepEqual([...hostChanges.keys()].sort(),["types/api-rendering-webgpu.d.mts","types/index.d.mts","web/api-rendering-webgpu.mjs","web/index.mjs"]);
 assert.equal(portableHost.changes.length,hostChanges.size);
 assert.deepEqual(portableHost.additions.map(r=>r.path),["web/portable-fragment-host.mjs"]);
 for(const r of [...portableHost.changes,...portableHost.additions]){
  const bytes=await liveRead(r.path);
  assert.equal(blob(bytes),r.gitBlob,r.path);
  assert.deepEqual(bytes,await liveRead(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor),r.path);
  assert.ok(r.scope.length>40);assert.ok((await liveRead(r.evidence)).length>0);
  assert.equal(r.classification,r.baselineSource?"maintenance":"portable");
  if(r.baselineSource){
   const prior=await liveRead(r.baselineSource);
   assert.equal(blob(prior),r.priorGitBlob,r.path);
   // The preceding source is still checked by the historical review chain.
   // Only the two additive portable host exports/declarations may differ.
   const oldText=prior.toString("utf8");
   const newText=bytes.toString("utf8");
   const strip=text=>text.split("\n").filter(l=>!l.includes("specializePortableFragmentSources")&&!l.includes("sharePortableFragmentOutputs")).join("\n");
   if(r.path==="types/api-rendering-webgpu.d.mts"){
    assert.equal(newText.replace(",specializePortableFragmentSources,sharePortableFragmentOutputs",""),oldText);
   }else assert.equal(strip(newText),strip(oldText),r.path);
  }
 }
});
test("menu successor preserves exact preceding source reviews",async()=>{
 assert.equal(menuChanges.size,menu.changes.length);
 for(const r of menu.changes){
  const old=segmentChanges.get(r.path)??feedbackChanges.get(r.path);
  assert.ok(old,r.path);assert.equal(r.priorGitBlob,old.gitBlob);assert.equal(r.baselineSource,old.reviewedSource);
  assert.equal(blob(await rawRead(r.baselineSource)),r.priorGitBlob);
  const bytes=await rawRead(r.path);assert.equal(blob(bytes),r.gitBlob,r.path);assert.deepEqual(bytes,await rawRead(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor));assert.ok(r.scope.length>40);
  assert.equal(r.classification,"bounded-native");assert.ok((await rawRead(r.evidence)).length>0);
 }
});
test("segment motion successor preserves exact feedback source review",async()=>{
 assert.equal(segmentChanges.size,segment.changes.length);
 for(const r of segment.changes){
  const old=feedbackChanges.get(r.path);
  assert.ok(old,r.path);assert.equal(r.priorGitBlob,old.gitBlob);assert.equal(r.baselineSource,old.reviewedSource);
  assert.equal(blob(await rawRead(r.baselineSource)),r.priorGitBlob);
  const bytes=await preMenuRead(r.path);assert.equal(blob(bytes),r.gitBlob,r.path);assert.deepEqual(bytes,await rawRead(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor));assert.ok(r.scope.length>40);
  assert.equal(r.classification,"bounded-native");assert.ok((await rawRead(r.evidence)).length>0);
 }
});
test("feedback successor preserves preceding exact source reviews",async()=>{
 const previous=JSON.parse(await rawRead("evidence/control-successor.json"));
 assert.equal(feedbackChanges.size,feedback.changes.length);
 for(const r of feedback.changes){
  const old=motionChanges.get(r.path)??constituentChanges.get(r.path)??previous.changes.find(p=>p.path===r.path);
  assert.ok(old,r.path);assert.equal(r.priorGitBlob,old.gitBlob);assert.equal(r.baselineSource,old.reviewedSource);
  assert.equal(blob(await rawRead(r.baselineSource)),r.priorGitBlob);
  const bytes=await preSegmentRead(r.path);assert.equal(blob(bytes),r.gitBlob,r.path);assert.deepEqual(bytes,await rawRead(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor));assert.ok(r.scope.length>40);
  assert.equal(r.classification,"bounded-native");assert.ok((await rawRead(r.evidence)).length>0);
 }
});
test("motion successor preserves the exact preceding constituent source review",async()=>{
 assert.equal(motionChanges.size,motion.changes.length);
 for(const r of motion.changes){
  const old=constituentChanges.get(r.path);
  assert.ok(old,r.path);assert.equal(r.priorGitBlob,old.gitBlob);assert.equal(r.baselineSource,old.reviewedSource);
  assert.equal(blob(await rawRead(r.baselineSource)),r.priorGitBlob);
  const bytes=await preFeedbackRead(r.path);assert.equal(blob(bytes),r.gitBlob,r.path);assert.deepEqual(bytes,await rawRead(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor));assert.ok(r.scope.length>40);
  assert.equal(r.classification,"bounded-native");assert.ok((await rawRead(r.evidence)).length>0);
 }
});
test("constituent successor extends rather than replaces historical source bindings",async()=>{
 const previous=JSON.parse(await rawRead("evidence/control-successor.json"));
 assert.equal(constituentChanges.size,constituent.changes.length);
 for(const r of constituent.changes){
  const old=previous.changes.find(p=>p.path===r.path);
  assert.ok(old,r.path);assert.equal(r.priorGitBlob,old.gitBlob);assert.equal(r.baselineSource,old.reviewedSource);
  assert.equal(blob(await rawRead(r.baselineSource)),r.priorGitBlob);
  const bytes=await preMotionRead(r.path);assert.equal(blob(bytes),r.gitBlob,r.path);assert.deepEqual(bytes,await preMotionRead(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor));assert.ok(r.scope.length>40);
  assert.ok(["maintenance","bounded-native"].includes(r.classification));assert.ok((await rawRead(r.evidence)).length>0);
 }
});
test("all runtime modules and typed entrypoints have exact source-bound assumption coverage",async()=>{
 const p=await json("evidence/source-provenance.json"),baseline=await json("evidence/release-baseline.json");
 const successor=await json("evidence/control-successor.json"),changes=new Map(successor.changes.map(r=>[r.path,r])),added=new Map(successor.additions.map(r=>[r.path,r]));
 assert.equal(changes.size,successor.changes.length);assert.equal(added.size,successor.additions.length);
 for(const r of changes.values())assert.ok(p.modules.some(m=>m.path===r.path),r.path);
 for(const r of added.values())assert.ok(!p.modules.some(m=>m.path===r.path),r.path);
 const expected=["Cargo.toml","Cargo.lock","package.json","extensions.json",...await runtimeFiles(fileURLToPath(root),["web","rust","demo","types"])];
 assert.deepEqual([...p.modules,...successor.additions,...portableHost.additions,...turnkey.additions,...interactive.additions,...lensReview.additions].map(x=>x.path).sort(),expected.sort());
 for(const m of p.modules){
  const bytes=await read(changes.get(m.path)?.baselineSource??m.path),lines=bytes.toString("utf8").split("\n");
  assert.equal(blob(bytes),m.gitBlob,m.path);
  assert.ok(m.anchor&&lines[m.line-1].includes(m.anchor),m.path);
  assert.ok(["bounded-native","mixed","portable","host","diagnostic","maintenance","authored-extension"].includes(m.classification));
  assert.ok(m.scope.length>40,m.path);
 }
 for(const m of [...successor.changes,...successor.additions]){
  const bytes=await read(m.path),lines=bytes.toString("utf8").split("\n");
  assert.equal(blob(bytes),m.gitBlob,m.path);assert.deepEqual(bytes,await read(m.reviewedSource),m.path);
  assert.ok(m.anchor&&lines[m.line-1].includes(m.anchor),m.path);
  assert.ok(["bounded-native","mixed","portable","host","diagnostic","maintenance","authored-extension"].includes(m.classification));
  assert.ok(m.scope.length>40);await access(new URL(m.evidence,root));
 }
 assert.ok(baseline.annotations.length>=85);
});
test("only the six specified release gates remain, each with existing verification",async()=>{
 const r=await json("evidence/release-scope.json");
 assert.deepEqual(r.gates.map(g=>g.id),["resolution-independence","evidence-consistent-fidelity","public-interface","source-provenance","parity-production","general-maintenance"]);
 for(const gate of r.gates){assert.ok(gate.checks.length>=3);for(const p of gate.checks)await access(new URL(p,root));}
});

test("LiftPortal bounded-native successor binds preserved predecessor and exact candidate",async()=>{
 assert.equal(liftReview.parent,"f936a697dce9c4ccd49a47fa8b578ffa4a24cc85");
 assert.equal(liftReview.previousReview,"evidence/control-interactive-execution-successor.json");
 assert.equal(liftChanges.size,5);
 assert.deepEqual([...liftChanges.keys()].sort(),["rust/air_optics.rs","rust/native_controls.rs","web/air-optics-gpu.mjs","web/air-optics.mjs","web/native-controls.mjs"]);
 for(const r of liftReview.changes){
  const old=await interactiveRead(r.path),candidate=await liftRead(r.path);
  assert.equal(blob(old),r.priorGitBlob,r.path);
  assert.equal(blob(candidate),r.gitBlob,r.path);
  assert.deepEqual(candidate,await liftRead(r.reviewedSource),r.path);
  assert.ok(candidate.toString("utf8").split("\n")[r.line-1].includes(r.anchor),r.path);
  assert.equal(r.classification,"bounded-native");
  assert.ok(r.scope.length>40);
  assert.ok((await liftRead(r.evidence)).length>0);
 }
});

test("LiftPortal V2 retains predecessor and binds exact research successor",async()=>{
 assert.equal(liftV2Review.parent,"189a459d3f65b27a251a2d2d82a4f0352929ad6e");
 assert.equal(liftV2Review.previousReview,"evidence/control-lift-portal-v1-successor.json");
 assert.deepEqual([...liftV2Changes.keys()].sort(),["rust/native_controls.rs","web/native-controls.mjs"]);
 for(const r of liftV2Review.changes){
  const old=await liftRead(r.path),candidate=await liftV2Read(r.path);
  assert.equal(blob(old),r.priorGitBlob,r.path);
  assert.equal(blob(candidate),r.gitBlob,r.path);
  assert.deepEqual(candidate,await liftV2Read(r.reviewedSource),r.path);
  assert.ok(candidate.toString("utf8").split("\n")[r.line-1].includes(r.anchor),r.path);
  assert.equal(r.classification,"bounded-native");
  assert.ok((await liftV2Read(r.evidence)).length>0);
 }
});

test("LiftPortal V3 binds retained predecessor and candidate",async()=>{
 assert.equal(liftV3Review.parent,"fb979a83070460eca47d86e9fcebb294c0a41834");
 assert.equal(liftV3Review.previousReview,"evidence/control-lift-portal-v2-successor.json");
 assert.deepEqual([...liftV3Changes.keys()].sort(),["rust/native_controls.rs","web/native-controls.mjs"]);
 for(const r of liftV3Review.changes){
  const old=await liftV2Read(r.path),candidate=await liftV3Read(r.path);
  assert.equal(blob(old),r.priorGitBlob,r.path);assert.equal(blob(candidate),r.gitBlob,r.path);
  assert.deepEqual(candidate,await liftV3Read(r.reviewedSource),r.path);
  assert.ok(candidate.toString("utf8").split("\n")[r.line-1].includes(r.anchor));assert.equal(r.classification,"bounded-native");
 }
});

test("LiftPortal optimization retains exact predecessor and reviewed sources",async()=>{
 assert.equal(liftOptReview.parent,"76d482940e2347e1f3153d920988d279343cc252");
 assert.equal(liftOptReview.previousReview,"evidence/control-lift-portal-v3-successor.json");
 assert.deepEqual([...liftOptChanges.keys()].sort(),["rust/native_controls.rs","web/native-controls.mjs"]);
 for(const r of liftOptReview.changes){
  const old=await liftV3Read(r.path),candidate=await liftOptRead(r.path);
  assert.equal(blob(old),r.priorGitBlob,r.path);assert.equal(blob(candidate),r.gitBlob,r.path);
  assert.deepEqual(candidate,await liftOptRead(r.reviewedSource),r.path);
  assert.ok(candidate.toString("utf8").split("\n")[r.line-1].includes(r.anchor));assert.equal(r.classification,"lossless-optimization");
 }
});

test("UIKit lens V1 binds exact predecessors and bounded native additions",async()=>{
 assert.equal(lensReview.parent,"1575bc06567b8d65d734b4ca05eacf75b714875a");
 assert.equal(lensReview.previousReview,"evidence/control-lift-portal-optimization.json");
 assert.deepEqual([...lensChanges.keys()].sort(),["rust/lib.rs","types/api-components-controls.d.mts","types/index.d.mts","web/api-components-controls.mjs","web/index.mjs"]);
 assert.deepEqual(lensReview.additions.map(r=>r.path).sort(),["rust/segment_lens_v1.rs","web/segment-lens-v1.mjs"]);
 for(const r of [...lensReview.changes,...lensReview.additions]){
  const bytes=await lensRead(r.path);
  assert.equal(blob(bytes),r.gitBlob,r.path);assert.deepEqual(bytes,await lensRead(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor),r.path);
  if(r.baselineSource)assert.equal(blob(await liftOptRead(r.path)),r.priorGitBlob,r.path);
  assert.equal(r.classification,"bounded-native");assert.ok((await lensRead(r.evidence)).length>0);
 }
});

test("UIKit lens V2 binds the exact phase-conditioned scalar successor",async()=>{
 assert.equal(lensV2Review.parent,"b9185111b3d9660d0a45ffad93a2055db36a5293");
 assert.equal(lensV2Review.previousReview,"evidence/control-segment-lens-v1-successor.json");
 assert.deepEqual([...lensV2Changes.keys()].sort(),["rust/lib.rs","rust/segment_lens_v1.rs","types/api-components-controls.d.mts","types/index.d.mts","web/api-components-controls.mjs","web/index.mjs","web/segment-lens-v1.mjs"]);
 for(const r of lensV2Review.changes){
  const bytes=await lensV2Read(r.path);
  assert.equal(blob(bytes),r.gitBlob,r.path);assert.deepEqual(bytes,await lensV2Read(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor),r.path);
  assert.equal(blob(await lensRead(r.path)),r.priorGitBlob,r.path);
  assert.equal(r.classification,"bounded-native");assert.ok((await lensV2Read(r.evidence)).length>0);
 }
});

test("UIKit lens V3 binds the explicit-hit model lifecycle successor",async()=>{
 assert.equal(lensV3Review.parent,"991c7fa91d303bfbe5dbbb07cd42b095ebabb17a");
 assert.equal(lensV3Review.previousReview,"evidence/control-segment-lens-v2-successor.json");
 assert.deepEqual([...lensV3Changes.keys()].sort(),["rust/lib.rs","rust/segment_lens_v1.rs","types/api-components-controls.d.mts","types/index.d.mts","web/api-components-controls.mjs","web/index.mjs","web/segment-lens-v1.mjs"]);
 for(const r of lensV3Review.changes){
  const bytes=await lensV3Read(r.path);
  assert.equal(blob(bytes),r.gitBlob,r.path);assert.deepEqual(bytes,await lensV3Read(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor),r.path);
  assert.equal(blob(await lensV2Read(r.path)),r.priorGitBlob,r.path);
  assert.equal(r.classification,"bounded-native");assert.ok((await lensV3Read(r.evidence)).length>0);
 }
});

test("UIKit lens V4 binds explicit native displacement warp successor",async()=>{
 assert.equal(lensV4Review.parent,"de2a93f017689f95c118577694b6ff22d2b0a8de");
 assert.equal(lensV4Review.previousReview,"evidence/control-segment-lens-v3-successor.json");
 assert.deepEqual([...lensV4Changes.keys()].sort(),["rust/lib.rs", "rust/segment_lens_v1.rs", "types/api-components-controls.d.mts", "types/index.d.mts", "web/api-components-controls.mjs", "web/index.mjs", "web/segment-lens-v1.mjs"]);
 for(const r of lensV4Review.changes){
  const bytes=await lensV4Read(r.path);
  assert.equal(blob(bytes),r.gitBlob,r.path);assert.deepEqual(bytes,await lensV4Read(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor),r.path);
  assert.equal(blob(await lensV3Read(r.path)),r.priorGitBlob,r.path);
  assert.equal(r.classification,"bounded-native");assert.ok((await lensV4Read(r.evidence)).length>0);
 }
});

test("UIKit lens V5 binds explicit native displacement profile successor",async()=>{
 assert.equal(lensV5Review.parent,"761855d9cb9f17c738703fa19a75552419343633");
 assert.equal(lensV5Review.previousReview,"evidence/control-segment-lens-v4-successor.json");
 assert.deepEqual([...lensV5Changes.keys()].sort(),["rust/lib.rs", "rust/segment_lens_v1.rs", "types/api-components-controls.d.mts", "types/index.d.mts", "web/api-components-controls.mjs", "web/index.mjs", "web/segment-lens-v1.mjs"]);
 for(const r of lensV5Review.changes){
  const bytes=await lensV5Read(r.path);
  assert.equal(blob(bytes),r.gitBlob,r.path);assert.deepEqual(bytes,await lensV5Read(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor),r.path);
  assert.equal(blob(await lensV4Read(r.path)),r.priorGitBlob,r.path);
  assert.equal(r.classification,"bounded-native");assert.ok((await lensV5Read(r.evidence)).length>0);
 }
});

test("UIKit lens V6 binds native hit and explicit host motion preview successor",async()=>{
 assert.equal(lensV6Review.parent,"90bc7971d1cc2fc728c6632cf4072a2ede877735");
 assert.equal(lensV6Review.previousReview,"evidence/control-segment-lens-v5-successor.json");
 assert.deepEqual([...lensV6Changes.keys()].sort(),["rust/lib.rs", "rust/segment_lens_v1.rs", "types/api-components-controls.d.mts", "types/index.d.mts", "types/ui.d.mts", "web/api-components-controls.mjs", "web/index.mjs", "web/segment-lens-v1.mjs", "web/ui.mjs"]);
 for(const r of lensV6Review.changes){
  const bytes=await lensV6Read(r.path);
  assert.equal(blob(bytes),r.gitBlob,r.path);assert.deepEqual(bytes,await lensV6Read(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor),r.path);
  assert.equal(blob(await lensV5Read(r.path)),r.priorGitBlob,r.path);
  assert.equal(r.classification,"bounded-native");assert.ok((await lensV6Read(r.evidence)).length>0);
 }
});

test("UIKit lens V7 binds native optical phase and held draw bindings",async()=>{
 assert.equal(lensV7Review.parent,"e814e0f4fa358345a098a42661fc1fb455185448");
 assert.equal(lensV7Review.previousReview,"evidence/control-segment-lens-v6-successor.json");
 assert.deepEqual([...lensV7Changes.keys()].sort(),["rust/air_optics.rs", "rust/lib.rs", "rust/segment_lens_v1.rs", "types/api-components-controls.d.mts", "types/index.d.mts", "web/air-optics.mjs", "web/api-components-controls.mjs", "web/index.mjs", "web/segment-lens-v1.mjs"]);
 for(const r of lensV7Review.changes){
  const bytes=await lensV7Read(r.path);
  assert.equal(blob(bytes),r.gitBlob,r.path);assert.deepEqual(bytes,await lensV7Read(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor),r.path);
  assert.equal(blob(await lensV6Read(r.path)),r.priorGitBlob,r.path);
  assert.equal(r.classification,"bounded-native");assert.ok((await lensV7Read(r.evidence)).length>0);
 }
});

test("UIKit lens V8 binds native opacityPair active fragment",async()=>{
 assert.equal(lensV8Review.parent,"f468714f3940865071425898d272ad2915ec8df4");
 assert.equal(lensV8Review.previousReview,"evidence/control-segment-lens-v7-successor.json");
 assert.deepEqual([...lensV8Changes.keys()].sort(),["rust/lib.rs", "rust/segment_lens_v1.rs", "types/api-components-controls.d.mts", "types/index.d.mts", "web/api-components-controls.mjs", "web/index.mjs", "web/segment-lens-v1.mjs"]);
 for(const r of lensV8Review.changes){
  const bytes=await lensV8Read(r.path);
  assert.equal(blob(bytes),r.gitBlob,r.path);assert.deepEqual(bytes,await lensV8Read(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor),r.path);
  assert.equal(blob(await lensV7Read(r.path)),r.priorGitBlob,r.path);
  assert.equal(r.classification,"bounded-native");assert.ok((await lensV8Read(r.evidence)).length>0);
 }
});

test("UIKit lens V9 binds held key/fill composition",async()=>{
 assert.equal(lensV9Review.parent,"0b4634d8317de6302a343f69b0ae7034d0c5d99c");
 assert.equal(lensV9Review.previousReview,"evidence/control-segment-lens-v8-successor.json");
 assert.deepEqual([...lensV9Changes.keys()].sort(),["rust/lib.rs", "rust/segment_lens_v1.rs", "types/api-components-controls.d.mts", "types/index.d.mts", "web/api-components-controls.mjs", "web/index.mjs", "web/segment-lens-v1.mjs"]);
 for(const r of lensV9Review.changes){
  const bytes=await lensV9Read(r.path);
  assert.equal(blob(bytes),r.gitBlob,r.path);assert.deepEqual(bytes,await lensV9Read(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor),r.path);
  assert.equal(blob(await lensV8Read(r.path)),r.priorGitBlob,r.path);
  assert.equal(r.classification,"bounded-native");assert.ok((await lensV9Read(r.evidence)).length>0);
 }
});

test("UIKit lens V10 binds aligned source capture",async()=>{
 assert.equal(lensV10Review.parent,"cbe3c125c660f9f0685942c5edf36b44327736fb");
 assert.equal(lensV10Review.previousReview,"evidence/control-segment-lens-v9-successor.json");
 assert.deepEqual([...lensV10Changes.keys()].sort(),["rust/lib.rs", "rust/segment_lens_v1.rs", "types/api-components-controls.d.mts", "types/index.d.mts", "web/api-components-controls.mjs", "web/index.mjs", "web/segment-lens-v1.mjs"]);
 for(const r of lensV10Review.changes){
  const bytes=await lensV10Read(r.path);
  assert.equal(blob(bytes),r.gitBlob,r.path);assert.deepEqual(bytes,await lensV10Read(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor),r.path);
  assert.equal(blob(await lensV9Read(r.path)),r.priorGitBlob,r.path);
  assert.equal(r.classification,"bounded-native");assert.ok((await lensV10Read(r.evidence)).length>0);
 }
});

test("UIKit lens V11 binds explicit coordinate warp qualification",async()=>{
 assert.equal(lensV11Review.parent,"f58184089771efb31807683ae4fcaff4286e4c59");
 assert.equal(lensV11Review.previousReview,"evidence/control-segment-lens-v10-successor.json");
 assert.deepEqual([...lensV11Changes.keys()].sort(),["rust/segment_lens_v1.rs"]);
 for(const r of lensV11Review.changes){
  const bytes=await lensV11Read(r.path);
  assert.equal(blob(bytes),r.gitBlob,r.path);assert.deepEqual(bytes,await lensV11Read(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor),r.path);
  assert.equal(blob(await lensV10Read(r.path)),r.priorGitBlob,r.path);
  assert.equal(r.classification,"bounded-native");assert.ok((await lensV11Read(r.evidence)).length>0);
 }
});

test("UIKit lens V12 binds generated held material",async()=>{
 assert.equal(lensV12Review.parent,"57f4bb00d27d53481617db9b73185efbdddef24e");
 assert.equal(lensV12Review.previousReview,"evidence/control-segment-lens-v11-successor.json");
 assert.deepEqual([...lensV12Changes.keys()].sort(),["rust/lib.rs", "rust/segment_lens_v1.rs", "types/api-components-controls.d.mts", "types/index.d.mts", "web/api-components-controls.mjs", "web/index.mjs", "web/segment-lens-v1.mjs"]);
 for(const r of lensV12Review.changes){
  const bytes=await lensV12Read(r.path);
  assert.equal(blob(bytes),r.gitBlob,r.path);assert.deepEqual(bytes,await lensV12Read(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor),r.path);
  assert.equal(blob(await lensV11Read(r.path)),r.priorGitBlob,r.path);
  assert.equal(r.classification,"bounded-native");assert.ok((await lensV12Read(r.evidence)).length>0);
 }
});

test("UIKit lens V16 binds generated held field plans",async()=>{
 assert.equal(lensV16Review.parent,"1b76f12e439c72e670b98820ffe24a71ad9bdf55");
 assert.equal(lensV16Review.previousReview,"evidence/control-segment-lens-v12-successor.json");
 assert.deepEqual([...lensV16Changes.keys()].sort(),["rust/lib.rs", "rust/segment_lens_v1.rs", "types/api-components-controls.d.mts", "types/index.d.mts", "web/api-components-controls.mjs", "web/index.mjs", "web/segment-lens-v1.mjs"]);
 for(const r of lensV16Review.changes){
  const bytes=await lensV16Read(r.path);
  assert.equal(blob(bytes),r.gitBlob,r.path);assert.deepEqual(bytes,await lensV16Read(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor),r.path);
  assert.equal(blob(await lensV12Read(r.path)),r.priorGitBlob,r.path);
  assert.equal(r.classification,"bounded-native");assert.ok((await lensV16Read(r.evidence)).length>0);
 }
});

test("UIKit lens V17 binds generated held capture plans",async()=>{
 assert.equal(lensV17Review.parent,"3ae7ff242f9322368e83e1418eec7ef885a8e5fa");
 assert.equal(lensV17Review.previousReview,"evidence/control-segment-lens-v16-successor.json");
 assert.deepEqual([...lensV17Changes.keys()].sort(),["rust/lib.rs", "rust/segment_lens_v1.rs", "types/api-components-controls.d.mts", "types/index.d.mts", "web/api-components-controls.mjs", "web/index.mjs", "web/segment-lens-v1.mjs"]);
 for(const r of lensV17Review.changes){
  const bytes=await lensV17Read(r.path);
  assert.equal(blob(bytes),r.gitBlob,r.path);assert.deepEqual(bytes,await lensV17Read(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor),r.path);
  assert.equal(blob(await lensV16Read(r.path)),r.priorGitBlob,r.path);
  assert.equal(r.classification,"bounded-native");assert.ok((await lensV17Read(r.evidence)).length>0);
 }
});

test("UIKit lens V18 binds generated held corner and mix",async()=>{
 assert.equal(lensV18Review.parent,"f4db69f4959ea471ee0e852fa5ea33cde4495d08");
 assert.equal(lensV18Review.previousReview,"evidence/control-segment-lens-v17-successor.json");
 assert.deepEqual([...lensV18Changes.keys()].sort(),["rust/lib.rs", "rust/segment_lens_v1.rs", "types/api-components-controls.d.mts", "types/index.d.mts", "web/api-components-controls.mjs", "web/index.mjs", "web/segment-lens-v1.mjs"]);
 for(const r of lensV18Review.changes){
  const bytes=await lensV18Read(r.path);
  assert.equal(blob(bytes),r.gitBlob,r.path);assert.deepEqual(bytes,await lensV18Read(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor),r.path);
  assert.equal(blob(await lensV17Read(r.path)),r.priorGitBlob,r.path);
  assert.equal(r.classification,"bounded-native");assert.ok((await lensV18Read(r.evidence)).length>0);
 }
});
