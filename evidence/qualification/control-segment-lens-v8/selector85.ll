Selector 85: opacity pair

2345:                                             ; preds = %2049
  %2346 = getelementptr inbounds %"struct.CA::OGL::Metal::Uniform", %"struct.CA::OGL::Metal::Uniform" addrspace(2)* %14, i64 0, i32 9
  %2347 = bitcast %union.anon addrspace(2)* %2346 to <4 x half> addrspace(2)*
  %2348 = load <4 x half>, <4 x half> addrspace(2)* %2347, align 16, !alias.scope !266, !noalias !269
  %2349 = extractelement <4 x half> %2348, i64 0
  %2350 = fsub fast half 0xH3C00, %2349
  %2351 = extractelement <4 x half> %960, i64 3
  %2352 = fmul fast half %2349, %2351
  %2353 = fsub fast half 0xH3C00, %2352
  %2354 = fdiv fast half %2350, %2353
  %2355 = insertelement <4 x half> poison, half %2354, i64 0
  %2356 = shufflevector <4 x half> %2355, <4 x half> poison, <4 x i32> zeroinitializer
  %2357 = fmul fast <4 x half> %2356, %960
  br label %2422

