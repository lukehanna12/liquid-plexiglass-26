use liquid_plexiglass_26::{native_controls::*, native_filter::Matrix, public::Scheme};
fn half(w: u16) -> f64 {
    let sign = if w & 0x8000 != 0 { -1. } else { 1. };
    let e = ((w >> 10) & 31) as i32;
    let m = f64::from(w & 1023);
    sign * if e == 0 {
        m * 2_f64.powi(-24)
    } else {
        (1024. + m) * 2_f64.powi(e - 25)
    }
}
#[test]
fn resolved_active_faces_preserve_captured_template_and_match_native_words() {
    let mut count = 0;
    for line in include_str!(
        "../evidence/qualification/control-active-feedback-binding-v5/resolved-faces.tsv"
    )
    .lines()
    {
        let fields: Vec<_> = line.split('\t').collect();
        let v: Vec<f32> = fields[..7].iter().map(|s| s.parse().unwrap()).collect();
        let face = Matrix {
            white: v[0],
            black: v[1],
            saturation: v[2],
            premultiplied_fill: v[3..7].try_into().unwrap(),
        };
        let words: Vec<f64> = fields[7..]
            .iter()
            .map(|s| half(s.parse().unwrap()))
            .collect();
        let expected: [[f64; 4]; 3] =
            std::array::from_fn(|i| std::array::from_fn(|j| words[i * 4 + j]));
        for style in [Style::Regular, Style::Clear, Style::Prominent] {
            for scheme in [Scheme::Light, Scheme::Dark] {
                let source_rect = [0., 0., 240., 112.];
                let (mut a, _) =
                    button_size_optics(style, scheme, false, [74.5, 24.], source_rect, 1.).unwrap();
                let b = button_resolved_face_optics(
                    style,
                    scheme,
                    false,
                    [74.5, 24.],
                    source_rect,
                    1.,
                    face,
                )
                .unwrap();
                assert_eq!(b.uniforms.face_rows, expected, "{line}");
                a.uniforms.face_rows = expected;
                a.bytes.clear();
                assert_eq!(format!("{a:?}"), format!("{b:?}"));
            }
        }
        count += 1;
    }
    assert_eq!(count, 82);
}
#[test]
fn default_wrapper_shadow_matrix_uses_combined_alpha() {
    for scheme in [Scheme::Light, Scheme::Dark] {
        let dark = scheme == Scheme::Dark;
        let a = control_wrapper_optics(scheme, [74.5, 24.], [0., 0., 240., 112.], 1.).unwrap();
        let alpha = if dark {
            0.08_f32
        } else {
            0.2645454704761505_f32 + 0.08_f32
        };
        let expected = liquid_plexiglass_26::public::native_face_words(
            if dark { 0.5 } else { 1. },
            0.,
            if dark { 1. } else { 1.8 },
            [0., 0., 0., alpha],
        )
        .unwrap()
        .map(|r| r.map(half));
        assert_eq!(a.uniforms.shadow_base_alpha, f64::from(alpha));
        assert_eq!(a.uniforms.shadow_rows, expected);
    }
}
