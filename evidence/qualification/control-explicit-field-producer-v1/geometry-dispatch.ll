  switch i8 %48, label %790 [
    i8 48, label %789
    i8 1, label %616
    i8 2, label %618
    i8 3, label %620
    i8 4, label %624
    i8 5, label %626
    i8 6, label %630
    i8 7, label %632
    i8 8, label %636
    i8 9, label %638
    i8 10, label %641
    i8 11, label %643
    i8 12, label %646
    i8 13, label %649
    i8 15, label %652
    i8 16, label %656
    i8 14, label %660
    i8 17, label %662
    i8 18, label %664
    i8 19, label %667
    i8 20, label %671
    i8 21, label %676
    i8 22, label %683
    i8 23, label %690
    i8 24, label %691
    i8 25, label %693
    i8 26, label %695
    i8 36, label %702
    i8 27, label %707
    i8 28, label %713
    i8 29, label %718
    i8 30, label %723
    i8 31, label %728
    i8 32, label %733
    i8 33, label %735
    i8 34, label %738
    i8 35, label %741
    i8 37, label %743
    i8 38, label %744
    i8 39, label %746
    i8 40, label %748
    i8 41, label %752
    i8 42, label %759
    i8 43, label %760
    i8 44, label %765
    i8 45, label %773
    i8 46, label %775
    i8 47, label %778
  ]

671:                                              ; preds = %612
  %672 = load <4 x float>, <4 x float> addrspace(2)* %397, align 16, !tbaa !183, !alias.scope !266, !noalias !269
  %673 = getelementptr inbounds %"struct.CA::OGL::Metal::Uniform", %"struct.CA::OGL::Metal::Uniform" addrspace(2)* %14, i64 0, i32 0, i64 1
  %674 = load <4 x float>, <4 x float> addrspace(2)* %673, align 16, !tbaa !183, !alias.scope !266, !noalias !269
  %675 = tail call fast fastcc <4 x half> @_ZN2CA3OGL5Metal12ShaderUtils_IDhE14rect_sdf_imageEDv2_fDv4_fS5_(<2 x float> noundef %436, <4 x float> noundef %672, <4 x float> noundef %674) #27
  br label %790

676:                                              ; preds = %612
  %677 = load <4 x float>, <4 x float> addrspace(2)* %397, align 16, !tbaa !183, !alias.scope !266, !noalias !269
  %678 = getelementptr inbounds %"struct.CA::OGL::Metal::Uniform", %"struct.CA::OGL::Metal::Uniform" addrspace(2)* %14, i64 0, i32 0, i64 1
  %679 = load <4 x float>, <4 x float> addrspace(2)* %678, align 16, !tbaa !183, !alias.scope !266, !noalias !269
  %680 = getelementptr inbounds %"struct.CA::OGL::Metal::Uniform", %"struct.CA::OGL::Metal::Uniform" addrspace(2)* %14, i64 0, i32 0, i64 2
  %681 = load <4 x float>, <4 x float> addrspace(2)* %680, align 16, !tbaa !183, !alias.scope !266, !noalias !269
  %682 = tail call fast fastcc <4 x half> @_ZN2CA3OGL5Metal12ShaderUtils_IDhE21supercircle_sdf_imageILb0EEEDv4_DhDv2_fDv4_fS7_S7_(<2 x float> noundef %436, <4 x float> noundef %677, <4 x float> noundef %679, <4 x float> noundef %681) #26
  br label %790

683:                                              ; preds = %612
  %684 = load <4 x float>, <4 x float> addrspace(2)* %397, align 16, !tbaa !183, !alias.scope !266, !noalias !269
  %685 = getelementptr inbounds %"struct.CA::OGL::Metal::Uniform", %"struct.CA::OGL::Metal::Uniform" addrspace(2)* %14, i64 0, i32 0, i64 1
  %686 = load <4 x float>, <4 x float> addrspace(2)* %685, align 16, !tbaa !183, !alias.scope !266, !noalias !269
  %687 = getelementptr inbounds %"struct.CA::OGL::Metal::Uniform", %"struct.CA::OGL::Metal::Uniform" addrspace(2)* %14, i64 0, i32 0, i64 2
  %688 = load <4 x float>, <4 x float> addrspace(2)* %687, align 16, !tbaa !183, !alias.scope !266, !noalias !269
  %689 = tail call fast fastcc <4 x half> @_ZN2CA3OGL5Metal12ShaderUtils_IDhE21supercircle_sdf_imageILb1EEEDv4_DhDv2_fDv4_fS7_S7_(<2 x float> noundef %436, <4 x float> noundef %684, <4 x float> noundef %686, <4 x float> noundef %688) #26
  br label %790
