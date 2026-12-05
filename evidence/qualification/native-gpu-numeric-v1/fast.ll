; ModuleID = 'native/gpu-numeric/Probe.metal'
source_filename = "native/gpu-numeric/Probe.metal"
target datalayout = "e-p:64:64:64-i1:8:8-i8:8:8-i16:16:16-i32:32:32-i64:64:64-f32:32:32-f64:64:64-v16:16:16-v24:32:32-v32:32:32-v48:64:64-v64:64:64-v96:128:128-v128:128:128-v192:256:256-v256:256:256-v512:512:512-v1024:1024:1024-n8:16:32"
target triple = "air64_v28-apple-macosx26.0.0"

; Function Attrs: argmemonly mustprogress nofree nosync nounwind willreturn
define void @primitives(i32 addrspace(1)* nocapture noundef readonly "air-buffer-no-alias" %0, i32 addrspace(1)* noundef writeonly "air-buffer-no-alias" %1, i32 noundef %2) local_unnamed_addr #0 {
  %4 = shl i32 %2, 3
  %5 = zext i32 %4 to i64
  %6 = getelementptr inbounds i32, i32 addrspace(1)* %0, i64 %5
  %7 = mul i32 %2, 40
  %8 = zext i32 %7 to i64
  %9 = getelementptr inbounds i32, i32 addrspace(1)* %1, i64 %8
  %10 = load i32, i32 addrspace(1)* %6, align 4, !tbaa !23, !alias.scope !27, !noalias !30
  %11 = bitcast i32 %10 to float
  %12 = getelementptr inbounds i32, i32 addrspace(1)* %6, i64 1
  %13 = bitcast i32 addrspace(1)* %12 to float addrspace(1)*
  %14 = load float, float addrspace(1)* %13, align 4, !tbaa !23, !alias.scope !27, !noalias !30
  %15 = getelementptr inbounds i32, i32 addrspace(1)* %6, i64 2
  %16 = bitcast i32 addrspace(1)* %15 to float addrspace(1)*
  %17 = load float, float addrspace(1)* %16, align 4, !tbaa !23, !alias.scope !27, !noalias !30
  %18 = getelementptr inbounds i32, i32 addrspace(1)* %6, i64 3
  %19 = bitcast i32 addrspace(1)* %18 to float addrspace(1)*
  %20 = load float, float addrspace(1)* %19, align 4, !tbaa !23, !alias.scope !27, !noalias !30
  %21 = getelementptr inbounds i32, i32 addrspace(1)* %6, i64 4
  %22 = bitcast i32 addrspace(1)* %21 to float addrspace(1)*
  %23 = load float, float addrspace(1)* %22, align 4, !tbaa !23, !alias.scope !27, !noalias !30
  %24 = getelementptr inbounds i32, i32 addrspace(1)* %6, i64 5
  %25 = load i32, i32 addrspace(1)* %24, align 4, !tbaa !23, !alias.scope !27, !noalias !30
  %26 = trunc i32 %25 to i16
  %27 = bitcast i16 %26 to half
  %28 = getelementptr inbounds i32, i32 addrspace(1)* %6, i64 6
  %29 = load i32, i32 addrspace(1)* %28, align 4, !tbaa !23, !alias.scope !27, !noalias !30
  %30 = trunc i32 %29 to i16
  %31 = bitcast i16 %30 to half
  %32 = getelementptr inbounds i32, i32 addrspace(1)* %6, i64 7
  %33 = load i32, i32 addrspace(1)* %32, align 4, !tbaa !23, !alias.scope !27, !noalias !30
  %34 = trunc i32 %33 to i16
  %35 = bitcast i16 %34 to half
  store i32 %10, i32 addrspace(1)* %9, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %36 = fadd fast float %14, %11
  %37 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 1
  %38 = bitcast i32 addrspace(1)* %37 to float addrspace(1)*
  store float %36, float addrspace(1)* %38, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %39 = fsub fast float %11, %14
  %40 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 2
  %41 = bitcast i32 addrspace(1)* %40 to float addrspace(1)*
  store float %39, float addrspace(1)* %41, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %42 = fmul fast float %14, %11
  %43 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 3
  %44 = bitcast i32 addrspace(1)* %43 to float addrspace(1)*
  store float %42, float addrspace(1)* %44, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %45 = fdiv fast float %11, %14
  %46 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 4
  %47 = bitcast i32 addrspace(1)* %46 to float addrspace(1)*
  store float %45, float addrspace(1)* %47, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %48 = tail call fast float @air.fma.f32(float %11, float %14, float %17) #3
  %49 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 5
  %50 = bitcast i32 addrspace(1)* %49 to float addrspace(1)*
  store float %48, float addrspace(1)* %50, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %51 = fadd fast float %42, %17
  %52 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 6
  %53 = bitcast i32 addrspace(1)* %52 to float addrspace(1)*
  store float %51, float addrspace(1)* %53, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %54 = tail call fast float @air.fast_fmin.f32(float %11, float %14) #3
  %55 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 7
  %56 = bitcast i32 addrspace(1)* %55 to float addrspace(1)*
  store float %54, float addrspace(1)* %56, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %57 = tail call fast float @air.fast_fmax.f32(float %11, float %14) #3
  %58 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 8
  %59 = bitcast i32 addrspace(1)* %58 to float addrspace(1)*
  store float %57, float addrspace(1)* %59, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %60 = tail call fast float @air.fast_fabs.f32(float %11) #3
  %61 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 9
  %62 = bitcast i32 addrspace(1)* %61 to float addrspace(1)*
  store float %60, float addrspace(1)* %62, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %63 = tail call fast float @air.fast_saturate.f32(float %11) #3
  %64 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 10
  %65 = bitcast i32 addrspace(1)* %64 to float addrspace(1)*
  store float %63, float addrspace(1)* %65, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %66 = fcmp fast ogt float %14, %11
  %67 = zext i1 %66 to i32
  %68 = fcmp fast oeq float %14, %11
  %69 = select i1 %68, i32 2, i32 0
  %70 = or i32 %69, %67
  %71 = fcmp fast olt float %14, %11
  %72 = select i1 %71, i32 4, i32 0
  %73 = or i32 %70, %72
  %74 = fcmp fast une float %14, %11
  %75 = select i1 %74, i32 8, i32 0
  %76 = or i32 %73, %75
  %77 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 11
  store i32 %76, i32 addrspace(1)* %77, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %78 = fptrunc float %11 to half
  %79 = bitcast half %78 to i16
  %80 = zext i16 %79 to i32
  %81 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 12
  store i32 %80, i32 addrspace(1)* %81, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %82 = tail call fast float @air.fast_floor.f32(float %11) #3
  %83 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 13
  %84 = bitcast i32 addrspace(1)* %83 to float addrspace(1)*
  store float %82, float addrspace(1)* %84, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %85 = tail call fast float @air.fast_ceil.f32(float %11) #3
  %86 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 14
  %87 = bitcast i32 addrspace(1)* %86 to float addrspace(1)*
  store float %85, float addrspace(1)* %87, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %88 = tail call fast float @air.fast_trunc.f32(float %11) #3
  %89 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 15
  %90 = bitcast i32 addrspace(1)* %89 to float addrspace(1)*
  store float %88, float addrspace(1)* %90, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %91 = tail call fast float @air.fast_rint.f32(float %11) #3
  %92 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 16
  %93 = bitcast i32 addrspace(1)* %92 to float addrspace(1)*
  store float %91, float addrspace(1)* %93, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %94 = tail call fast float @air.fast_round.f32(float %11) #3
  %95 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 17
  %96 = bitcast i32 addrspace(1)* %95 to float addrspace(1)*
  store float %94, float addrspace(1)* %96, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %97 = tail call fast float @air.fast_sqrt.f32(float %20) #3
  %98 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 18
  %99 = bitcast i32 addrspace(1)* %98 to float addrspace(1)*
  store float %97, float addrspace(1)* %99, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %100 = tail call fast float @air.fast_rsqrt.f32(float %20) #3
  %101 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 19
  %102 = bitcast i32 addrspace(1)* %101 to float addrspace(1)*
  store float %100, float addrspace(1)* %102, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %103 = tail call fast float @air.fast_exp2.f32(float %23) #3
  %104 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 20
  %105 = bitcast i32 addrspace(1)* %104 to float addrspace(1)*
  store float %103, float addrspace(1)* %105, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %106 = tail call fast float @air.fast_log2.f32(float %20) #3
  %107 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 21
  %108 = bitcast i32 addrspace(1)* %107 to float addrspace(1)*
  store float %106, float addrspace(1)* %108, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %109 = tail call fast float @air.fast_sin.f32(float %23) #3
  %110 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 22
  %111 = bitcast i32 addrspace(1)* %110 to float addrspace(1)*
  store float %109, float addrspace(1)* %111, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %112 = tail call fast float @air.fast_cos.f32(float %23) #3
  %113 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 23
  %114 = bitcast i32 addrspace(1)* %113 to float addrspace(1)*
  store float %112, float addrspace(1)* %114, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %115 = tail call fast float @air.fast_powr.f32(float %20, float %23) #3
  %116 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 24
  %117 = bitcast i32 addrspace(1)* %116 to float addrspace(1)*
  store float %115, float addrspace(1)* %117, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %118 = fpext half %27 to float
  %119 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 25
  %120 = bitcast i32 addrspace(1)* %119 to float addrspace(1)*
  store float %118, float addrspace(1)* %120, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %121 = fadd fast half %31, %27
  %122 = bitcast half %121 to i16
  %123 = zext i16 %122 to i32
  %124 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 26
  store i32 %123, i32 addrspace(1)* %124, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %125 = fsub fast half %27, %31
  %126 = bitcast half %125 to i16
  %127 = zext i16 %126 to i32
  %128 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 27
  store i32 %127, i32 addrspace(1)* %128, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %129 = fmul fast half %31, %27
  %130 = bitcast half %129 to i16
  %131 = zext i16 %130 to i32
  %132 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 28
  store i32 %131, i32 addrspace(1)* %132, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %133 = fdiv fast half %27, %31
  %134 = bitcast half %133 to i16
  %135 = zext i16 %134 to i32
  %136 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 29
  store i32 %135, i32 addrspace(1)* %136, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %137 = tail call fast half @air.fma.f16(half %27, half %31, half %35) #3
  %138 = bitcast half %137 to i16
  %139 = zext i16 %138 to i32
  %140 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 30
  store i32 %139, i32 addrspace(1)* %140, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %141 = fadd fast half %129, %35
  %142 = bitcast half %141 to i16
  %143 = zext i16 %142 to i32
  %144 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 31
  store i32 %143, i32 addrspace(1)* %144, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %145 = tail call fast half @air.fmin.f16(half %27, half %31) #3
  %146 = bitcast half %145 to i16
  %147 = zext i16 %146 to i32
  %148 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 32
  store i32 %147, i32 addrspace(1)* %148, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %149 = tail call fast half @air.fmax.f16(half %27, half %31) #3
  %150 = bitcast half %149 to i16
  %151 = zext i16 %150 to i32
  %152 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 33
  store i32 %151, i32 addrspace(1)* %152, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %153 = fcmp fast olt half %27, %31
  %154 = zext i1 %153 to i32
  %155 = fcmp fast oeq half %27, %31
  %156 = select i1 %155, i32 2, i32 0
  %157 = or i32 %156, %154
  %158 = fcmp fast ogt half %27, %31
  %159 = select i1 %158, i32 4, i32 0
  %160 = or i32 %157, %159
  %161 = fcmp fast une half %27, %31
  %162 = select i1 %161, i32 8, i32 0
  %163 = or i32 %160, %162
  %164 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 34
  store i32 %163, i32 addrspace(1)* %164, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %165 = fneg fast half %27
  %166 = bitcast half %165 to i16
  %167 = zext i16 %166 to i32
  %168 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 35
  store i32 %167, i32 addrspace(1)* %168, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %169 = fneg fast float %11
  %170 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 36
  %171 = bitcast i32 addrspace(1)* %170 to float addrspace(1)*
  store float %169, float addrspace(1)* %171, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %172 = tail call i32 @air.convert.s.i32.f.f32(float %23) #3
  %173 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 37
  store i32 %172, i32 addrspace(1)* %173, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %174 = tail call fast float @air.fast_floor.f32(float %23) #3
  %175 = fsub fast float %23, %174
  %176 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 38
  %177 = bitcast i32 addrspace(1)* %176 to float addrspace(1)*
  store float %175, float addrspace(1)* %177, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  %178 = tail call fast float @air.fast_fabs.f32(float %23) #3
  %179 = getelementptr inbounds i32, i32 addrspace(1)* %9, i64 39
  %180 = bitcast i32 addrspace(1)* %179 to float addrspace(1)*
  store float %178, float addrspace(1)* %180, align 4, !tbaa !23, !alias.scope !30, !noalias !27
  ret void
}

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare i32 @air.convert.s.i32.f.f32(float) local_unnamed_addr #1

