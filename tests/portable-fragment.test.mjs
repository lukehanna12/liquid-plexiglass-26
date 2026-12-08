import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {linkPortableFragmentKernels} from "../web/portable-fragment.mjs";
const source=name=>readFileSync(new URL("../web/"+name+".wgsl",import.meta.url),"utf8");
test("portable fragment linker retains only reachable portable equations and the explicit host sampling ABI",()=>{
 const a=source("air-optics"),b=source("native-appearance");
 const base=linkPortableFragmentKernels(a,b,{optimize:false}),opt=linkPortableFragmentKernels(a,b);
 assert.ok(base.air.includes("fn lpAir_evaluate("));
 assert.ok(opt.air.includes("fn lpAir_evaluateOpaque("));
 assert.ok(opt.appearance.includes("fn lpAppearance_highlight("));
 for(const s of [base.air,base.appearance,opt.air,opt.appearance]){
  assert.doesNotMatch(s,/@compute|@binding|var<storage>|finiteBackground|nrHalfFma|nativeHalfMip/);
 }
 assert.match(opt.air,/return lpHostSource\(uv,z\);/);
 assert.equal(opt.appearance,base.appearance);
 assert.ok(opt.air.length+opt.appearance.length<(a.length+b.length)*.35);
 assert.throws(()=>linkPortableFragmentKernels(a.replace("fn sampleAir(","fn other("),b),/ABI changed/);
 assert.throws(()=>linkPortableFragmentKernels(a.replace("i<3u","i<2u"),b),/ABI changed/);
 const opaque=linkPortableFragmentKernels(a,b,{opaqueOnly:true});
 assert.doesNotMatch(opaque.air,/fn lpAir_evaluate\(/);
 assert.ok(opaque.air.length<opt.air.length);
 assert.throws(()=>linkPortableFragmentKernels(a,b,{optimize:false,opaqueOnly:true}));
 assert.deepEqual(linkPortableFragmentKernels(a,b),opt);
});
