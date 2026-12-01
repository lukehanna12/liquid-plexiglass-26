import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {gunzipSync} from "node:zlib";
import {nativeControlState as state,advanceNativeControl as advance,nativeControlPose as pose} from "../web/native-controls.mjs";
const root=new URL("../evidence/qualification/native-controls/",import.meta.url),read=n=>readFileSync(new URL(n,root));
function manifest(dir){const m=JSON.parse(read(dir+"/manifest.json"));for(const [n,h] of Object.entries(m.files))assert.equal(createHash("sha256").update(read(dir+"/"+n)).digest("hex"),h);return m;}
test("native slider arrows match values and target actions, including endpoints",()=>{
 manifest("slider-keys");let n=0;
 for(const line of read("slider-keys/slider-keys.txt").toString().trim().split("\n")){
  const [rtl,ticks,k,before,inc,want,actions]=line.split(/\s+/).map(Number);assert.equal(inc,0);
  const a=state("slider",{rtl:!!rtl,steps:Math.max(0,ticks-1),value:before});
  const s=advance(a,"key",0,{key:["left","right","up","down"][k]});
  assert.equal(s.value,want,line);assert.equal(pose(s).value,want,line);assert.equal(s.activate,!!actions);assert.equal(s.changed,want!==before);n++;
 }
 assert.equal(n,400);
});
test("SwiftUI-hosted slider arrows update model without a gradual tap trajectory",()=>{
 let count=0;for(const scheme of ["dark","light"]){
  for(const r of gunzipSync(read("slider-keys/slider-key-motion-"+scheme+".jsonl.gz")).toString().trim().split("\n").map(JSON.parse)){
   if(!r.stage?.startsWith("key-"))continue;assert.ok(r.key&&r.appActive);
   const k=Number(r.stage.slice(4)),want=k===1||k===2?.3:.2;
   const x=r.graph.find(l=>l.path.split("/").length===5&&l.model.bounds[2]===20&&l.model.bounds[3]===16);
   assert.ok(x);assert.equal(r.value,want);assert.equal(x.model.position[0]===55||x.model.position[0]===want*220,true);
   if(r.elapsed>=.05)assert.equal(x.model.position[0],want*220);
   count++;
  }
 }
 assert.equal(count,440);
});
test("owned synthetic hover remains negative evidence, not a native hover law",()=>{
 manifest("hover-negative");let n=0;
 for(const kind of ["regular","slider","glass-toggle","glass-segment"]){
  const rows=gunzipSync(read("hover-negative/hover-"+kind+".jsonl.gz")).toString().trim().split("\n").map(JSON.parse);
  assert.deepEqual(rows.find(r=>r.areas).areas,[]);
  const norm=g=>g.map(r=>[r.path,r.class,r.model,r.filters]),base=norm(rows.find(r=>r.stage==="baseline").graph);
  for(const r of rows){if(!r.graph)continue;assert.ok(r.appActive&&r.key);assert.deepEqual(norm(r.graph),base);n++;}
 }assert.equal(n,148);
});
