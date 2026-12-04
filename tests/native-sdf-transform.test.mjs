import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeSdfTransform,nativeSdfHalfExtents,nativeSdfResolvedPrefix,nativeSdfSelectShape,decodeNativeSdfPrefix,nativeSdfAirPoint} from "../web/index.mjs";
const d=new DataView(new ArrayBuffer(4));
const val=x=>{d.setUint32(0,parseInt(x,16));return d.getFloat32(0)};
const word=x=>{d.setFloat32(0,x);return d.getUint32(0).toString(16).padStart(8,"0")};
test("resolved producer reconstructs identity binding and signed face route",()=>{
 const seen=new Set(),retained=JSON.parse(readFileSync(new URL("../evidence/qualification/native-controls/bindings.json",import.meta.url)));
 for(const row of retained["clear-dark-true"].trace.rows.filter(r=>r.size===264)){
  const b=Buffer.from(row.hex,"hex"),mode=b.readFloatLE(8);
  if(![4,-4].includes(mode))continue;
  const out=nativeSdfResolvedPrefix({size:[68.5,24],inset:0,normalBlend:0,mode:4,radius:6,shapeFlags:1,faceEnabled:mode===4});
  assert.deepEqual(Buffer.from(out),b.subarray(0,48));
  const q=nativeSdfAirPoint(decodeNativeSdfPrefix(out),{position:[34.25,0],uv:[.5,.5],fwidth:1});
  assert.equal(q.coverage,mode===4?.5:0);seen.add(mode);
 }
 assert.deepEqual([...seen].sort(),[-4,4]);
});
test("resolved geometry guards and asymmetric transformed prefix",()=>{
 assert.deepEqual(nativeSdfTransform(),{normalMatrix:[1,0,0,1],areaScale:1,reciprocalAxisScale:1});
 assert.deepEqual(nativeSdfHalfExtents([60,40],2,3),[57,37]);
 assert.equal(nativeSdfTransform([-1,0,0,1]).areaScale,-1);
 assert.throws(()=>nativeSdfTransform([1,2,2,4]));
 assert.throws(()=>nativeSdfHalfExtents([1,1],-1,0));
 assert.throws(()=>nativeSdfHalfExtents([1,1],1,1));
 assert.throws(()=>nativeSdfResolvedPrefix({size:[10,10],inset:0,normalBlend:0,mode:4,radius:2,shapeFlags:0}));
 const p=decodeNativeSdfPrefix(nativeSdfResolvedPrefix({transform:[1.2,.35,-.25,.8],size:[60,40],inset:0,normalBlend:.25,mode:5,normalized:[8,3,12,6],shapeFlags:1,faceEnabled:true}));
 assert.equal(p.mode,5);assert.ok(p.lanes.every(x=>x<0));
});
test("independent compiled binary32 witness",{skip:!process.env.LP_SDF_TRANSFORM_CASES},()=>{
 let n=0;
 for(const line of readFileSync(process.env.LP_SDF_TRANSFORM_CASES,"utf8").trim().split("\n")){
  const a=line.split(" "),r=nativeSdfTransform(a.slice(0,4).map(val));
  assert.deepEqual([...r.normalMatrix,r.areaScale,r.reciprocalAxisScale].map(word),a.slice(4,10),line);
  assert.deepEqual(nativeSdfHalfExtents(a.slice(10,12).map(Number),Math.abs(r.areaScale),val(a[12])).map(word),a.slice(13,15),line);n++;
 }
 assert.equal(n,30000);
});

test("private radius sentinel and normalized-lane precedence",()=>{
 const floor=Math.fround(.01),select=nativeSdfSelectShape;
 assert.deepEqual(select(),{mode:4,radius:floor});
 for(const radiusBits of [0,0x80000000,0x7fc00000,0xffc00000,0xbf800000,1])assert.deepEqual(select({radiusBits}),{mode:4,radius:floor});
 assert.deepEqual(select({radiusBits:0x7fe00000,sourceSize:[17,29]}),{mode:4,radius:8.5});
 assert.deepEqual(select({radiusBits:0x7fe00000,sourceSize:[.001,.002]}),{mode:4,radius:floor});
 assert.deepEqual(select({radiusBits:0x40c00000}),{mode:4,radius:6});
 assert.deepEqual(select({radiusBits:0x7fe00000,cachedRadii:[6,6,6,6],indirectRadii:[1,2,3,4]}),{mode:4,radius:6});
 assert.deepEqual(select({radiusBits:0x40c00000,indirectRadii:[6,3,2,1]}),{mode:5,normalized:[6,3,2,1]});
 assert.deepEqual(select({cachedRadii:[0,-1,0,-2]}),{mode:4,radius:floor});
 assert.throws(()=>select({radiusBits:0x7fe00000}));
 assert.throws(()=>select({indirectRadii:[1,2,3,4]}));
 assert.throws(()=>select({radiusBits:0x7f800000}));
 assert.throws(()=>select({cachedRadii:[NaN,1,1,1]}));
 const out=nativeSdfResolvedPrefix({...select({radiusBits:0x40c00000}),size:[68.5,24],inset:0,normalBlend:0,shapeFlags:1,faceEnabled:true});
 assert.equal(Buffer.from(out).toString("hex"),"000009420000404100008040000000000000803f00000000000000000000803f00000000000000000000c04000000000");
});

test("all twelve retained control cases: source layer size/radius to signed prefix",()=>{
 const retained=JSON.parse(readFileSync(new URL("../evidence/qualification/native-controls/bindings.json",import.meta.url)));
 let cases=0,headers=0;
 for(const c of Object.values(retained)){
  const observation=c.observations.find(x=>x.stage==="capture");
  const elements=observation.graph.filter(x=>x.class==="CASDFElementLayer");
  assert.ok(elements.length>=1);
  const model=elements[0].model;
  for(const element of elements) {
   assert.deepEqual(element.model.bounds,model.bounds);
   assert.equal(element.model.radius,model.radius);
  }
  const size=model.bounds.slice(2),radius=model.radius;
  const shape=nativeSdfSelectShape({radiusBits:parseInt(word(radius),16)});
  const signs=new Set();
  for(const row of c.trace.rows.filter(x=>[264,272].includes(x.size))){
   const b=Buffer.from(row.hex,"hex"),mode=b.readFloatLE(8);
   if(![4,-4].includes(mode))continue;
   const out=nativeSdfResolvedPrefix({...shape,size,inset:0,normalBlend:0,shapeFlags:1,faceEnabled:mode===4});
   assert.deepEqual(Buffer.from(out),b.subarray(0,48));headers++;signs.add(mode);
  }
  assert.deepEqual([...signs].sort(),[-4,4]);cases++;
 }
 assert.equal(cases,12);assert.equal(headers,72);
});
