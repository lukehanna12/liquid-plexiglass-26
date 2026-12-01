use liquid_plexiglass_26::{
    air_optics::MipSource,
    native_filter::Matrix,
    public::{Effect, Glass, PublicShape, Scheme, Style},
    window_appearance::*,
    Viewport,
};

#[test]
fn native_bindings_and_face_constructor() {
    let mut count = 0;
    for line in
        include_str!("../evidence/qualification/window-activation/capture-words.txt").lines()
    {
        let a: Vec<_> = line.split_whitespace().collect();
        let style = if a[0] == "regular" {
            Style::Regular
        } else {
            Style::Clear
        };
        let scheme = if a[1] == "dark" {
            Scheme::Dark
        } else {
            Scheme::Light
        };
        let active = a[2] == "true";
        let raw = native_window_capture_bytes(style, scheme, active).unwrap();
        assert_eq!(
            raw.iter().map(|b| format!("{b:02x}")).collect::<String>(),
            a[3]
        );
        let b = native_window_captured_binding(style, scheme, active, None, 1.).unwrap();
        assert!(b.uniforms.complex);
        if !active {
            let n: Vec<f32> = a[4..].iter().map(|v| v.parse().unwrap()).collect();
            let p = inactive_window_profile(
                style,
                scheme,
                [240., 48.],
                Some(Matrix {
                    white: n[0],
                    black: n[1],
                    saturation: n[2],
                    premultiplied_fill: [n[3], n[4], n[5], n[6]],
                }),
            )
            .unwrap();
            let words = p
                .face_words
                .into_iter()
                .flatten()
                .flat_map(u16::to_le_bytes)
                .collect::<Vec<_>>();
            assert_eq!(words, raw[128..152]);
            assert_eq!(b.uniforms.blur_weights, [1., 0., 0., 0.]);
            assert_eq!(b.uniforms.shadow_opacity, 0.);
            assert_eq!(b.uniforms.outer_opacity, 0.);
            assert_eq!(b.uniforms.composite.holding_opacity, 0.);
        } else {
            assert_eq!(b.uniforms.blur_weights, [1., 0.5, 0., -0.5]);
        }
        count += 1;
    }
    assert_eq!(count, 8);
}
#[test]
fn interruptions_and_foreground() {
    let s = WindowActivation::new(true).request(false).unwrap();
    assert!(s.committed_active);
    let r = s.revision;
    let s = s.request(true).unwrap().commit(r).unwrap();
    assert!(s.committed_active);
    let s = s.request(false).unwrap();
    let s = s.commit(s.revision).unwrap();
    assert!(!s.committed_active);
    let s = s.request(true).unwrap();
    assert!(s.commit(s.revision).unwrap().committed_active);
    assert!(s.commit(s.revision + 1).is_err());
    assert_eq!(window_appearance_weight(true, false, 0.25).unwrap(), 0.25);
    assert_eq!(window_appearance_weight(false, true, 0.25).unwrap(), 0.75);
    assert!(window_appearance_weight(true, false, f64::NAN).is_err());
    let f = window_glass_foreground(Style::Regular, Scheme::Dark, false, Some(0.4), None).unwrap();
    let q = liquid_plexiglass_26::native_appearance::Vibrant {
        source_alpha: 0.6,
        sampled: [0.2, 0.3, 0.4, 1.],
        destination: [0.4, 0.3, 0.2, 1.],
        matrix: [[0.; 5]; 4],
        clamp_limit: 1.,
        preserve_hue: false,
    };
    assert!(window_glass_foreground_layer(&f, false, q)
        .unwrap()
        .is_none());
    assert!(window_glass_foreground_layer(&f, true, q)
        .unwrap()
        .unwrap()
        .iter()
        .all(|v| v.is_finite()));
}
fn source() -> MipSource {
    MipSource::new(
        [(8, 6), (4, 3), (2, 1), (1, 1)]
            .into_iter()
            .enumerate()
            .map(|(l, (w, h))| {
                (
                    w,
                    h,
                    (0..w * h)
                        .map(|i| {
                            let a = ((i * 13 + l * 7) % 19 + 1) as f64 / 20.;
                            [
                                a * ((i * 29 + l * 11) % 97) as f64 / 96.,
                                a * ((i * 31 + l * 13) % 89) as f64 / 88.,
                                a * ((i * 37 + l * 17) % 83) as f64 / 82.,
                                a,
                            ]
                        })
                        .collect(),
                )
            })
            .collect(),
    )
    .unwrap()
}
#[test]
fn window_parity_cases() {
    let source = source();
    let rect = [-16., -16., 320., 160.];
    let options = InactiveOptions::new(rect);
    for (style, glass) in [
        (Style::Regular, Glass::REGULAR),
        (Style::Clear, Glass::CLEAR),
    ] {
        for scheme in [Scheme::Dark, Scheme::Light] {
            let g = glass.appearance(scheme);
            for size in [
                [240., 48.],
                [100., 100.],
                [120., 30.],
                [320., 64.],
                [240., 65.],
            ] {
                let p = inactive_window_profile(style, scheme, size, None).unwrap();
                let e =
                    Effect::new("p", [0., 0., size[0], size[1]], g, PublicShape::Capsule).unwrap();
                let u = inactive_window_uniforms(&e, None, options).unwrap();
                let mut line = format!(
                    "WINDOW_CASE P {:.17} {:.17} {:.17} {:.17}",
                    p.blur_radius, u.blur_word, u.inner_amount, u.inner_height
                );
                for w in p.face_words.into_iter().flatten() {
                    line += &format!(" {w}");
                }
                println!("{line}");
            }
            let a = native_window_captured_binding(style, scheme, true, Some(rect), 1.).unwrap();
            let b = native_window_captured_binding(style, scheme, false, Some(rect), 1.).unwrap();
            let e = Effect::new("w", [0., 0., 240., 48.], g, PublicShape::Capsule).unwrap();
            for view in [
                Viewport {
                    width: 5,
                    height: 4,
                    origin: [1., 22.],
                    density: 1.,
                    magnification: 1.,
                    samples: 2,
                },
                Viewport {
                    width: 3,
                    height: 2,
                    origin: [80.125, 23.75],
                    density: 2.,
                    magnification: 4.,
                    samples: 3,
                },
                Viewport {
                    width: 1,
                    height: 1,
                    origin: [120.125 - 0.5e-6, 23.75 - 0.5e-6],
                    density: 1.,
                    magnification: 1e6,
                    samples: 1,
                },
            ] {
                for t in [0., 0.25, 0.5, 0.75, 1.] {
                    let frame = render_window_glass_frame(
                        &e,
                        &source,
                        &view,
                        WindowTransition {
                            options,
                            active: &a.uniforms,
                            inactive: Some(&b.uniforms),
                            active_bleed: Some(&a.bleed),
                            inactive_bleed: Some(&b.bleed),
                            active_shadow_offset: a.shadow_offset,
                            inactive_shadow_offset: b.shadow_offset,
                            inactive_weight: t,
                        },
                    )
                    .unwrap();
                    let mut line = "WINDOW_CASE F".to_owned();
                    for x in frame.into_iter().flatten() {
                        line += &format!(" {x:.17}");
                    }
                    println!("{line}");
                }
            }
            for (size, shape) in [
                ([100., 100.], PublicShape::Circle),
                ([120., 30.], PublicShape::Rectangle),
                ([240., 65.], PublicShape::Capsule),
            ] {
                let e = Effect::new("d", [0., 0., size[0], size[1]], g, shape).unwrap();
                let view = Viewport {
                    width: 5,
                    height: 4,
                    origin: [2.25, size[1] / 2. - 1.5],
                    density: 1.,
                    magnification: 1.,
                    samples: 2,
                };
                let frame =
                    render_inactive_window_frame(&e, &source, &view, options, None, None, [0.; 2])
                        .unwrap();
                let mut line = "WINDOW_CASE F".to_owned();
                for x in frame.into_iter().flatten() {
                    line += &format!(" {x:.17}");
                }
                println!("{line}");
            }
        }
    }
}
#[test]
fn zoom_and_budget() {
    let source = source();
    let q = InactiveOptions::new([-10., -10., 120., 120.]);
    let e = Effect::new("x", [0., 0., 100., 100.], Glass::CLEAR, PublicShape::Circle).unwrap();
    let mut previous = None;
    for magnification in [1., 2., 100., 1e6] {
        let v = Viewport {
            width: 1,
            height: 1,
            origin: [50.125 - 0.5 / magnification, 49.75 - 0.5 / magnification],
            density: 1.,
            magnification,
            samples: 1,
        };
        let f = render_inactive_window_frame(&e, &source, &v, q, None, None, [0.; 2]).unwrap();
        if let Some(c) = previous {
            assert_eq!(f, c);
        }
        previous = Some(f);
    }
    let u = inactive_window_uniforms(&e, None, q).unwrap();
    let v = Viewport {
        width: 4096,
        height: 4096,
        origin: [0.; 2],
        density: 1.,
        magnification: 1.,
        samples: 1,
    };
    assert!(render_window_glass_frame(
        &e,
        &source,
        &v,
        WindowTransition {
            options: q,
            active: &u,
            inactive: Some(&u),
            active_bleed: None,
            inactive_bleed: None,
            active_shadow_offset: [0.; 2],
            inactive_shadow_offset: [0.; 2],
            inactive_weight: 0.5
        }
    )
    .is_err());
}

#[test]
fn inactive_window_preserves_resolved_double_product() {
    let effect = Effect::new(
        "resolved",
        [0., 0., 240., 48.],
        Glass::REGULAR,
        PublicShape::Capsule,
    )
    .unwrap();
    let mut q = InactiveOptions::new([0., 0., 320., 160.]);
    q.transform_scale = 1. / 13.;
    q.selected_surface_scale = f64::from((1. / 101.) as f32);
    let got = inactive_window_uniforms(&effect, None, q).unwrap();
    let expected = 2.0f32 * ((q.transform_scale * q.selected_surface_scale) as f32 * 1.6f32);
    let former = 2.0f32 * ((q.transform_scale as f32 * q.selected_surface_scale as f32) * 1.6f32);
    assert_ne!(expected.to_bits(), former.to_bits());
    assert_eq!(got.blur_word, f64::from(expected));
    assert_eq!(got.blur_word, 0.0024371666368097067);
}
