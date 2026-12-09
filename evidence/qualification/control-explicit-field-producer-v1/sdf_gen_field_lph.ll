source_filename = "sdf_gen_field_lph"
target datalayout = "e-p:64:64:64-i1:8:8-i8:8:8-i16:16:16-i32:32:32-i64:64:64-f32:32:32-f64:64:64-v16:16:16-v24:32:32-v32:32:32-v48:64:64-v64:64:64-v96:128:128-v128:128:128-v192:256:256-v256:256:256-v512:512:512-v1024:1024:1024-n8:16:32"
target triple = "air64_v28-apple-macosx26.5.0"

%struct._texture_2d_t = type opaque
%struct._sampler_t = type opaque

@llvm.global_ctors = appending global [0 x { i32, void ()*, i8* }] zeroinitializer

; Function Attrs: mustprogress nofree nounwind readonly willreturn
define <4 x half> @sdf_gen_field_lph(<4 x float> %0, <2 x float> %1, <2 x float> %2, %struct._texture_2d_t addrspace(1)* %3, %struct._texture_2d_t addrspace(1)* %4, <4 x float> addrspace(2)* nocapture noundef readonly align 16 dereferenceable(16) "air-buffer-no-alias" %5) local_unnamed_addr #0 {
  %7 = shufflevector <4 x float> %0, <4 x float> poison, <2 x i32> <i32 0, i32 1>
  %8 = tail call <2 x i32> @air.convert.s.v2i32.f.v2f32(<2 x float> %7) #4
  %9 = load <4 x float>, <4 x float> addrspace(2)* %5, align 16, !alias.scope !25, !noalias !28
  %10 = extractelement <4 x float> %9, i64 1
  %11 = tail call i32 @air.convert.s.i32.f.f32(float %10) #4
  %12 = extractelement <4 x float> %9, i64 0
  %13 = tail call %struct._sampler_t addrspace(2)* @air.get_read_sampler() #5
  %14 = tail call { <4 x i32>, i8 } @air.read_texture_2d.u.v4i32(%struct._texture_2d_t addrspace(1)* nocapture readonly %3, %struct._sampler_t addrspace(2)* %13, <2 x i32> %8, <2 x i32> zeroinitializer, i32 0, i32 0) #6
  %15 = extractvalue { <4 x i32>, i8 } %14, 0
  %16 = shufflevector <4 x i32> %15, <4 x i32> poison, <2 x i32> <i32 0, i32 1>
  %17 = insertelement <2 x i32> poison, i32 %11, i64 0
  %18 = shufflevector <2 x i32> %17, <2 x i32> poison, <2 x i32> zeroinitializer
  %19 = sub <2 x i32> %8, %18
  %20 = tail call { <4 x half>, i8 } @air.read_texture_2d.v4f16(%struct._texture_2d_t addrspace(1)* nocapture readonly %4, %struct._sampler_t addrspace(2)* %13, <2 x i32> %19, <2 x i32> zeroinitializer, i32 0, i32 0) #6
  %21 = extractvalue { <4 x half>, i8 } %20, 0
  %22 = extractelement <4 x half> %21, i64 3
  %23 = fpext half %22 to float
  %24 = fcmp fast olt float %12, %23
  %25 = tail call fast <2 x float> @air.convert.f.v2f32.u.v2i32(<2 x i32> %16) #4
  %26 = tail call fast <2 x float> @air.convert.f.v2f32.s.v2i32(<2 x i32> %8) #4
  %27 = fsub fast <2 x float> %26, %25
  %28 = tail call fast float @air.dot.v2f32(<2 x float> %27, <2 x float> %27) #4
  %29 = tail call fast float @air.fast_sqrt.f32(float %28) #4
  %30 = sub <2 x i32> %16, %18
  %31 = tail call { <4 x half>, i8 } @air.read_texture_2d.v4f16(%struct._texture_2d_t addrspace(1)* nocapture readonly %4, %struct._sampler_t addrspace(2)* %13, <2 x i32> %30, <2 x i32> zeroinitializer, i32 0, i32 0) #6
  %32 = fneg fast float %29
  %33 = select i1 %24, float %32, float %29
  %34 = extractvalue { <4 x half>, i8 } %31, 0
  %35 = extractelement <4 x half> %34, i64 3
  %36 = fpext half %35 to float
  %37 = fadd fast float %33, 5.000000e-01
  %38 = fsub fast float %37, %36
  %39 = extractelement <4 x float> %9, i64 2
  %40 = fmul fast float %38, %39
  %41 = extractelement <4 x float> %9, i64 3
  %42 = fadd fast float %40, %41
  %43 = fptrunc float %42 to half
  %44 = insertelement <4 x half> <half poison, half 0xH0000, half 0xH0000, half 0xH3C00>, half %43, i64 0
  ret <4 x half> %44
}

