use liquid_plexiglass_26::{
    air_optics::MipSource, native_controls::*, native_filter::Binding, public::Scheme, Viewport,
};
const FIXTURES: &str = include_str!("../evidence/qualification/control-feedback-v3/appearance.tsv");
const SOURCE_RECT: [f64; 4] = [-12., -8., 128., 80.];
fn fb(notification: f32) -> ControlWrapperFeedback {
    ControlWrapperFeedback {
        notification,
        context_gamma: 2.4,
        fresh_mount: true,
        settled: true,
    }
}
fn fields(a: ControlWrapperAppearance) -> Vec<f64> {
    let m = a.scalars;
    let p = m.filter;
    let mut values = vec![
        p.blur_radius,
        p.inner_amount,
        p.inner_height,
        p.outer_amount,
        p.outer_height,
        p.bleed_amount,
        p.bleed_height,
        p.bleed_blur_radius,
        p.bleed_opacity,
        p.shadow_amount,
        p.shadow_height,
        p.shadow_radius,
        p.shadow_blur_radius,
        p.shadow_opacity,
        p.shadow_vibrancy_contribution,
        p.sdr_shadow_opacity,
        m.refraction_distance0,
        m.refraction_distance1,
        m.refraction_opacity,
        m.sdr_gradient_distances[0],
        m.sdr_gradient_distances[1],
        f64::from(u8::from(m.sdr_holding_tone_enabled)),
        m.sdr_holding_tone_white,
        m.shadow_distance_offset,
        m.face_opacity,
        m.bleed_distances[0],
        m.bleed_distances[1],
        f64::from(u8::from(m.clamp_preserve_hue)),
        m.max_headroom,
        f64::from(a.clamp),
    ];
    values.extend(m.blur_distances);
    values.extend(m.blur_opacities);
    values.push(f64::from(u8::from(a.branch == Scheme::Light)));
    for x in [a.face, a.shadow, a.bleed] {
        values.extend([x.white, x.black, x.saturation].map(f64::from));
    }
    values
}
fn binding_words(b: &Binding) -> Vec<f64> {
    let u = b.uniforms;
    let c = u.composite;
    let mut v = u.displacement_matrix.to_vec();
    v.extend(u.face_rows.into_iter().flatten());
    v.extend(u.shadow_rows.into_iter().flatten());
    v.extend(u.blur_weights);
    v.extend(u.blur_distances);
    v.extend([
        u.inner_amount,
        u.inner_height,
        u.outer_amount,
        u.outer_height,
        u.blur_word,
        u.shadow_amount,
        u.shadow_height,
        u.shadow_distance_offset,
        u.shadow_coverage_scale,
        u.shadow_blur_word,
        u.face_opacity,
        u.shadow_opacity,
        u.shadow_face_opacity,
        u.shadow_base_alpha,
        u.outer_opacity,
        u.outer_start,
        u.outer_end,
        f64::from(u8::from(u.complex)),
        c.holding_opacity,
        c.holding_start,
        c.holding_end,
        c.holding_white,
        c.clamp_limit,
        f64::from(u8::from(c.preserve_hue)),
        c.edr,
    ]);
    v.extend(b.shadow_offset);
    v.extend(b.bleed.rows.into_iter().flatten());
    v.extend(b.bleed.darken);
    v.extend([
        b.bleed.amount,
        b.bleed.height,
        b.bleed.blur_word,
        b.bleed.start,
        b.bleed.end,
        b.bleed.opacity,
    ]);
    v
}
fn source() -> MipSource {
    MipSource::new(vec![
        (
            2,
            2,
            vec![
                [0.12, 0.2, 0.3, 1.],
                [0.6, 0.42, 0.3, 1.],
                [0.08, 0.1, 0.25, 1.],
                [0.55, 0.62, 0.5, 1.],
            ],
        ),
        (1, 1, vec![[0.3375, 0.335, 0.3375, 1.]]),
    ])
    .unwrap()
}
#[test]
fn native_graph_and_portable_binding() {
    let mut n = 0;
    let mut frames = 0;
    let src = source();
    let view = Viewport {
        width: 4,
        height: 3,
        origin: [10., 4.],
        density: 1.,
        magnification: 1.,
        samples: 2,
    };
    let keys: Vec<_> = FIXTURES.lines().next().unwrap().split('\t').collect();
    assert_eq!(keys.len(), 64);
    for (i, line) in FIXTURES.lines().skip(1).enumerate() {
        let a: Vec<_> = line.split('\t').collect();
        let f = |j: usize| a[j].parse::<f64>().unwrap();
        let scheme = if a[4] == "1" {
            Scheme::Dark
        } else {
            Scheme::Light
        };
        let active = a[5] == "1";
        let rtl = a[6] == "1";
        let size = [f(7), f(8)];
        let feedback = fb(f(9) as f32);
        let (b, r) = control_wrapper_feedback_optics(
            scheme,
            ControlWrapperFeedbackContext {
                size,
                source_rect: SOURCE_RECT,
                source_dimensions: [2, 2],
                edr: 1.,
                selected_surface_scale: 0.25,
                active,
                feedback,
            },
        )
        .unwrap();
        assert_eq!(r.notification.to_bits(), (f(9) as f32).to_bits());
        assert_eq!(r.target.to_bits(), (f(10) as f32).to_bits());
        assert_eq!(r.active, active);
        assert_eq!(
            r.branch,
            if a[11] == "1" {
                Scheme::Light
            } else {
                Scheme::Dark
            }
        );
        let alpha = f(12) as f32;
        let c = if a[11] == "1" { alpha } else { 0. };
        assert_eq!(r.face.premultiplied_fill, [c, c, c, alpha]);
        assert_eq!(r.raw_shadow_alpha.to_bits(), (f(13) as f32).to_bits());
        assert_eq!(
            r.shadow.premultiplied_fill,
            [
                0.,
                0.,
                0.,
                r.raw_shadow_alpha + r.scalars.filter.sdr_shadow_opacity as f32
            ]
        );
        let vals = fields(r);
        assert_eq!(vals.len(), 50);
        for (j, x) in vals.into_iter().enumerate() {
            assert_eq!(x, f(j + 14), "{} {} {}", a[1], a[2], keys[j + 14]);
            n += 1;
        }
        assert!(b.bytes.is_empty());
        assert_eq!(
            b.uniforms.displacement_matrix,
            [1. / 128., 0., 0., -1. / 80.]
        );
        assert_eq!(
            b.uniforms.composite.holding_opacity,
            f64::from(u8::from(active))
        );
        assert_eq!(b.bleed.opacity, 0.);
        assert_eq!(
            b.uniforms.outer_opacity,
            if active { 0.300048828125 } else { 0. }
        );
        let words = binding_words(&b);
        println!(
            "WRAPPER_WORDS {i} {}",
            words
                .iter()
                .map(|v| format!("{:08x}", (*v as f32).to_bits()))
                .collect::<Vec<_>>()
                .join(" ")
        );
        if a[2] == "2" || a[2] == "5" {
            let kind = if a[3] == "glass-toggle" {
                Kind::GlassToggle
            } else {
                Kind::GlassSegmented
            };
            let mut s = State::new(kind);
            s.scheme = scheme;
            s.rtl = rtl;
            s.count = 3;
            s.selected = 1;
            s.value = 1.;
            s.from = 1.;
            s.target = 1.;
            let l = layout_with_window_activity(
                &s,
                0.,
                LayoutOptions::new([0., 0., size[0], size[1]]),
                None,
                active,
            )
            .unwrap()
            .with_wrapper_feedback(feedback)
            .unwrap();
            let rgba = render_frame(&l, &src, SOURCE_RECT, &view, None).unwrap();
            assert_eq!(rgba.len(), 12);
            println!(
                "WRAPPER_FRAME {i} {}",
                rgba.into_iter()
                    .flatten()
                    .map(|v| format!("{v:.17}"))
                    .collect::<Vec<_>>()
                    .join(" ")
            );
            frames += 1;
        }
    }
    assert_eq!(n, 5200);
    assert_eq!(frames, 24);
}
#[test]
fn guards() {
    let f = fb(0.5);
    for (size, v) in [
        ([54., 30.], f),
        ([201., 24.], f),
        ([10., 24.], f),
        (
            [54., 24.],
            ControlWrapperFeedback {
                settled: false,
                ..f
            },
        ),
        (
            [54., 24.],
            ControlWrapperFeedback {
                fresh_mount: false,
                ..f
            },
        ),
        (
            [54., 24.],
            ControlWrapperFeedback {
                notification: 0.1,
                ..f
            },
        ),
        (
            [54., 24.],
            ControlWrapperFeedback {
                context_gamma: 0.,
                ..f
            },
        ),
    ] {
        assert!(control_wrapper_appearance(Scheme::Light, true, size, v).is_err());
    }
    let l = layout(
        &State::new(Kind::Toggle),
        0.,
        LayoutOptions::new([0., 0., 54., 24.]),
    )
    .unwrap();
    assert!(l.with_wrapper_feedback(f).is_err());
}
