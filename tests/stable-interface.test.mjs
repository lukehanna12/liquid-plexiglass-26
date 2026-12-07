import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const prior=p=>read('benchmarks/baselines/stable-interface/'+p.replaceAll('/','-')+'.prior');
test('stable interface relocation preserves implementation bytes and legacy exports',async()=>{
 const leaf=new Set(['canvas.mjs','shell-layout.mjs','shell-notifications.mjs','clock-font.mjs','shell-native-material.mjs','window-appearance.mjs','native-controls.mjs']);
 const lines=prior('web/index.mjs').split(/(?<=\n)/).filter(Boolean);
 const facade=[],core=[];
 for(const line of lines)(leaf.has(line.match(/^export .* from "\.\/([^"]+)";/)?.[1])?facade:core).push(line);
 assert.equal(read('benchmarks/baselines/public-sdk-audit/web-api-core.mjs.prior'),core.join(''));
 assert.equal(read('benchmarks/baselines/native-backdrop-feedback/web-index.mjs.prior'),'export * from "./api-core.mjs";\n'+facade.join(''));
 for(const f of ['canvas','native-controls','shell-layout','window-appearance'])assert.equal((f==='native-controls'?read('benchmarks/baselines/adaptive-button-backdrop/web-native-controls.mjs.prior'):f==='window-appearance'?read('benchmarks/baselines/native-tint-v1/web-window-appearance.mjs.prior'):read('web/'+f+'.mjs')),prior('web/'+f+'.mjs').replaceAll('"./index.mjs"','"./api-core.mjs"'));
 const original=prior('rust/lib.rs');assert.ok(read('benchmarks/baselines/native-backdrop-feedback/rust-lib.rs.prior').startsWith(original));
 const added=read('benchmarks/baselines/native-backdrop-feedback/rust-lib.rs.prior').slice(original.length);
 for(const line of added.split('\n').map(x=>x.trim()).filter(Boolean))assert.match(line,/^(pub mod [a-z_]+ \{|pub use crate::[\w:]+(?: as \w+)?;|\})$/);
 const root=await import('../web/index.mjs'),ref=await import('../web/reference.mjs'),gpu=await import('../web/gpu-evaluator.mjs'),expected={...root,...ref,...gpu};
 const recovered=['nativeFiniteBlend','resolveNativeMaterialBackgroundBindingV1','resolveNativeAppKitBindingV2','nativeBindingLayoutV1','unpackNativeBindingV1','packNativeBindingV1','nativeBindingProgramV1','decodeNativeBindingV1','resolveNativeBackgroundBindingV1','nativeBindingDisplacementV1','nativeEnvelopeHalfV1','createNativeBindingEvaluatorV1','nativeInactiveTintBytes','nativeInactiveUniformTintBytes','nativeInactiveUniformTintHalf','nativeInactiveTintPlan','nativeInactiveTintHalf','nativeMaterialScalars','nativeAppKitInactiveMaterial','nativeMaterialBlurChain','nativeBindMaterialBlurWord','nativeResolvedContainerGroup','nativeResolvedContainerOwnership','nativeInactiveContainerFilterScalars','nativeResolvedBackdropReduction','nativeBackdropObserverTarget','resolvedBackdropDelivery','NativeEncodedMipTexture','nativePublicBlitBGRA8Downsample','nativePublicBlitBGRA8SRGBDownsample','nativePublicBlitXRDownsample','nativeCaptureScale','nativeCaptureDescriptor','nativeCaptureGridRect','nativeCaptureSurfaceDescriptor','nativeSdfTransform','nativeSdfHalfExtents','nativeSdfResolvedPrefix','nativeSdfSelectShape','nativeSdfBounds','nativeSdfScissor','nativeSdfPrepare','nativeSdfBindPrefix','nativeSdfDrawBindingsV1','nativeSdfResolvedGridV1','nativeSdfMeshV1','resolvedSpringZero','resolvedSpringAdvance','resolvedSpringRetarget','resolvedSpringFromSample','resolvedSpringParameters','resolvedCubicCurve','resolvedCubicAnimation','resolvedCircularCurve','resolvedCircularAnimation','resolvedInterpolatingSpring','resolvedAnimationClock','resolvedAnimationClockComplete','resolvedRepeatZero','resolvedRepeatClock','resolvedRepeatAdvance','resolvedAnimationTransaction','resolvedAnimationStackZero','resolvedAnimationStackClock','resolvedAnimationStackAdvance','resolvedAnimationTraversal','resolvedAnimationSchedule','resolvedNativeAnimationPreset','resolvedTemporalZero','resolvedTemporalStep','resolvedTemporalDispatch','resolvedTemporalSpatialStages','renderResolvedTemporalFrame','resolvedMaterialSparseCombine','resolvedMaterialSparseScale','resolvedMaterialNorm','resolvedMaterialHDRCombine','resolvedMaterialHDRScale','resolvedMaterialHDRNorm','resolvedMaterialHDREncode','resolvedMaterialHDRDecode','resolvedMaterialStyleKey','resolvedMaterialStyleCombine','resolvedMaterialFocusEncode','resolvedMaterialFocusDecode','resolvedMaterialLinearP3','resolvedMaterialColor','nativeMountedFilterScalars','nativeMountedShapeBounds','nativeMountedShapeElement','nativePublicMountedShapeRoute','nativePublicAnalyticRadiusCandidate','nativeMountedAffine','nativeMountedAffineChain','nativePublicAffineConcat','nativePublicAffinePoint','nativePublicRectRelations','nativePublicRectTransform','nativeObservedSdfContentImage','nativeMountedTransformedShapeBounds','nativePublicPath','nativePublicOutline','nativePublicPathElements'];
 assert.equal(Object.keys(root).length,219+recovered.length);assert.equal(Object.keys(expected).length,232+recovered.length);
 for(const name of recovered)assert.equal(typeof root[name],'function',name);
 assert.equal(typeof root.nativeSdfMaterialize,'function');
 const packageJSON=JSON.parse(read('package.json'));const owned=new Set();
 for(const [key,entry] of Object.entries(packageJSON.exports)){
  if(key==='./extensions'||key.startsWith('./extensions/')||!key.startsWith('./')||!key.slice(2).includes('/')&&key!=='./metadata')continue;
  const m=await import('../'+entry.import.slice(2));for(const [name,value] of Object.entries(m)){assert.ok(!owned.has(name),name);owned.add(name);assert.equal(value,expected[name],name);}
 }
 assert.deepEqual([...owned].sort(),Object.keys(expected).sort());
});
