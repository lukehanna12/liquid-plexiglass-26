; ModuleID = 'Extra.metal'
source_filename = "Extra.metal"
target datalayout = "e-p:64:64:64-i1:8:8-i8:8:8-i16:16:16-i32:32:32-i64:64:64-f32:32:32-f64:64:64-v16:16:16-v24:32:32-v32:32:32-v48:64:64-v64:64:64-v96:128:128-v128:128:128-v192:256:256-v256:256:256-v512:512:512-v1024:1024:1024-n8:16:32"
target triple = "air64_v28-apple-macosx26.0.0"

; Function Attrs: argmemonly mustprogress nofree nosync nounwind willreturn
define void @half_unary(i32 addrspace(1)* nocapture noundef readonly "air-buffer-no-alias" %0, i32 addrspace(1)* nocapture noundef writeonly "air-buffer-no-alias" %1, i32 noundef %2) local_unnamed_addr #0 {
  %4 = zext i32 %2 to i64
  %5 = getelementptr inbounds i32, i32 addrspace(1)* %0, i64 %4
  %6 = load i32, i32 addrspace(1)* %5, align 4, !tbaa !23, !alias.scope !27, !noalias !30
  %7 = trunc i32 %6 to i16
  %8 = bitcast i16 %7 to half
  %9 = shl i32 %2, 3
  %10 = zext i32 %9 to i64
  %11 = getelementptr inbounds i32, i32 addrspace(1)* %1, i64 %10
  %12 = and i32 %6, 65535
  store i32 %12, i32 addrspace(1)* %11, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %13 = tail call fast half @air.sqrt.f16(half %8) #3
  %14 = bitcast half %13 to i16
  %15 = zext i16 %14 to i32
  %16 = getelementptr inbounds i32, i32 addrspace(1)* %11, i64 1
  store i32 %15, i32 addrspace(1)* %16, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %17 = tail call fast half @air.rsqrt.f16(half %8) #3
  %18 = bitcast half %17 to i16
  %19 = zext i16 %18 to i32
  %20 = getelementptr inbounds i32, i32 addrspace(1)* %11, i64 2
  store i32 %19, i32 addrspace(1)* %20, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %21 = tail call fast half @air.log2.f16(half %8) #3
  %22 = bitcast half %21 to i16
  %23 = zext i16 %22 to i32
  %24 = getelementptr inbounds i32, i32 addrspace(1)* %11, i64 3
  store i32 %23, i32 addrspace(1)* %24, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %25 = fdiv fast half 0xH3C00, %8
  %26 = bitcast half %25 to i16
  %27 = zext i16 %26 to i32
  %28 = getelementptr inbounds i32, i32 addrspace(1)* %11, i64 4
  store i32 %27, i32 addrspace(1)* %28, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %29 = tail call fast half @air.fabs.f16(half %8) #3
  %30 = bitcast half %29 to i16
  %31 = zext i16 %30 to i32
  %32 = getelementptr inbounds i32, i32 addrspace(1)* %11, i64 5
  store i32 %31, i32 addrspace(1)* %32, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %33 = fneg fast half %8
  %34 = bitcast half %33 to i16
  %35 = zext i16 %34 to i32
  %36 = getelementptr inbounds i32, i32 addrspace(1)* %11, i64 6
  store i32 %35, i32 addrspace(1)* %36, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %37 = fpext half %8 to float
  %38 = getelementptr inbounds i32, i32 addrspace(1)* %11, i64 7
  %39 = bitcast i32 addrspace(1)* %38 to float addrspace(1)*
  store float %37, float addrspace(1)* %39, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  ret void
}

