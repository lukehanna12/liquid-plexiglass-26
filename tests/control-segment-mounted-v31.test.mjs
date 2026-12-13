import test from "node:test";
import assert from "node:assert/strict";
import {ContinuousScene} from "../web/api-core.mjs";
import {prepareUIKitSegmentPreviewV1} from "../web/segment-mounted-preview-v1.mjs";
const layout=(scheme,progress=0)=>({rect:[0,0,212,48],regions:{thumb:[4,4,98,40]},scheme,windowActive:true,lensProgress:progress});
const viewport={width:212,height:48,samples:1},pixel=(data,x,y,w=212)=>Array.from(data.subarray((y*w+x)*4,(y*w+x)*4+4));
const gray=v=>new ContinuousScene(1,1,[v,v,v,1]);
test("mounted UIKit preview: neutral backdrop has no selected accent tint in either appearance",async()=>{
 for(const scheme of ["light","dark"]){
  const l=layout(scheme),scene=gray(.4),render=prepareUIKitSegmentPreviewV1(l,scene,{backend:"cpu"});
  const image=await render(viewport),thumb=pixel(image,50,24),track=pixel(image,160,24);
  assert.ok(image.every(Number.isFinite));
  assert.ok(Math.max(...thumb.slice(0,3))-Math.min(...thumb.slice(0,3))<.002);
  assert.ok(Math.max(...track.slice(0,3))-Math.min(...track.slice(0,3))<.002);
  assert.ok(Math.abs(thumb[0]-track[0])>.02);
  assert.equal(thumb[3],1);
 }
});
test("mounted UIKit preview: identical immutable capture reuse and changed source invalidation",async()=>{
 const l=layout("dark"),scene=gray(.4),cache={},render=()=>prepareUIKitSegmentPreviewV1(l,scene,{backend:"cpu",sourceCache:cache});
 const a=await render()(viewport),first=cache.capture;
 const b=await render()(viewport);assert.equal(cache.capture,first);assert.deepEqual(a,b);
 const c=await prepareUIKitSegmentPreviewV1(l,gray(.7),{backend:"cpu",sourceCache:cache})(viewport);
 assert.notEqual(cache.capture,first);assert.notDeepEqual(pixel(a,50,24),pixel(c,50,24));
});
test("mounted UIKit preview: independently evaluated final tiles match full viewport",async()=>{
 const render=prepareUIKitSegmentPreviewV1(layout("dark"),gray(.4),{backend:"cpu"}),full=await render({width:80,height:24,origin:[8,12],density:2,samples:2});
 const left=await render({width:40,height:24,origin:[8,12],density:2,samples:2});
 const right=await render({width:40,height:24,origin:[28,12],density:2,samples:2});
 for(let y=0;y<24;y++){assert.deepEqual(full.subarray(y*320,y*320+160),left.subarray(y*160,(y+1)*160));assert.deepEqual(full.subarray(y*320+160,(y+1)*320),right.subarray(y*160,(y+1)*160));}
});
