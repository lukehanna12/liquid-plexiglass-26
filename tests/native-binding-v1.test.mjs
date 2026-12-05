import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeBindingLayoutV1,unpackNativeBindingV1,packNativeBindingV1,nativeBindingProgramV1,decodeNativeBindingV1,resolveNativeBackgroundBindingV1,nativeBindingDisplacementV1,nativeEnvelopeHalfV1} from "../web/index.mjs";
const root=new URL("../evidence/qualification/native-binding-v1/",import.meta.url);
const read=n=>JSON.parse(readFileSync(new URL(n,root),"utf8"));
const schemas=read("schemas.json"),receipt=read("receipt.json"),raw=read("replay.json");
const rows=readFileSync(new URL("transport.tsv",root),"utf8").trim().split("\n");
function hex(a){return Buffer.from(a).toString("hex");}
test("independent retained ABI schema and every exact field word, including opaque padding",()=>{
 for(const [layout,s] of Object.entries(schemas)){
  const actual=nativeBindingLayoutV1(layout);
  assert.deepEqual(actual.fields,s.fields);assert.equal(actual.size,s.size);
  assert.equal(actual.paddingOffset,s.paddingOffset);assert.equal(actual.paddingLength,s.paddingLength);
 }
 for(const [i,line] of rows.entries()){
  const [layout,expected,tail,fields]=line.split(" ");
  const s=schemas[layout],words=fields.split(";").map(v=>v.split(",").map(x=>parseInt(x,16)));
  const b={layout,fields:Object.fromEntries(s.fields.map((f,i)=>[f.name,words[i]])),padding:[...Buffer.from(tail,"hex")]};
  assert.equal(hex(packNativeBindingV1(b)),expected,String(i));
  const decoded=unpackNativeBindingV1(Uint8Array.from(Buffer.from(expected,"hex")),layout);
  assert.deepEqual({...decoded.fields},b.fields);
  assert.deepEqual(decoded.padding,b.padding);
 }
 assert.equal(raw.length,rows.length);
});
test("six target selector variants, exact resource slots and separate EDR",()=>{
 for(const [i,p] of receipt.programs.entries()){
  const layout=i>=4?(i===4?"base80":"sdf128"):(i%2?"sdf264":"base224");
  const route={layout,bleedPositive:i>=4?null:i<2,edrWord:0x3c00};
  const a=nativeBindingProgramV1(route);
  for(const k of ["programId","shader","typeInfoIndex","recordFlags"])assert.equal(a[k],p[k]);
  assert.equal(a.sourceTextureIndex,3);assert.equal(a.sampledSdfTextureIndex,i%2?null:4);assert.equal(a.edrIndex,6);assert.equal(a.edrWord,0x3c00);
  assert.equal(a.precision,"lph");
 }
 const b=unpackNativeBindingV1(Uint8Array.from(Buffer.from(raw[0].hex,"hex")),raw[0].layout);
 const fields={...b.fields};delete fields.complex_refraction;
 assert.throws(()=>packNativeBindingV1({...b,fields}));
 assert.throws(()=>packNativeBindingV1({...b,fields:{...b.fields,unknown:[0]}}));
 assert.throws(()=>packNativeBindingV1({...b,padding:[]}));
 assert.throws(()=>packNativeBindingV1({...b,fields:{...b.fields,complex_refraction:[65536]}}));
 assert.throws(()=>nativeBindingProgramV1({layout:"sdf264",edrWord:0x3c00}));
 assert.throws(()=>nativeBindingProgramV1({layout:"sdf128",bleedPositive:false,edrWord:0x3c00}));
 assert.throws(()=>nativeBindingProgramV1({layout:"base224",bleedPositive:false,edrWord:0x7e00}));
});
test("independent half envelope instruction reference words",()=>{
 const cases=read("envelope.json");
 for(const [q,expected] of cases){const a=nativeEnvelopeHalfV1(...q);assert.deepEqual([a.t,a.radicand,a.root,a.shift,a.distance],expected,q.join(","));}
});

test("same-draw resolved descriptor joins and explicit affine",()=>{
 for(const r of read("draw-joins.json")){
  assert.equal(hex(nativeBindingDisplacementV1(r.affine,r.sourceDimensions)),r.expectedDisplacementHex);
  if(!r.inputs)continue;
  const q=raw.find(x=>x.case===r.case),expected=Uint8Array.from(Buffer.from(q.hex,"hex"));
  const b=unpackNativeBindingV1(expected,q.layout);
  // Replace independently derived fields with a poison word before resolving;
  // retain the genuinely unresolved producer words and raw padding.
  const fields={...b.fields};
  for(const f of schemas[q.layout].fields)if(Object.hasOwn(r.derivedWords,String(f.offset)))fields[f.name]=Array.from({length:f.lanes},()=>0x1234);
  const result=resolveNativeBackgroundBindingV1({...b,fields},r.inputs,r.scalars);
  assert.equal(hex(result.bytes),q.hex,r.case);
 }
});
