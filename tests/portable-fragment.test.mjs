import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {linkPortableFragmentKernels} from "../web/portable-fragment.mjs";
const source=name=>readFileSync(new URL("../web/"+name+".wgsl",import.meta.url),"utf8");
test("portable fragment linker retains only reachable portable equations and the explicit host sampling ABI",()=>{
 const a=source("air-optics"),b=source("native-appearance");
 const base=linkPortableFragmentKernels(a,b,{optimize:false}),opt=linkPortableFragmentKernels(a,b,{optimize:true});
 assert.ok(base.air.includes("fn lpAir_evaluate("));
 assert.ok(opt.air.includes("fn lpAir_evaluateOpaque("));
 assert.ok(opt.appearance.includes("fn lpAppearance_highlight("));
 for(const s of [base.air,base.appearance,opt.air,opt.appearance]){
  assert.doesNotMatch(s,/@compute|@binding|var<storage>|finiteBackground|nrHalfFma|nativeHalfMip/);
 }
 assert.match(opt.air,/return lpHostSource\(uv,z\);/);
 assert.match(opt.appearance,/q\.lanes\[\(k\+1u\)\/4u\]/);
 assert.doesNotMatch(opt.appearance,/fn lpAppearance_lane\(/);
 assert.match(opt.air,/fn lpAir_distribution\(d:f32,weights:vec4<f32>,distances:vec4<f32>\)/);
 assert.match(opt.air,/bitcast<vec2<u32>>\(uv0\)/);
 const changed=linkPortableFragmentKernels(a.replace("var w=q.weights.x;","var w=q.weights.x+0.0;"),b.replace("q.lanes[i/4u][i%4u]","q.lanes[i/4u][i%4u]+0.0"),{optimize:true});
 assert.match(changed.air,/fn lpAir_distribution\(d:f32,q:lpAir_Query\)/);
 assert.match(changed.appearance,/fn lpAppearance_lane\(/);
 assert.ok(opt.air.length+opt.appearance.length<(a.length+b.length)*.35);
 assert.throws(()=>linkPortableFragmentKernels(a.replace("fn sampleAir(","fn other("),b),/ABI changed/);
 assert.match(opt.air,/for\(var i=0u;i<3u;i\+\+\)/);
 const opaque=linkPortableFragmentKernels(a,b,{optimize:true,opaqueOnly:true});
 assert.doesNotMatch(opaque.air,/fn lpAir_evaluate\(/);
 assert.ok(opaque.air.length<opt.air.length);
 assert.throws(()=>linkPortableFragmentKernels(a,b,{optimize:false,opaqueOnly:true}));
 assert.deepEqual(linkPortableFragmentKernels(a,b),base);
});