; Function Attrs: argmemonly mustprogress nofree norecurse nosync nounwind willreturn
define void @narrow(i32 addrspace(1)* nocapture noundef readonly "air-buffer-no-alias" %0, i32 addrspace(1)* nocapture noundef writeonly "air-buffer-no-alias" %1, i32 noundef %2) local_unnamed_addr #2 {
  %4 = zext i32 %2 to i64
  %5 = getelementptr inbounds i32, i32 addrspace(1)* %0, i64 %4
  %6 = bitcast i32 addrspace(1)* %5 to float addrspace(1)*
  %7 = load float, float addrspace(1)* %6, align 4, !tbaa !23, !alias.scope !32, !noalias !35
  %8 = fptrunc float %7 to half
  %9 = bitcast half %8 to i16
  %10 = zext i16 %9 to i32
  %11 = shl i32 %2, 1
  %12 = zext i32 %11 to i64
  %13 = getelementptr inbounds i32, i32 addrspace(1)* %1, i64 %12
  store i32 %10, i32 addrspace(1)* %13, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  %14 = fpext half %8 to float
  %15 = or i32 %11, 1
  %16 = zext i32 %15 to i64
  %17 = getelementptr inbounds i32, i32 addrspace(1)* %1, i64 %16
  %18 = bitcast i32 addrspace(1)* %17 to float addrspace(1)*
  store float %14, float addrspace(1)* %18, align 4, !tbaa !23, !alias.scope !35, !noalias !32
  ret void
}

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare float @air.fma.f32(float, float, float) local_unnamed_addr #1

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare float @air.fast_fmin.f32(float, float) local_unnamed_addr #1

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare float @air.fast_fmax.f32(float, float) local_unnamed_addr #1

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare float @air.fast_fabs.f32(float) local_unnamed_addr #1

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare float @air.fast_saturate.f32(float) local_unnamed_addr #1

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare float @air.fast_floor.f32(float) local_unnamed_addr #1

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare float @air.fast_ceil.f32(float) local_unnamed_addr #1

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare float @air.fast_trunc.f32(float) local_unnamed_addr #1

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare float @air.fast_rint.f32(float) local_unnamed_addr #1

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare float @air.fast_round.f32(float) local_unnamed_addr #1

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare float @air.fast_sqrt.f32(float) local_unnamed_addr #1

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare float @air.fast_rsqrt.f32(float) local_unnamed_addr #1

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare float @air.fast_exp2.f32(float) local_unnamed_addr #1

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare float @air.fast_log2.f32(float) local_unnamed_addr #1

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare float @air.fast_sin.f32(float) local_unnamed_addr #1

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare float @air.fast_cos.f32(float) local_unnamed_addr #1

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare float @air.fast_powr.f32(float, float) local_unnamed_addr #1

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare half @air.fma.f16(half, half, half) local_unnamed_addr #1

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare half @air.fmin.f16(half, half) local_unnamed_addr #1

