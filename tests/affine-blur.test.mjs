import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {Glass,glassEffect,material,ContinuousScene,makeQuery,rebaseFrame,nativeReadbackTransformScale,nativeResolvedBlur,nativePublicBlurRadius} from "../web/index.mjs";
const root=new URL("../evidence/qualification/affine-blur/",import.meta.url);
const raw=readFileSync(new URL("public_heldout_affine_class_native.json",root));
const witness=JSON.parse(raw),source=JSON.parse(readFileSync(new URL("source.json",root)));
const f32=x=>Buffer.from(x,"hex").readFloatLE(),f64=x=>Buffer.from(x,"hex").readDoubleLE();
const hex=x=>{const b=Buffer.alloc(4);b.writeFloatLE(x);return b.toString("hex");};
test("retained affine witness is pinned and portable reduction is exact",()=>{
 assert.equal(createHash("sha256").update(raw).digest("hex"),source.sha256);
 assert.equal(createHash("sha1").update("blob "+raw.length+"\0").update(raw).digest("hex"),source.gitBlob);
 const rows=readFileSync(new URL("words.txt",root),"utf8").trim().split("\n");
 let i=0;
 for(const run of witness.runs)for(const r of run.rows){
  const a=rows[i++].split(" ");
  assert.equal(a[0],r.style);
  assert.deepEqual(a.slice(1,9).map(Number),[r.width,r.height,...r.affine_abcd,f32(r.mipmap_before_f32_le),r.surface_flag_u16]);
  assert.deepEqual(a.slice(9),[r.transform_operand_f64_le,r.mipmap_after_f32_le,r.render_product_f32_le]);
 }
 assert.equal(i,80);
});
test("all 80 native affine observations drive the continuous material with exact blur words",()=>{
 let count=0,halvedRegular=0,discriminating=0;
 for(const run of witness.runs)for(const r of run.rows){
  const c={readbackAffine:r.affine_abcd,preMipmapScale:f32(r.mipmap_before_f32_le),surfaceFlags:r.surface_flag_u16};
  const got=nativeResolvedBlur(nativePublicBlurRadius(r.style,r.width,r.height),c);
  const t=f64(r.transform_operand_f64_le);
  assert.equal(got.transformScale,t);
  assert.equal(hex(got.selectedSurfaceScale),r.mipmap_after_f32_le);
  assert.equal(hex(got.blurWord),r.render_product_f32_le);
  const m=material(glassEffect({rect:[0,0,r.width,r.height],glass:new Glass({style:r.style}),blurContext:c}));
  assert.equal(hex(m.filter.blurWord),r.render_product_f32_le);
  assert.equal(m.pitch,Math.max(.125,2**Math.max(0,Math.log2(got.blurWord<2?Math.fround(Math.fround(.5*got.blurWord)+1):got.blurWord))/4));
  assert.ok(r.mapped_copy_words_f32_le.every(v=>v===hex(got.blurWord)));
  assert.ok(r.encoder_bind_words_f32_le.every(v=>v===hex(got.blurWord)));
  if(r.style==="regular"&&got.selectedSurfaceScale===.125)halvedRegular++;
  const [a,b,c0,d]=r.affine_abcd,x=a*a+b*b,y=c0*c0+d*d,z=a*c0+b*d;
  const singular=Math.sqrt((x+y+Math.hypot(x-y,2*z))/2);
  if(Math.abs(singular-t)>1e-10)discriminating++;
  count++;
 }
 assert.equal(count,80);assert.equal(halvedRegular,6);assert.equal(discriminating,28);
});
test("resolved affine context is explicit, immutable and independent of viewport scale",()=>{
 const a=[1,0,1,1],c={readbackAffine:a,preMipmapScale:.25,surfaceFlags:130};
 const s=glassEffect({rect:[0,0,120,60],blurContext:c});
 a[0]=99;
 assert.equal(material(s).filter.transformScale,Math.SQRT2);
 assert.equal(material(s).filter.selectedSurfaceScale,.125);
 const scene=new ContinuousScene(1,1,[.2,.4,.6,1]);
 const q=makeQuery(s,30,20);
 for(const magnification of [1,2,1000,1e6]){
  const local=rebaseFrame(s,scene,{width:1,height:1,origin:[0,0],density:2,magnification,samples:1});
  assert.deepEqual(material(local.surface),material(s));
  assert.deepEqual(makeQuery(local.surface,30,20),q);
 }
 assert.equal(nativeReadbackTransformScale([0,1,-1,0]),1);
 assert.equal(nativeReadbackTransformScale([.75,.5,0,.25]),Math.sqrt(.75*.75+.5*.5));
 assert.equal(nativeReadbackTransformScale([1e200,0,0,1e-200]),1e200);
 assert.equal(nativeReadbackTransformScale([1e-200,0,0,0]),1e-200);
 assert.throws(()=>nativeReadbackTransformScale([0,0,0,0]),RangeError);
 assert.throws(()=>nativeResolvedBlur(3,{...c,surfaceFlags:-1}),RangeError);
 assert.throws(()=>nativeResolvedBlur(3,{...c,preMipmapScale:1e-100}),RangeError);
 assert.throws(()=>glassEffect({rect:[0,0,120,60],blurContext:{...c,transformScale:1}}),RangeError);
});