; Function Attrs: argmemonly mustprogress nofree nosync nounwind willreturn
define void @vector_ops(i32 addrspace(1)* nocapture noundef readonly "air-buffer-no-alias" %0, i32 addrspace(1)* nocapture noundef writeonly "air-buffer-no-alias" %1, i32 noundef %2) local_unnamed_addr #1 {
  %4 = shl i32 %2, 3
  %5 = zext i32 %4 to i64
  %6 = getelementptr inbounds i32, i32 addrspace(1)* %0, i64 %5
  %7 = shl i32 %2, 5
  %8 = zext i32 %7 to i64
  %9 = getelementptr inbounds i32, i32 addrspace(1)* %1, i64 %8
  %10 = bitcast i32 addrspace(1)* %6 to float addrspace(1)*
  %11 = load float, float addrspace(1)* %10, align 4, !tbaa !23, !alias.scope !32, !noalias !35
  %12 = getelementptr inbounds i32, i32 addrspace(1)* %6, i64 1
  %13 = bitcast i32 addrspace(1)* %12 to float addrspace(1)*
  %14 = load float, float addrspace(1)* %13, align 4, !tbaa !23, !alias.scope !32, !noalias !35
  %15 = getelementptr inbounds i32, i32 addrspace(1)* %6, i64 2
  %16 = bitcast i32 addrspace(1)* %15 to float addrspace(1)*
  %17 = load float, float addrspace(1)* %16, align 4, !tbaa !23, !alias.scope !32, !noalias !35
  %18 = getelementptr inbounds i32, i32 addrspace(1)* %6, i64 3
  %19 = bitcast i32 addrspace(1)* %18 to float addrspace(1)*
  %20 = load float, float addrspace(1)* %19, align 4, !tbaa !23, !alias.scope !32, !noalias !35
  %21 = getelementptr inbounds i32, i32 addrspace(1)* %6, i64 4
  %22 = bitcast i32 addrspace(1)* %21 to float addrspace(1)*
  %23 = load float, float addrspace(1)* %22, align 4, !tbaa !23, !alias.scope !32, !noalias !35
  %24 = getelementptr inbounds i32, i32 addrspace(1)* %6, i64 5
  %25 = load i32, i32 addrspace(1)* %24, align 4, !tbaa !23, !alias.scope !32, !noalias !35
  %26 = trunc i32 %25 to i16
  %27 = bitcast i16 %26 to half
  %28 = getelementptr inbounds i32, i32 addrspace(1)* %6, i64 6
  %29 = load i32, i32 addrspace(1)* %28, align 4, !tbaa !23, !alias.scope !32, !noalias !35
  %30 = trunc i32 %29 to i16
  %31 = bitcast i16 %30 to half
  %32 = getelementptr inbounds i32, i32 addrspace(1)* %6, i64 7
  %33 = load i32, i32 addrspace(1)* %32, align 4, !tbaa !23, !alias.scope !32, !noalias !35
  %34 = trunc i32 %33 to i16
  %35 = bitcast i16 %34 to half
  %36 = fptrunc float %23 to half
  %37 = fptrunc float %20 to half
  %38 = insertelement <2 x float> undef, float %11, i64 0
  %39 = insertelement <2 x float> %38, float %14, i64 1
  %40 = insertelement <2 x float> undef, float %14, i64 0
  %41 = insertelement <2 x float> %40, float %17, i64 1
  %42 = tail call fast float @air.dot.v2f32(<2 x float> %39, <2 x float> %41) #3
  %43 = bitcast i32 addrspace(1)* %9 to float addrspace(1)*
  store float %42, float addrspace(1)* %43, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %44 = insertelement <3 x float> undef, float %11, i64 0
  %45 = insertelement <3 x float> %44, float %14, i64 1
  %46 = insertelement <3 x float> %45, float %17, i64 2
  %47 = insertelement <3 x float> undef, float %14, i64 0
  %48 = insertelement <3 x float> %47, float %17, i64 1
  %49 = insertelement <3 x float> %48, float %23, i64 2
  %50 = tail call fast float @air.dot.v3f32(<3 x float> %46, <3 x float> %49) #3
  %51 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 1
  %52 = bitcast i32 addrspace(1)* %51 to float addrspace(1)*
  store float %50, float addrspace(1)* %52, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %53 = insertelement <2 x half> undef, half %27, i64 0
  %54 = insertelement <2 x half> %53, half %31, i64 1
  %55 = insertelement <2 x half> undef, half %31, i64 0
  %56 = insertelement <2 x half> %55, half %35, i64 1
  %57 = tail call fast half @air.dot.v2f16(<2 x half> %54, <2 x half> %56) #3
  %58 = bitcast half %57 to i16
  %59 = zext i16 %58 to i32
  %60 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 2
  store i32 %59, i32 addrspace(1)* %60, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %61 = insertelement <3 x half> undef, half %27, i64 0
  %62 = insertelement <3 x half> %61, half %31, i64 1
  %63 = insertelement <3 x half> %62, half %35, i64 2
  %64 = fptrunc float %11 to half
  %65 = insertelement <3 x half> undef, half %64, i64 0
  %66 = fptrunc float %14 to half
  %67 = insertelement <3 x half> %65, half %66, i64 1
  %68 = fptrunc float %17 to half
  %69 = insertelement <3 x half> %67, half %68, i64 2
  %70 = tail call fast half @air.dot.v3f16(<3 x half> %63, <3 x half> %69) #3
  %71 = bitcast half %70 to i16
  %72 = zext i16 %71 to i32
  %73 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 3
  store i32 %72, i32 addrspace(1)* %73, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %74 = tail call fast float @air.mix.f32(float %11, float %14, float %20) #3
  %75 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 4
  %76 = bitcast i32 addrspace(1)* %75 to float addrspace(1)*
  store float %74, float addrspace(1)* %76, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %77 = insertelement <4 x float> undef, float %11, i64 0
  %78 = insertelement <4 x float> %77, float %14, i64 1
  %79 = insertelement <4 x float> %78, float %17, i64 2
  %80 = insertelement <4 x float> %79, float %23, i64 3
  %81 = insertelement <4 x float> undef, float %14, i64 0
  %82 = insertelement <4 x float> %81, float %17, i64 1
  %83 = insertelement <4 x float> %82, float %23, i64 2
  %84 = insertelement <4 x float> %83, float %11, i64 3
  %85 = insertelement <4 x float> poison, float %20, i64 0
  %86 = shufflevector <4 x float> %85, <4 x float> poison, <4 x i32> zeroinitializer
  %87 = tail call fast <4 x float> @air.mix.v4f32(<4 x float> %80, <4 x float> %84, <4 x float> %86) #3
  %88 = bitcast <4 x float> %87 to <4 x i32>
  %89 = extractelement <4 x i32> %88, i64 0
  %90 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 5
  store i32 %89, i32 addrspace(1)* %90, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %91 = extractelement <4 x i32> %88, i64 1
  %92 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 6
  store i32 %91, i32 addrspace(1)* %92, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %93 = extractelement <4 x i32> %88, i64 2
  %94 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 7
  store i32 %93, i32 addrspace(1)* %94, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %95 = extractelement <4 x i32> %88, i64 3
  %96 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 8
  store i32 %95, i32 addrspace(1)* %96, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %97 = tail call fast half @air.mix.f16(half %27, half %31, half %37) #3
  %98 = bitcast half %97 to i16
  %99 = zext i16 %98 to i32
  %100 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 9
  store i32 %99, i32 addrspace(1)* %100, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %101 = insertelement <4 x half> undef, half %27, i64 0
  %102 = insertelement <4 x half> %101, half %31, i64 1
  %103 = insertelement <4 x half> %102, half %35, i64 2
  %104 = insertelement <4 x half> %103, half %36, i64 3
  %105 = insertelement <4 x half> undef, half %31, i64 0
  %106 = insertelement <4 x half> %105, half %35, i64 1
  %107 = insertelement <4 x half> %106, half %36, i64 2
  %108 = insertelement <4 x half> %107, half %27, i64 3
  %109 = insertelement <4 x half> poison, half %37, i64 0
  %110 = shufflevector <4 x half> %109, <4 x half> poison, <4 x i32> zeroinitializer
  %111 = tail call fast <4 x half> @air.mix.v4f16(<4 x half> %104, <4 x half> %108, <4 x half> %110) #3
  %112 = bitcast <4 x half> %111 to <4 x i16>
  %113 = extractelement <4 x i16> %112, i64 0
  %114 = zext i16 %113 to i32
  %115 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 10
  store i32 %114, i32 addrspace(1)* %115, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %116 = extractelement <4 x i16> %112, i64 1
  %117 = zext i16 %116 to i32
  %118 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 11
  store i32 %117, i32 addrspace(1)* %118, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %119 = extractelement <4 x i16> %112, i64 2
  %120 = zext i16 %119 to i32
  %121 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 12
  store i32 %120, i32 addrspace(1)* %121, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %122 = extractelement <4 x i16> %112, i64 3
  %123 = zext i16 %122 to i32
  %124 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 13
  store i32 %123, i32 addrspace(1)* %124, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %125 = tail call fast <3 x half> @air.clamp.v3f16(<3 x half> %63, <3 x half> <half 0xHBC00, half 0xHBC00, half 0xHBC00>, <3 x half> <half 0xH3C00, half 0xH3C00, half 0xH3C00>) #3
  %126 = bitcast <3 x half> %125 to <3 x i16>
  %127 = extractelement <3 x i16> %126, i64 0
  %128 = zext i16 %127 to i32
  %129 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 14
  store i32 %128, i32 addrspace(1)* %129, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %130 = extractelement <3 x i16> %126, i64 1
  %131 = zext i16 %130 to i32
  %132 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 15
  store i32 %131, i32 addrspace(1)* %132, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %133 = extractelement <3 x i16> %126, i64 2
  %134 = zext i16 %133 to i32
  %135 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 16
  store i32 %134, i32 addrspace(1)* %135, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %136 = tail call fast <3 x float> @air.fast_clamp.v3f32(<3 x float> %46, <3 x float> <float -1.000000e+00, float -1.000000e+00, float -1.000000e+00>, <3 x float> <float 1.000000e+00, float 1.000000e+00, float 1.000000e+00>) #3
  %137 = bitcast <3 x float> %136 to <3 x i32>
  %138 = extractelement <3 x i32> %137, i64 0
  %139 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 17
  store i32 %138, i32 addrspace(1)* %139, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %140 = extractelement <3 x i32> %137, i64 1
  %141 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 18
  store i32 %140, i32 addrspace(1)* %141, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %142 = extractelement <3 x i32> %137, i64 2
  %143 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 19
  store i32 %142, i32 addrspace(1)* %143, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %144 = tail call i1 @air.convert.u.i1.f.f32(float %11) #3
  %145 = zext i1 %144 to i32
  %146 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 20
  store i32 %145, i32 addrspace(1)* %146, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %147 = tail call i32 @air.convert.s.i32.f.f32(float %23) #3
  %148 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 21
  store i32 %147, i32 addrspace(1)* %148, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %149 = tail call fast float @air.convert.f.f32.s.i32(i32 %147) #3
  %150 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 22
  %151 = bitcast i32 addrspace(1)* %150 to float addrspace(1)*
  store float %149, float addrspace(1)* %151, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %152 = tail call i32 @air.abs.s.i32(i32 %147) #3
  %153 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 23
  store i32 %152, i32 addrspace(1)* %153, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %154 = tail call fast <2 x half> @air.convert.f.v2f16.f.v2f32(<2 x float> %39) #3
  %155 = bitcast <2 x half> %154 to <2 x i16>
  %156 = extractelement <2 x i16> %155, i64 0
  %157 = zext i16 %156 to i32
  %158 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 24
  store i32 %157, i32 addrspace(1)* %158, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %159 = extractelement <2 x i16> %155, i64 1
  %160 = zext i16 %159 to i32
  %161 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 25
  store i32 %160, i32 addrspace(1)* %161, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %162 = tail call fast <3 x float> @air.convert.f.v3f32.f.v3f16(<3 x half> %63) #3
  %163 = bitcast <3 x float> %162 to <3 x i32>
  %164 = extractelement <3 x i32> %163, i64 0
  %165 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 26
  store i32 %164, i32 addrspace(1)* %165, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %166 = extractelement <3 x i32> %163, i64 1
  %167 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 27
  store i32 %166, i32 addrspace(1)* %167, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %168 = extractelement <3 x i32> %163, i64 2
  %169 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 28
  store i32 %168, i32 addrspace(1)* %169, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %170 = tail call fast <3 x half> @air.fabs.v3f16(<3 x half> %63) #3
  %171 = bitcast <3 x half> %170 to <3 x i16>
  %172 = extractelement <3 x i16> %171, i64 0
  %173 = zext i16 %172 to i32
  %174 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 29
  store i32 %173, i32 addrspace(1)* %174, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %175 = extractelement <3 x i16> %171, i64 1
  %176 = zext i16 %175 to i32
  %177 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 30
  store i32 %176, i32 addrspace(1)* %177, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %178 = extractelement <3 x i16> %171, i64 2
  %179 = zext i16 %178 to i32
  %180 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 31
  store i32 %179, i32 addrspace(1)* %180, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  ret void
}

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare float @air.convert.f.f32.s.i32(i32) local_unnamed_addr #2

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare i1 @air.convert.u.i1.f.f32(float) local_unnamed_addr #2

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare i32 @air.convert.s.i32.f.f32(float) local_unnamed_addr #2

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare <2 x half> @air.convert.f.v2f16.f.v2f32(<2 x float>) local_unnamed_addr #2

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare <3 x float> @air.convert.f.v3f32.f.v3f16(<3 x half>) local_unnamed_addr #2

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare half @air.sqrt.f16(half) local_unnamed_addr #2

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare half @air.rsqrt.f16(half) local_unnamed_addr #2

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare half @air.log2.f16(half) local_unnamed_addr #2

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare half @air.fabs.f16(half) local_unnamed_addr #2

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare float @air.dot.v2f32(<2 x float>, <2 x float>) local_unnamed_addr #2

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare float @air.dot.v3f32(<3 x float>, <3 x float>) local_unnamed_addr #2

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare half @air.dot.v2f16(<2 x half>, <2 x half>) local_unnamed_addr #2

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare half @air.dot.v3f16(<3 x half>, <3 x half>) local_unnamed_addr #2

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare float @air.mix.f32(float, float, float) local_unnamed_addr #2

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare <4 x float> @air.mix.v4f32(<4 x float>, <4 x float>, <4 x float>) local_unnamed_addr #2

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare half @air.mix.f16(half, half, half) local_unnamed_addr #2

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare <4 x half> @air.mix.v4f16(<4 x half>, <4 x half>, <4 x half>) local_unnamed_addr #2

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare <3 x half> @air.clamp.v3f16(<3 x half>, <3 x half>, <3 x half>) local_unnamed_addr #2

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare <3 x float> @air.fast_clamp.v3f32(<3 x float>, <3 x float>, <3 x float>) local_unnamed_addr #2

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare i32 @air.abs.s.i32(i32) local_unnamed_addr #2

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare <3 x half> @air.fabs.v3f16(<3 x half>) local_unnamed_addr #2

