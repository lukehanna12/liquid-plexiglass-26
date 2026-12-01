use liquid_plexiglass_26::{public::*, Interaction, Shape};
fn close(a: f64, b: f64) {
    assert!((a - b).abs() < 1e-6, "{a} != {b}");
}
#[test]
fn native_container_graph_and_filter_replay() {
    let mut count = 0;
    for l in include_str!("../evidence/qualification/native-container/cases.tsv").lines() {
        let mut it = l.split_whitespace();
        let kind = it.next().unwrap();
        let scheme = if it.next().unwrap() == "dark" {
            Scheme::Dark
        } else {
            Scheme::Light
        };
        let m: usize = it.next().unwrap().parse().unwrap();
        let mut n = || it.next().unwrap().parse::<f64>().unwrap();
        let spacing = n();
        let p = n();
        let q = n();
        let nb = n() as usize;
        let style = if it.next().unwrap() == "regular" {
            Style::Regular
        } else {
            Style::Clear
        };
        let mut n = || it.next().unwrap().parse::<f64>().unwrap();
        let ne = n() as usize;
        let mut c = EffectContainer::new(spacing).unwrap();
        let mut add =
            |id: &str, rect: [f64; 4], s: Style, shape: PublicShape, key: Option<&str>| {
                let g = if s == Style::Regular {
                    Glass::REGULAR
                } else {
                    Glass::CLEAR
                };
                let mut e = Effect::new(id, rect, g.appearance(scheme), shape).unwrap();
                if let Some(k) = key {
                    e = e.with_union_namespace(Some(k.into()), "test").unwrap();
                }
                c.add(e).unwrap();
            };
        if kind == "size" {
            add(
                "a",
                [0., 0., 220., p],
                if m % 2 == 0 {
                    Style::Regular
                } else {
                    Style::Clear
                },
                PublicShape::Capsule,
                None,
            );
        } else if kind == "pair" {
            add(
                "a",
                [70., 70., p, p],
                Style::Regular,
                PublicShape::Capsule,
                None,
            );
            add(
                "b",
                [74. + p, 70., q, q],
                Style::Regular,
                PublicShape::Capsule,
                None,
            );
        } else {
            let v = kind == "variant";
            let u = if v {
                [1, 2, 3, 9, 10].contains(&m)
            } else {
                m == 1
            };
            let a = if v && [1, 2].contains(&m) {
                PublicShape::Rounded([7.; 4])
            } else if v && m == 3 {
                PublicShape::Circle
            } else {
                PublicShape::Capsule
            };
            let b = if v && [1, 2].contains(&m) {
                PublicShape::Rounded([if m == 2 { 13. } else { 7. }; 4])
            } else {
                PublicShape::Capsule
            };
            add(
                "a",
                [70., 70., 40., 40.],
                Style::Regular,
                a,
                if u || v && m == 8 {
                    Some("u")
                } else if v && m == 7 {
                    Some("a")
                } else {
                    None
                },
            );
            add(
                "b",
                [
                    110. + p,
                    70. + q,
                    if v { 60. } else { 40. },
                    if v { 24. } else { 40. },
                ],
                if if v { [4, 9].contains(&m) } else { m == 2 } {
                    Style::Clear
                } else {
                    Style::Regular
                },
                b,
                if u {
                    Some("u")
                } else if v && m == 7 {
                    Some("b")
                } else {
                    None
                },
            );
        }
        let batches = c.batches();
        assert_eq!(batches.len(), nb);
        let g = batches
            .iter()
            .find(|g| g[0].glass().style == style)
            .unwrap();
        assert_eq!(g.len(), ne);
        let mut lo = f64::INFINITY;
        let mut hi = 0f64;
        for e in g {
            let s = e.resolve(Interaction::default()).unwrap();
            let radius = match s.shape {
                Shape::Rounded { radius } | Shape::Mode4 { radius } => radius,
                _ => panic!("unexpected shape"),
            };
            for a in [
                s.center[0] - s.size[0] / 2.,
                s.center[1] - s.size[1] / 2.,
                s.size[0],
                s.size[1],
                radius,
            ] {
                close(a, n());
            }
            let d = s.size[0].min(s.size[1]);
            lo = lo.min(d);
            hi = hi.max(d);
        }
        close(lo, n());
        close(hi, n());
        let f = native_container_filter_scalars(style, scheme, lo, hi).unwrap();
        for a in [
            f.blur_radius,
            f.inner_amount,
            f.inner_height,
            f.outer_amount,
            f.outer_height,
            f.bleed_amount,
            f.bleed_height,
            f.bleed_blur_radius,
            f.bleed_opacity,
            f.shadow_amount,
            f.shadow_height,
            f.shadow_radius,
            f.shadow_blur_radius,
            f.shadow_opacity,
            f.shadow_vibrancy_contribution,
            f.sdr_shadow_opacity,
            f.blur_distance0,
            f.blur_distance4,
        ] {
            close(a, n());
        }
        assert!(it.next().is_none());
        count += 1;
    }
    assert_eq!(count, 1657);
    assert_eq!(EffectContainer::default().spacing(), 8.);
}
