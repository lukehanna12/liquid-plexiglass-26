use liquid_plexiglass_26::public::{native_blur_caller, BlurCaller};
#[test]
fn cache_float32_word_precedes_double_transform() {
    let c = BlurCaller {
        helper_width: 128,
        helper_height: 128,
        radius: 2. / 3.,
        other_radius: 1.,
        capture_scale: 1. / 1001.,
        transform_scale: 8. / 13.,
    };
    let a = native_blur_caller(c).unwrap();
    let f = (c.transform_scale * f64::from(c.capture_scale as f32)) as f32;
    assert_ne!((c.transform_scale * c.capture_scale) as f32, f);
    assert_eq!(a.factor.to_bits(), f.to_bits());
    assert_eq!(
        a.blur_word.to_bits(),
        (c.radius as f32 * ((c.transform_scale * a.selected_surface_scale) as f32 * 1.6f32))
            .to_bits()
    );
    let b = native_blur_caller(BlurCaller {
        radius: 1000.,
        other_radius: 1000.,
        capture_scale: 0.3,
        transform_scale: 2.,
        ..c
    })
    .unwrap();
    assert_eq!(b.mip.surface_flags, 130);
    assert_eq!(b.selected_surface_scale, f64::from(0.3f32 * 0.5));
    assert!(native_blur_caller(BlurCaller {
        capture_scale: 1e-100,
        ..c
    })
    .is_err());
}