attributes #0 = { argmemonly mustprogress nofree nosync nounwind willreturn "approx-func-fp-math"="true" "frame-pointer"="all" "min-legal-vector-width"="0" "no-builtins" "no-infs-fp-math"="true" "no-nans-fp-math"="true" "no-signed-zeros-fp-math"="true" "no-trapping-math"="true" "stack-protector-buffer-size"="8" "unsafe-fp-math"="true" }
attributes #1 = { argmemonly mustprogress nofree nosync nounwind willreturn "approx-func-fp-math"="true" "frame-pointer"="all" "min-legal-vector-width"="128" "no-builtins" "no-infs-fp-math"="true" "no-nans-fp-math"="true" "no-signed-zeros-fp-math"="true" "no-trapping-math"="true" "stack-protector-buffer-size"="8" "unsafe-fp-math"="true" }
attributes #2 = { mustprogress nofree nosync nounwind readnone willreturn }
attributes #3 = { nounwind readnone willreturn }

!llvm.module.flags = !{!0, !1, !2, !3, !4, !5, !6, !7, !8}
!air.kernel = !{!9, !15}
!air.compile_options = !{!16, !17, !18}
!llvm.ident = !{!19}
!air.version = !{!20}
!air.language_version = !{!21}
!air.source_file_name = !{!22}

