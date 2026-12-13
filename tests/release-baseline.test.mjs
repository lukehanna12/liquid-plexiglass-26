import test from "node:test";
import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
import {createHash} from "node:crypto";
import {runtimeFiles} from "../scripts/extension-layout.mjs";
import {fileURLToPath} from "node:url";
import {finalizePublicParity} from "../benchmarks/public-parity-finalization.mjs";
import {hardenProduction} from "../benchmarks/production-hardening.mjs";
import {extendWeb,extendRust} from "../benchmarks/native-face-binding-extension.mjs";
import {specializeHalfRound} from "../benchmarks/half-round-specialization.mjs";
import {specializeHalfAlign} from "../benchmarks/half-align-specialization.mjs";
import {specializeHalfDiamond} from "../benchmarks/half-diamond-specialization.mjs";
import {specializeInteriorPoint} from "../benchmarks/interior-point-specialization.mjs";
import {specializePointSampling} from "../benchmarks/point-specialization.mjs";
const root=new URL("../",import.meta.url);
const record=JSON.parse(await readFile(new URL("evidence/release-baseline.json",root),"utf8"));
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
const interactiveExecutionReview=JSON.parse(await interactiveRead("evidence/control-interactive-execution-successor.json"));
const interactiveChanges=new Map(interactiveExecutionReview.changes.map(r=>[r.path,r]));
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
const successor=JSON.parse(await read("evidence/control-successor.json"));
const successorChanges=new Map(successor.changes.map(r=>[r.path,r]));
const oldRead=p=>read(successorChanges.get(p)?.baselineSource??p);
const blob=b=>createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex");
test("mounted execution successor preserves and binds exact predecessor and candidate bytes",async()=>{
 assert.equal(interactiveExecutionReview.parent,"9d4366469ec102db266171737b1bddc95d0b2ade");
 assert.equal(interactiveExecutionReview.previousReview,"evidence/control-render-performance-v6-successor.json");
 assert.deepEqual([...interactiveChanges.keys()].sort(),["web/air-mip-source.mjs","web/air-optics-gpu.mjs","web/api-core.mjs","web/control-gpu.mjs","web/gpu-batch.mjs","web/native-appearance-gpu.mjs","web/native-controls.mjs","web/presentation.mjs","web/shell-native-material.mjs","web/ui.mjs"]);
 assert.deepEqual(interactiveExecutionReview.additions.map(r=>r.path),["web/control-execution.mjs"]);
 assert.equal(interactiveExecutionReview.changes.length,interactiveChanges.size);
 for(const r of [...interactiveExecutionReview.changes,...interactiveExecutionReview.additions]){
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
test("turnkey interface successor admits the exact additive host adapter",async()=>{
 assert.equal(turnkey.parent,"aa9499d1301a39f6a9083a826bb95616905337e2");
 assert.equal(turnkey.previousReview,"evidence/portable-host-successor.json");
 assert.deepEqual([...turnkeyChanges.keys()].sort(),["package.json","types/index.d.mts","web/index.mjs","web/native-controls.mjs","web/presentation.mjs"]);
 assert.deepEqual(turnkey.additions.map(r=>r.path).sort(),["types/ui.d.mts","web/ui.mjs"]);
 assert.equal(turnkey.changes.length,turnkeyChanges.size);
 for(const r of [...turnkey.changes,...turnkey.additions]){
  const bytes=await actualRead(r.path);
  assert.equal(blob(bytes),r.gitBlob,r.path);
  assert.deepEqual(bytes,await actualRead(r.reviewedSource),r.path);
  assert.ok(bytes.toString("utf8").split("\n")[r.line-1].includes(r.anchor));
  assert.ok(r.scope.length>40);assert.ok((await actualRead(r.evidence)).length>0);
  assert.equal(r.classification,r.baselineSource?"maintenance":"portable");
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
test("pinned runtime bytes or evidence-approved exact transformation only",async()=>{
 const actual=[...await runtimeFiles(fileURLToPath(root),["web","rust","demo"]),"Cargo.toml","Cargo.lock"];
 assert.deepEqual(actual.sort(),[...record.runtime,...(record.addedRuntime??[]),...successor.additions.filter(r=>!r.path.startsWith("types/")),...portableHost.additions,...turnkey.additions.filter(r=>r.path.startsWith("web/")),...interactiveExecutionReview.additions,...lensReview.additions].map(r=>r.path).sort());
 assert.equal(successorChanges.size,successor.changes.length);
 for(const r of [...successor.changes,...successor.additions]){
  const raw=await read(r.path);assert.equal(blob(raw),r.gitBlob,r.path);assert.deepEqual(raw,await read(r.reviewedSource),r.path);
  assert.ok(raw.toString("utf8").split("\n")[r.line-1].includes(r.anchor),r.path);
  assert.ok(r.scope.length>40);assert.ok((await read(r.evidence)).length>0);
  if(r.baselineSource)assert.equal(blob(await oldRead(r.path)),r.priorGitBlob,r.path);
 }
 const intake=new Map((record.oracleIntegrationChanges??[]).map(r=>[r.path,r]));
 assert.equal(intake.size,(record.oracleIntegrationChanges??[]).length);
 const resolved=new Map((record.resolvedFilterChanges??[]).map(r=>[r.path,r]));
 assert.equal(resolved.size,(record.resolvedFilterChanges??[]).length);
 const automatic=new Map((record.automaticMaterialChanges??[]).map(r=>[r.path,r]));
 assert.equal(automatic.size,(record.automaticMaterialChanges??[]).length);
 const bgra=new Map((record.bgra8SourceChanges??[]).map(r=>[r.path,r]));
 assert.equal(bgra.size,(record.bgra8SourceChanges??[]).length);
 const offgrid=new Map((record.offgridMaterialChanges??[]).map(r=>[r.path,r]));
 assert.equal(offgrid.size,(record.offgridMaterialChanges??[]).length);
 const shell=new Map((record.shellSupplementChanges??[]).map(r=>[r.path,r]));
 assert.equal(shell.size,(record.shellSupplementChanges??[]).length);
 const foreground=new Map((record.shellForegroundChanges??[]).map(r=>[r.path,r]));
 assert.equal(foreground.size,(record.shellForegroundChanges??[]).length);
 const shellMaterial=new Map((record.shellMaterialChanges??[]).map(r=>[r.path,r]));
 assert.equal(shellMaterial.size,(record.shellMaterialChanges??[]).length);
 const shellVibrancy=new Map((record.shellVibrancyChanges??[]).map(r=>[r.path,r]));
 assert.equal(shellVibrancy.size,(record.shellVibrancyChanges??[]).length);
 const shellIntegrated=new Map((record.shellIntegratedChanges??[]).map(r=>[r.path,r]));
 assert.equal(shellIntegrated.size,(record.shellIntegratedChanges??[]).length);
 const windowActivation=new Map((record.windowActivationChanges??[]).map(r=>[r.path,r]));
 assert.equal(windowActivation.size,(record.windowActivationChanges??[]).length);
 const controls=new Map((record.controlChanges??[]).map(r=>[r.path,r]));
 assert.equal(controls.size,(record.controlChanges??[]).length);
 const refinement=new Map((record.controlRefinementChanges??[]).map(r=>[r.path,r]));
 assert.equal(refinement.size,(record.controlRefinementChanges??[]).length);
 const tracking=new Map((record.controlTrackingChanges??[]).map(r=>[r.path,r]));
 assert.equal(tracking.size,(record.controlTrackingChanges??[]).length);
 const glassControls=new Map((record.controlGlassChanges??[]).map(r=>[r.path,r]));
 assert.equal(glassControls.size,(record.controlGlassChanges??[]).length);
 const interaction=new Map((record.controlInteractionChanges??[]).map(r=>[r.path,r]));
 assert.equal(interaction.size,(record.controlInteractionChanges??[]).length);
 const oracleRefinement=new Map((record.oracleRefinementChanges??[]).map(r=>[r.path,r]));
 assert.equal(oracleRefinement.size,(record.oracleRefinementChanges??[]).length);
 const publicBlit=new Map((record.oraclePublicBlitChanges??[]).map(r=>[r.path,r]));
 assert.equal(publicBlit.size,(record.oraclePublicBlitChanges??[]).length);
 const cacheScale=new Map((record.oracleCacheScaleChanges??[]).map(r=>[r.path,r]));
 assert.equal(cacheScale.size,(record.oracleCacheScaleChanges??[]).length);
 const windowScale=new Map((record.oracleWindowScaleChanges??[]).map(r=>[r.path,r]));
 assert.equal(windowScale.size,(record.oracleWindowScaleChanges??[]).length);
 const nativeClosure=new Map((record.nativeClosureChanges??[]).map(r=>[r.path,r]));
 assert.equal(nativeClosure.size,(record.nativeClosureChanges??[]).length);
 const containerUnion=new Map((record.nativeContainerUnionChanges??[]).map(r=>[r.path,r]));
 assert.equal(containerUnion.size,(record.nativeContainerUnionChanges??[]).length);
 const containerAppearance=new Map((record.nativeContainerAppearanceChanges??[]).map(r=>[r.path,r]));
 assert.equal(containerAppearance.size,(record.nativeContainerAppearanceChanges??[]).length);
 const containerShared=new Map((record.nativeContainerSharedChanges??[]).map(r=>[r.path,r]));
 assert.equal(containerShared.size,(record.nativeContainerSharedChanges??[]).length);
 const containerNative=new Map((record.nativeContainerChanges??[]).map(r=>[r.path,r]));
 assert.equal(containerNative.size,(record.nativeContainerChanges??[]).length);
 const sliderFocusedKeys=new Map((record.nativeSliderFocusedKeysChanges??[]).map(r=>[r.path,r]));
 assert.equal(sliderFocusedKeys.size,(record.nativeSliderFocusedKeysChanges??[]).length);
 const sliderIncrement=new Map((record.nativeSliderIncrementChanges??[]).map(r=>[r.path,r]));
 assert.equal(sliderIncrement.size,(record.nativeSliderIncrementChanges??[]).length);
 const sliderKeys=new Map((record.nativeSliderKeyChanges??[]).map(r=>[r.path,r]));
 assert.equal(sliderKeys.size,(record.nativeSliderKeyChanges??[]).length);
 const sliderRelease=new Map((record.nativeSliderReleaseChanges??[]).map(r=>[r.path,r]));
 assert.equal(sliderRelease.size,(record.nativeSliderReleaseChanges??[]).length);
 const sliderTicks=new Map((record.nativeSliderTickChanges??[]).map(r=>[r.path,r]));
 assert.equal(sliderTicks.size,(record.nativeSliderTickChanges??[]).length);
 const switchDispatch=new Map((record.nativeSwitchDispatchChanges??[]).map(r=>[r.path,r]));
 assert.equal(switchDispatch.size,(record.nativeSwitchDispatchChanges??[]).length);
 const interruptedMotion=new Map((record.nativeInterruptedMotionChanges??[]).map(r=>[r.path,r]));
 assert.equal(interruptedMotion.size,(record.nativeInterruptedMotionChanges??[]).length);
 const nativeSwitchMotion=new Map((record.nativeSwitchMotionChanges??[]).map(r=>[r.path,r]));
 assert.equal(nativeSwitchMotion.size,(record.nativeSwitchMotionChanges??[]).length);
 const bgraLod=new Map((record.oracleBgraLodChanges??[]).map(r=>[r.path,r]));
 assert.equal(bgraLod.size,(record.oracleBgraLodChanges??[]).length);
 const transport=new Map((record.losslessTransportChanges??[]).map(r=>[r.path,r]));
 assert.equal(transport.size,(record.losslessTransportChanges??[]).length);
 for(const path of transport.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const dispatch=new Map((record.losslessDispatchChanges??[]).map(r=>[r.path,r]));
 assert.equal(dispatch.size,(record.losslessDispatchChanges??[]).length);
 for(const path of dispatch.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const affineBlur=new Map((record.oracleAffineBlurChanges??[]).map(r=>[r.path,r]));
 assert.equal(affineBlur.size,(record.oracleAffineBlurChanges??[]).length);
 for(const path of affineBlur.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const mipDimension=new Map((record.nativeMipDimensionChanges??[]).map(r=>[r.path,r]));
 assert.equal(mipDimension.size,(record.nativeMipDimensionChanges??[]).length);
 for(const path of mipDimension.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const xrFrontier=new Map((record.nativeXrFrontierChanges??[]).map(r=>[r.path,r]));
 assert.equal(xrFrontier.size,(record.nativeXrFrontierChanges??[]).length);
 for(const path of xrFrontier.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const bgra8OutputFrontier=new Map((record.nativeBgra8OutputFrontierChanges??[]).map(r=>[r.path,r]));
 assert.equal(bgra8OutputFrontier.size,(record.nativeBgra8OutputFrontierChanges??[]).length);
 for(const path of bgra8OutputFrontier.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const nativeColoredMaterial=new Map((record.nativeColoredMaterialChanges??[]).map(r=>[r.path,r]));
 assert.equal(nativeColoredMaterial.size,(record.nativeColoredMaterialChanges??[]).length);
 for(const path of nativeColoredMaterial.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const nativeUniformWorkingSpace=new Map((record.nativeUniformWorkingSpaceChanges??[]).map(r=>[r.path,r]));
 assert.equal(nativeUniformWorkingSpace.size,(record.nativeUniformWorkingSpaceChanges??[]).length);
 for(const path of nativeUniformWorkingSpace.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const nativeGrayWorkingSpace=new Map((record.nativeGrayWorkingSpaceChanges??[]).map(r=>[r.path,r]));
 assert.equal(nativeGrayWorkingSpace.size,(record.nativeGrayWorkingSpaceChanges??[]).length);
 for(const path of nativeGrayWorkingSpace.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const nativeClearHalfFace=new Map(record.nativeClearHalfFaceChanges.map(r=>[r.path,r]));
 assert.equal(nativeClearHalfFace.size,record.nativeClearHalfFaceChanges.length);
 for(const path of nativeClearHalfFace.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const nativeClockScale=new Map(record.nativeClockScaleChanges.map(r=>[r.path,r]));
 assert.equal(nativeClockScale.size,record.nativeClockScaleChanges.length);
 const nativeClockField=new Map(record.nativeClockFieldChanges.map(r=>[r.path,r]));
 assert.equal(nativeClockField.size,record.nativeClockFieldChanges.length);
 for(const path of nativeClockField.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const stableInterface=new Map(record.stableInterfaceChanges.map(r=>[r.path,r]));
 assert.equal(stableInterface.size,record.stableInterfaceChanges.length);
 const adaptiveButtonBackdrop=new Map(record.adaptiveButtonBackdropChanges.map(r=>[r.path,r]));
 assert.equal(adaptiveButtonBackdrop.size,record.adaptiveButtonBackdropChanges.length);
 const backdropFeedback=new Map(record.nativeBackdropFeedbackChanges.map(r=>[r.path,r]));
 assert.equal(backdropFeedback.size,record.nativeBackdropFeedbackChanges.length);
 const extensionInfrastructure=new Map(record.extensionInfrastructureChanges.map(r=>[r.path,r]));
 assert.equal(extensionInfrastructure.size,record.extensionInfrastructureChanges.length);
 const mosaic=new Map(record.mosaicChanges.map(r=>[r.path,r]));
 assert.equal(mosaic.size,record.mosaicChanges.length);
 const publicSDKCoverage=new Map(record.publicSDKCoverageChanges.map(r=>[r.path,r]));
 assert.equal(publicSDKCoverage.size,record.publicSDKCoverageChanges.length);
 const mosaicEdge=new Map(record.mosaicEdgeRefinementChanges.map(r=>[r.path,r]));
 assert.equal(mosaicEdge.size,record.mosaicEdgeRefinementChanges.length);
 for(const path of mosaicEdge.keys())assert.ok(record.addedRuntime.some(r=>r.path===path));
 const presentation=new Map(record.destinationPresentationChanges.map(r=>[r.path,r]));
 assert.equal(presentation.size,record.destinationPresentationChanges.length);
 for(const path of presentation.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const clearGeometryFrontier=new Map(record.nativeClearGeometryFrontierChanges.map(r=>[r.path,r]));
 assert.equal(clearGeometryFrontier.size,record.nativeClearGeometryFrontierChanges.length);
 for(const path of clearGeometryFrontier.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const regularGeometryFrontier=new Map(record.nativeRegularGeometryFrontierChanges.map(r=>[r.path,r]));
 assert.equal(regularGeometryFrontier.size,record.nativeRegularGeometryFrontierChanges.length);
 for(const path of regularGeometryFrontier.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const geometryExpansion=new Map(record.nativeGeometryExpansionChanges.map(r=>[r.path,r]));
 assert.equal(geometryExpansion.size,record.nativeGeometryExpansionChanges.length);
 for(const path of geometryExpansion.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const sdfGrid=new Map(record.nativeSdfGridChanges.map(r=>[r.path,r]));
 assert.equal(sdfGrid.size,record.nativeSdfGridChanges.length);
 for(const path of sdfGrid.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const sdfDescriptor=new Map(record.nativeSdfDescriptorChanges.map(r=>[r.path,r]));
 assert.equal(sdfDescriptor.size,record.nativeSdfDescriptorChanges.length);
 for(const path of sdfDescriptor.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const sdfBounds=new Map(record.nativeSdfBoundsChanges.map(r=>[r.path,r]));
 assert.equal(sdfBounds.size,record.nativeSdfBoundsChanges.length);
 for(const path of sdfBounds.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const sdfShapeSelector=new Map(record.nativeSdfShapeSelectorChanges.map(r=>[r.path,r]));
 assert.equal(sdfShapeSelector.size,record.nativeSdfShapeSelectorChanges.length);
 for(const path of sdfShapeSelector.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const sdfTransform=new Map(record.nativeSdfTransformChanges.map(r=>[r.path,r]));
 assert.equal(sdfTransform.size,record.nativeSdfTransformChanges.length);
 for(const path of sdfTransform.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const sdfMaterializer=new Map(record.nativeSdfMaterializerChanges.map(r=>[r.path,r]));
 assert.equal(sdfMaterializer.size,record.nativeSdfMaterializerChanges.length);
 for(const path of sdfMaterializer.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const sdfFloor=new Map(record.nativeSdfFloorChanges.map(r=>[r.path,r]));
 assert.equal(sdfFloor.size,record.nativeSdfFloorChanges.length);
 for(const path of sdfFloor.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const sdfFinal=new Map(record.nativeSdfFinalChanges.map(r=>[r.path,r]));
 assert.equal(sdfFinal.size,record.nativeSdfFinalChanges.length);
 for(const path of sdfFinal.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const sdfFrame=new Map(record.nativeSdfFrameChanges.map(r=>[r.path,r]));
 assert.equal(sdfFrame.size,record.nativeSdfFrameChanges.length);
 for(const path of sdfFrame.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const sdfPrefix=new Map(record.nativeSdfPrefixChanges.map(r=>[r.path,r]));
 assert.equal(sdfPrefix.size,record.nativeSdfPrefixChanges.length);
 for(const path of sdfPrefix.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const crossStageV1=new Map(record.nativeCrossStageV1Changes.map(r=>[r.path,r]));
 assert.equal(crossStageV1.size,2);
 assert.deepEqual([...crossStageV1.keys()].sort(),["rust/compositor.rs","web/api-core.mjs"]);
 for(const [path,r] of crossStageV1){
  assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
  const prior=await read(r.baselineSource),reviewed=await read(r.reviewedSource);
  assert.equal(blob(prior),r.priorGitBlob,path);assert.equal(blob(reviewed),r.gitBlob,path);
  const raw=prior.toString("utf8");
  assert.equal(raw.split(r.old).length,2,path);
  assert.equal(raw.replace(r.old,r.new),reviewed.toString("utf8"),path);
 }
 const displayEDRV1=new Map(record.nativeDisplayEDRV1Changes.map(r=>[r.path,r]));
 assert.equal(displayEDRV1.size,record.nativeDisplayEDRV1Changes.length);
 for(const [path,r] of displayEDRV1){
  if(path.startsWith("types/")){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);assert.equal(blob(await oldRead(path)),r.gitBlob,path);assert.deepEqual(await oldRead(path),await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const outputProducerV1=new Map(record.nativeOutputProducerV1Changes.map(r=>[r.path,r]));
 assert.equal(outputProducerV1.size,record.nativeOutputProducerV1Changes.length);
 for(const path of outputProducerV1.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const continuousResolution=new Map(record.continuousResolutionChanges.map(r=>[r.path,r]));
 assert.equal(continuousResolution.size,record.continuousResolutionChanges.length);
 for(const [path,r] of continuousResolution){
  if(path.startsWith("types/")){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);assert.equal(blob(await read(displayEDRV1.get(path)?.baselineSource??path)),r.gitBlob,path);assert.deepEqual(await read(displayEDRV1.get(path)?.baselineSource??path),await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const priorContinuousTypes=path=>continuousResolution.get(path)?.baselineSource??displayEDRV1.get(path)?.baselineSource??successorChanges.get(path)?.baselineSource??path;
 const sharedRustSampling=new Map(record.sharedRustSamplingChanges.map(r=>[r.path,r]));
 assert.equal(sharedRustSampling.size,record.sharedRustSamplingChanges.length);
 for(const path of sharedRustSampling.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const sharedIntegerPerformance=new Map(record.sharedIntegerPerformanceChanges.map(r=>[r.path,r]));
 assert.equal(sharedIntegerPerformance.size,record.sharedIntegerPerformanceChanges.length);
 for(const path of sharedIntegerPerformance.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const opaqueRgbPerformance=new Map(record.opaqueRgbPerformanceChanges.map(r=>[r.path,r]));
 assert.equal(opaqueRgbPerformance.size,record.opaqueRgbPerformanceChanges.length);
 for(const [path,r] of opaqueRgbPerformance){
  if(path.startsWith("types/")){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);assert.equal(blob(await read(priorContinuousTypes(path))),r.gitBlob,path);assert.deepEqual(await read(priorContinuousTypes(path)),await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const priorOpaqueRgbTypes=path=>opaqueRgbPerformance.get(path)?.baselineSource??priorContinuousTypes(path);
 const fragmentOperands=new Map(record.fragmentOperandOptimizationChanges.map(r=>[r.path,r]));
 assert.equal(fragmentOperands.size,record.fragmentOperandOptimizationChanges.length);
 for(const path of fragmentOperands.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const packagePerformance=new Map(record.packagePerformanceChanges.map(r=>[r.path,r]));
 assert.equal(packagePerformance.size,record.packagePerformanceChanges.length);
 for(const path of packagePerformance.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const portableFragment=new Map(record.portableFragmentChanges.map(r=>[r.path,r]));
 assert.equal(portableFragment.size,record.portableFragmentChanges.length);
 for(const [path,r] of portableFragment){
  if(path.startsWith("types/")){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);assert.equal(blob(await read(priorOpaqueRgbTypes(path))),r.gitBlob,path);assert.deepEqual(await read(priorOpaqueRgbTypes(path)),await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const priorFragmentTypes=path=>portableFragment.get(path)?.baselineSource??priorOpaqueRgbTypes(path);
 const outputBoundaryV1=new Map(record.nativeOutputBoundaryV1Changes.map(r=>[r.path,r]));
 assert.equal(outputBoundaryV1.size,record.nativeOutputBoundaryV1Changes.length);
 for(const [path,r] of outputBoundaryV1){
  if(path.startsWith("types/")){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);assert.equal(blob(await read(priorFragmentTypes(path))),r.gitBlob,path);assert.deepEqual(await read(priorFragmentTypes(path)),await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const priorOutputTypes=path=>outputBoundaryV1.get(path)?.baselineSource??priorFragmentTypes(path);
 const shellV2=new Map(record.nativeShellV2Changes.map(r=>[r.path,r]));
 assert.equal(shellV2.size,record.nativeShellV2Changes.length);
 for(const [path,r] of shellV2){
  if(path.startsWith("types/")){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);assert.equal(blob(await read(priorOutputTypes(path))),r.gitBlob,path);assert.deepEqual(await read(priorOutputTypes(path)),await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const shellV1=new Map(record.nativeShellV1Changes.map(r=>[r.path,r]));
 assert.equal(shellV1.size,record.nativeShellV1Changes.length);
 for(const [path,r] of shellV1){
  if(path.startsWith("types/")){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);assert.equal(blob(await read(shellV2.get(path)?.baselineSource??priorOutputTypes(path))),r.gitBlob,path);assert.deepEqual(await read(shellV2.get(path)?.baselineSource??priorOutputTypes(path)),await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const controlIntegration=new Map(record.nativeControlIntegrationChanges.map(r=>[r.path,r]));
 assert.equal(controlIntegration.size,record.nativeControlIntegrationChanges.length);
 for(const [path,r] of controlIntegration){
  if(path.startsWith("types/")){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);assert.equal(blob(await read(priorOutputTypes(path))),r.gitBlob,path);assert.deepEqual(await read(priorOutputTypes(path)),await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const ciExecutionPacked=new Map(record.ciExecutionPackedChanges.map(r=>[r.path,r]));
 assert.equal(ciExecutionPacked.size,record.ciExecutionPackedChanges.length);
 for(const path of ciExecutionPacked.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const ciExecutionSession=new Map(record.ciExecutionSessionChanges.map(r=>[r.path,r]));
 assert.equal(ciExecutionSession.size,record.ciExecutionSessionChanges.length);
 for(const path of ciExecutionSession.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const controlDeclarations=new Map(record.nativeControlDeclarationChanges.map(r=>[r.path,r]));
 assert.equal(controlDeclarations.size,record.nativeControlDeclarationChanges.length);
 for(const [path,r] of controlDeclarations){
  if(path.startsWith("types/")){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);assert.equal(blob(await read(controlIntegration.get(path)?.baselineSource??priorOutputTypes(path))),r.gitBlob,path);assert.deepEqual(await read(controlIntegration.get(path)?.baselineSource??priorOutputTypes(path)),await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const windowAppearanceV3=new Map(record.nativeWindowAppearanceV3Changes.map(r=>[r.path,r]));
 assert.equal(windowAppearanceV3.size,record.nativeWindowAppearanceV3Changes.length);
 for(const path of windowAppearanceV3.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const windowAppearance=new Map(record.nativeWindowAppearanceChanges.map(r=>[r.path,r]));
 assert.equal(windowAppearance.size,record.nativeWindowAppearanceChanges.length);
 for(const [path,r] of windowAppearance){
  if(path.startsWith("types/")){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);assert.equal(blob(await read(controlDeclarations.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path))),r.gitBlob,path);assert.deepEqual(await read(controlDeclarations.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path)),await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const windowState=new Map(record.nativeWindowStateChanges.map(r=>[r.path,r]));
 assert.equal(windowState.size,record.nativeWindowStateChanges.length);
 for(const [path,r] of windowState){
  if(path.startsWith("types/")){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);assert.equal(blob(await read(windowAppearance.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path))),r.gitBlob,path);assert.deepEqual(await read(windowAppearance.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path)),await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const ownedHover=new Map(record.nativeOwnedHoverChanges.map(r=>[r.path,r]));
 assert.equal(ownedHover.size,record.nativeOwnedHoverChanges.length);
 for(const [path,r] of ownedHover){
  if(path.startsWith("types/")){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);assert.equal(blob(await read(windowState.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path))),r.gitBlob,path);assert.deepEqual(await read(windowState.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path)),await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const ownedActive=new Map(record.nativeOwnedActiveChanges.map(r=>[r.path,r]));
 assert.equal(ownedActive.size,record.nativeOwnedActiveChanges.length);
 for(const [path,r] of ownedActive){
  if(path.startsWith("types/")){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);assert.equal(blob(await read(ownedHover.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path))),r.gitBlob,path);assert.deepEqual(await read(ownedHover.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path)),await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const interactiveStyle=new Map(record.nativeInteractiveStyleChanges.map(r=>[r.path,r]));
 assert.equal(interactiveStyle.size,record.nativeInteractiveStyleChanges.length);
 for(const [path,r] of interactiveStyle){
  if(path.startsWith("types/")){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);assert.equal(blob(await read(ownedActive.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path))),r.gitBlob,path);assert.deepEqual(await read(ownedActive.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path)),await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const interactive=new Map(record.nativeInteractiveChanges.map(r=>[r.path,r]));
 assert.equal(interactive.size,record.nativeInteractiveChanges.length);
 for(const [path,r] of interactive){
  if(path.startsWith("types/")){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);assert.equal(blob(await read(interactiveStyle.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path))),r.gitBlob,path);assert.deepEqual(await read(interactiveStyle.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path)),await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const ownedEvent=new Map(record.nativeOwnedEventChanges.map(r=>[r.path,r]));
 assert.equal(ownedEvent.size,record.nativeOwnedEventChanges.length);
 for(const [path,r] of ownedEvent){
  if(path.startsWith("types/")){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);assert.equal(blob(await read(interactive.get(path)?.baselineSource??interactiveStyle.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path))),r.gitBlob,path);assert.deepEqual(await read(interactive.get(path)?.baselineSource??interactiveStyle.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path)),await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const containerTransitionStrengthening=new Map(record.nativeContainerTransitionStrengtheningChanges.map(r=>[r.path,r]));
 assert.equal(containerTransitionStrengthening.size,record.nativeContainerTransitionStrengtheningChanges.length);
 for(const [path,r] of containerTransitionStrengthening){
  if(path.startsWith("types/")){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);assert.equal(blob(await read(ownedEvent.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path))),r.gitBlob,path);assert.deepEqual(await read(ownedEvent.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path)),await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const containerTransfer=new Map(record.nativeContainerTransferChanges.map(r=>[r.path,r]));
 assert.equal(containerTransfer.size,record.nativeContainerTransferChanges.length);
 for(const [path,r] of containerTransfer){
  if(path.startsWith("types/")){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);const current=await read(containerTransitionStrengthening.get(path)?.baselineSource??ownedEvent.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path));assert.equal(blob(current),r.gitBlob,path);assert.deepEqual(current,await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const mixedSpring=new Map(record.nativeMixedSpringChanges.map(r=>[r.path,r]));
 assert.equal(mixedSpring.size,record.nativeMixedSpringChanges.length);
 for(const [path,r] of mixedSpring){
  if(path.startsWith("types/")){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);const current=await read(containerTransfer.get(path)?.baselineSource??ownedEvent.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path));assert.equal(blob(current),r.gitBlob,path);assert.deepEqual(current,await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const materialVectorV2=new Map(record.nativeMaterialVectorV2Changes.map(r=>[r.path,r]));
 assert.equal(materialVectorV2.size,record.nativeMaterialVectorV2Changes.length);
 for(const [path,r] of materialVectorV2){
  if(path.startsWith("types/")){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);const current=await read(mixedSpring.get(path)?.baselineSource??ownedEvent.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path));assert.equal(blob(current),r.gitBlob,path);assert.deepEqual(current,await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const animationStrengthening=new Map(record.nativeAnimationStrengtheningChanges.map(r=>[r.path,r]));
 assert.equal(animationStrengthening.size,record.nativeAnimationStrengtheningChanges.length);
 for(const [path,r] of animationStrengthening){
  if(path.startsWith("types/")){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);const current=await read(materialVectorV2.get(path)?.baselineSource??ownedEvent.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path));assert.equal(blob(current),r.gitBlob,path);assert.deepEqual(current,await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const animationSelection=new Map(record.nativeAnimationSelectionChanges.map(r=>[r.path,r]));
 assert.equal(animationSelection.size,record.nativeAnimationSelectionChanges.length);
 for(const [path,r] of animationSelection){
  if(path.startsWith("types/")){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);const current=await read(animationStrengthening.get(path)?.baselineSource??ownedEvent.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path));assert.equal(blob(current),r.gitBlob,path);assert.deepEqual(current,await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const temporalIntegration=new Map(record.nativeTemporalIntegrationChanges.map(r=>[r.path,r]));
 assert.equal(temporalIntegration.size,record.nativeTemporalIntegrationChanges.length);
 for(const [path,r] of temporalIntegration){
  if(path.startsWith("types/")){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);const current=await read(animationSelection.get(path)?.baselineSource??ownedEvent.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path));assert.equal(blob(current),r.gitBlob,path);assert.deepEqual(current,await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const timeScheduling=new Map(record.nativeTimeSchedulingChanges.map(r=>[r.path,r]));
 assert.equal(timeScheduling.size,record.nativeTimeSchedulingChanges.length);
 for(const [path,r] of timeScheduling){
  if(path.startsWith("types/")){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);const current=await read(temporalIntegration.get(path)?.baselineSource??materialVectorV2.get(path)?.baselineSource??ownedEvent.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path));assert.equal(blob(current),r.gitBlob,path);assert.deepEqual(current,await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const spatialStrengthening=new Map(record.nativeSpatialStrengtheningChanges.map(r=>[r.path,r]));
 assert.equal(spatialStrengthening.size,record.nativeSpatialStrengtheningChanges.length);
 for(const [path,r] of spatialStrengthening){
  if(path.startsWith("types/")){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);const current=await read(timeScheduling.get(path)?.baselineSource??ownedEvent.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path));assert.equal(blob(current),r.gitBlob,path);assert.deepEqual(current,await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const lineageV1=new Map(record.nativeCompositorLineageV1Changes.map(r=>[r.path,r]));
 assert.equal(lineageV1.size,record.nativeCompositorLineageV1Changes.length);
 for(const [path,r] of lineageV1){
  if(path.startsWith("types/")){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);const current=await read(spatialStrengthening.get(path)?.baselineSource??ownedEvent.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path));assert.equal(blob(current),r.gitBlob,path);assert.deepEqual(current,await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const strengthening=new Map(record.nativeOpticalStrengtheningChanges.map(r=>[r.path,r]));
 assert.equal(strengthening.size,record.nativeOpticalStrengtheningChanges.length);
 for(const [path,r] of strengthening){
  if(path==="types/index.d.mts"){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);const current=await read(lineageV1.get(path)?.baselineSource??ownedEvent.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path));assert.equal(blob(current),r.gitBlob,path);assert.deepEqual(current,await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const foregroundFused=new Map(record.nativeForegroundFusedChanges.map(r=>[r.path,r]));
 assert.equal(foregroundFused.size,record.nativeForegroundFusedChanges.length);
 for(const path of foregroundFused.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const opticalPipelines=new Map(record.nativeOpticalRoutePipelineChanges.map(r=>[r.path,r]));
 assert.equal(opticalPipelines.size,record.nativeOpticalRoutePipelineChanges.length);
 for(const path of opticalPipelines.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const backgroundV1=new Map(record.nativeBackgroundV1Changes.map(r=>[r.path,r]));
 assert.equal(backgroundV1.size,record.nativeBackgroundV1Changes.length);
 for(const [path,r] of backgroundV1){
  if(path==="types/index.d.mts"){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);const current=await read(strengthening.get(path)?.baselineSource??ownedEvent.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path));assert.equal(blob(current),r.gitBlob,path);assert.deepEqual(current,await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const foregroundV1=new Map(record.nativeForegroundV1Changes.map(r=>[r.path,r]));
 assert.equal(foregroundV1.size,record.nativeForegroundV1Changes.length);
 for(const [path,r] of foregroundV1){
  if(path==="types/index.d.mts"){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);const current=await read(backgroundV1.get(path)?.baselineSource??ownedEvent.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path));assert.equal(blob(current),r.gitBlob,path);assert.deepEqual(current,await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const refractionBGRA=new Map(record.nativeRefractionBGRAChanges.map(r=>[r.path,r]));
 assert.equal(refractionBGRA.size,record.nativeRefractionBGRAChanges.length);
 for(const path of refractionBGRA.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const refractionV2=new Map(record.nativeRefractionV2Changes.map(r=>[r.path,r]));
 assert.equal(refractionV2.size,record.nativeRefractionV2Changes.length);
 for(const [path,r] of refractionV2){
  if(path==="types/index.d.mts"){assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);const current=await read(foregroundV1.get(path)?.baselineSource??ownedEvent.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path));assert.equal(blob(current),r.gitBlob,path);assert.deepEqual(current,await read(r.reviewedSource),path);}
  else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const refractionV1=new Map(record.nativeRefractionV1Changes.map(r=>[r.path,r]));
 assert.equal(refractionV1.size,record.nativeRefractionV1Changes.length);
 for(const [path,r] of refractionV1){
  if(path==="types/index.d.mts"||path==="types/api-optics-bindings.d.mts"){
   assert.equal(blob(await read(r.baselineSource)),r.priorGitBlob,path);
   const current=await read(refractionV2.get(path)?.baselineSource??timeScheduling.get(path)?.baselineSource??ownedEvent.get(path)?.baselineSource??controlIntegration.get(path)?.baselineSource??priorOutputTypes(path));
   assert.equal(blob(current),r.gitBlob,path);
   assert.deepEqual(current,await read(r.reviewedSource),path);
  }else assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 }
 const bindingV2=new Map(record.nativeBindingV2Changes.map(r=>[r.path,r]));
 assert.equal(bindingV2.size,record.nativeBindingV2Changes.length);
 for(const path of bindingV2.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const bindingV1=new Map(record.nativeBindingV1Changes.map(r=>[r.path,r]));
 assert.equal(bindingV1.size,record.nativeBindingV1Changes.length);
 for(const path of bindingV1.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const tintV4=new Map(record.nativeTintV4Changes.map(r=>[r.path,r]));
 assert.equal(tintV4.size,record.nativeTintV4Changes.length);
 for(const path of tintV4.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const tintV3=new Map(record.nativeTintV3Changes.map(r=>[r.path,r]));
 assert.equal(tintV3.size,record.nativeTintV3Changes.length);
 for(const path of tintV3.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const tintV2=new Map(record.nativeTintV2Changes.map(r=>[r.path,r]));
 assert.equal(tintV2.size,record.nativeTintV2Changes.length);
 for(const path of tintV2.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const tintV1=new Map(record.nativeTintV1Changes.map(r=>[r.path,r]));
 assert.equal(tintV1.size,record.nativeTintV1Changes.length);
 for(const path of tintV1.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const materialV1=new Map(record.nativeMaterialV1Changes.map(r=>[r.path,r]));
 assert.equal(materialV1.size,record.nativeMaterialV1Changes.length);
 for(const path of materialV1.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const containerV1=new Map(record.nativeContainerV1Changes.map(r=>[r.path,r]));
 assert.equal(containerV1.size,record.nativeContainerV1Changes.length);
 for(const path of containerV1.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const feedbackV1=new Map(record.nativeFeedbackV1Changes.map(r=>[r.path,r]));
 assert.equal(feedbackV1.size,record.nativeFeedbackV1Changes.length);
 for(const path of feedbackV1.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const sourceV1=new Map(record.nativeSourceV1Changes.map(r=>[r.path,r]));
 assert.equal(sourceV1.size,record.nativeSourceV1Changes.length);
 for(const path of sourceV1.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const captureGrid=new Map(record.nativeCaptureGridChanges.map(r=>[r.path,r]));
 assert.equal(captureGrid.size,record.nativeCaptureGridChanges.length);
 for(const path of captureGrid.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const captureDescriptor=new Map(record.nativeCaptureDescriptorChanges.map(r=>[r.path,r]));
 assert.equal(captureDescriptor.size,record.nativeCaptureDescriptorChanges.length);
 for(const path of captureDescriptor.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const meshV1=new Map(record.nativeSdfMeshV1Changes.map(r=>[r.path,r]));
 assert.equal(meshV1.size,record.nativeSdfMeshV1Changes.length);
 for(const path of meshV1.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const prefixV1=new Map(record.nativePrefixBindingV1Changes.map(r=>[r.path,r]));
 assert.equal(prefixV1.size,record.nativePrefixBindingV1Changes.length);
 for(const path of prefixV1.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const publicShapes=new Map(record.nativePublicShapeRouteChanges.map(r=>[r.path,r]));
 assert.equal(publicShapes.size,record.nativePublicShapeRouteChanges.length);
 for(const path of publicShapes.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const publicRects=new Map(record.nativePublicRectanglesChanges.map(r=>[r.path,r]));
 assert.equal(publicRects.size,record.nativePublicRectanglesChanges.length);
 for(const path of publicRects.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const publicAffine=new Map(record.nativePublicAffineChanges.map(r=>[r.path,r]));
 assert.equal(publicAffine.size,record.nativePublicAffineChanges.length);
 for(const path of publicAffine.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const publicGeometryRefinement=new Map(record.nativePublicGeometryRefinementChanges.map(r=>[r.path,r]));
 assert.equal(publicGeometryRefinement.size,record.nativePublicGeometryRefinementChanges.length);
 for(const path of publicGeometryRefinement.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const publicGeometry=new Map(record.nativePublicGeometryChanges.map(r=>[r.path,r]));
 assert.equal(publicGeometry.size,record.nativePublicGeometryChanges.length);
 for(const path of publicGeometry.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const environment=new Map(record.nativeEnvironmentChanges.map(r=>[r.path,r]));
 assert.equal(environment.size,record.nativeEnvironmentChanges.length);
 for(const path of environment.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const cpuPrecision=new Map(record.nativeCpuPrecisionChanges.map(r=>[r.path,r]));
 assert.equal(cpuPrecision.size,record.nativeCpuPrecisionChanges.length);
 for(const path of cpuPrecision.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const mountedShape=new Map(record.nativeMountedShapeChanges.map(r=>[r.path,r]));
 assert.equal(mountedShape.size,record.nativeMountedShapeChanges.length);
 for(const path of mountedShape.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const mountedScale=new Map(record.nativeMountedScaleChanges.map(r=>[r.path,r]));
 assert.equal(mountedScale.size,record.nativeMountedScaleChanges.length);
 for(const path of mountedScale.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const colorResolution=new Map(record.nativeColorResolutionChanges.map(r=>[r.path,r]));
 assert.equal(colorResolution.size,record.nativeColorResolutionChanges.length);
 for(const path of colorResolution.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const focusCoordinate=new Map(record.nativeFocusCoordinateChanges.map(r=>[r.path,r]));
 assert.equal(focusCoordinate.size,record.nativeFocusCoordinateChanges.length);
 for(const path of focusCoordinate.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const styleKey=new Map(record.nativeStyleKeyChanges.map(r=>[r.path,r]));
 assert.equal(styleKey.size,record.nativeStyleKeyChanges.length);
 for(const path of styleKey.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const hdrProducer=new Map(record.nativeHDRProducerChanges.map(r=>[r.path,r]));
 assert.equal(hdrProducer.size,record.nativeHDRProducerChanges.length);
 for(const path of hdrProducer.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const materialVector=new Map(record.nativeMaterialVectorChanges.map(r=>[r.path,r]));
 assert.equal(materialVector.size,record.nativeMaterialVectorChanges.length);
 for(const path of materialVector.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const wrapperTransaction=new Map(record.nativeWrapperTransactionChanges.map(r=>[r.path,r]));
 assert.equal(wrapperTransaction.size,record.nativeWrapperTransactionChanges.length);
 for(const path of wrapperTransaction.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const circularAnalytic=new Map(record.nativeCircularAnalyticChanges.map(r=>[r.path,r]));
 assert.equal(circularAnalytic.size,record.nativeCircularAnalyticChanges.length);
 for(const path of circularAnalytic.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const cubicTiming=new Map(record.nativeCubicTimingChanges.map(r=>[r.path,r]));
 assert.equal(cubicTiming.size,record.nativeCubicTimingChanges.length);
 for(const path of cubicTiming.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const vectorMerge=new Map(record.nativeVectorMergeChanges.map(r=>[r.path,r]));
 assert.equal(vectorMerge.size,record.nativeVectorMergeChanges.length);
 for(const path of vectorMerge.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const springBatch=new Map(record.nativeSpringBatchChanges.map(r=>[r.path,r]));
 assert.equal(springBatch.size,record.nativeSpringBatchChanges.length);
 for(const path of springBatch.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const springState=new Map(record.nativeSpringStateChanges.map(r=>[r.path,r]));
 assert.equal(springState.size,record.nativeSpringStateChanges.length);
 for(const path of springState.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 const previous=async(path,current)=>{
  for(const layer of [successorChanges,crossStageV1,displayEDRV1,outputProducerV1,continuousResolution,sharedRustSampling,sharedIntegerPerformance,opaqueRgbPerformance,fragmentOperands,packagePerformance,portableFragment,outputBoundaryV1,shellV2,shellV1,controlIntegration,ciExecutionPacked,ciExecutionSession,controlDeclarations,windowAppearanceV3,windowAppearance,windowState,ownedHover,ownedActive,interactiveStyle,interactive,ownedEvent,containerTransitionStrengthening,containerTransfer,mixedSpring,materialVectorV2,animationStrengthening,animationSelection,temporalIntegration,timeScheduling,spatialStrengthening,lineageV1,strengthening,foregroundFused,opticalPipelines,backgroundV1,foregroundV1,refractionBGRA,refractionV2,refractionV1,bindingV2,bindingV1,tintV4,tintV3,tintV2,tintV1,materialV1,containerV1,feedbackV1,sourceV1,captureGrid,captureDescriptor,meshV1,prefixV1,publicShapes,publicRects,publicAffine,publicGeometryRefinement,publicGeometry,environment,cpuPrecision,mountedShape,mountedScale,colorResolution,focusCoordinate,styleKey,hdrProducer,materialVector,wrapperTransaction,circularAnalytic,cubicTiming,vectorMerge,springBatch,springState,sdfGrid,sdfDescriptor,sdfBounds,sdfShapeSelector,sdfTransform,sdfMaterializer,sdfFloor,sdfFinal,sdfFrame,sdfPrefix,geometryExpansion,regularGeometryFrontier,clearGeometryFrontier,presentation,mosaicEdge,publicSDKCoverage,mosaic,extensionInfrastructure,backdropFeedback,adaptiveButtonBackdrop,stableInterface,nativeClockField,nativeClockScale,nativeClearHalfFace,nativeGrayWorkingSpace,nativeUniformWorkingSpace,nativeColoredMaterial,bgra8OutputFrontier,xrFrontier,mipDimension,affineBlur,dispatch,transport,nativeClosure,containerUnion,containerAppearance,containerShared,containerNative,sliderFocusedKeys,sliderIncrement,sliderKeys,sliderRelease,sliderTicks,switchDispatch,interruptedMotion,nativeSwitchMotion,bgraLod,windowScale,cacheScale,publicBlit,oracleRefinement,glassControls,interaction,tracking,refinement,controls,windowActivation,shellIntegrated,shellVibrancy,shellMaterial,foreground,shell,offgrid,bgra,automatic,resolved,intake]){
   const r=layer.get(path);if(!r)continue;
   const old=await read(r.baselineSource);
   assert.equal(blob(old),r.priorGitBlob,path);
   assert.equal(blob(current),r.gitBlob,path);
   assert.deepEqual(current,await read(r.reviewedSource),path);
   current=old;
  }
  return current;
 };
 /* Immutable review layers are peeled in reverse chronological order. */
 const approved=new Map((record.reviewedChanges??[]).map(r=>[r.path,r]));
 assert.equal(approved.size,(record.reviewedChanges??[]).length);
 const finalization=new Map((record.publicParityChanges??[]).map(r=>[r.path,r]));
 assert.equal(finalization.size,(record.publicParityChanges??[]).length);
 const production=new Map(record.productionChanges.map(r=>[r.path,r]));
 assert.equal(production.size,record.productionChanges.length);
 for(const r of record.runtime){
  const current=await previous(r.path,await read(r.path)),change=approved.get(r.path),hardening=production.get(r.path),extension=finalization.get(r.path);
  let final=current;
  if(extension){
   final=await read(extension.baselineSource);
   assert.equal(blob(final),extension.priorGitBlob);
   assert.equal(current.toString("utf8"),finalizePublicParity(r.path,final.toString("utf8")));
   assert.equal(blob(current),extension.gitBlob);
  }
  let raw=final;
  if(hardening){
   raw=await read(hardening.baselineSource);
   assert.equal(blob(raw),hardening.priorGitBlob);
   assert.equal(final.toString("utf8"),hardenProduction(r.path,raw.toString("utf8")));
   assert.equal(blob(final),hardening.gitBlob);
  }
  if(!change){assert.equal(blob(raw),r.gitBlob,r.path);continue;}
  assert.equal(change.baselineGitBlob,r.gitBlob);
  const original=await read(change.baselineSource);
  assert.equal(blob(original),r.gitBlob);
  if(["extendWeb","extendRust"].includes(change.transform)){
   const transform=change.transform==="extendWeb"?extendWeb:extendRust;
   assert.equal(change.path,change.transform==="extendWeb"?"web/index.mjs":"rust/public.rs");
   assert.equal(raw.toString("utf8"),transform(original.toString("utf8")));
   assert.equal(blob(raw),change.gitBlob);
   for(const path of [change.appleEvidence,change.softwareEvidence]){
    const e=JSON.parse(await read(path));assert.equal(e.mismatchFloats,0);assert.equal(e.mismatchBytes,0);
    assert.equal(e.float32Words,23232);assert.equal(e.rgba8Bytes,884736);
    assert.match(e.scope,/default-route regression/);
    if(path===change.appleEvidence)assert.ok(e.native&&e.adapter.vendor==="apple"&&!e.adapter.isFallbackAdapter);
   }
   if(change.transform==="extendRust"){
    const e=JSON.parse(await read(change.sparseEvidence));
    assert.equal(e.sourceBlob,change.priorLatticeGitBlob);assert.equal(e.matrixWords,2145200);assert.equal(e.mismatches,0);
    assert.equal(e.referenceSHA256,createHash("sha256").update(await read("benchmarks/native-face-matrix-rust-general.txt")).digest("hex"));
    assert.equal(e.originalNs.length,12);assert.equal(e.sparseNs.length,12);
    assert.ok(e.sparseMedianNs<e.originalMedianNs);
   }
   const notification=JSON.parse(await read(change.notificationEvidence));assert.equal(notification.runs.length,8);
   assert.equal(notification.runs.reduce((n,r)=>n+r.rows.filter(x=>x.site==="delegate").length,0),23);
   const notificationDefaults=await Promise.all(change.notificationDefaultEvidence.map(async p=>JSON.parse(await read(p))));
   assert.deepEqual(notificationDefaults.map(e=>e.native),[true,false]);
   for(const e of notificationDefaults){assert.equal(e.float32Words,23232);assert.equal(e.rgba8Bytes,884736);assert.equal(e.mismatchFloats,0);assert.equal(e.mismatchBytes,0);}
   const lattice=JSON.parse(await read(change.latticeEvidence));assert.equal(lattice.observations.length,156);
   const latticeDefaults=await Promise.all(change.latticeDefaultEvidence.map(async p=>JSON.parse(await read(p))));
   assert.deepEqual(latticeDefaults.map(e=>e.native),[true,false]);
   for(const e of latticeDefaults){assert.equal(e.float32Words,23232);assert.equal(e.rgba8Bytes,884736);assert.equal(e.mismatchFloats,0);assert.equal(e.mismatchBytes,0);}
   const nativeMatrix=JSON.parse(await read(change.matrixEvidence));
   assert.equal(nativeMatrix.runs.length,4);
   assert.ok(nativeMatrix.runs.every(r=>r.rows.length===30&&r.pending===0&&r.errors.length===0));
   const receipts=await Promise.all(change.bindingEvidence.map(async path=>JSON.parse(await read(path))));
   assert.deepEqual(receipts.map(e=>e.native),[true,false]);
   for(const e of receipts){assert.equal(e.words,11616);assert.equal(e.mismatches,0);assert.equal(e.canvasBytes,6144);assert.equal(e.maxCanvasCodeError,0);assert.ok(e.changedDefaultBytes>0);}
   continue;
  }
  if(change.transform==="specializeHalfRound"){
   assert.equal(change.path,"web/native-field.mjs");
   assert.equal(raw.toString("utf8"),specializeHalfRound(original.toString("utf8")));
   assert.equal(blob(raw),change.gitBlob);
   const e=JSON.parse(await read(change.performanceEvidence));
   assert.equal(e.referenceSHA256,createHash("sha256").update(original).digest("hex"));
   assert.equal(e.optimizedSHA256,createHash("sha256").update(raw).digest("hex"));
   assert.equal(e.boundaryControls,253952);assert.equal(e.outputWords,32512);assert.equal(e.rows.length,5);
   for(const r of e.rows){assert.equal(r.original.length,12);assert.equal(r.optimized.length,12);assert.ok(r.optimizedMedian<r.originalMedian);}
   continue;
  }
  if(change.transform==="specializeHalfAlign"){
   assert.equal(change.path,"web/half-sampler.mjs");
   assert.equal(raw.toString("utf8"),specializeHalfAlign(original.toString("utf8")));
   assert.equal(blob(raw),change.gitBlob);
   const e=JSON.parse(await read(change.performanceEvidence));
   assert.equal(e.referenceSHA256,createHash("sha256").update(original).digest("hex"));
   assert.equal(e.optimizedSHA256,createHash("sha256").update(raw).digest("hex"));
   assert.equal(e.comparisonCount,200000);assert.equal(e.rows.length,2);
   for(const r of e.rows){assert.equal(r.originalNs.length,12);assert.equal(r.optimizedNs.length,12);assert.ok(r.optimizedMedianNs<r.originalMedianNs);}
   continue;
  }
  if(change.transform==="specializeHalfDiamond"){
   assert.equal(change.path,"web/native-diamond.mjs");
   assert.equal(raw.toString("utf8"),specializeHalfDiamond(original.toString("utf8")));
   assert.equal(blob(raw),change.gitBlob);
   const e=JSON.parse(await read(change.performanceEvidence));
   assert.equal(e.referenceSHA256,createHash("sha256").update(original).digest("hex"));
   assert.equal(e.optimizedSHA256,createHash("sha256").update(raw).digest("hex"));
   assert.equal(e.kernelCases,50000);assert.equal(e.downsampleWords,35024);
   assert.equal(e.rows.length,5);
   for(const r of e.rows){
    assert.equal(r.original.length,12);assert.equal(r.optimized.length,12);
    assert.ok(r.optimizedMedian<r.originalMedian);
   }
   continue;
  }
  assert.equal(change.transform,"specializePointSampling");
  const first=specializePointSampling(original.toString("utf8"));
  const second=change.interiorPoint;
  assert.ok(second,"Second approved transform required");
  assert.equal(blob(Buffer.from(first)),second.previousGitBlob);
  assert.equal(second.transform,"specializeInteriorPoint");
  assert.equal(raw.toString("utf8"),specializeInteriorPoint(first));
  for(const path of [second.appleEvidence,second.softwareEvidence]){
   const e=JSON.parse(await read(path));assert.equal(e.mismatchFloats,0);assert.equal(e.mismatchBytes,0);
   assert.equal(e.float32Words,23232);assert.equal(e.rgba8Bytes,884736);
   if(path===second.appleEvidence)assert.ok(e.native&&e.adapter.vendor==="apple"&&!e.adapter.isFallbackAdapter);
  }
  const edge=await Promise.all(second.edgeEvidence.map(async path=>JSON.parse(await read(path))));
  assert.deepEqual(edge.map(e=>e.native),[true,false]);
  for(const e of edge){assert.equal(e.queries,48600);assert.equal(e.words,194400);assert.equal(e.mismatches,0);}
  const secondPerf=JSON.parse(await read(second.performanceEvidence));
  assert.equal(secondPerf.native,true);assert.equal(secondPerf.rows.length,2);
  for(const row of secondPerf.rows)assert.ok(row.optimizedMedianMs<row.originalMedianMs);
  assert.equal(blob(raw),change.gitBlob);
  for(const path of [change.appleEvidence,change.softwareEvidence]){
   const e=JSON.parse(await read(path));
   assert.equal(e.mismatchFloats,0);assert.equal(e.mismatchBytes,0);
   assert.ok(e.float32Words>=23232&&e.rgba8Bytes>=884736);
   if(path===change.appleEvidence){assert.equal(e.native,true);assert.equal(e.adapter.vendor,"apple");assert.equal(e.adapter.isFallbackAdapter,false);}
  }
  const perf=JSON.parse(await read(change.performanceEvidence));
  assert.equal(perf.native,true);
  assert.equal(perf.rows.length,2);
  for(const row of perf.rows)assert.ok(row.optimizedMedianMs<row.originalMedianMs);
 }
 for(const r of record.addedRuntime??[]){const raw=await previous(r.path,await read(r.path));assert.equal(blob(raw),r.gitBlob);assert.deepEqual(raw,await read(r.reviewedSource));}
 for(const path of nativeClosure.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of containerUnion.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of containerAppearance.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of containerShared.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of containerNative.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of sliderFocusedKeys.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of sliderIncrement.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of sliderKeys.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of sliderRelease.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of sliderTicks.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of switchDispatch.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of interruptedMotion.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of nativeSwitchMotion.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of bgraLod.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of windowScale.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of cacheScale.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of oracleRefinement.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of glassControls.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of interaction.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of tracking.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of refinement.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of controls.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of windowActivation.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of shellIntegrated.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of shellVibrancy.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of shellMaterial.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of foreground.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of shell.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of offgrid.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of bgra.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of automatic.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of resolved.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of intake.keys())assert.ok([...record.runtime,...record.addedRuntime].some(r=>r.path===path));
 for(const path of approved.keys())assert.ok(record.runtime.some(r=>r.path===path));
 for(const path of finalization.keys())assert.ok(record.runtime.some(r=>r.path===path));
 for(const path of production.keys())assert.ok(record.runtime.some(r=>r.path===path));
 const defaults=await Promise.all(record.productionEvidence.map(async p=>JSON.parse(await read(p))));
 assert.deepEqual(defaults.map(e=>e.native),[true,false]);
 for(const e of defaults){
  assert.equal(e.float32Words,23232);assert.equal(e.rgba8Bytes,884736);assert.equal(e.mismatchFloats,0);assert.equal(e.mismatchBytes,0);
  assert.match(e.scope,/Production host-routing/);
 }
 assert.equal(defaults[0].adapter.vendor,"apple");assert.equal(defaults[0].adapter.isFallbackAdapter,false);
});
test("known non-native decisions are bound to pinned source and named anchors",async()=>{
 for(const r of record.annotations){
  const raw=await oldRead(r.path);
  assert.equal(blob(raw),r.gitBlob,r.path);
  assert.ok(typeof r.anchor==="string"&&r.anchor.length>0,r.path);{const lines=raw.toString("utf8").split("\n");assert.ok(Number.isInteger(r.line)&&r.line>0&&r.line<=lines.length,r.path);assert.ok(lines[r.line-1].includes(r.anchor),r.path+":"+r.line+" "+r.anchor);}
  assert.ok(r.scope.length>30);
 }
 assert.ok(record.annotations.length>=50);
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
