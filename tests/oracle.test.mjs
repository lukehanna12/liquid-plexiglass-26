import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";import {createHash} from "node:crypto";import {nativePublicBlurRadius} from "../web/public-scalars.mjs";import {NATIVE_REGULAR_FACE_HEX,decodeFaceHalfRows,resolveRegularMaterial} from "../web/dashboard-glass-material.js";
const root=new URL("../evidence/oracle/",import.meta.url);const manifest=JSON.parse(readFileSync(new URL("manifest.json",root),"utf8"));
function read(name){return JSON.parse(readFileSync(new URL(name,root),"utf8"))}
test("pinned Oracle witness bytes match Git object identities",()=>{for(const [name,sha] of Object.entries(manifest.gitBlobs)){const b=readFileSync(new URL(name,root));assert.equal(createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex"),sha,name)}});
test("native public radius independent heldout controls",()=>{const d=read("model/primary_evidence/scalars/live_public_geometry_radius_heldout.json");assert.ok(d.cases.length>=22);for(const c of d.cases)assert.equal(nativePublicBlurRadius(c.style,c.width,c.height),c.observed_radius,c.id)});
test("regular face lanes decode exact observed bytes and interpolation is explicitly scoped",()=>{for(const scheme of ["dark","light"])for(const [h,size] of [[22,"small"],[60,"small"],[95,"large"]])assert.deepEqual(resolveRegularMaterial({width:220,height:h,scheme}).faceRows,decodeFaceHalfRows(NATIVE_REGULAR_FACE_HEX[scheme][size]));assert.match(resolveRegularMaterial({width:220,height:62.5}).faceScope,/unproved/)});
test("open native obligations are not promoted by portable evaluation",()=>{const d=read("model/OPEN_PROOFS.json");assert.equal(d.renderer_pixel_equivalence_proven,false);assert.deepEqual(d.obligations.map(x=>x.id).sort(),["LG-P-SCALARS","LG-Q-NUMERICAL","LG-SR-NATIVE"]);});

test("regular face observations match both independent native process traces",()=>{const d=read("model/primary_evidence/scalars/live_swiftui_regular_face_binding.json");assert.equal(d.records.length,2);let count=0;for(const process of d.records)for(const record of process){const c=d.cases.find(x=>x.case_index===record.case);if(c.style!=="regular")continue;const rows=resolveRegularMaterial(c).faceRows;for(const o of record.observations){assert.deepEqual(rows,decodeFaceHalfRows(o.face_f16_le));count++;}}assert.equal(count,60);});

test("all public encoder blur words are exact, including Clear's selected mip scale",async()=>{
 const {publicFilterScalars}=await import("../web/public-scalars.mjs");
 const d=read("model/primary_evidence/scalars/live_public_blur_encoder_joins.json");
 for(const c of d.cases){const m=publicFilterScalars(c.style,c.min_dimension,c.min_dimension);const hex=Buffer.alloc(4);hex.writeFloatLE(m.blurWord);assert.equal(hex.toString("hex"),c.cpu_product_hex);assert.equal(c.cpu_product_hex,c.encoder_bound_argument_hex);assert.equal(c.cpu_product_hex,c.mapped_argument_source_hex);}
 const chain=read("model/primary_evidence/scalars/live_public_style_scale_chain.json");
 for(const c of chain.cases){const m=publicFilterScalars(c.public_style,75,75);assert.equal(m.backdropScale,Buffer.from(c.render_scale_hex,"hex").readFloatLE());assert.equal(m.selectedSurfaceScale,Buffer.from(c.cache_at_consumer_hex,"hex").readFloatLE());}
});
test("public Clear and Regular native face bindings retained and used by the standalone material",async()=>{
 const {Glass,glassEffect,material}=await import("../web/index.mjs");
 const d=read("model/primary_evidence/scalars/live_swiftui_regular_face_binding.json");let count=0;
 for(const process of d.records)for(const record of process){const c=d.cases.find(x=>x.case_index===record.case);const m=material(glassEffect({id:"trace",rect:[0,0,c.width,c.height],glass:new Glass(c)}));assert.equal(m.useFaceMatrix,true);for(const obs of record.observations){assert.deepEqual(m.rows,decodeFaceHalfRows(obs.face_f16_le));count++;}}
 assert.equal(count,72);
});
test("native large and thin geometry inputs are compared using resolved dimensions, not requested dimensions",async()=>{
 const {publicFilterScalars}=await import("../web/public-scalars.mjs");
 const decode=h=>Buffer.from(h,"hex").readDoubleBE();
 const close=(a,b)=>assert.ok(Math.abs(a-b)<=Math.max(1,Math.abs(b))*Number.EPSILON*2, a+" != "+b);
 const large=read("model/primary_evidence/scalars/live_swiftui_large_shape_geometry.json");
 for(const row of large.rows){const [_,id,style,...raw]=row.split(" ");const [rw,rh,w,h,scale,radius,amount,depth,outer,outerHeight,shadow,shadowHeight]=raw.map(decode);const m=publicFilterScalars(style,w,h);for(const [actual,expected] of [[m.backdropScale,scale],[m.radius,radius],[m.innerAmount,amount],[m.innerHeight,depth],[m.outerAmount,outer],[m.outerHeight,outerHeight],[m.shadowAmount,shadow],[m.shadowHeight,shadowHeight]])close(actual,expected);}
 const thin=read("model/primary_evidence/scalars/live_swiftui_thin_clear_rect_finite.json");
 for(const group of thin.groups)for(const c of group.rows){const m=publicFilterScalars("clear",c.native_width,c.native_height);close(m.radius,decode(c.inputBlurRadius_f64));close(m.innerAmount,decode(c.inputInnerRefractionAmount_f64));close(m.innerHeight,decode(c.inputInnerRefractionHeight_f64));}
});

test("retained native mip helper, all 200 causal joins, and exact Surface flag words",async()=>{
 const {gunzipSync}=await import("node:zlib");
 const {nativeMipSelection}=await import("../web/public-scalars.mjs");
 const d=read("model/derived_evidence/variable_blur_level_producer_100_case.json");let count=0;
 for(const g of d.groups)for(const run of g.runs){const raw=gunzipSync(Buffer.from(run.raw_trace_gzip_b64,"base64"));assert.equal(createHash("sha256").update(raw).digest("hex"),run.raw_trace_sha256);const {events}=JSON.parse(raw);
 for(let i=0;i<events.length;i+=7){const [a,b,c,creator,flag,store,consumer]=events.slice(i,i+7);assert.equal(a.stage,"helper_entry");const v=nativeMipSelection(a.w1,a.w2,Buffer.from(a.input_s0,"hex").readFloatLE(),Buffer.from(a.input_s1,"hex").readFloatLE());
 assert.equal(v.available,b.w21);assert.equal(v.maximum,b.w20);assert.equal(v.level,b.level);assert.equal(v.product,Buffer.from(b.s9_product,"hex").readFloatLE());assert.equal(v.surfaceFlags,Buffer.from(consumer.surface_flag_le,"hex").readUInt16LE());assert.equal(c.result_w4,Buffer.from(Uint32Array.of(v.level).buffer).toString("hex"));count++;}}
 assert.equal(count,200);
});
test("all 254 native SwiftUI edge cases use resolved geometry and retain exact radius bits",()=>{
 const d=read("model/primary_evidence/scalars/live_swiftui_edge_geometry_finite.json");const decode=h=>Buffer.from(h,"hex").readDoubleBE();let count=0;
 for(const g of d.datasets)for(const c of g.cases){const h=decode(c.native_height_f64_be),w=c.native_width_f64_be?decode(c.native_width_f64_be):250;
 assert.equal(nativePublicBlurRadius(c.style,w,h),decode(c.native_blur_f64_be),g.id+"/"+c.index);if(!c.transformed){const t=decode(c.requested_height_f64_be),off=decode(c.offset_f64_be);const predicted=(Math.floor(2*(240+off+t/2)+.5)-Math.floor(2*(240+off-t/2)+.5))/2;assert.equal(predicted,h);}count++;}
 assert.equal(count,254);
});
test("explicit native blur caller state is separate from viewport magnification",async()=>{
 const {Glass,glassEffect,material,nativeBlurContext,nativeBlurAlpha,nativeComplexRefraction}=await import("../web/index.mjs");
 const context={helperWidth:128,helperHeight:128,otherRadius:12,transformScale:1};const s=glassEffect({id:"context",rect:[0,0,120,60],glass:Glass.clear,blurContext:context});
 const expected=nativeBlurContext("clear",120,60,context);assert.equal(material(s).filter.blurWord,expected.blurWord);assert.equal(material(s).filter.selectedSurfaceScale,expected.selectedSurfaceScale);
 assert.deepEqual(nativeBlurAlpha([1,.75,.5,.25]),[1,.25,.25,.25]);assert.equal(nativeComplexRefraction(0,0,[1,1,1,1]),0);assert.equal(nativeComplexRefraction(0,0,[1,1,1,0]),1);
});
