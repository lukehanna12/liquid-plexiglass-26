import test from "node:test";
import assert from "node:assert/strict";
import {nativeButtonAppearance,nativeButtonState} from "../web/index.mjs";
import {readFileSync} from "node:fs";
const fixture=JSON.parse(readFileSync(new URL("../evidence/button-appearance.json",import.meta.url)));
const hex=words=>{const b=Buffer.alloc(80);words.forEach((x,i)=>b.writeFloatLE(x,i*4));return b.toString("hex");};
test("every retained public button endpoint uses native matrix words without implying backdrop invariance",()=>{
 for(const [scheme,m] of Object.entries(fixture.schemes))for(const seq of Object.values(fixture.sequences)){
  let s;
  for(const [stage,pressed] of seq){
   const event=stage==="baseline"||stage==="hover"?"move":stage==="down"?"down":stage==="up"||stage==="releaseOutside"?"up":"move";
   s=nativeButtonState(s,event,!stage.endsWith("Outside"));
   assert.equal(s.pressed,pressed);
   const a=nativeButtonAppearance(scheme,s.pressed);
   assert.equal(a.backdropScalarsUnchanged,null);
   assert.equal(hex(a.textMatrix),m[pressed?"pressed":"idle"]);
   assert.equal(a.overlay?hex(a.overlay.matrix):null,pressed?m.overlay:null);
  }
 }
});
