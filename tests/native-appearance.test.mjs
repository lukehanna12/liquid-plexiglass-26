import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {Glass,ContinuousScene,glassEffect,sample,material,nativeFaceMatrix,nativeRegularCapsuleResolvedBinding,nativeRegularCapsuleEffect,vibrantColorMatrix,keyFillHighlight,buttonVibrantLayer,tintVibrantLayer} from "../web/index.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url));
const identity=[1,0,0,0,0,0,1,0,0,0,0,0,1,0,0,0,0,0,1,0];
const close=(a,b,e=1e-12)=>{assert.equal(a.length,b.length);a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<=e,JSON.stringify({i,v,w:b[i]})));};
test("exact pinned native helper record and three AIR body digests",()=>{
 const raw=read("evidence/qualification/native-appearance/clock_text_effect_operators.json"),e=JSON.parse(raw);
 assert.equal(createHash("sha1").update("blob "+raw.length+"\0").update(raw).digest("hex"),"72356fa22f6fc7e3d3b7a78c4e209067f29e8a43");
 assert.equal(createHash("sha256").update(raw).digest("hex"),"36b96bc3fe0baad8e627ef029b50136f7a0a611dbd631a8fd1344022b57ad7ce");
 const expected=["6bc5a04d4ce284a60712051a5bd556839c3352bc8a926578399b548ee806565a","697763a309fd41cf9d5fa160c9f44bbbcdd3240e721191774733473ae06295f7","0e8781efecd0c39df38f4f703bb7279051ae251487d1ee91d5474cf4c015ec54"];
 assert.deepEqual(e.functions.map(f=>f.sha256),expected);
 for(const f of e.functions){assert.equal(Buffer.byteLength(f.ir),f.bytes);assert.equal(createHash("sha256").update(f.ir).digest("hex"),f.sha256);}
 assert.match(e.functions[0].ir,/0xH068E/);assert.match(e.functions[0].ir,/0xHBA00/);assert.match(e.functions[1].ir,/%96 = fmul fast <4 x half> %95, %2/);
 assert.match(e.functions[2].ir,/air.fwidth.f32/);assert.match(e.functions[2].ir,/air.discard_fragment/);
});
test("ordinary and backdrop-aware vibrant source-over, signed and hue clamp",()=>{
 const sampled=[.2,.3,.4,.5],destination=[.1,.2,.3,.4];
 close(vibrantColorMatrix({sourceAlpha:.5,sampled,destination,matrix:identity}),[.175,.3,.425,.55]);
 close(vibrantColorMatrix({sourceAlpha:0,sampled,destination,matrix:identity}),destination);
 const m=[...identity];m[4]=2;m[9]=-2;m[14]=.5;m[18]=0;m[19]=1;
 close(vibrantColorMatrix({sourceAlpha:1,sampled,destination,matrix:m,clampLimit:1}),[1,-.75,1,1]);
 const hue=vibrantColorMatrix({sourceAlpha:1,sampled,destination,matrix:m,clampLimit:1,preserveHue:true});
 close(hue,[1,-1.4/2.4,1.3/2.4,1]);
 assert.throws(()=>vibrantColorMatrix({sourceAlpha:2,sampled,matrix:identity}));
});
test("measured button and tint graph matrices have numerical consumers",()=>{
 const input={sourceAlpha:.8,sampled:[.2,.3,.4,1],destination:[.1,.2,.3,1],clampLimit:1};
 const idle=buttonVibrantLayer({...input,scheme:"dark",pressed:false,layer:"text"});
 const pressed=buttonVibrantLayer({...input,scheme:"dark",pressed:true,layer:"text"});
 assert.ok(pressed[0]>idle[0]);
 assert.equal(buttonVibrantLayer({...input,scheme:"dark",pressed:false,layer:"overlay"}),null);
 assert.notDeepEqual(buttonVibrantLayer({...input,scheme:"dark",pressed:true,layer:"overlay"}),input.destination);
 assert.equal(tintVibrantLayer({...input,style:"clear",scheme:"light",layer:"tint"}),null);
 assert.notDeepEqual(tintVibrantLayer({...input,style:"clear",scheme:"light",opacity:.6,layer:"tint"}),input.destination);
});
test("recovered key/fill highlight has explicit normal, discard, derivative and gain",()=>{
 const q={field:[-1,1,0,0],key:[2,0,0,1],fill:[0,4,0,0],shaping:[0,1,1,0],keyColor:[.6,.4,.2,.8],fillColor:[.1,.2,.3,.5],fwidth:.1};
 close(keyFillHighlight(q).rgba,[.3,.2,.1,.4]);
 close(keyFillHighlight({...q,field:[-2,2,0,0]}).rgba,keyFillHighlight(q).rgba);
 assert.equal(keyFillHighlight({...q,field:[7,1,0,0]}).discarded,true);
 assert.throws(()=>keyFillHighlight({...q,field:[0,0,0,0]}));
 assert.throws(()=>keyFillHighlight({...q,key:[0,0,0,1]}));
});
test("all 25 settled native capsule controls use measured adaptive/static boundary and exact derived rows",()=>{
 const r=JSON.parse(read("evidence/qualification/adaptive-geometry/receipt.json"));
 const rows=r.observations.filter(x=>x.frame===7);assert.equal(rows.length,25);
 for(const o of rows){
  const f=o.filters[0],a=Math.fround(f.fillRGBA[3]),size=f.bounds.map(x=>Math.round(x*2)/2);
  const expected=nativeFaceMatrix({white:f.inputFaceColorMatrixWhite,black:f.inputFaceColorMatrixBlack,saturation:f.inputFaceColorMatrixSaturation,premultipliedFill:f.fillRGBA.slice(0,3).map(x=>Math.fround(x*a)).concat(a)}).nativeFaceBinding;
  assert.equal(nativeRegularCapsuleResolvedBinding(size,o.gray,o.scheme),expected,JSON.stringify({o:o.dimension,size,scheme:o.scheme}));
  const g=Glass.regular.appearance(o.scheme),surface=nativeRegularCapsuleEffect({rect:[0,0,...size],glass:g},o.gray);
  assert.equal(surface.nativeFaceBinding,expected);assert.equal(surface.projection,"air-background");
  assert.equal(material(surface).airBackground,true);
  const source=new ContinuousScene(1,1,[.3,.3,.3,1]);
  assert.ok(sample(surface,source,size[0]/2,size[1]/2).every(Number.isFinite));
 }
 assert.throws(()=>nativeRegularCapsuleResolvedBinding([320,64.25],.375,"light"));
 assert.throws(()=>nativeRegularCapsuleResolvedBinding([320,64],.2,"light"));
 assert.throws(()=>nativeRegularCapsuleEffect({rect:[0,0,320,64],glass:Glass.regular.interactive()},.375));
});
