use liquid_plexiglass_26::{native_tint::*, public::*};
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
        6 => {
            if i == 1 {
                c.tint(red).unwrap()
            } else {
                c
            }
        }
        8 => {
            if i == 1 {
                r.tint([1., 0., 0., 0.]).unwrap()
            } else {
                r
            }
        }
        _ => r,
    }
}
#[test]
fn native_mask_membership_and_matrix_words() {
    let mut layers = 0;
    for l in include_str!("../evidence/qualification/native-container-appearance/masks.tsv").lines()
    {
        let v: Vec<_> = l.split_whitespace().collect();
        let scheme = if v[0] == "dark" {
            Scheme::Dark
        } else {
            Scheme::Light
        };
        let m: usize = v[1].parse().unwrap();
        let u: usize = v[2].parse().unwrap();
        let spacing: f64 = v[3].parse().unwrap();
        let gap: f64 = v[4].parse().unwrap();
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
        let style = if v[5] == "regular" {
            Style::Regular
        } else {
            Style::Clear
        };
        let gs = c.backdrop_batches();
        let g = gs.iter().find(|g| g[0].glass().style == style).unwrap();
        let p = container_appearance_plan(g).unwrap();
        assert!(p.iter().any(|t| t
            .visible
            .iter()
            .map(|&b| if b { '1' } else { '0' })
            .collect::<String>()
            == v[6]));
        layers += 1;
    }
    assert_eq!(layers, 112);
    let mut words = 0;
    for l in include_str!("../evidence/qualification/native-container-appearance/alpha.tsv").lines()
    {
        let v: Vec<_> = l.split_whitespace().collect();
        let scheme = if v[0] == "dark" {
            Scheme::Dark
        } else {
            Scheme::Light
        };
        let m: usize = v[1].parse().unwrap();
        let a = [0., 0.125, 0.25, 0.5, 0.75, 1.][m % 6];
        let m = container_tint_matrix(
            scheme,
            if m < 6 {
                [1., 0., 0., a]
            } else {
                [0., 0., 1., a]
            },
        )
        .unwrap()
        .unwrap();
        let h = m
            .iter()
            .flat_map(|x| x.to_le_bytes())
            .map(|b| format!("{b:02x}"))
            .collect::<String>();
        assert_eq!(h, v[3]);
        words += 20;
    }
    assert_eq!(words, 920);
    assert!(container_tint_matrix(Scheme::Dark, [0., 1., 0., 1.])
        .unwrap()
        .is_none());
    let [a, b, c, d] = CONTAINER_TINT_CURVE;
    let cubic = |t: f64, x: f64, y: f64| {
        3. * (1. - t).powi(2) * t * x + 3. * (1. - t) * t * t * y + t * t * t
    };
    for i in 0..=1024 {
        let t = i as f64 / 1024.;
        assert!(
            (container_tint_weight(10. * cubic(t, a, c)).unwrap() - (1. - cubic(t, b, d))).abs()
                < 2e-13
        );
    }
}
