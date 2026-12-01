import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {Glass,glassEffect,inactiveWindowProfile,inactiveWindowUniforms,nativeFaceMatrix,nativeWindowCapturedBinding,renderInactiveWindowFrame,renderWindowGlassFrame} from "../web/index.mjs";
import {makeSource} from "../demo/air-fixtures.mjs";
import {mkdir,writeFile} from "node:fs/promises";
const source=makeSource(),sourceRect=[-16,-16,320,160],expected=[];
for(const style of ["regular","clear"])for(const scheme of ["dark","light"]){
 const glass=new Glass({style,scheme}),effect=(size,shape="capsule")=>glassEffect({rect:[0,0,...size],glass,shape});
 for(const size of [[240,48],[100,100],[120,30],[320,64],[240,65]]){
  const p=inactiveWindowProfile({style,scheme,size}),u=inactiveWindowUniforms(effect(size),{sourceRect});
  const h=Buffer.from(nativeFaceMatrix(p.face).nativeFaceBinding,"hex"),words=Array.from({length:12},(_,i)=>h.readUInt16LE(i*2));
  expected.push(["P",p.blurRadius,u.blurWord,u.innerAmount,u.innerHeight,...words]);
 }
 const a=nativeWindowCapturedBinding({style,scheme,active:true,sourceRect}),b=nativeWindowCapturedBinding({style,scheme,active:false,sourceRect}),s=effect([240,48]);
 for(const v of [
  {width:5,height:4,origin:[1,22],density:1,magnification:1,samples:2},
  {width:3,height:2,origin:[80.125,23.75],density:2,magnification:4,samples:3},
  {width:1,height:1,origin:[120.125-.5e-6,23.75-.5e-6],density:1,magnification:1e6,samples:1}
 ])for(const inactiveWeight of [0,.25,.5,.75,1]){
  const f=await renderWindowGlassFrame(s,source,v,{sourceRect,backend:"cpu",active:a.uniforms,inactive:b.uniforms,activeBleed:a.bleed,inactiveBleed:b.bleed,inactiveWeight});
  expected.push(["F",...f.rgba]);
 }
 for(const [size,shape] of [[[100,100],"circle"],[[120,30],"rectangle"],[[240,65],"capsule"]]){
  const v={width:5,height:4,origin:[2.25,size[1]/2-1.5],density:1,magnification:1,samples:2};
  const f=await renderInactiveWindowFrame(effect(size,shape),source,v,{sourceRect,backend:"cpu"});
  expected.push(["F",...f.rgba]);
 }
}
const run=spawnSync("cargo",["test","--quiet","--test","window_activation","window_parity_cases","--","--nocapture"],{encoding:"utf8",maxBuffer:4*1024*1024});
assert.equal(run.status,0,run.stderr);const got=run.stdout.split("\n").filter(l=>l.startsWith("WINDOW_CASE ")).map(l=>l.slice(12).split(" "));
assert.equal(got.length,expected.length);
let max=0,channels=0,frames=0,profiles=0;
for(let i=0;i<expected.length;i++){
 const [type,...want]=expected[i],[actualType,...actual]=got[i];
 assert.equal(type,actualType);assert.equal(want.length,actual.length);
 if(type==="F"){frames++;channels+=want.length;}else profiles++;
 for(let j=0;j<want.length;j++){const err=Math.abs(Number(actual[j])-want[j]);max=Math.max(max,err);assert.ok(err< (type==="P"?1e-12:2e-6),JSON.stringify({i,j,type,expected:want[j],actual:actual[j],err}));}
}
const result={profiles,frames,channels,maxAbsoluteError:max,scope:"Independent Rust and JavaScript resolved native endpoint and portable transition algebra; not native displayed pixel equivalence"};
await mkdir("benchmark-output",{recursive:true});await writeFile("benchmark-output/window-activation-parity.json",JSON.stringify(result,null,2)+"\n");console.log(JSON.stringify(result));
