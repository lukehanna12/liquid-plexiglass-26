import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeButtonAppearance,nativeButtonState} from "../web/index.mjs";
const f=JSON.parse(readFileSync(new URL("../evidence/button-appearance.json",import.meta.url)));
const hex=a=>{const b=Buffer.alloc(80);a.forEach((x,i)=>b.writeFloatLE(x,i*4));return b.toString("hex");};
test("native button matrices match exact target observations in both appearances",()=>{
 for(const [scheme,v] of Object.entries(f.schemes)){
  const idle=nativeButtonAppearance(scheme,false),pressed=nativeButtonAppearance(scheme,true);
  assert.equal(hex(idle.textMatrix),v.idle);assert.equal(idle.overlay,null);
  assert.equal(hex(pressed.textMatrix),v.pressed);assert.equal(hex(pressed.overlay.matrix),v.overlay);
 }
});
test("native finite mouse sequence, reentry, release and cancellation",()=>{
 let s=nativeButtonState(undefined,"down",true);assert.equal(s.pressed,true);
 s=nativeButtonState(s,"move",false);assert.equal(s.pressed,false);assert.equal(s.tracking,true);
 s=nativeButtonState(s,"move",true);assert.equal(s.pressed,true);
 assert.equal(nativeButtonState(s,"up",false).activate,false);assert.equal(nativeButtonState(s,"up",true).activate,true);
 assert.equal(nativeButtonState(s,"cancel",true).pressed,false);
 assert.equal(nativeButtonState(undefined,"move",true).pressed,false);
});
