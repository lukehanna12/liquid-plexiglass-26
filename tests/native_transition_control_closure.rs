use liquid_plexiglass_26::{
    native_controls as c,
    public::{
        native_container_filter_scalars, native_materialization_phases, transition_effect,
        transition_presence, ContainerFilterScalars, Effect, Glass, PublicShape, Scheme, Style,
        Transition,
    },
};
fn near(a: f64, b: f64, t: f64) {
    assert!((a - b).abs() <= t, "{a} != {b} tolerance {t}");
}
fn cmp(a: &[f64], b: &[f64], t: f64) {
    assert_eq!(a.len(), b.len());
    for (&x, &y) in a.iter().zip(b) {
        near(x, y, t);
    }
}
fn scheme(s: &str) -> Scheme {
    if s == "dark" {
        Scheme::Dark
    } else {
        Scheme::Light
    }
}
fn scalars(q: ContainerFilterScalars) -> [f64; 18] {
    [
        q.blur_radius,
        q.inner_amount,
        q.inner_height,
        q.outer_amount,
        q.outer_height,
        q.bleed_amount,
        q.bleed_height,
        q.bleed_blur_radius,
        q.bleed_opacity,
        q.shadow_amount,
        q.shadow_height,
        q.shadow_radius,
        q.shadow_blur_radius,
        q.shadow_opacity,
        q.shadow_vibrancy_contribution,
        q.sdr_shadow_opacity,
        q.blur_distance0,
        q.blur_distance4,
    ]
}
fn hex(a: &[f32]) -> String {
    a.iter()
        .flat_map(|x| x.to_le_bytes())
        .map(|v| format!("{v:02x}"))
        .collect()
}
#[test]
fn native_materialization_and_animated_batch_replay() {
    let mut count = 0;
    for l in include_str!(
        "../evidence/qualification/native-transition-control-closure/materialization.tsv"
    )
    .lines()
    {
        let r: Vec<_> = l.split('\t').collect();
        let v: Vec<f64> = r[3..].iter().map(|x| x.parse().unwrap()).collect();
        let (w, h, rad, p) = (v[0], v[1], v[2], v[3]);
        let g = (1. - (180. - v[4]) / (8f64.min(0.1 * w))).clamp(0., 1.);
        let glass = if r[0] == "regular" {
            Glass::REGULAR
        } else {
            Glass::CLEAR
        };
        let e = Effect::new(
            "moving",
            [180., 85., w, h],
            glass.appearance(scheme(r[1])),
            PublicShape::Rounded([rad; 4]),
        )
        .unwrap();
        let q = native_materialization_phases(&e, p, g).unwrap();
        cmp(&q.effect.rect(), &v[4..8], 3e-6);
        let mut a = scalars(q.scalars).to_vec();
        a.extend([
            q.opacity,
            q.outer_opacity,
            q.outer_start,
            q.outer_end,
            q.bleed_start,
            q.holding_white,
        ]);
        a.extend(q.blur_opacities);
        a.extend([-p, -p, -0.5 * p]);
        cmp(&a, &v[9..41], 3e-6);
        let mut fg = vec![q.content_blur_radius];
        fg.extend(q.foreground);
        cmp(&fg, &v[41..], 3e-6);
        if r[2] == "identity" {
            assert_eq!(
                transition_presence(&e, 0.1, Transition::Identity, true)
                    .unwrap()
                    .1,
                1.
            );
        }
        count += 1;
    }
    assert_eq!(count, 496);
    let mut count = 0;
    for l in include_str!("../evidence/qualification/native-transition-control-closure/stable.tsv")
        .lines()
    {
        let r: Vec<_> = l.split('\t').collect();
        let v: Vec<f64> = r[2..].iter().map(|x| x.parse().unwrap()).collect();
        let glass = Glass::REGULAR.appearance(scheme(r[0]));
        let a = Effect::new(
            "moving",
            [32., 35., 48., 32.],
            glass,
            PublicShape::Rounded([8.; 4]),
        )
        .unwrap();
        let b = Effect::new(
            "moving",
            [180., 85., 100., 64.],
            glass,
            PublicShape::Rounded([18.; 4]),
        )
        .unwrap();
        let q = transition_effect(&a, &b, v[0].clamp(0., 1.), Transition::Matched).unwrap();
        cmp(&q.0.rect(), &v[1..5], 0.76);
        cmp(
            &scalars(
                native_container_filter_scalars(Style::Regular, scheme(r[0]), v[7], v[8]).unwrap(),
            ),
            &v[9..],
            3e-6,
        );
        count += 1;
    }
    assert_eq!(count, 256);
}
#[test]
fn native_control_sizes_and_matrices_replay() {
    let mut count = 0;
    for l in
        include_str!("../evidence/qualification/native-transition-control-closure/controls.tsv")
            .lines()
    {
        let r: Vec<_> = l.split('\t').collect();
        let num = |i: usize| r[i].parse::<f64>().unwrap();
        let seg = r[0] == "segment";
        let mut s = c::State::new(if seg {
            c::Kind::GlassSegmented
        } else {
            c::Kind::Button
        });
        s.scheme = scheme(r[1]);
        s.enabled = r[2] == "0";
        s.selected = num(3) as usize;
        s.style = match r[0] {
            "clear" => c::Style::Clear,
            "prominent" => c::Style::Prominent,
            _ => c::Style::Regular,
        };
        let (w, h) = (num(4), num(5));
        let l = c::layout(&s, 0., c::LayoutOptions::new([0., 0., w, h])).unwrap();
        if seg {
            near(l.backdrop.unwrap().radius, num(6), 1e-12);
            let a = l.solid.iter().find(|x| x.id == "selected-0").unwrap();
            near(a.rect[2], num(7), 1e-12);
            near(a.radius, num(8), 1e-12);
            near(a.opacity, num(9), 1e-12);
            for (i, role) in ["base", "base-2", "selected-1"].iter().enumerate() {
                assert_eq!(
                    hex(&c::glass_segment_layer_matrix(s.scheme, role)
                        .unwrap()
                        .unwrap()
                        .0),
                    r[10 + i]
                );
            }
        } else {
            let a = l.glass.unwrap();
            near(a.radius, num(6), 1e-12);
            assert_eq!(
                a.profile,
                if !s.enabled && s.style == c::Style::Prominent {
                    c::Style::Regular
                } else {
                    s.style
                }
            );
            if !s.enabled {
                assert_eq!(hex(&c::button_text_matrix(&s).unwrap().0), r[8]);
            }
            let u =
                c::button_size_optics(a.profile, s.scheme, false, [w, h], [0., 0., 340., 180.], 1.)
                    .unwrap()
                    .0
                    .uniforms;
            cmp(
                &[
                    u.inner_amount,
                    u.inner_height,
                    u.outer_amount,
                    u.outer_height,
                    u.shadow_amount,
                    u.shadow_height,
                ],
                &[num(10), num(11), num(12), num(13), num(18), num(19)],
                3e-6,
            );
        }
        count += 1;
    }
    assert_eq!(count, 120);
}
