import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {resolveNativeFilter,decodeAirBackgroundUniforms,renderResolvedFilterFrame,renderAirFrame,glassEffect,Glass,AirMipSource} from "../web/index.mjs";
import {template,filterInputs} from "../scripts/resolved-filter-fixtures.mjs";
const path=new URL("../evidence/qualification/resolved-filter/v5-reconciliation.json",import.meta.url);
const raw=readFileSync(path),evidence=JSON.parse(raw).scalars.validation;
const fixture=readFileSync(new URL("../evidence/qualification/resolved-filter/fixture-bindings.bin",import.meta.url));
const hex=(b,o,n)=>Buffer.from(b.subarray(48+o,48+o+n)).toString("hex");
test("resolved filter producer agrees with retained v5 held-out scalar words",()=>{
 assert.equal(createHash("sha256").update(raw).digest("hex"),"036d2809ac9ee621d69ef6d954ba9b8e96c19440bb5b98a786aaedb2e72ea46a");
 for(let i=0;i<3;i++){
  const t=template(),before=Buffer.from(t),q=filterInputs(i),a=resolveNativeFilter(t,q),b=a.bytes;
  assert.deepEqual(Buffer.from(t),before);
  assert.deepEqual(Buffer.from(b),fixture.subarray(272*i,272*(i+1)));
  assert.equal(hex(b,64,8),evidence.shadow_offset_geometry.held_out_examples[i].observed_hex);
  assert.equal(hex(b,200,2),evidence.clamp_limit_color_space_gamma.held_out_examples[i].observed_hex);
  assert.equal(hex(b,184,4),evidence.bleed_darken[q.bleedDarken?"true_hex":"false_hex"]);
  assert.equal(hex(b,194,2),evidence.holding_tone_opacity[q.holdingToneEnabled?"true_hex":"false_hex"]);
  if(i<2){
   assert.equal(hex(b,44,4),evidence.edge_bleed_blur_radius_scale.held_out_examples[i].observed_hex);
   assert.equal(hex(b,72,4),evidence.shadow_blur_scale.held_out_examples[1-i].observed_hex);
   assert.equal(hex(b,190,2),evidence.shadow_face_opacity.held_out_examples[i].observed_hex);
  }else {assert.equal(hex(b,44,4),"00000000");assert.equal(hex(b,72,4),"00000000");}
  assert.deepEqual(a.uniforms.displacementMatrix,[1/(4*q.sourceDimensions[0]),0,0,-1/(4*q.sourceDimensions[1])]);
  assert.deepEqual(a.uniforms,decodeAirBackgroundUniforms(b,q).uniforms);
  for(const [layout,bytes] of [["base224",t.slice(48)],["sdf264",t.slice(0,264)]]) {
   const c=resolveNativeFilter(bytes,{...q,layout});
   assert.deepEqual(c.uniforms,a.uniforms);assert.deepEqual(c.bleed,a.bleed);
  }
 }
});
test("changing resolved filter state renders changing face during interactive public descriptor",async()=>{
 const q=filterInputs(0),t=template(),surface=glassEffect({rect:[0,0,32,24],glass:Glass.regular.interactive().tint([.2,.4,.6,.5]),shape:"capsule"});
 const source=AirMipSource.fromHalfWords([{width:64,height:64,words:Array.from({length:4096},()=>[0x3400,0x3800,0x3a00,0x3c00]).flat()}]);
 const view={width:2,height:2,origin:[14,10]},options={sourceRect:[0,0,32,24],backend:"cpu"};
 const before=await renderResolvedFilterFrame(surface,source,t,q,view,options);
 const a=resolveNativeFilter(t,q);
 const explicit=await renderAirFrame(surface,source,a.uniforms,view,{...options,bleed:a.bleed,shadowOffset:a.uniforms.shadowOffset});
 assert.deepEqual(before.rgba,explicit.rgba);
 const after=await renderResolvedFilterFrame(surface,source,t,{...q,face:filterInputs(2).face},view,options);
 assert.notDeepEqual(before.rgba,after.rgba);
 assert.ok(after.rgba.every(Number.isFinite));
 await assert.rejects(renderResolvedFilterFrame(surface,source,t,{...q,sourceDimensions:[128,128]},view,options),/dimensions mismatch/);
 assert.throws(()=>resolveNativeFilter(t,{...q,gamma:1e-100}),/gamma/);
 assert.throws(()=>resolveNativeFilter(t,{...q,transformScale:2}),/transform/);
 assert.throws(()=>resolveNativeFilter(t,{...q,selectedSurfaceScale:.5}),/auxiliary/);
});

