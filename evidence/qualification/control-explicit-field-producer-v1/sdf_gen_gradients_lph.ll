source_filename = "sdf_gen_gradients_lph"
target datalayout = "e-p:64:64:64-i1:8:8-i8:8:8-i16:16:16-i32:32:32-i64:64:64-f32:32:32-f64:64:64-v16:16:16-v24:32:32-v32:32:32-v48:64:64-v64:64:64-v96:128:128-v128:128:128-v192:256:256-v256:256:256-v512:512:512-v1024:1024:1024-n8:16:32"
target triple = "air64_v28-apple-macosx26.5.0"

%struct._texture_2d_t = type opaque
%struct._sampler_t = type opaque

@llvm.global_ctors = appending global [0 x { i32, void ()*, i8* }] zeroinitializer

; Function Attrs: mustprogress nofree nounwind readonly willreturn
define <4 x half> @sdf_gen_gradients_lph(<4 x float> %0, <2 x float> %1, <2 x float> %2, %struct._texture_2d_t addrspace(1)* nocapture readonly %3, %struct._texture_2d_t addrspace(1)* %4, <4 x float> addrspace(2)* nocapture noundef readonly align 16 dereferenceable(16) "air-buffer-no-alias" %5) local_unnamed_addr #0 {
  %7 = shufflevector <4 x float> %0, <4 x float> poison, <2 x i32> <i32 0, i32 1>
  %8 = tail call <2 x i32> @air.convert.s.v2i32.f.v2f32(<2 x float> %7) #4
  %9 = tail call %struct._sampler_t addrspace(2)* @air.get_read_sampler() #5
  %10 = tail call { <4 x half>, i8 } @air.read_texture_2d.v4f16(%struct._texture_2d_t addrspace(1)* nocapture readonly %3, %struct._sampler_t addrspace(2)* %9, <2 x i32> %8, <2 x i32> zeroinitializer, i32 0, i32 0) #6
  %11 = extractvalue { <4 x half>, i8 } %10, 0
  %12 = extractelement <4 x half> %11, i64 0
  %13 = add <2 x i32> %8, <i32 -1, i32 0>
  %14 = tail call { <4 x half>, i8 } @air.read_texture_2d.v4f16(%struct._texture_2d_t addrspace(1)* nocapture readonly %4, %struct._sampler_t addrspace(2)* %9, <2 x i32> %13, <2 x i32> zeroinitializer, i32 0, i32 0) #6
  %15 = extractvalue { <4 x half>, i8 } %14, 0
  %16 = extractelement <4 x half> %15, i64 0
  %17 = fpext half %16 to float
  %18 = add <2 x i32> %8, <i32 1, i32 0>
  %19 = tail call { <4 x half>, i8 } @air.read_texture_2d.v4f16(%struct._texture_2d_t addrspace(1)* nocapture readonly %4, %struct._sampler_t addrspace(2)* %9, <2 x i32> %18, <2 x i32> zeroinitializer, i32 0, i32 0) #6
  %20 = extractvalue { <4 x half>, i8 } %19, 0
  %21 = extractelement <4 x half> %20, i64 0
  %22 = fpext half %21 to float
  %23 = add <2 x i32> %8, <i32 0, i32 -1>
  %24 = tail call { <4 x half>, i8 } @air.read_texture_2d.v4f16(%struct._texture_2d_t addrspace(1)* nocapture readonly %4, %struct._sampler_t addrspace(2)* %9, <2 x i32> %23, <2 x i32> zeroinitializer, i32 0, i32 0) #6
  %25 = extractvalue { <4 x half>, i8 } %24, 0
  %26 = extractelement <4 x half> %25, i64 0
  %27 = fpext half %26 to float
  %28 = add <2 x i32> %8, <i32 0, i32 1>
  %29 = tail call { <4 x half>, i8 } @air.read_texture_2d.v4f16(%struct._texture_2d_t addrspace(1)* nocapture readonly %4, %struct._sampler_t addrspace(2)* %9, <2 x i32> %28, <2 x i32> zeroinitializer, i32 0, i32 0) #6
  %30 = extractvalue { <4 x half>, i8 } %29, 0
  %31 = extractelement <4 x half> %30, i64 0
  %32 = fpext half %31 to float
  %33 = fsub fast float %22, %17
  %34 = insertelement <2 x float> undef, float %33, i64 0
  %35 = fsub fast float %27, %32
  %36 = insertelement <2 x float> %34, float %35, i64 1
  %37 = tail call fast float @air.dot.v2f32(<2 x float> %36, <2 x float> %36) #4
  %38 = tail call fast float @air.fast_rsqrt.f32(float %37) #4
  %39 = insertelement <2 x float> poison, float %38, i64 0
  %40 = shufflevector <2 x float> %39, <2 x float> poison, <2 x i32> zeroinitializer
  %41 = fmul fast <2 x float> %36, %40
  %42 = fpext half %12 to float
  %43 = load <4 x float>, <4 x float> addrspace(2)* %5, align 16, !alias.scope !25, !noalias !28
  %44 = extractelement <4 x float> %43, i64 0
  %45 = fmul fast float %44, %42
  %46 = extractelement <4 x float> %43, i64 1
  %47 = fadd fast float %45, %46
  %48 = fptrunc float %47 to half
  %49 = tail call fast <2 x half> @air.convert.f.v2f16.f.v2f32(<2 x float> %41) #4
  %50 = extractelement <4 x float> %43, i64 2
  %51 = fptrunc float %50 to half
  %52 = insertelement <2 x half> poison, half %51, i64 0
  %53 = shufflevector <2 x half> %52, <2 x half> poison, <2 x i32> zeroinitializer
  %54 = fmul fast <2 x half> %53, %49
  %55 = extractelement <4 x float> %43, i64 3
  %56 = fptrunc float %55 to half
  %57 = insertelement <2 x half> poison, half %56, i64 0
  %58 = shufflevector <2 x half> %57, <2 x half> poison, <2 x i32> zeroinitializer
  %59 = fadd fast <2 x half> %54, %58
  %60 = shufflevector <2 x half> %59, <2 x half> poison, <4 x i32> <i32 0, i32 1, i32 undef, i32 undef>
  %61 = insertelement <4 x half> <half poison, half poison, half poison, half 0xH3C00>, half %48, i64 0
  %62 = shufflevector <4 x half> %61, <4 x half> %60, <4 x i32> <i32 0, i32 4, i32 5, i32 3>
  ret <4 x half> %62
}

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare <2 x half> @air.convert.f.v2f16.f.v2f32(<2 x float>) local_unnamed_addr #1

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare float @air.fast_rsqrt.f32(float) local_unnamed_addr #1

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare float @air.dot.v2f32(<2 x float>, <2 x float>) local_unnamed_addr #1

