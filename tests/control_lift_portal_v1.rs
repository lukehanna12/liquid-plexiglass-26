use liquid_plexiglass_26::{
    air_optics::{evaluate, Point},
    native_controls::slider_thumb_optics,
    public::Scheme,
};
#[test]
fn lift_background_exact_observed_operands_and_fail_closed() {
    let p = Point {
        uv: [0.5, 0.5],
        normal: [0.6, 0.8],
        distance: -1.,
        shadow_distance: 0.,
        coverage: 0.5,
        shadow_shape_opacity: 1.,
    };
    for scheme in [Scheme::Light, Scheme::Dark] {
        for d in [17.5, 20., 31.] {
            let u = slider_thumb_optics(scheme, [d * 1.6, d], [0., 0., 64., 64.], 1.)
                .unwrap()
                .uniforms;
            assert_eq!(u.blur_word, f64::from(3.2_f32));
            assert_eq!(u.blur_weights, [0., -0.25, -0.35009765625, -0.199951171875]);
            assert_eq!(u.blur_distances, [-10., 0., 0., 0.]);
            assert_eq!(u.shadow_base_alpha, f64::from(1.08_f32));
            assert_eq!(u.shadow_face_opacity, 0.);
            assert_eq!(u.shadow_amount, d * 0.25);
            assert!(evaluate(p, &u, |_, _| Ok([0.2, 0.3, 0.4, 1.]))
                .unwrap()
                .rgba
                .iter()
                .all(|x| x.is_finite()));
            let mut bad = u;
            bad.shadow_base_alpha = 1.09;
            assert!(evaluate(p, &bad, |_, _| Ok([0.2, 0.3, 0.4, 1.])).is_err());
            bad = u;
            bad.blur_weights[2] = -0.35;
            assert!(evaluate(p, &bad, |_, _| Ok([0.2, 0.3, 0.4, 1.])).is_err());
        }
    }
}