!0 = !{i32 2, !"SDK Version", [2 x i32] [i32 26, i32 5]}
!1 = !{i32 1, !"wchar_size", i32 4}
!2 = !{i32 7, !"frame-pointer", i32 2}
!3 = !{i32 7, !"air.max_device_buffers", i32 31}
!4 = !{i32 7, !"air.max_constant_buffers", i32 31}
!5 = !{i32 7, !"air.max_threadgroup_buffers", i32 31}
!6 = !{i32 7, !"air.max_textures", i32 128}
!7 = !{i32 7, !"air.max_read_write_textures", i32 8}
!8 = !{i32 7, !"air.max_samplers", i32 16}
!9 = !{void (i32 addrspace(1)*, i32 addrspace(1)*, i32)* @half_unary, !10, !11}
!10 = !{}
!11 = !{!12, !13, !14}
!12 = !{i32 0, !"air.buffer", !"air.location_index", i32 0, i32 1, !"air.read", !"air.address_space", i32 1, !"air.arg_type_size", i32 4, !"air.arg_type_align_size", i32 4, !"air.arg_type_name", !"uint", !"air.arg_name", !"in"}
!13 = !{i32 1, !"air.buffer", !"air.location_index", i32 1, i32 1, !"air.read_write", !"air.address_space", i32 1, !"air.arg_type_size", i32 4, !"air.arg_type_align_size", i32 4, !"air.arg_type_name", !"uint", !"air.arg_name", !"out"}
!14 = !{i32 2, !"air.thread_position_in_grid", !"air.arg_type_name", !"uint", !"air.arg_name", !"i"}
!15 = !{void (i32 addrspace(1)*, i32 addrspace(1)*, i32)* @vector_ops, !10, !11}
!16 = !{!"air.compile.denorms_disable"}
!17 = !{!"air.compile.fast_math_enable"}
!18 = !{!"air.compile.framebuffer_fetch_enable"}
!19 = !{!"Apple metal version 32023.883 (metalfe-32023.883)"}
!20 = !{i32 2, i32 8, i32 0}
!21 = !{!"Metal", i32 4, i32 0, i32 0}
!22 = !{!"/private/tmp/lp26-pass09-b665584/repo/native/gpu-numeric/Extra.metal"}
!23 = !{!24, !24, i64 0}
!24 = !{!"int", !25, i64 0}
!25 = !{!"omnipotent char", !26, i64 0}
!26 = !{!"Simple C++ TBAA"}
!27 = !{!28}
!28 = distinct !{!28, !29, !"air-alias-scope-arg(0)"}
!29 = distinct !{!29, !"air-alias-scopes(half_unary)"}
!30 = !{!31}
!31 = distinct !{!31, !29, !"air-alias-scope-arg(1)"}
!32 = !{!33}
!33 = distinct !{!33, !34, !"air-alias-scope-arg(0)"}
!34 = distinct !{!34, !"air-alias-scopes(vector_ops)"}
!35 = !{!36}
!36 = distinct !{!36, !34, !"air-alias-scope-arg(1)"}