; Function Attrs: argmemonly mustprogress nofree nounwind readonly willreturn
declare { <4 x half>, i8 } @air.read_texture_2d.v4f16(%struct._texture_2d_t addrspace(1)* nocapture readonly, %struct._sampler_t addrspace(2)*, <2 x i32>, <2 x i32>, i32, i32) local_unnamed_addr #2

; Function Attrs: inaccessiblememonly mustprogress nofree nounwind readonly willreturn
declare %struct._sampler_t addrspace(2)* @air.get_read_sampler() local_unnamed_addr #3

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare <2 x i32> @air.convert.s.v2i32.f.v2f32(<2 x float>) local_unnamed_addr #1

attributes #0 = { mustprogress nofree nounwind readonly willreturn "approx-func-fp-math"="true" "frame-pointer"="all" "min-legal-vector-width"="128" "no-builtins" "no-infs-fp-math"="true" "no-nans-fp-math"="true" "no-signed-zeros-fp-math"="true" "no-trapping-math"="true" "stack-protector-buffer-size"="8" "unsafe-fp-math"="true" }
attributes #1 = { mustprogress nofree nosync nounwind readnone willreturn }
attributes #2 = { argmemonly mustprogress nofree nounwind readonly willreturn }
attributes #3 = { inaccessiblememonly mustprogress nofree nounwind readonly willreturn }
attributes #4 = { nounwind readnone willreturn }
attributes #5 = { inaccessiblememonly nounwind readonly willreturn }
attributes #6 = { argmemonly nounwind readonly willreturn }

