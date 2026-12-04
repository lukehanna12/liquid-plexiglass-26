import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nativeSdfPrepare,nativeSdfPassPrefix,nativeSdfBindPrefix,decodeNativeSdfPrefix,nativePublicBlurRadius} from "../web/index.mjs";
const q={layerFlagsHigh:0,layerFlagsByte:0,shapeFlagsWord:1,descriptorBounds:[0,0,260,140],offset:[0,0],faceOutset:0,shiftedOutset:0,clipAccepted:true,clippedBounds:[0,0,300,180],surfacePresent:true,radiusBits:0x41a00000,normalBlend:0};
test("five native local draw schedules and guarded analytic transport",()=>{
 const whole={...q,descriptorBounds:[0,0,40,40],shapeFlagsWord:0};
 const fixtures=[[{...q,offset:[0,1]},[[1996,16,36,4],[2040,64,36,-4],[2852,20,36,0]]],[q,[[2584,16,16,4]]],[{...whole,shiftedOutset:1},[[2376,4,16,4],[2852,32,16,-4]]],[whole,[[2852,4,4,4]]],[{...whole,surfacePresent:false},[[2684,0,0,4]]]];
 for(const [input,expected] of fixtures){
  const r=nativeSdfPrepare(input);assert.equal(r.status,"ready");
  assert.deepEqual(r.passes.map(x=>[x.returnOffset,x.argument3,x.argument4,x.localMode]),expected);
 }
});
test("retained causal join transport and public radius source values",{skip:!process.env.LP_SDF_PASS_CASES},()=>{
 const counts={1996:0,2376:0,2584:0};
 for(const line of readFileSync(process.env.LP_SDF_PASS_CASES,"utf8").trim().split("\n")){
  const [site,hex]=line.split(" "),p=Buffer.from(hex,"hex"),decoded=decodeNativeSdfPrefix(p);
  assert.equal(decoded.mode,4);
  assert.deepEqual(Buffer.from(nativeSdfPassPrefix(p,4)),p);
  const negative=nativeSdfPassPrefix(p,-4);
  assert.deepEqual(Buffer.from(nativeSdfPassPrefix(negative,4)),p);
  const template=new Uint8Array(264).fill(0xa5),binding=nativeSdfBindPrefix(template,p);
  assert.deepEqual(Buffer.from(binding.subarray(0,48)),p);
  assert.deepEqual(binding.subarray(48),template.subarray(48));
  counts[site]++;
 }
 assert.deepEqual(counts,{1996:90,2376:8,2584:2});
 let n=0;
 for(const line of readFileSync(process.env.LP_SDF_PUBLIC_RADIUS_CASES,"utf8").trim().split("\n")){
  const [style,dimension,hex]=line.split(" "),b=Buffer.alloc(8);
  b.writeDoubleLE(nativePublicBlurRadius(style,Number(dimension),Number(dimension)));
  assert.equal(b.toString("hex"),hex);n++;
 }
 assert.equal(n,12);
});

test("selected native radius and downstream Float32 blur words",{skip:!process.env.LP_NATIVE_RADIUS_CASES},async()=>{
 const {nativeResolvedBlur}=await import("../web/index.mjs");
 let n=0;
 for(const line of readFileSync(process.env.LP_NATIVE_RADIUS_CASES,"utf8").trim().split("\n")){
  const [style,dimension,scale,flags,radiusHex,productHex]=line.split(" "),m=Number(dimension);
  const radius=nativePublicBlurRadius(style,m,220),r=Buffer.alloc(8),p=Buffer.alloc(4);
  r.writeDoubleLE(radius);assert.equal(r.toString("hex"),radiusHex);
  const selected=nativeResolvedBlur(radius,{readbackAffine:[1,0,0,1],preMipmapScale:Number(scale),surfaceFlags:Number(flags)});
  assert.equal(selected.selectedSurfaceScale,.25);
  p.writeFloatLE(selected.blurWord);assert.equal(p.toString("hex"),productHex);n++;
 }
 assert.equal(n,20);
});
