use liquid_plexiglass_26::public::{
    native_capture_descriptor, native_capture_scale, CaptureDescriptorInput,
};
#[test]
fn resolved_capture_scale_words() {
    for (raw, control, expected) in [
        (-4., 0, 0.01f32),
        (0., 0, 0.01),
        (0.005, 0, 0.01),
        (0.25, 0, 0.25),
        (0.5, 0, 0.5),
        (2., 0, 1.),
        (0.5, 3, 1. / 3.),
        (0.25, u32::MAX, 1. / 4294967296.),
    ] {
        assert_eq!(
            native_capture_scale(raw, control).unwrap().to_bits(),
            expected.to_bits()
        );
    }
    assert!(native_capture_scale(f32::NAN, 0).is_err());
    assert!(native_capture_scale(f32::INFINITY, 0).is_err());
    for l in
        include_str!("../evidence/qualification/native-capture-descriptor/scale-words.tsv").lines()
    {
        let v: Vec<_> = l.split('\t').collect();
        let f = |i: usize| f32::from_bits(u32::from_str_radix(v[i], 16).unwrap());
        let control = v[1].parse().unwrap();
        assert_eq!(
            native_capture_scale(f(0), control).unwrap().to_bits(),
            f(2).to_bits()
        );
        let flags: u16 = v[3].parse().unwrap();
        let selected =
            native_capture_scale(f(0), control).unwrap() * if flags & 128 != 0 { 0.5 } else { 1. };
        assert_eq!(selected.to_bits(), f(4).to_bits());
    }
}
#[test]
fn resolved_crop_and_actual_flags() {
    let input = CaptureDescriptorInput {
        raw_layer_scale: 0.5,
        renderer_reciprocal: 0,
        helper_width: 512,
        helper_height: 256,
        bounds: [13, -7, 85, 31],
        radius: 4.,
        other_radius: 12.,
        readback_affine: [1., 0., 0., 1.],
        global_mip_gate: 0,
        surface_flags: 130,
    };
    let a = native_capture_descriptor(input).unwrap();
    assert_eq!(a.padded_bounds, [-32, -32, 160, 96]);
    assert_eq!(a.caller.selected_surface_scale, 0.25);
    let b = native_capture_descriptor(CaptureDescriptorInput {
        raw_layer_scale: 0.25,
        surface_flags: 2,
        ..input
    })
    .unwrap();
    assert_eq!(b.padded_bounds, [0, -16, 112, 64]);
    assert_eq!(b.caller.selected_surface_scale, 0.25);
    assert!(native_capture_descriptor(CaptureDescriptorInput {
        surface_flags: 2,
        ..input
    })
    .is_err());
    let c = native_capture_descriptor(CaptureDescriptorInput {
        global_mip_gate: 1,
        surface_flags: 2,
        ..input
    })
    .unwrap();
    assert_eq!(c.padded_bounds, a.padded_bounds);
    assert_eq!(c.caller.selected_surface_scale, 0.5);
    let d = native_capture_descriptor(CaptureDescriptorInput {
        bounds: [-20, 2, 0, 4],
        ..input
    })
    .unwrap();
    assert_eq!(d.padded_bounds, [-20, 2, 0, 4]);
    let t = native_capture_descriptor(CaptureDescriptorInput {
        readback_affine: [1., 0., 1., 1.],
        ..input
    })
    .unwrap();
    assert_eq!(t.caller.factor, (2.0f64.sqrt() * 0.5) as f32);
}
