use liquid_plexiglass_26::{native_sdf_mode, NativeSdfPrefix, NativeSdfRepresentation, Shape};

fn bytes(a: [f32; 12]) -> Vec<u8> {
    a.into_iter().flat_map(f32::to_le_bytes).collect()
}
fn near(a: f64, b: f64) {
    assert!((a - b).abs() < 1e-10, "{a} != {b}");
}
#[test]
fn private_mode_predicate() {
    for representation in [
        NativeSdfRepresentation::CachedF32,
        NativeSdfRepresentation::IndirectF64,
    ] {
        let floor = f64::from(0.01f32);
        for (raw, expected) in [
            ([20., 20., 20., 20.], 4),
            ([20., 3., 20., 36.], 5),
            ([12., 28., 44., 6.], 5),
            ([20., 20. + 1e-8, 20., 20.], 4),
            ([-1., 0., -2., 0.], 4),
            ([f64::NAN, 20., 20., 20.], 5),
            ([20., 20., 20., f64::NAN], 5),
        ] {
            assert_eq!(
                native_sdf_mode(raw, representation, floor).unwrap().1,
                expected
            );
        }
    }
}
#[test]
fn retained_control_header_and_signed_shadow_route() {
    for mode in [4., -4.] {
        let b = bytes([34.25, 12., mode, 0., 1., 0., 0., 1., 0., 0., 6., 0.]);
        let p = NativeSdfPrefix::decode(&b).unwrap();
        assert_eq!(p.mode(), mode as i32);
        assert_eq!(p.half_extents(), [34.25, 12.]);
        let q = p.air_point([34.25, 0.], [0.5, 0.5], 1., [-1., 0.]).unwrap();
        near(q.coverage, if mode > 0. { 0.5 } else { 0. });
        near(q.shadow_distance, -1.);
        assert_eq!(q.shadow_shape_opacity, 1.);
        if mode < 0. {
            assert_eq!(q.distance, 0.);
            assert_eq!(q.normal, [0., 0.]);
        }
    }
}
#[test]
fn asymmetric_mode5_field() {
    let b = bytes([40., 24., 5., 0., 1., 0., 0., 1., 12., 3., 20., 6.]);
    let p = NativeSdfPrefix::decode(&b).unwrap();
    let shape = Shape::Mode5 {
        radii: [12., 3., 20., 6.],
    };
    for x in [-42., -30., -1., 1., 30., 42.] {
        for y in [-25., -10., 1., 10., 25.] {
            let a = p.field([x, y]).unwrap();
            let e = shape.field([x, -y], [80., 48.]).unwrap();
            near(a.distance, e.distance);
            near(a.normal[0], e.normal[0]);
            near(a.normal[1], -e.normal[1]);
        }
    }
}

#[test]
fn indirect_floor_and_shadow_without_normal() {
    let (n, _) =
        native_sdf_mode([1., 1., 0., 0.], NativeSdfRepresentation::IndirectF64, -0.).unwrap();
    assert_eq!(n[2].to_bits(), (-0_f32).to_bits());
    assert_eq!(n[3].to_bits(), (-0_f32).to_bits());
    let h = NativeSdfPrefix::decode(&bytes([40., 24., -4., 1., 1., 0., 0., 1., 0., 0., 8., 0.]))
        .unwrap();
    let q = h.air_point([1., 0.], [0., 0.], 1., [-1., 0.]).unwrap();
    assert_eq!(q.coverage, 0.);
    assert!(q.shadow_distance.is_finite());
}

#[test]
fn recovered_static_floor_25f80() {
    for representation in [
        NativeSdfRepresentation::CachedF32,
        NativeSdfRepresentation::IndirectF64,
    ] {
        let (lanes, mode) =
            liquid_plexiglass_26::native_sdf_mode_25f80([-1., 0., -2., 0.], representation)
                .unwrap();
        assert_eq!(lanes.map(f32::to_bits), [0x3c23d70a; 4]);
        assert_eq!(mode, 4);
        assert_eq!(
            liquid_plexiglass_26::native_sdf_mode_25f80([0., 0., 0., 0.02], representation)
                .unwrap()
                .1,
            5
        );
    }
}

#[test]
fn explicit_face_coverage_and_shadow_domains() {
    for mode in [4., -4.] {
        let prefix = NativeSdfPrefix::decode(&bytes([
            40., 24., mode, 0., 0., -1., 1., 0., 0., 0., 8., 0.,
        ]))
        .unwrap();
        let distance = prefix.field([40.25, 0.]).unwrap();
        near(distance.distance, 0.25);
        assert_eq!(distance.normal, [0., 1.]);
        for (width, coverage) in [(0.25, 0.), (1., 0.25), (2., 0.375)] {
            let q = prefix
                .air_point([40.25, 0.], [0., 0.], width, [-1., 0.])
                .unwrap();
            near(q.coverage, if mode > 0. { coverage } else { 0. });
            near(q.shadow_distance, -0.75);
            near(q.distance, if mode > 0. { 0.25 } else { 0. });
            assert_eq!(q.shadow_shape_opacity, 1.);
        }
        let q = prefix
            .air_point([39., 0.], [0., 0.], 1., [-1., 0.])
            .unwrap();
        assert_eq!(q.shadow_shape_opacity, if mode > 0. { 0. } else { 1. });
    }
}