test("resolved frames use explicit captured geometry and preserve the template",async()=>{
 const q=filterInputs(0),t=template(),surface=glassEffect({rect:[0,0,32,24],glass:Glass.regular,shape:"capsule"});
 const source=AirMipSource.fromHalfWords([{width:64,height:64,words:Array.from({length:4096},()=>[0x3400,0x3800,0x3a00,0x3c00]).flat()}]);
 const view={width:6,height:4,origin:[26,7],samples:1},options={sourceRect:[0,0,64,48],backend:"cpu"};
 const {decodeNativeSdfPrefix,nativeSdfAirPoint,evaluateAirBackground}=await import("../web/index.mjs");
 for(const mode of [4,5,-4,-5]){
  const lanes=Math.abs(mode)===4?[0,.5,8,0]:[12,3,20,6];
  const d=new DataView(t.buffer,t.byteOffset);
  [20,12,mode,0,1,0,0,1,...lanes].forEach((v,i)=>d.setFloat32(i*4,v,true));
  const snapshot=Buffer.from(t),a=resolveNativeFilter(t,q),prefix=decodeNativeSdfPrefix(a.bytes);
  const mapping={center:[16,12],unitsPerPoint:1.5,ySign:-1,fwidth:.75};
  const frame=await renderResolvedFilterFrame(surface,source,t,q,view,{...options,capturedSdf:mapping});
  const expected=[];
  for(let y=0;y<view.height;y++)for(let x=0;x<view.width;x++){
   const px=view.origin[0]+x+.5,py=view.origin[1]+y+.5;
   const point=nativeSdfAirPoint(prefix,{position:[(px-16)*1.5,(py-12)*-1.5],uv:[px/64,py/48],fwidth:.75,shadowOffset:a.uniforms.shadowOffset});
   expected.push(...evaluateAirBackground(point,a.uniforms,(uv,lod)=>source.sample(uv,lod),a.bleed).rgba);
  }
  assert.deepEqual(frame.rgba,Float32Array.from(expected));assert.deepEqual(Buffer.from(t),snapshot);
  const legacy=await renderResolvedFilterFrame(surface,source,t,q,view,options);
  assert.notDeepEqual(frame.rgba,legacy.rgba);
 }
 await assert.rejects(renderResolvedFilterFrame(surface,source,t,q,view,{...options,capturedSdf:{center:[16,12],unitsPerPoint:0,ySign:1,fwidth:1}}),/mapping/);
 await assert.rejects(renderResolvedFilterFrame(surface,source,t.slice(48),{...q,layout:"base224"},view,{...options,capturedSdf:{center:[16,12],unitsPerPoint:1,ySign:1,fwidth:1}}),/prefix/);
});

test("prepared analytic pass equals explicit binding and frame, rejects auxiliary/direct",async()=>{
 const {nativeSdfPrepare,nativeSdfPassPrefix,nativeSdfBindPrefix,resolvePreparedSdfFilter}=await import("../web/index.mjs");
 const q=filterInputs(0),t=template(),original=Buffer.from(t);
 const geometry={layerFlagsHigh:0,layerFlagsByte:0,shapeFlagsWord:1,descriptorBounds:[0,0,32,24],offset:[0,1],faceOutset:0,shiftedOutset:1,clipAccepted:true,clippedBounds:[0,0,40,32],surfacePresent:true,radiusBits:0x40000000,normalBlend:0};
 const p=nativeSdfPrepare(geometry);
 assert.equal(p.route,"split-shifted");
 assert.deepEqual(p.passes.map(x=>[x.returnOffset,x.argument3,x.argument4,x.localMode]),[[1996,16,36,4],[2040,64,36,-4],[2852,20,36,0]]);
 const asym=nativeSdfPrepare({...geometry,layerFlagsByte:2,cachedRadii:[2,3,4,5]});
 assert.deepEqual(asym.passes.map(x=>x.localMode),[5,-5,1]);
 const surface=glassEffect({rect:[0,0,32,24],glass:Glass.regular,shape:"capsule"});
 const source=AirMipSource.fromHalfWords([{width:64,height:64,words:Array.from({length:4096},()=>[0x3400,0x3800,0x3a00,0x3c00]).flat()}]);
 const view={width:3,height:4,origin:[29,10],samples:1},options={sourceRect:[0,0,64,48],backend:"cpu",capturedSdf:{center:[16,12],unitsPerPoint:1,ySign:1,fwidth:1}};
 for(const g of [p,asym])for(const passIndex of [0,1]){
  const prefix=nativeSdfPassPrefix(g.prefix,g.passes[passIndex].localMode);
  const bound=nativeSdfBindPrefix(t,prefix);
  assert.deepEqual(resolvePreparedSdfFilter(t,q,g,passIndex).bytes,resolveNativeFilter(bound,q).bytes);
  const actual=await renderResolvedFilterFrame(surface,source,t,q,view,{...options,preparedSdf:{geometry:g,passIndex}});
  const expected=await renderResolvedFilterFrame(surface,source,bound,q,view,options);
  assert.deepEqual(actual.rgba,expected.rgba);
 }
 assert.deepEqual(t,Uint8Array.from(original));
 assert.throws(()=>resolvePreparedSdfFilter(t,q,p,2),/analytic binding/);
 assert.throws(()=>resolvePreparedSdfFilter(t,q,p,99),/analytic binding/);
 assert.throws(()=>nativeSdfPassPrefix(p.prefix,5),/magnitude/);
 assert.throws(()=>nativeSdfPassPrefix(p.prefix,0),/magnitude/);
 assert.throws(()=>resolvePreparedSdfFilter(t,q,nativeSdfPrepare({...geometry,clipAccepted:false}),0),/ready/);
 await assert.rejects(renderResolvedFilterFrame(surface,source,t,q,view,{...options,capturedSdf:undefined,preparedSdf:{geometry:p,passIndex:0}}),/mapping/);
});
