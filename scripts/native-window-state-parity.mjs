import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import * as api from "../web/index.mjs";
import {makeSource} from "../demo/air-fixtures.mjs";
import {rows,replay,frameCases} from "./native-window-state-fixtures.mjs";
const expected=[],source=makeSource(),sourceRect=[-16,-16,320,160];
for(const {suite,index,style,state} of frameCases(replay(api,rows("state")))){
 const s=api.glassEffect({rect:[0,0,240,48],shape:"capsule",glass:new api.Glass({style,scheme:state.committed.scheme})});
 const b=api.nativeWindowStateBinding(state,{style,size:[240,48],sourceRect});
 for(const v of [
  {width:5,height:4,origin:[1,22],density:1,magnification:1,samples:2},
  {width:3,height:2,origin:[2.125,23.75],density:2,magnification:4,samples:2}
 ]){
  const out=await api.renderAirFrame(s,source,b.uniforms,v,{sourceRect,backend:"cpu",bleed:b.bleed});
  expected.push([suite,index,...out.rgba]);
 }
}
const run=spawnSync("cargo",["test","--quiet","--test","native_window_state_v1","state_frames","--","--nocapture"],{encoding:"utf8",maxBuffer:8*1024*1024});
assert.equal(run.status,0,run.stderr);
const got=run.stdout.split("\n").filter(l=>l.startsWith("STATE_FRAME ")).map(l=>l.slice(12).split(" "));
assert.equal(got.length,expected.length);
let max=0,channels=0;
for(let i=0;i<expected.length;i++){
 const [s,n,...words]=expected[i],[a,b,...actual]=got[i];
 assert.equal(s,a);assert.equal(n,Number(b));assert.equal(actual.length,words.length);
 for(let j=0;j<words.length;j++){
  const e=Math.abs(words[j]-Number(actual[j]));assert.ok(Number.isFinite(e)&&e<2e-6,JSON.stringify({i,j,e}));max=Math.max(max,e);channels++;
 }
}
console.log(JSON.stringify({frames:expected.length,channels,maxAbsoluteError:max,scope:"Owned observed state sequence selects retained explicit endpoint; not native display"}));
