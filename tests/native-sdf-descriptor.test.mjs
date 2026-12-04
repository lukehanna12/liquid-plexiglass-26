import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeSdfPrepare,nativeSdfBindPrefix,decodeNativeSdfPrefix,nativeSdfResolvedPrefix} from "../web/index.mjs";
const q={layerFlagsHigh:0,layerFlagsByte:0,shapeFlagsWord:1,descriptorBounds:[0,0,260,140],offset:[0,0],faceOutset:0,shiftedOutset:0,clipAccepted:true,clippedBounds:[0,0,300,180],surfacePresent:true,radiusBits:0x41a00000,normalBlend:0};
const d=new DataView(new ArrayBuffer(4));
const word=x=>{d.setFloat32(0,x);return d.getUint32(0).toString(16).padStart(8,"0")};
test("descriptor flags, signed shifted routing and bound handoff",()=>{
 assert.deepEqual(nativeSdfPrepare({...q,layerFlagsHigh:256}),{status:"alternate"});
 assert.equal(nativeSdfPrepare({...q,clipAccepted:false}).status,"culled");
 const a=nativeSdfPrepare({...q,layerFlagsHigh:768,layerBounds:[2,3,100,80],radiusBits:0x7fe00000});
 assert.equal(a.status,"ready");assert.deepEqual(a.halfExtents,[50,40]);
 assert.equal(decodeNativeSdfPrefix(a.prefix).lanes[2],70);
 const b=nativeSdfPrepare({...q,layerFlagsByte:2,cachedRadii:[2,3,4,5],indirectRadii:[20,20,20,20],shapeFlagsWord:5});
 assert.deepEqual(decodeNativeSdfPrefix(b.prefix).lanes,[-2,-3,-4,-5]);assert.equal(b.shapeFlags,1);
 assert.equal(nativeSdfPrepare({...q,offset:[-20,-10]}).route,"split-face");
 assert.equal(nativeSdfPrepare({...q,offset:[-20,1]}).route,"split-shifted");
 const whole={...q,descriptorBounds:[0,0,40,40],shapeFlagsWord:0,clippedBounds:[0,0,40,40]};
 assert.equal(nativeSdfPrepare(whole).route,"whole-face");
 assert.equal(nativeSdfPrepare({...whole,shiftedOutset:1}).route,"whole-shifted");
 assert.equal(nativeSdfPrepare({...whole,surfacePresent:false}).route,"direct");
 assert.throws(()=>nativeSdfPrepare({...q,layerFlagsHigh:512}));
 assert.throws(()=>nativeSdfPrepare({...q,layerFlagsByte:2}));
 assert.throws(()=>nativeSdfPrepare({...q,clippedBounds:[0,0,0,3]}));
 const retained=JSON.parse(readFileSync(new URL("../evidence/qualification/native-controls/bindings.json",import.meta.url)));
 let count=0;
 for(const r of Object.values(retained)){
  for(const row of r.trace.rows.filter(x=>x.size===264||x.size===272)){
   const raw=Buffer.from(row.hex,"hex"),mode=raw.readFloatLE(8);
   if(mode!==4&&mode!==-4)continue;
   const a=nativeSdfPrepare({...q,descriptorBounds:[0,0,68.5,24],radiusBits:0x40c00000});
   const prefix=mode===4?a.prefix:nativeSdfResolvedPrefix({mode:4,radius:6,size:[68.5,24],inset:0,shapeFlags:1,normalBlend:0,faceEnabled:false});
   const before=Buffer.from(raw);
   assert.deepEqual(Buffer.from(nativeSdfBindPrefix(raw,prefix)),raw);
   assert.deepEqual(raw,before);count++;
  }
 }
 assert.equal(count,72);
 assert.throws(()=>nativeSdfBindPrefix(new Uint8Array(224),b.prefix));
});
test("independent compiled descriptor dispatch witness",{skip:!process.env.LP_SDF_DESCRIPTOR_CASES},()=>{
 let count=0;const routes=new Set();
 for(const line of readFileSync(process.env.LP_SDF_DESCRIPTOR_CASES,"utf8").trim().split("\n")){
  const a=line.split(" "),v=a.slice(0,17).map(Number),lanes=a.slice(19,23).map(Number);
  const scale=Number(a[23]),r=nativeSdfPrepare({...q,transform:[scale,0,0,scale],layerFlagsHigh:v[0],layerFlagsByte:v[1],shapeFlagsWord:v[2],surfacePresent:v[3]===1,clipAccepted:v[4]===1,descriptorBounds:v.slice(5,9),layerBounds:v.slice(9,13),offset:v.slice(13,15),faceOutset:v[15],shiftedOutset:v[16],radiusBits:parseInt(a[17],16),cachedRadii:lanes,indirectRadii:a[18]==="1"?lanes:null});
  assert.equal(r.status,a[24],line);count++;
  if(r.status!=="ready")continue;
  routes.add(r.route);
  assert.equal(r.route,a[25],line);assert.equal(r.gridSize,Number(a[26]),line);assert.equal(decodeNativeSdfPrefix(r.prefix).mode,Number(a[27]),line);
  assert.deepEqual([...r.halfExtents,...r.unInsetHalfExtents].map(word),a.slice(28,32),line);
  assert.equal(r.materialExtent,Number(a[32]),line);assert.equal(r.threshold,Number(a[33]),line);
  const n=r.gridSize;
  if(!n)assert.equal(r.grid,null);
  else {
   const z=x=>x===0?0:x,ws=x=>x==="80000000"?"00000000":x;
   assert.deepEqual(r.grid.x.map(z),a.slice(34,34+n).map(Number).map(z),line);
   assert.deepEqual(r.grid.sdfX.map(word).map(ws),a.slice(34+n,34+2*n).map(ws),line);
   assert.deepEqual(r.grid.y.map(z),a.slice(34+2*n,34+3*n).map(Number).map(z),line);
   assert.deepEqual(r.grid.sdfY.map(word).map(ws),a.slice(34+3*n,34+4*n).map(ws),line);
  }
 }
 assert.equal(count,60000);assert.equal(routes.size,5);
});

test("retained private corner payloads through resolved descriptor", {skip:!process.env.LP_SDF_PRIVATE_CASES},()=>{
 let count=0;
 for(const line of readFileSync(process.env.LP_SDF_PRIVATE_CASES,"utf8").trim().split("\n")){
  const a=line.split(" "),w=Number(a[0]),h=Number(a[1]),radii=a.slice(2,6).map(Number);
  const r=nativeSdfPrepare({...q,descriptorBounds:[0,0,w,h],indirectRadii:radii,layerFlagsByte:0,shapeFlagsWord:1});
  assert.equal(r.status,"ready");
  assert.equal(Buffer.from(r.prefix).toString("hex"),a[6]);count++;
 }
 assert.equal(count,6);
});
