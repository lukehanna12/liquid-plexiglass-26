import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeResolvedBackdropStyleFace,nativeControlOptics} from "../web/index.mjs";
import {nativeResolvedBackdropStyleFace as subpath} from "../web/api-components-controls.mjs";
import {binary16Bits} from "../web/binary16.mjs";
const f=Math.fround;
const rows=readFileSync(new URL("../evidence/qualification/native-interactive-style-v1/replay.tsv",import.meta.url),"utf8").trim().split("\n").map(x=>x.split(" "));
function halfWords(v){const b=Buffer.alloc(v.length*2);v.forEach((x,i)=>b.writeUInt16LE(binary16Bits(x),i*2));return b.toString("hex");}
test("resolved sparse-style mixture produces native white coefficient and derived binding words",()=>{
 assert.equal(subpath,nativeResolvedBackdropStyleFace);
 let words=0;const suites=new Set();
 for(const [suite,stage,time,q,w,black,white,sat,r,g,b,a,expected] of rows){
  const fill=[r,g,b].map(x=>f(+x*+a));fill.push(+a);
  const face=nativeResolvedBackdropStyleFace(+q,+w,+black,fill);
  assert.equal(face.white,+white,[suite,stage,time].join(" "));
  assert.equal(face.black,+black);assert.equal(face.saturation,+sat);
  assert.deepEqual(face.fill,fill);
  const binding=nativeControlOptics("regular","light",{sourceRect:[-16,-16,320,160],size:[94,24],pressed:false,face});
  assert.equal(halfWords(binding.uniforms.faceRows.flat()),expected,[suite,stage,time].join(" "));
  assert.equal(binding.captured,false);
  words+=12;suites.add(suite);
 }
 assert.equal(words,576);assert.equal(suites.size,4);
});
test("mixed face requires explicit bounded operands, keeps the binary64 weight, and rejects invalid premultiplication",()=>{
 const face=nativeResolvedBackdropStyleFace(.5,.5,.25,[.1,.1,.1,.5]);
 assert.ok(Object.isFrozen(face)&&Object.isFrozen(face.fill));
 assert.throws(()=>nativeResolvedBackdropStyleFace(.5,NaN,.2,[0,0,0,.5]),RangeError);
 assert.throws(()=>nativeResolvedBackdropStyleFace(.5,1.001,.2,[0,0,0,.5]),RangeError);
 assert.throws(()=>nativeResolvedBackdropStyleFace(-.01,.5,.2,[0,0,0,.5]),RangeError);
 assert.throws(()=>nativeResolvedBackdropStyleFace(.5,.5,NaN,[0,0,0,.5]),RangeError);
 assert.throws(()=>nativeResolvedBackdropStyleFace(.5,.5,.2,[.6,0,0,.5]),RangeError);
});