!llvm.module.flags = !{!0, !1, !2, !3, !4, !5, !6, !7, !8}
!llvm.ident = !{!9}
!air.version = !{!10}
!air.language_version = !{!11}
!air.compile_options = !{!12, !13, !14}
!air.fragment = !{!15}

!0 = !{i32 2, !"SDK Version", [2 x i32] [i32 26, i32 5]}
!1 = !{i32 1, !"wchar_size", i32 4}
!2 = !{i32 7, !"frame-pointer", i32 2}
!3 = !{i32 7, !"air.max_device_buffers", i32 31}
!4 = !{i32 7, !"air.max_constant_buffers", i32 31}
!5 = !{i32 7, !"air.max_threadgroup_buffers", i32 31}
!6 = !{i32 7, !"air.max_textures", i32 128}
!7 = !{i32 7, !"air.max_read_write_textures", i32 8}
!8 = !{i32 7, !"air.max_samplers", i32 16}
!9 = !{!"Apple metal version 32023.884 (metalfe-32023.884)"}
!10 = !{i32 2, i32 8, i32 0}
!11 = !{!"Metal", i32 4, i32 0, i32 0}
!12 = !{!"air.compile.denorms_disable"}
!13 = !{!"air.compile.fast_math_enable"}
!14 = !{!"air.compile.framebuffer_fetch_enable"}
!15 = !{<4 x half> (<4 x float>, <2 x float>, <2 x float>, %struct._texture_2d_t addrspace(1)*, %struct._texture_2d_t addrspace(1)*, <4 x float> addrspace(2)*)* @sdf_gen_gradients_lph, !16, !18}
!16 = !{!17}
!17 = !{!"air.render_target", i32 0, i32 0, !"air.arg_type_name", !"half4"}
!18 = !{!19, !20, !21, !22, !23, !24}
!19 = !{i32 0, !"air.position", !"air.center", !"air.no_perspective", !"air.arg_type_name", !"float4", !"air.arg_name", !"position"}
!20 = !{i32 1, !"air.fragment_input", !"generated(9texcoord0Dv2_f)", !"air.center", !"air.perspective", !"air.arg_type_name", !"float2", !"air.arg_name", !"texcoord0", !"air.arg_unused"}
!21 = !{i32 2, !"air.fragment_input", !"generated(9texcoord1Dv2_f)", !"air.center", !"air.perspective", !"air.arg_type_name", !"float2", !"air.arg_name", !"texcoord1", !"air.arg_unused"}
!22 = !{i32 3, !"air.texture", !"air.location_index", i32 3, i32 1, !"air.sample", !"air.arg_type_name", !"texture2d<half, sample>", !"air.arg_name", !"base_surf"}
!23 = !{i32 4, !"air.texture", !"air.location_index", i32 4, i32 1, !"air.sample", !"air.arg_type_name", !"texture2d<half, sample>", !"air.arg_name", !"blur_surf"}
!24 = !{i32 5, !"air.buffer", !"air.buffer_size", i32 16, !"air.location_index", i32 1, i32 1, !"air.read", !"air.address_space", i32 2, !"air.arg_type_size", i32 16, !"air.arg_type_align_size", i32 16, !"air.arg_type_name", !"float4", !"air.arg_name", !"u"}
!25 = !{!26}
!26 = distinct !{!26, !27, !"air-alias-scope-arg(5)"}
!27 = distinct !{!27, !"air-alias-scopes(sdf_gen_gradients_lph)"}
!28 = !{!29}
!29 = distinct !{!29, !27, !"air-alias-scope-textures"}
