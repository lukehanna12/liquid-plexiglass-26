import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {glassEffectView,GlassEffectContainer,GlassEffectContainerView,appKitGlassBezelStyle,appKitGlassButtonEffect,appKitToolbarItemAppearance,sharedBackgroundVisibility,toolbarSpacer,toolbarBackgroundPlan,toolbarGlassBackground,Glass,ContinuousScene,render} from "../web/index.mjs";
const base=new URL("../evidence/qualification/public-sdk-audit/",import.meta.url);
const receiptBytes=readFileSync(new URL("sdk-receipt.json",base)),receipt=JSON.parse(receiptBytes),audit=JSON.parse(readFileSync(new URL("inventory.json",base)));
test("all reviewed declarations resolve through their canonical namespace",async()=>{
 assert.equal(audit.receiptSHA256,createHash("sha256").update(receiptBytes).digest("hex"));
 assert.equal(receipt.files.length,300);assert.equal(receipt.candidateCount,75);
 assert.equal(audit.candidateReview.length,receipt.candidateCount);
 assert.deepEqual(audit.candidateReview.map(x=>[x.path,x.line]),receipt.candidates.map(x=>[x.path,x.line]));
 assert.equal(new Set(audit.rows.map(x=>x.id)).size,audit.rows.length);
 const pkg=JSON.parse(readFileSync(new URL("../package.json",import.meta.url)));
 for(const row of audit.rows){
  assert.ok(["portable","host","documented-newer"].includes(row.kind));
  if(row.kind==="host"){assert.ok(row.note);continue;}
  assert.ok(row.rust&&row.web);
  let ns=row.namespace;
  // AppKit's style enum is represented by the material values.
  const mod=await import(new URL("../"+pkg.exports["./"+ns].import.slice(2),import.meta.url));
  let val=mod;for(const member of row.web.split(".")){val=val?.[member];}
  assert.notEqual(val,undefined,row.id);
 }
 assert.deepEqual(receipt.rows,["VIEW 0 8.0 true true","CONTAINER 0.0 true","SET 1 7.25 true true true 12.5","TOOLBAR 0 true false","TOOLBAR_SET 1 true true","BEZEL 16","INTERACTIVE_SELECTOR false"]);
});
test("AppKit view defaults, opt-in interactivity and explicit SwiftUI nil spacing",()=>{
 const rect=[0,0,120,40],view=glassEffectView({rect});
 assert.equal(view.cornerRadius,8);assert.equal(view.style,"regular");assert.equal(view.effectIsInteractive,false);
 assert.equal(view.contentView,null);assert.equal(view.tintColor,null);
 const active=glassEffectView({rect,style:"clear",cornerRadius:7.25,contentView:"host",tintColor:[1,0,0,1],effectIsInteractive:true});
 assert.equal(active.surface.glass.isInteractive,true);assert.equal(active.contentView,"host");
 assert.equal(active.surface.radii[0],7.25);assert.deepEqual(active.tintColor,[1,0,0,1]);
 assert.equal(new GlassEffectContainer({spacing:null}).spacing,8);assert.equal(new GlassEffectContainerView().spacing,0);
 assert.throws(()=>new GlassEffectContainerView({spacing:null}));
 assert.equal(appKitGlassBezelStyle,16);assert.equal(appKitGlassButtonEffect({rect,radii:[8,8,8,8]}).glass.isInteractive,true);
 assert.throws(()=>glassEffectView({rect,effectIsInteractive:1}));
});
const item=(id,extra={})=>({kind:"item",id,group:"a",eligible:true,automaticVisible:true,...extra});
test("toolbar visibility, spacer and prominent grouping preserve public semantics",async()=>{
 const plain=appKitToolbarItemAppearance();assert.deepEqual(plain,{style:"plain",backgroundTintColor:null,bordered:false});
 const blue=[0,0,1,1],prominent=appKitToolbarItemAppearance({style:"prominent",backgroundTintColor:blue,bordered:true});
 const plan=toolbarBackgroundPlan([item("a"),item("b"),sharedBackgroundVisibility(item("h"),"hidden"),item("c"),item("p",{appearance:prominent}),item("d"),toolbarSpacer("fixed"),item("e"),item("f",{automaticVisible:false}),sharedBackgroundVisibility(item("v",{automaticVisible:false}),"visible"),sharedBackgroundVisibility(item("ineligible",{eligible:false}),"visible")]);
 assert.deepEqual(plan.map(x=>x.ids),[["a","b"],["h"],["c"],["p"],["d"],["e"],["f"],["v"],["ineligible"]]);
 assert.deepEqual(plan.map(x=>x.visible),[true,false,true,true,true,true,false,true,false]);
 assert.deepEqual(plan[3].backgroundTintColor,blue);
 const options={rect:[0,0,60,30],radii:[8,8,8,8],scheme:"light"};
 assert.equal(toolbarGlassBackground(plan[1],options),null);
 const g=toolbarGlassBackground(plan[3],options);assert.deepEqual(g.glass.rgba,blue);
 assert.equal(g.glass.scheme,"light");
 const scene=new ContinuousScene(1,1,[.2,.3,.4,1]),frame=await render(g,scene,{width:2,height:2,origin:[29,14],samples:2},{},{backend:"cpu"});
 assert.equal(frame.length,16);assert.ok(frame.every(Number.isFinite));
 const accent=toolbarBackgroundPlan([item("p",{appearance:{style:"prominent"}})])[0];
 assert.throws(()=>toolbarGlassBackground(accent,options),/accent/);
 assert.deepEqual(toolbarGlassBackground(accent,{...options,accentColor:blue}).glass.rgba,blue);
 assert.throws(()=>toolbarBackgroundPlan([item("x"),item("x")]));
 assert.throws(()=>toolbarSpacer("wrong"));
});
