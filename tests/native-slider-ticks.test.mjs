import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {nativeControlState as state,advanceNativeControl as advance} from "../web/native-controls.mjs";
const root=new URL("../evidence/qualification/native-controls/slider-ticks/",import.meta.url),read=n=>readFileSync(new URL(n,root));
test("native normalized slider tick values and midpoint tie behavior",()=>{
 const manifest=JSON.parse(read("manifest.json"));for(const [n,h] of Object.entries(manifest.files))assert.equal(createHash("sha256").update(read(n)).digest("hex"),h);
 let count=0;
 for(const row of read("slider-ticks.txt").toString().trim().split("\n")){
  const [kind,...raw]=row.split(" "),[rtl,ticks,v,want]=raw.map(Number),steps=ticks-1;
  const s=kind==="closest"?state("slider",{rtl:!!rtl,steps,value:v}):advance(state("slider",{rtl:!!rtl,steps}),"set",0,{value:v});
  assert.equal(s.value,want,row);count++;
 }
 assert.equal(count,28350);
});
