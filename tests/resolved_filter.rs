use liquid_plexiglass_26::{
    air_optics::MipSource,
    native_filter::{decode, resolve, Inputs, Layout, Matrix},
    public::{Effect, Glass, PublicShape},
    Viewport,
};
const TEMPLATE: &[u8] =
    include_bytes!("../evidence/qualification/resolved-filter/fixture-template.bin");
const BINDINGS: &[u8] =
    include_bytes!("../evidence/qualification/resolved-filter/fixture-bindings.bin");
fn input(i: usize) -> Inputs {
    Inputs {
        source_dimensions: [[64, 64], [128, 64], [128, 128]][i],
        transform_scale: 1.,
        selected_surface_scale: 0.25,
        blur_radius: 4.,
        bleed_opacity: if i == 2 { 0. } else { 1. },
        bleed_blur_radius: if i == 1 { 21. } else { 13. },
        shadow_opacity: [0.65, 0.9, 0.][i],
        shadow_blur_radius: if i == 1 { 13. } else { 21. },
        shadow_offset: [[12., 4.], [5., -13.], [-15., 6.]][i],
        face: Matrix {
            white: [0.7, 0.8, 0.95][i],
            black: [0.1, 0.2, 0.5][i],
            saturation: 1.,
            premultiplied_fill: [0., 0., 0., 0.35],
        },
        bleed: Matrix {
            white: 0.6,
            black: 0.2,
            saturation: 0.8,
            premultiplied_fill: [0.1, 0.15, 0.05, 0.4],
        },
        shadow: Matrix {
            white: 0.9,
            black: 0.3,
            saturation: 0.7,
            premultiplied_fill: [0., 0., 0., 0.5],
        },
        bleed_darken: i == 1,
        holding_tone_enabled: i == 1,
        clamp: [1.75, 2.5, 4.][i],
        gamma: 2.2,
        debug_clamp_override: 0.,
        resolved_auxiliary_blur_words: None,
    }
}
#[test]
fn independent_resolved_binding_matches_js_and_native_heldouts() {
    for i in 0..3 {
        let a = resolve(TEMPLATE, Layout::Sdf272, 1., input(i)).unwrap();
        assert_eq!(&a.bytes, &BINDINGS[i * 272..(i + 1) * 272]);
        let b = &a.bytes[48..];
        assert_eq!(&b[200..202], &[[0x29, 0x3d], [0x11, 0x3e], [0x83, 0x3f]][i]);
        assert_eq!(
            &b[184..188],
            if i == 1 {
                &[0, 0x3c, 0, 0]
            } else {
                &[0, 0xbc, 0, 0x3c]
            }
        );
        if i < 2 {
            assert_eq!(
                &b[44..48],
                &[[0x67, 0x66, 0x26, 0x40], [0x67, 0x66, 0x86, 0x40]][i]
            );
        }
        for (layout, template) in [
            (Layout::Base224, &TEMPLATE[48..]),
            (Layout::Sdf264, &TEMPLATE[..264]),
        ] {
            let a = resolve(template, layout, 1., input(i)).unwrap();
            let b = decode(&a.bytes, layout, 1.).unwrap();
            assert_eq!(a.uniforms.face_rows, b.uniforms.face_rows);
        }
    }
}
#[test]
fn resolved_filter_renders_live_state_without_authored_interaction() {
    let a = resolve(TEMPLATE, Layout::Sdf272, 1., input(0)).unwrap();
    let b = resolve(
        TEMPLATE,
        Layout::Sdf272,
        1.,
        Inputs {
            face: input(2).face,
            ..input(0)
        },
    )
    .unwrap();
    let effect = Effect::new(
        "live",
        [0., 0., 32., 24.],
        Glass::REGULAR
            .interactive(true)
            .tint([0.2, 0.4, 0.6, 0.5])
            .unwrap(),
        PublicShape::Capsule,
    )
    .unwrap();
    let source = MipSource::from_half_words(vec![(
        64,
        64,
        [0x3400, 0x3800, 0x3a00, 0x3c00].repeat(4096),
    )])
    .unwrap();
    let view = Viewport {
        width: 2,
        height: 2,
        origin: [14., 10.],
        density: 1.,
        magnification: 1.,
        samples: 1,
    };
    let x = a
        .render(&effect, &source, &view, [0., 0., 32., 24.])
        .unwrap();
    let y = b
        .render(&effect, &source, &view, [0., 0., 32., 24.])
        .unwrap();
    assert_ne!(x, y);
    assert!(y.iter().flatten().all(|v| v.is_finite()));
    assert!(resolve(
        TEMPLATE,
        Layout::Sdf272,
        1.,
        Inputs {
            transform_scale: 2.,
            ..input(0)
        }
    )
    .is_err());
}

