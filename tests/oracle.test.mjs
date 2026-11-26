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
