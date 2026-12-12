import test from "node:test";
import assert from "node:assert/strict";
import {createControlExecution} from "../web/control-execution.mjs";
test("mounted execution reuses exact sources, retires replaced resources and drains disposal",async()=>{
 const s=createControlExecution(),a={},b={};let created=0,disposed=0;
 const make=async()=>{created++;return {dispose(){disposed++;}};};
 let first;
 await s.frame(async()=>{first=await s.get("air",a,make);assert.equal(await s.get("air",a,make),first);});
 await s.frame(async()=>{assert.equal(await s.get("air",a,make),first);await s.get("solid",null,make);});
 assert.equal(created,2);assert.equal(disposed,0);
 await s.frame(async()=>{assert.notEqual(await s.get("air",b,make),first);assert.equal(disposed,1);s.dispose();assert.equal(disposed,1);});
 assert.equal(disposed,3);await assert.rejects(s.frame(async()=>{}),/unavailable/);
});
test("failed frame drops GPU resources and can reacquire",async()=>{
 const s=createControlExecution();let disposed=0;
 const make=async()=>({dispose(){disposed++;}});
 await assert.rejects(s.frame(async()=>{await s.get("solid",null,make);throw Error("fault");}),/fault/);
 assert.equal(disposed,1);await s.frame(()=>s.get("solid",null,make));s.dispose();assert.equal(disposed,2);
});
