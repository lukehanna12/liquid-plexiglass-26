import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import * as lp from "../web/index.mjs";
import {integrationFrames} from "./native-control-integration-v1-frames.mjs";
const root="evidence/qualification/native-control-integration-v1/",rows=JSON.parse(readFileSync(root+"frames.json")),trace=JSON.parse(readFileSync(root+"trace.json"));
const expected=[];
await integrationFrames(lp,rows,trace,async(l,v,source,bindings,tag)=>expected.push({tag,values:[...await lp.renderNativeControlFrame(l,null,v,{backend:"cpu",source,bindings})]}));
const r=spawnSync("cargo",["test","--quiet","--test","native_control_integration_v1","projected_sequences","--","--nocapture"],{encoding:"utf8",maxBuffer:2**22});
assert.equal(r.status,0,r.stderr);
const actual=r.stdout.split("\n").filter(x=>x.startsWith("INT_FRAME ")).map(x=>x.slice(10).split(" ").map(Number));
assert.equal(actual.length,203);assert.equal(expected.length,203);
let max=0,channels=0;const routes=new Set(),unique=new Set();
for(let i=0;i<actual.length;i++){
 const {tag,values}=expected[i];routes.add(tag.route);unique.add(JSON.stringify(values));assert.equal(actual[i].length,48);
 for(let j=0;j<48;j++){const e=Math.abs(actual[i][j]-values[j]);assert.ok(Number.isFinite(e)&&e<2e-6,JSON.stringify({i,j,tag,e,a:actual[i][j],b:values[j]}));max=Math.max(max,e);channels++;}
}
assert.equal(routes.size,12);assert.ok(unique.size>=50);
console.log(JSON.stringify({frames:actual.length,channels,routes:[...routes],distinctFrames:unique.size,maxAbsoluteError:max,scope:"Independent Rust/JS control projection and spring-derived black binding with explicit remaining face inputs; not native framebuffer"}));
