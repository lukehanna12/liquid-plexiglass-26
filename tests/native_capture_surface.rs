use liquid_plexiglass_26::public::{
    native_capture_descriptor, native_capture_surface_descriptor, native_mip_selection,
    CaptureDescriptorInput, CaptureSurfaceDescriptorInput, CaptureSurfaceWords,
};

#[test]
fn surface_entry_resolved_fields() {
    let surface = CaptureSurfaceWords {
        gate_words: [3, 1],
        height_word: 31,
        bounds: [13, -7, 85, 31],
    };
    let base = CaptureSurfaceDescriptorInput {
        surface: Some(surface),
        raw_layer_scale: 0.5,
        pre_mipmap_scale: 0.5,
        renderer_reciprocal: 0,
        radius: 4.,
        other_radius: 12.,
        readback_affine: [1., 0., 0., 1.],
        global_mip_gate: 0,
        surface_flags: 130,
    };
    let a = native_capture_surface_descriptor(base).unwrap().unwrap();
    let direct = native_capture_descriptor(CaptureDescriptorInput {
        raw_layer_scale: 0.5,
        renderer_reciprocal: 0,
        helper_width: 85,
        helper_height: 31,
        bounds: surface.bounds,
        radius: 4.,
        other_radius: 12.,
        readback_affine: [1., 0., 0., 1.],
        global_mip_gate: 0,
        surface_flags: 130,
    })
    .unwrap();
    assert_eq!(a.caller, direct.caller);
    assert_eq!(a.padded_bounds, direct.padded_bounds);
    assert_eq!(a.pre_mipmap_scale, 0.5);
    let reset = native_capture_surface_descriptor(CaptureSurfaceDescriptorInput {
        pre_mipmap_scale: 1.,
        ..base
    })
    .unwrap()
    .unwrap();
    assert_eq!(reset.caller.radius_operand, a.caller.radius_operand);
    assert_eq!(reset.padded_bounds, a.padded_bounds);
    assert_eq!(reset.caller.selected_surface_scale, 0.5);
    assert_ne!(reset.caller.blur_word, a.caller.blur_word);
    for gates in [[0, 1], [1, 0]] {
        assert!(
            native_capture_surface_descriptor(CaptureSurfaceDescriptorInput {
                surface: Some(CaptureSurfaceWords {
                    gate_words: gates,
                    ..surface
                }),
                ..base
            })
            .unwrap()
            .is_none()
        );
    }
    assert!(
        native_capture_surface_descriptor(CaptureSurfaceDescriptorInput {
            surface: None,
            ..base
        })
        .unwrap()
        .is_none()
    );
    for other_radius in [0., -0., f64::from_bits(1)] {
        assert!(
            native_capture_surface_descriptor(CaptureSurfaceDescriptorInput {
                other_radius,
                ..base
            })
            .unwrap()
            .is_none()
        );
    }
    let tiny = CaptureSurfaceWords {
        gate_words: [1, 1],
        height_word: 1,
        bounds: [0, 0, 1, 1],
    };
    let b = native_capture_surface_descriptor(CaptureSurfaceDescriptorInput {
        surface: Some(tiny),
        surface_flags: 2,
        ..base
    })
    .unwrap()
    .unwrap();
    assert_eq!(b.caller.mip.available, 1);
    assert_eq!(b.caller.mip.level, 0);
    let c = native_capture_surface_descriptor(CaptureSurfaceDescriptorInput {
        surface: Some(CaptureSurfaceWords {
            height_word: 64,
            ..tiny
        }),
        ..base
    })
    .unwrap()
    .unwrap();
    assert!(c.caller.mip.available > 1);
    assert_eq!(c.caller.mip.surface_flags, 130);
    assert!(
        native_capture_surface_descriptor(CaptureSurfaceDescriptorInput {
            surface: Some(CaptureSurfaceWords {
                height_word: 0,
                ..surface
            }),
            ..base
        })
        .is_err()
    );
}
#[test]
fn exact_retained_helper_dimension_words() {
    let mut n = 0;
    for line in
        include_str!("../evidence/qualification/native-capture-grid/surface-helper-words.tsv")
            .lines()
    {
        let v: Vec<_> = line.split('\t').collect();
        let f = |i: usize| f32::from_le_bytes(u32::from_str_radix(v[i], 16).unwrap().to_be_bytes());
        let q =
            native_mip_selection(v[3].parse().unwrap(), v[4].parse().unwrap(), f(5), f(6)).unwrap();
        assert_eq!(q.available, v[7].parse().unwrap(), "{line}");
        assert_eq!(q.level, v[8].parse().unwrap(), "{line}");
        assert_eq!(q.surface_flags, v[9].parse().unwrap(), "{line}");
        n += 1;
    }
    assert_eq!(n, 160);
}
