use liquid_plexiglass_26::{public::*, Interaction, Shape};
fn close(a: f64, b: f64) {
    assert!((a - b).abs() < 1e-6, "{a} != {b}");
}
fn glass(m: usize, i: usize, scheme: Scheme) -> Glass {
    let r = Glass::REGULAR.appearance(scheme);
    let c = Glass::CLEAR.appearance(scheme);
    let red = [1., 0., 0., 1.];
    let blue = [0., 0., 1., 1.];
    match m {
        0 => {
            if i == 1 {
                c
            } else {
                r
            }
        }
        1 => {
            if i == 1 {
                r.tint(red).unwrap()
            } else {
                r
            }
        }
        2 => r.tint(if i == 1 { red } else { blue }).unwrap(),
        3 => r.tint(red).unwrap(),
        4 => r.interactive(i == 1),
        5 => r.interactive(true),
        6 => {
            if i == 1 {
                c.tint(red).unwrap()
            } else {
                c
            }
        }
        7 => {
            if i == 1 {
                Glass::IDENTITY
            } else {
                r
            }
        }
        8 => {
            if i == 1 {
                r.tint([1., 0., 0., 0.]).unwrap()
            } else {
                r
            }
        }
        9 => {
            if i == 1 {
                r
            } else {
                c
            }
        }
        _ => r,
    }
}
#[test]
fn shared_container_native_replay() {
    let (mut batches, mut elements, mut gradients) = (0, 0, 0);
    for line in include_str!("../evidence/qualification/native-container-shared/cases.tsv").lines()
    {
        let mut it = line.split_whitespace();
        let scheme = if it.next().unwrap() == "dark" {
            Scheme::Dark
        } else {
            Scheme::Light
        };
        let mut n = || it.next().unwrap().parse::<f64>().unwrap();
        let m = n() as usize;
        let u = n() as usize;
        let spacing = n();
        let gap = n();
        let count = n() as usize;
        let style = if it.next().unwrap() == "regular" {
            Style::Regular
        } else {
            Style::Clear
        };
        let mut n = || it.next().unwrap().parse::<f64>().unwrap();
        let ne = n() as usize;
        let ng = n() as usize;
        let mut c = EffectContainer::new(spacing).unwrap();
        for i in 0..3 {
            let mut e = Effect::new(
                i.to_string(),
                [
                    [70., 110. + gap, 160. + 2. * gap][i],
                    70.,
                    40. + i as f64 * 10.,
                    40. - i as f64 * 8.,
                ],
                glass(m, i, scheme),
                PublicShape::Capsule,
            )
            .unwrap();
            if u != 0 {
                e = e
                    .with_union_namespace(
                        Some(if u == 1 {
                            "u".into()
                        } else {
                            (i % 2).to_string()
                        }),
                        "test",
                    )
                    .unwrap();
            }
            c.add(e).unwrap();
        }
        let gs = c.backdrop_batches();
        assert_eq!(gs.len(), count);
        let g = gs.iter().find(|g| g[0].glass().style == style).unwrap();
        assert_eq!(g.len(), ne);
        let mut lo = f64::INFINITY;
        let mut hi = 0f64;
        let mut tints = vec![];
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
            let glass = e.glass();
            if glass.has_tint && !tints.contains(&glass.rgba) {
                tints.push(glass.rgba);
            }
        }
        assert_eq!(tints.len(), ng);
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
        batches += 1;
        elements += ne;
        gradients += ng;
    }
    assert_eq!((batches, elements, gradients), (312, 528, 112));
}
