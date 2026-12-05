import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolveNativeAppKitBindingV2,nativeSdfDrawBindingsV1,decodeNativeSdfPrefix,AirMipSource,Glass,glassEffect,render,renderAirFrame} from "../web/index.mjs";
const cases=JSON.parse(readFileSync(new URL("../evidence/qualification/native-binding-v2/cases.json",import.meta.url)));
const hex=b=>Buffer.from(b).toString("hex");
test("template-free analytic producer matches 48 distinct joined driver payloads",()=>{
 for(const c of cases){
  const a=resolveNativeAppKitBindingV2(c);
  assert.equal(a.program.programId,0x47);assert.equal(a.program.edrIndex,6);
  assert.equal(a.program.sourceTextureIndex,3);assert.equal(a.program.sampledSdfTextureIndex,null);
  assert.equal(hex(a.bytes),c.hex[0],c.id);
  const draws=nativeSdfDrawBindingsV1(a.bytes,{prefix:a.bytes.slice(0,48),route:"split-shifted",backend:false});
  assert.deepEqual(draws.map(d=>hex(d.binding)),c.hex,c.id);
 }
});
test("analytic context rejects unresolved profiles, unknown EDR, scale and radius",()=>{
 const c=cases.find(c=>c.style==="clear"&&c.scheme==="light");
 for(const patch of [{shadowFillAlpha:null},{edrWord:0x4000},{clampWord:0x4000},{selectedSurfaceScale:.5},{cornerRadius:300},{appearance:"active"},{rect:[0,0,2,2]}])assert.throws(()=>resolveNativeAppKitBindingV2({...c,...patch}));
});
test("ordinary explicit capture render constructs binding from surface and source; density is not a capture operand",async()=>{
 const c=cases[0],a=resolveNativeAppKitBindingV2(c),[x,y,w,h]=c.rect,[sw,sh]=c.sourceDimensions;
 const surface=glassEffect({rect:c.rect,shape:"rounded-rectangle",radii:Array(4).fill(c.cornerRadius),glass:new Glass({style:c.style,scheme:c.scheme}),windowActive:false});
 const source=AirMipSource.fromBGRA8Bytes([{width:sw,height:sh,values:Array.from({length:sw*sh*4},(_,i)=>[32,96,160,255][i%4])}]);
 const mapping={center:[x+w/2,y+h/2],unitsPerPoint:1,ySign:1,fwidth:1};
 const nativeCapture={readbackAffine:c.readbackAffine,selectedSurfaceScale:c.selectedSurfaceScale,edrWord:c.edrWord,clampWord:c.clampWord,appearance:c.appearance,shadowFillAlpha:c.shadowFillAlpha,sourceRect:c.rect,capturedSdf:mapping};
 for(const density of [1,2,3]){
  const view={width:8,height:8,origin:[x+w/2-2,y+h/2-2],samples:2,density,magnification:1};
  const got=await render(surface,source,view,undefined,{backend:"cpu",nativeCapture});
  const expected=await renderAirFrame(surface,source,a.uniforms,view,{backend:"cpu",sourceRect:c.rect,capturedSdf:{...mapping,prefix:decodeNativeSdfPrefix(a.bytes)},bleed:a.bleed,shadowOffset:a.uniforms.shadowOffset});
  assert.deepEqual(got,expected.rgba);assert(got.some(v=>v>0));
 }
 const view={width:1,height:1,origin:[x+w/2,y+h/2],samples:1,density:1,magnification:1};
 await assert.rejects(()=>render(surface,source,view,undefined,{backend:"cpu",nativeCapture:{...nativeCapture,appearance:"active"}}));
 await assert.rejects(()=>render(surface,new AirMipSource([{width:1,height:1,values:[0,0,0,1]}]),view,undefined,{backend:"cpu",nativeCapture}));
});