#[test]
fn captured_clock_binding_qualifies_only_measured_terminal_ramp() {
    use liquid_plexiglass_26::air_optics::{evaluate_background, Point};
    let bytes = include_bytes!("../evidence/qualification/shell-supplements/clock-binding.bin");
    assert_eq!(bytes.len(), 256);
    assert!(bytes[224..].iter().all(|b| *b == 0));
    let b = decode(&bytes[..224], Layout::Base224, 1.).unwrap();
    assert_eq!(b.uniforms.blur_weights, [0.5, -0.5, 0.5, -0.5]);
    assert_eq!(b.uniforms.blur_distances, [-24., -1., 0., 0.]);
    assert_eq!(b.uniforms.shadow_coverage_scale, 0.);
    assert_eq!(b.uniforms.shadow_opacity, 0.);
    assert_eq!(b.bleed.amount, 64.);
    assert_eq!(b.bleed.height, 8.);
    for (distance, weight) in [(59.75, 0.625), (60., 0.5), (60.25, 1.)] {
        let p = Point {
            uv: [0.5, 0.5],
            normal: [1., 0.],
            distance,
            shadow_distance: 0.,
            coverage: 0.5,
            shadow_shape_opacity: 1.,
        };
        let r = evaluate_background(
            p,
            &b.uniforms,
            |_, _| Ok([0.2, 0.3, 0.4, 1.]),
            Some(&b.bleed),
        )
        .unwrap();
        let expected = (1. + 0.5 * b.uniforms.blur_word * weight).log2();
        assert!((r.inner_lod.unwrap() - expected).abs() < 1e-12);
        assert_eq!(r.shadow_weight, 0.);
        assert!(r.rgba.iter().all(|x| x.is_finite()));
    }
    let mut bad = bytes[..224].to_vec();
    bad[190..192].copy_from_slice(&0x3c00u16.to_le_bytes());
    assert!(decode(&bad, Layout::Base224, 1.).is_err());
}

#[test]
fn resolved_container_batch_binding_and_render() {
    use liquid_plexiglass_26::{native_filter::resolve_container_batch, public::EffectContainer};
    let mut c = EffectContainer::new(16.).unwrap();
    c.add(
        Effect::new(
            "a",
            [0., 0., 24., 24.],
            Glass::REGULAR,
            PublicShape::Capsule,
        )
        .unwrap(),
    )
    .unwrap();
    c.add(
        Effect::new(
            "b",
            [31., 0., 80., 80.],
            Glass::REGULAR,
            PublicShape::Capsule,
        )
        .unwrap(),
    )
    .unwrap();
    let groups = c.backdrop_batches();
    let g = &groups[0];
    let b = resolve_container_batch(g, TEMPLATE, Layout::Sdf272, 1., input(0)).unwrap();
    let fixture =
        include_bytes!("../evidence/qualification/native-container-shared/portable-binding.bin");
    assert_eq!(&b.bytes, fixture);
    let source = MipSource::from_half_words(vec![(
        64,
        64,
        [0x3400, 0x3800, 0x3a00, 0x3c00].repeat(4096),
    )])
    .unwrap();
    let view = Viewport {
        width: 16,
        height: 8,
        origin: [17., 7.],
        density: 1.,
        magnification: 1.,
        samples: 2,
    };
    let frame = b
        .render_container_batch(g, 16., &source, &view, [-8., -8., 128., 128.])
        .unwrap();
    let reference =
        include_bytes!("../evidence/qualification/native-container-union/portable-frame.bin");
    for (a, bb) in frame.iter().flatten().zip(reference.chunks_exact(4)) {
        let v = f32::from_le_bytes(bb.try_into().unwrap()) as f64;
        assert!((a - v).abs() < 2e-6, "{a} != {v}");
    }
    assert_eq!(frame.len() * 16, reference.len());
}