; Function Attrs: argmemonly mustprogress nofree nounwind readonly willreturn
declare { <4 x half>, i8 } @air.read_texture_2d.v4f16(%struct._texture_2d_t addrspace(1)* nocapture readonly, %struct._sampler_t addrspace(2)*, <2 x i32>, <2 x i32>, i32, i32) local_unnamed_addr #1

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare float @air.fast_sqrt.f32(float) local_unnamed_addr #2

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare float @air.dot.v2f32(<2 x float>, <2 x float>) local_unnamed_addr #2

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare <2 x float> @air.convert.f.v2f32.s.v2i32(<2 x i32>) local_unnamed_addr #2

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare <2 x float> @air.convert.f.v2f32.u.v2i32(<2 x i32>) local_unnamed_addr #2

; Function Attrs: argmemonly mustprogress nofree nounwind readonly willreturn
declare { <4 x i32>, i8 } @air.read_texture_2d.u.v4i32(%struct._texture_2d_t addrspace(1)* nocapture readonly, %struct._sampler_t addrspace(2)*, <2 x i32>, <2 x i32>, i32, i32) local_unnamed_addr #1

; Function Attrs: inaccessiblememonly mustprogress nofree nounwind readonly willreturn
declare %struct._sampler_t addrspace(2)* @air.get_read_sampler() local_unnamed_addr #3

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare i32 @air.convert.s.i32.f.f32(float) local_unnamed_addr #2

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare <2 x i32> @air.convert.s.v2i32.f.v2f32(<2 x float>) local_unnamed_addr #2

attributes #0 = { mustprogress nofree nounwind readonly willreturn "approx-func-fp-math"="true" "frame-pointer"="all" "min-legal-vector-width"="128" "no-builtins" "no-infs-fp-math"="true" "no-nans-fp-math"="true" "no-signed-zeros-fp-math"="true" "no-trapping-math"="true" "stack-protector-buffer-size"="8" "unsafe-fp-math"="true" }
attributes #1 = { argmemonly mustprogress nofree nounwind readonly willreturn }
attributes #2 = { mustprogress nofree nosync nounwind readnone willreturn }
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
!15 = !{<4 x half> (<4 x float>, <2 x float>, <2 x float>, %struct._texture_2d_t addrspace(1)*, %struct._texture_2d_t addrspace(1)*, <4 x float> addrspace(2)*)* @sdf_gen_field_lph, !16, !18}
!16 = !{!17}
!17 = !{!"air.render_target", i32 0, i32 0, !"air.arg_type_name", !"half4"}
!18 = !{!19, !20, !21, !22, !23, !24}
!19 = !{i32 0, !"air.position", !"air.center", !"air.no_perspective", !"air.arg_type_name", !"float4", !"air.arg_name", !"position"}
!20 = !{i32 1, !"air.fragment_input", !"generated(9texcoord0Dv2_f)", !"air.center", !"air.perspective", !"air.arg_type_name", !"float2", !"air.arg_name", !"texcoord0", !"air.arg_unused"}
!21 = !{i32 2, !"air.fragment_input", !"generated(9texcoord1Dv2_f)", !"air.center", !"air.perspective", !"air.arg_type_name", !"float2", !"air.arg_name", !"texcoord1", !"air.arg_unused"}
!22 = !{i32 3, !"air.texture", !"air.location_index", i32 3, i32 1, !"air.sample", !"air.arg_type_name", !"texture2d<uint, sample>", !"air.arg_name", !"dist_surf"}
!23 = !{i32 4, !"air.texture", !"air.location_index", i32 4, i32 1, !"air.sample", !"air.arg_type_name", !"texture2d<half, sample>", !"air.arg_name", !"img_surf"}
!24 = !{i32 5, !"air.buffer", !"air.buffer_size", i32 16, !"air.location_index", i32 1, i32 1, !"air.read", !"air.address_space", i32 2, !"air.arg_type_size", i32 16, !"air.arg_type_align_size", i32 16, !"air.arg_type_name", !"float4", !"air.arg_name", !"u"}
!25 = !{!26}
!26 = distinct !{!26, !27, !"air-alias-scope-arg(5)"}
!27 = distinct !{!27, !"air-alias-scopes(sdf_gen_field_lph)"}
!28 = !{!29}
!29 = distinct !{!29, !27, !"air-alias-scope-textures"}
