use liquid_plexiglass_26::{
    native_sdf_half_extents, native_sdf_resolved_prefix, native_sdf_select_shape,
    native_sdf_transform, NativeSdfMaterializer, NativeSdfPrivateShape, NativeSdfResolvedGeometry,
    NativeSdfTransform,
};

fn word(s: &str) -> f32 {
    f32::from_bits(u32::from_str_radix(s, 16).unwrap())
}

#[test]
fn resolved_prefix_and_guards() {
    assert_eq!(
        native_sdf_transform(None).unwrap(),
        NativeSdfTransform {
            normal_matrix: [1., 0., 0., 1.],
            area_scale: 1.,
            reciprocal_axis_scale: 1.,
        }
    );
    assert_eq!(
        native_sdf_half_extents([60., 40.], 2., 3.).unwrap(),
        [57., 37.]
    );
    assert!(native_sdf_transform(Some([1., 2., 2., 4.])).is_err());
    assert!(native_sdf_half_extents([1., 1.], -1., 0.).is_err());
    for face_enabled in [true, false] {
        let prefix = native_sdf_resolved_prefix(NativeSdfResolvedGeometry {
            transform: None,
            size: [68.5, 24.],
            inset: 0.,
            normal_blend: 0.,
            shape_flags: 1,
            face_enabled,
            materializer: NativeSdfMaterializer::Mode4 { radius: 6. },
        })
        .unwrap();
        let expected: [f32; 12] = [
            34.25,
            12.,
            if face_enabled { 4. } else { -4. },
            0.,
            1.,
            0.,
            0.,
            1.,
            0.,
            0.,
            6.,
            0.,
        ];
        for (chunk, x) in prefix.chunks_exact(4).zip(expected) {
            assert_eq!(chunk, x.to_le_bytes());
        }
    }
}

#[test]
fn independent_compiled_witness() {
    let Ok(file) = std::env::var("LP_SDF_TRANSFORM_CASES") else {
        return;
    };
    let data = std::fs::read_to_string(file).unwrap();
    let mut n = 0;
    for line in data.lines() {
        let a = line.split_whitespace().collect::<Vec<_>>();
        let t = native_sdf_transform(Some(std::array::from_fn(|i| f64::from(word(a[i]))))).unwrap();
        assert_eq!(
            t.normal_matrix.map(f32::to_bits),
            std::array::from_fn(|i| word(a[4 + i]).to_bits())
        );
        assert_eq!(t.area_scale.to_bits(), word(a[8]).to_bits());
        assert_eq!(t.reciprocal_axis_scale.to_bits(), word(a[9]).to_bits());
        let h = native_sdf_half_extents(
            [a[10].parse().unwrap(), a[11].parse().unwrap()],
            t.area_scale.abs(),
            word(a[12]),
        )
        .unwrap();
        assert_eq!(
            h.map(f32::to_bits),
            [word(a[13]).to_bits(), word(a[14]).to_bits()]
        );
        n += 1;
    }
    assert_eq!(n, 30000);
}

#[test]
fn private_radius_sentinel_and_precedence() {
    let floor = f64::from(f32::from_bits(0x3c23d70a));
    for bits in [0, 0x80000000, 0x7fc00000, 0xffc00000, 0xbf800000, 1] {
        assert_eq!(
            native_sdf_select_shape(NativeSdfPrivateShape {
                radius_bits: Some(bits),
                ..Default::default()
            })
            .unwrap(),
            NativeSdfMaterializer::Mode4 { radius: floor }
        );
    }
    assert_eq!(
        native_sdf_select_shape(NativeSdfPrivateShape {
            radius_bits: Some(0x7fe00000),
            source_size: Some([17., 29.]),
            ..Default::default()
        })
        .unwrap(),
        NativeSdfMaterializer::Mode4 { radius: 8.5 }
    );
    assert_eq!(
        native_sdf_select_shape(NativeSdfPrivateShape {
            radius_bits: Some(0x7fe00000),
            cached_radii: Some([6.; 4]),
            indirect_radii: Some([1., 2., 3., 4.]),
            ..Default::default()
        })
        .unwrap(),
        NativeSdfMaterializer::Mode4 { radius: 6. }
    );
    assert_eq!(
        native_sdf_select_shape(NativeSdfPrivateShape {
            radius_bits: Some(0x40c00000),
            indirect_radii: Some([6., 3., 2., 1.]),
            ..Default::default()
        })
        .unwrap(),
        NativeSdfMaterializer::Mode5 {
            normalized: [6., 3., 2., 1.]
        }
    );
    assert!(native_sdf_select_shape(NativeSdfPrivateShape {
        radius_bits: Some(0x7fe00000),
        ..Default::default()
    })
    .is_err());
}