; Function Attrs: mustprogress nofree nosync nounwind readnone willreturn
declare half @air.fmax.f16(half, half) local_unnamed_addr #1

attributes #0 = { argmemonly mustprogress nofree nosync nounwind willreturn "approx-func-fp-math"="true" "frame-pointer"="all" "min-legal-vector-width"="0" "no-builtins" "no-infs-fp-math"="true" "no-nans-fp-math"="true" "no-signed-zeros-fp-math"="true" "no-trapping-math"="true" "stack-protector-buffer-size"="8" "unsafe-fp-math"="true" }
attributes #1 = { mustprogress nofree nosync nounwind readnone willreturn }
attributes #2 = { argmemonly mustprogress nofree norecurse nosync nounwind willreturn "approx-func-fp-math"="true" "frame-pointer"="all" "min-legal-vector-width"="0" "no-builtins" "no-infs-fp-math"="true" "no-nans-fp-math"="true" "no-signed-zeros-fp-math"="true" "no-trapping-math"="true" "stack-protector-buffer-size"="8" "unsafe-fp-math"="true" }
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
!9 = !{void (i32 addrspace(1)*, i32 addrspace(1)*, i32)* @primitives, !10, !11}
!10 = !{}
!11 = !{!12, !13, !14}
!12 = !{i32 0, !"air.buffer", !"air.location_index", i32 0, i32 1, !"air.read", !"air.address_space", i32 1, !"air.arg_type_size", i32 4, !"air.arg_type_align_size", i32 4, !"air.arg_type_name", !"uint", !"air.arg_name", !"in"}
!13 = !{i32 1, !"air.buffer", !"air.location_index", i32 1, i32 1, !"air.read_write", !"air.address_space", i32 1, !"air.arg_type_size", i32 4, !"air.arg_type_align_size", i32 4, !"air.arg_type_name", !"uint", !"air.arg_name", !"out"}
!14 = !{i32 2, !"air.thread_position_in_grid", !"air.arg_type_name", !"uint", !"air.arg_name", !"i"}
!15 = !{void (i32 addrspace(1)*, i32 addrspace(1)*, i32)* @narrow, !10, !11}
!16 = !{!"air.compile.denorms_disable"}
!17 = !{!"air.compile.fast_math_enable"}
!18 = !{!"air.compile.framebuffer_fetch_enable"}
!19 = !{!"Apple metal version 32023.883 (metalfe-32023.883)"}
!20 = !{i32 2, i32 8, i32 0}
!21 = !{!"Metal", i32 4, i32 0, i32 0}
!22 = !{!"/private/tmp/lp26-pass09-b665584/repo/native/gpu-numeric/Probe.metal"}
!23 = !{!24, !24, i64 0}
!24 = !{!"int", !25, i64 0}
!25 = !{!"omnipotent char", !26, i64 0}
!26 = !{!"Simple C++ TBAA"}
!27 = !{!28}
!28 = distinct !{!28, !29, !"air-alias-scope-arg(0)"}
!29 = distinct !{!29, !"air-alias-scopes(primitives)"}
!30 = !{!31}
!31 = distinct !{!31, !29, !"air-alias-scope-arg(1)"}
!32 = !{!33}
!33 = distinct !{!33, !34, !"air-alias-scope-arg(0)"}
!34 = distinct !{!34, !"air-alias-scopes(narrow)"}
!35 = !{!36}
!36 = distinct !{!36, !34, !"air-alias-scope-arg(1)"}