#[test]
fn projected_container_tint_frame_matches_js_fixture() {
    use liquid_plexiglass_26::{native_filter::resolve_container_batch, public::EffectContainer};
    let mut c = EffectContainer::new(16.).unwrap();
    c.add(
        Effect::new(
            "a",
            [0., 0., 24., 24.],
            Glass::REGULAR,
            PublicShape::Capsule,
        )
        .unwrap(),
    )
    .unwrap();
    c.add(
        Effect::new(
            "b",
            [24., 0., 80., 80.],
            Glass::REGULAR.tint([1., 0., 0., 0.5]).unwrap(),
            PublicShape::Capsule,
        )
        .unwrap(),
    )
    .unwrap();
    let groups = c.backdrop_batches();
    let g = &groups[0];
    let b = resolve_container_batch(g, TEMPLATE, Layout::Sdf272, 1., input(0)).unwrap();
    let source = MipSource::from_half_words(vec![(
        64,
        64,
        [0x3400, 0x3800, 0x3a00, 0x3c00].repeat(4096),
    )])
    .unwrap();
    let view = Viewport {
        width: 24,
        height: 8,
        origin: [10., 8.],
        density: 1.,
        magnification: 1.,
        samples: 2,
    };
    let frame = b
        .render_container_batch_with_tint(g, 16., &source, &view, [-8., -8., 128., 128.])
        .unwrap();
    let base = b
        .render_container_batch(g, 16., &source, &view, [-8., -8., 128., 128.])
        .unwrap();
    assert_ne!(frame, base);
    let reference =
        include_bytes!("../evidence/qualification/native-container-union/portable-tint-frame.bin");
    assert_eq!(reference.len(), frame.len() * 16);
    for (a, bb) in frame.iter().flatten().zip(reference.chunks_exact(4)) {
        let v = f32::from_le_bytes(bb.try_into().unwrap()) as f64;
        assert!((a - v).abs() < 2e-6, "{a} != {v}");
    }
    assert!(frame.iter().zip(base).all(|(a, b)| a[3] == b[3]));
}

