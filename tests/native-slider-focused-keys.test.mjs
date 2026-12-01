import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {gunzipSync} from "node:zlib";
import {nativeControlState as state,advanceNativeControl as advance,nativeControlPose as pose} from "../web/native-controls.mjs";
const root=new URL("../evidence/qualification/native-controls/slider-focused-keys/",import.meta.url),read=n=>readFileSync(new URL(n,root));
test("focused SwiftUI slider ignores Home/End and uses same arrow increment for Option/Shift",()=>{
 const m=JSON.parse(read("manifest.json"));for(const [n,h] of Object.entries(m.files))assert.equal(createHash("sha256").update(read(n)).digest("hex"),h);
 const replay=[];let total=0;
 for(const scheme of ["dark","light"]){
  const rows=gunzipSync(read("slider-focused-keys-"+scheme+".jsonl.gz")).toString().trim().split("\n").map(JSON.parse);
  assert.ok(rows.find(r=>r.focus)?.firstResponder.includes("CustomMarkedSlider"));
  for(const r of rows){
   if(!r.stage?.startsWith("key-"))continue;total++;
   assert.ok(r.key&&r.appActive);
   const [,cfg,key,mod]=r.stage.split("-");
   if(cfg==="ticks"&&!["home","end"].includes(key))continue;
   const s=advance(state("slider",{scheme,value:.5,increment:cfg==="default"?0:.125,steps:cfg==="ticks"?4:0}),"key",0,{key});
   assert.equal(s.value,r.value);assert.equal(pose(s).value,r.value);
   if(["home","end"].includes(key)){assert.equal(s.activate,false);assert.equal(s.changed,false);}
   replay.push([scheme,cfg,key,mod,r.value]);
  }
 }
 assert.equal(total,108);assert.equal(replay.length,84);
 assert.deepEqual(replay,read("replay.tsv").toString().trim().split("\n").map(l=>{const a=l.split(" ");return [...a.slice(0,4),Number(a[4])];}));
});
