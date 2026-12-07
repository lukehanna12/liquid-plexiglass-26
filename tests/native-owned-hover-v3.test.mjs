import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";
import * as api from "../web/index.mjs";
import {binary16Bits,decodeBinary16} from "../web/binary16.mjs";
import {rows,shaderInputs} from "../scripts/owned-hover-v3-fixtures.mjs";
test("native hover and interruptions reproduce actual ordered callbacks",()=>{
 let suite="",previous=null,n=0;
 for(const [s,stage,x,y,w,h,u,v,events,px,py] of rows("hover")){
  if(s!==suite){suite=s;previous=null;}
  const got=api.nativeOwnedHover(previous,[x,y,w,h].map(Number),[u,v].map(Number));
  assert.deepEqual(got.callbacks.map(c=>c.kind),events==="-"?[]:events.split(","),s+"/"+stage);
  assert.deepEqual(got.point,px==="-"?null:[Number(px),Number(py)]);
  for(const c of got.callbacks)if(c.kind==="active")assert.deepEqual(c.point,got.point);
  previous=got.point;n+=got.callbacks.length;
 }
 assert.equal(n,222);
 assert.throws(()=>api.nativeOwnedHover(null,[0,0,0,1],[0,0]));
 assert.throws(()=>api.nativeOwnedHover(null,[0,0,1,1],[NaN,0]));
 suite="";let state,actions=0;
 for(const [s,stage,event,inside,enabled,pressed,activate] of rows("cancel")){
  if(s!==suite){suite=s;state={enabled:true,tracking:false,pressed:false,activate:false};}
  state=event==="noop"?{...state,activate:false}:api.nativeOwnedPress(state,event,inside==="1");
  assert.deepEqual([state.enabled,state.pressed,state.activate].map(Number),[enabled,pressed,activate].map(Number),s+"/"+stage);
  actions+=Number(state.activate);
 }
 assert.equal(actions,12);
});
test("event-derived native optical matrices replay actual target shader words",()=>{
 const inputs=shaderInputs({...api,decodeBinary16});
 assert.equal(inputs.length,13312);
 for(const {q,want} of inputs)assert.deepEqual(api.vibrantColorMatrix(q).map(binary16Bits),want);
});
test("physical event-derived optical receipt is bound to reviewed source",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url)),dir="evidence/qualification/native-owned-hover-v3/";
 const r=JSON.parse(read(dir+"physical-gpu.json"));
 assert.equal(r.native,true);assert.equal(r.adapter.vendor,"apple");assert.equal(r.adapter.isFallbackAdapter,false);
 assert.equal(r.words,53248);assert.equal(r.residuals,0);
 for(const [path,hash] of Object.entries(r.sourceSHA256))assert.equal(createHash("sha256").update(read(path)).digest("hex"),hash,path);
});