#[test]
fn captured_sdf_frame_preserves_signed_geometry_and_explicit_mapping() {
    use liquid_plexiglass_26::{native_filter::CapturedSdfMapping, NativeSdfPrefix};
    let effect = Effect::new(
        "captured",
        [0., 0., 32., 24.],
        Glass::REGULAR,
        PublicShape::Capsule,
    )
    .unwrap();
    let source = MipSource::from_half_words(vec![(
        64,
        64,
        [0x3400, 0x3800, 0x3a00, 0x3c00].repeat(4096),
    )])
    .unwrap();
    let view = Viewport {
        width: 6,
        height: 4,
        origin: [26., 7.],
        density: 1.,
        magnification: 1.,
        samples: 1,
    };
    let mapping = CapturedSdfMapping {
        center: [16., 12.],
        units_per_point: 1.5,
        y_sign: -1.,
        fwidth: 0.75,
    };
    let rect = [0., 0., 64., 48.];
    for mode in [4_f32, 5., -4., -5.] {
        let mut t = TEMPLATE.to_vec();
        let lanes = if mode.abs() == 4. {
            [0., 0.5, 8., 0.]
        } else {
            [12., 3., 20., 6.]
        };
        let words = [
            20., 12., mode, 0., 1., 0., 0., 1., lanes[0], lanes[1], lanes[2], lanes[3],
        ];
        for (i, w) in words.into_iter().enumerate() {
            t[i * 4..i * 4 + 4].copy_from_slice(&w.to_le_bytes());
        }
        let b = resolve(&t, Layout::Sdf272, 1., input(0)).unwrap();
        let prefix = NativeSdfPrefix::decode(&b.bytes).unwrap();
        let frame = b
            .render_captured_sdf(&effect, &source, &view, rect, mapping)
            .unwrap();
        for y in 0..view.height {
            for x in 0..view.width {
                let px = view.origin[0] + x as f64 + 0.5;
                let py = view.origin[1] + y as f64 + 0.5;
                let point = prefix
                    .air_point(
                        [(px - 16.) * 1.5, (py - 12.) * -1.5],
                        [px / 64., py / 48.],
                        0.75,
                        b.shadow_offset,
                    )
                    .unwrap();
                let expected = source
                    .evaluate_background(point, &b.uniforms, Some(&b.bleed))
                    .unwrap()
                    .rgba;
                assert_eq!(frame[y * view.width + x], expected);
            }
        }
        assert_ne!(frame, b.render(&effect, &source, &view, rect).unwrap());
        assert!(b
            .render_captured_sdf(
                &effect,
                &source,
                &view,
                rect,
                CapturedSdfMapping {
                    units_per_point: 0.,
                    ..mapping
                },
            )
            .is_err());
    }
}

#[test]
fn prepared_analytic_pass_binding() {
    use liquid_plexiglass_26::{
        native_filter::resolve_prepared_sdf, native_sdf_bind_prefix, native_sdf_pass_prefix,
        native_sdf_prepare, NativeSdfDescriptorInput, NativeSdfPrepared,
    };
    let q = NativeSdfDescriptorInput {
        layer_flags_high: 0,
        layer_flags_byte: 0,
        shape_flags_word: 1,
        descriptor_bounds: [0., 0., 32., 24.],
        layer_bounds: None,
        transform: None,
        offset: [0., 1.],
        face_outset: 0.,
        shifted_outset: 1.,
        clip_accepted: true,
        clipped_bounds: Some([0., 0., 40., 32.]),
        surface_present: true,
        radius_bits: Some(0x40000000),
        cached_radii: None,
        indirect_radii: None,
        normal_blend: 0.,
    };
    for g in [
        q,
        NativeSdfDescriptorInput {
            layer_flags_byte: 2,
            cached_radii: Some([2., 3., 4., 5.]),
            ..q
        },
    ] {
        let prepared = native_sdf_prepare(g).unwrap();
        let NativeSdfPrepared::Ready(r) = prepared else {
            panic!("expected ready");
        };
        let modes = r.passes.map(|p| p.unwrap().local_mode);
        assert_eq!(
            modes,
            if g.layer_flags_byte == 0 {
                [4, -4, 0]
            } else {
                [5, -5, 1]
            }
        );
        for (index, mode) in modes.into_iter().take(2).enumerate() {
            let prefix = native_sdf_pass_prefix(&r.prefix, mode).unwrap();
            let bytes = native_sdf_bind_prefix(TEMPLATE, &prefix).unwrap();
            let expected = resolve(&bytes, Layout::Sdf272, 1., input(0)).unwrap();
            let actual =
                resolve_prepared_sdf(TEMPLATE, Layout::Sdf272, 1., input(0), &prepared, index)
                    .unwrap();
            assert_eq!(actual.bytes, expected.bytes);
        }
        assert!(
            resolve_prepared_sdf(TEMPLATE, Layout::Sdf272, 1., input(0), &prepared, 2).is_err()
        );
    }
}
