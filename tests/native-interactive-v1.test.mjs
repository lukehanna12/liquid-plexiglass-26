import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeButtonAppearance,nativeControlState,nativeControlLayout,advanceNativeControl,nativeControlOptics} from "../web/index.mjs";
import {binary16Bits} from "../web/binary16.mjs";
const rows=readFileSync(new URL("../evidence/qualification/native-interactive-v1/replay.tsv",import.meta.url),"utf8").trim().split("\n").map(x=>x.split("\t"));
function hex(a,bits){const b=Buffer.alloc(a.length*bits/8);a.forEach((v,i)=>bits===32?b.writeFloatLE(v,i*4):b.writeUInt16LE(binary16Bits(v),i*2));return b.toString("hex");}
test("owned direct event identity, actual text/overlay words and explicit face handoff",()=>{
 let s,suite,actions=0,pressed=0;
 for(const r of rows){
  const [name,style,scheme,enabled,id,sample,event,inside,p,activate,n]=r;
  if(name!==suite){suite=name;s=nativeControlState("button",{style,scheme,enabled:enabled==="1"});actions=0;}
  s=advanceNativeControl(s,event,Number(id)*3+Number(sample),{inside:inside==="1"});
  assert.equal(s.pressed,p==="1",r.slice(0,10).join(" "));
  assert.equal(s.activate,activate==="1");actions+=Number(s.activate);assert.equal(actions,+n);
  const resolved={bias:+r[20],...(s.pressed?{}:{textAlpha:+r[21]})};
  const a=nativeButtonAppearance(scheme,s.pressed,resolved);
  assert.equal(hex(a.textMatrix,32),r[22]);assert.equal(a.overlay?hex(a.overlay.matrix,32):"-",r[23]);
  const l=nativeControlLayout(s,{rect:[0,0,124,38],resolvedButtonAppearance:resolved});
  assert.equal(hex(l.appearance.text.matrix,32),r[22]);assert.equal(l.appearance.overlay?hex(l.appearance.overlay.matrix,32):"-",r[23]);
  const fill=r.slice(15,18).map(x=>Math.fround(+x*+r[18]));fill.push(+r[18]);
  const b=nativeControlOptics(style,scheme,{sourceRect:[-16,-16,320,160],size:[94,24],pressed:s.pressed,face:{white:+r[12],black:+r[13],saturation:+r[14],fill}});
  assert.equal(hex(b.uniforms.faceRows.flat(),16),r[19]);assert.equal(b.captured,false);
  pressed+=Number(s.pressed);
 }
 assert.equal(rows.length,552);assert.equal(pressed,90);
});
test("resolved appearance is guarded and existing host defaults preserved",()=>{
 assert.throws(()=>nativeButtonAppearance("dark",false,{bias:0}));
 assert.throws(()=>nativeButtonAppearance("dark",true,{bias:1.001}));
 assert.throws(()=>nativeButtonAppearance("dark",true,{bias:NaN}));
 assert.throws(()=>nativeButtonAppearance("dark",true,{bias:0,textAlpha:-.01}));
 assert.throws(()=>nativeControlLayout(nativeControlState("slider"),{rect:[0,0,94,24],resolvedButtonAppearance:{bias:0,textAlpha:.2}}));
 assert.throws(()=>nativeControlLayout(nativeControlState("button",{style:"prominent"}),{rect:[0,0,94,24],resolvedButtonAppearance:{bias:0,textAlpha:.2}}));
 assert.equal(nativeButtonAppearance("dark",false).textMatrix[18],Math.fround(.28));
});
