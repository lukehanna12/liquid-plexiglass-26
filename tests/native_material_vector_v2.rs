use liquid_plexiglass_26::optics::bindings::{
    resolved_material_focus_decode, resolved_material_hdr_decode, resolved_material_hdr_encode,
    ResolvedMaterialHDRColor, ResolvedMaterialStyleKey, ResolvedMaterialVector,
};
fn d(s: &str) -> f64 {
    f64::from_bits(u64::from_str_radix(s, 16).unwrap())
}
fn w(x: f64) -> String {
    format!("{:016x}", x.to_bits())
}
fn list(s: &str) -> Vec<&str> {
    if s == "-" {
        vec![]
    } else {
        s.split(',').collect()
    }
}
fn key(s: &str) -> ResolvedMaterialStyleKey {
    std::array::from_fn(|i| u8::from_str_radix(&s[2 * i..2 * i + 2], 16).unwrap())
}
fn key_word(k: ResolvedMaterialStyleKey) -> String {
    k.map(|x| format!("{x:02x}")).join("")
}
fn color(s: &str) -> [f32; 5] {
    std::array::from_fn(|i| d(&s[i * 16..(i + 1) * 16]) as f32)
}
fn vector(s: &str) -> ResolvedMaterialVector {
    let a: Vec<_> = s.split('|').collect();
    ResolvedMaterialVector {
        scalar: d(a[0]) as f32,
        pair: a[1]
            .split(',')
            .map(d)
            .collect::<Vec<_>>()
            .try_into()
            .unwrap(),
        styles: list(a[2])
            .into_iter()
            .map(|e| {
                let (k, v) = e.split_once(':').unwrap();
                (key(k), d(v))
            })
            .collect(),
        tints: list(a[3])
            .into_iter()
            .map(|e| {
                let (k, v) = e.split_once(':').unwrap();
                (k.parse().unwrap(), color(v))
            })
            .collect(),
    }
}
fn joined(x: Vec<String>) -> String {
    if x.is_empty() {
        "-".into()
    } else {
        x.join(",")
    }
}
fn words(mut v: ResolvedMaterialVector) -> String {
    v.styles.sort_by_key(|x| x.0);
    v.tints.sort_by_key(|x| x.0);
    [
        w(f64::from(v.scalar)),
        v.pair.map(w).join(","),
        joined(
            v.styles
                .into_iter()
                .map(|(k, v)| format!("{}:{}", key_word(k), w(v)))
                .collect(),
        ),
        joined(
            v.tints
                .into_iter()
                .map(|(k, v)| format!("{}:{}", k, v.map(|x| w(f64::from(x))).join("")))
                .collect(),
        ),
    ]
    .join("|")
}
#[test]
fn mounted_mixed_vector_words() {
    let mut counts = [0; 5];
    for row in
        include_str!("../evidence/qualification/native-material-vector-v2/replay.tsv").lines()
    {
        let a: Vec<_> = row.split_whitespace().collect();
        match a[0] {
            "A" => {
                counts[0] += 1;
                assert_eq!(
                    words(vector(a[2]).combine(&vector(a[3]), a[1] == "1").unwrap()),
                    a[4]
                );
            }
            "S" => {
                counts[1] += 1;
                assert_eq!(words(vector(a[2]).scale(d(a[1])).unwrap()), a[3]);
            }
            "N" => {
                counts[2] += 1;
                let v = vector(a[1]);
                let n = v
                    .norm(
                        &list(a[2]).into_iter().map(key).collect::<Vec<_>>(),
                        &list(a[3])
                            .into_iter()
                            .map(|x| x.parse().unwrap())
                            .collect::<Vec<_>>(),
                    )
                    .unwrap();
                assert_eq!(w(n.partial), a[4]);
                assert_eq!(w(n.total), a[5]);
            }
            "G" => {
                counts[3] += 1;
                let rgb = a[1]
                    .split(',')
                    .map(|x| d(x) as f32)
                    .collect::<Vec<_>>()
                    .try_into()
                    .unwrap();
                let z = resolved_material_hdr_encode(rgb, (a[2] != "-").then(|| d(a[2]) as f32))
                    .unwrap();
                let target = a[3].split(',').map(d).collect::<Vec<_>>();
                for (i, x) in z.into_iter().map(f64::from).enumerate() {
                    if i < 3 {
                        assert!((x - target[i]).abs() / target[i].abs().max(1.) <= 2e-7)
                    } else {
                        assert_eq!(w(x), w(target[i]));
                    }
                }
            }
            "D" => {
                counts[4] += 1;
                let v = a[1]
                    .split(',')
                    .map(|x| d(x) as f32)
                    .collect::<Vec<_>>()
                    .try_into()
                    .unwrap();
                let z = resolved_material_hdr_decode(v).unwrap();
                assert_eq!(z.linear_rgba.map(|x| w(f64::from(x))).join(","), a[2]);
                assert_eq!(z.headroom.map_or("-".into(), |x| w(f64::from(x))), a[3]);
            }
            _ => panic!("unexpected row"),
        }
    }
    assert_eq!(counts, [401, 369, 200, 231, 211]);
}
#[test]
fn explicit_composition_and_order_guards() {
    let mut key = [0; 31];
    key[0] = 1;
    let a = ResolvedMaterialVector::from_resolved(
        2.,
        [0.25, -0.5],
        vec![(key, 1.)],
        &[(
            1,
            ResolvedMaterialHDRColor {
                linear_rgba: [0.25, 0.5, 0.75, 0.5],
                headroom: Some(3.),
            },
        )],
    )
    .unwrap();
    assert_eq!(
        resolved_material_focus_decode(a.pair).unwrap(),
        [0.25, -0.5]
    );
    let z = a.combine(&a, true).unwrap();
    assert!(z.styles.is_empty());
    assert_eq!(z.tints, vec![(1, [0., 0., 0., 0., 3.])]);
    assert_eq!(z.norm(&[], &[1]).unwrap().total, 0.);
    assert_eq!(z.decoded_tints().unwrap()[0].1.headroom, Some(3.));
    assert!(a.norm(&[], &[1]).is_err());
    assert!(a.norm(&[key], &[2]).is_err());
    assert!(a.scale(0.).is_err());
    let mut bad = a.clone();
    bad.tints.push(bad.tints[0]);
    assert!(bad.combine(&a, false).is_err());
    let mut tiny = a.clone();
    tiny.styles = vec![(key, f64::from_bits(1))];
    assert!(tiny.scale(0.1).is_err());
}

#[test]
fn prospective_color_cancellation() {
    use liquid_plexiglass_26::optics::bindings::{
        resolved_material_color, ResolvedMaterialColorSpace,
    };
    fn fv(x: &str) -> f32 {
        f32::from_bits(u32::from_str_radix(x, 16).unwrap())
    }
    fn fw(x: f32) -> String {
        format!("{:08x}", x.to_bits())
    }
    fn v<const N: usize>(s: &str) -> [f32; N] {
        s.split(',').map(fv).collect::<Vec<_>>().try_into().unwrap()
    }
    fn ws(x: &[f32]) -> String {
        x.iter().copied().map(fw).collect::<Vec<_>>().join(",")
    }
    fn inside(x: &[f32], s: &str, line: &str) {
        let r = s.split(',').map(fv).collect::<Vec<_>>();
        assert!(
            x.iter()
                .enumerate()
                .all(|(i, &x)| x.is_finite() && x >= r[2 * i] && x <= r[2 * i + 1]),
            "{line}"
        );
    }
    let native = std::env::var("LP_MATERIAL_VECTOR_NATIVE").as_deref() == Ok("1");
    let mut count = 0;
    for line in
        include_str!("../evidence/qualification/native-material-vector-v2/color-replay.tsv").lines()
    {
        let r: Vec<_> = line.split_whitespace().collect();
        count += 1;
        let sp = match r[0] {
            "0" => ResolvedMaterialColorSpace::Srgb,
            "2" => ResolvedMaterialColorSpace::P3,
            _ => panic!(),
        };
        let h = fv(r[3]);
        let c = resolved_material_color(sp, v(r[1]), &v::<2>(r[2]), Some(h)).unwrap();
        let vec = ResolvedMaterialVector::from_resolved(0., [0., 0.], vec![], &[(1, c)]).unwrap();
        let a = vec.tints[0].1;
        let b = resolved_material_hdr_encode(v(r[4]), Some(h)).unwrap();
        inside(&c.linear_rgba[..3], r[6], line);
        inside(&a[..3], r[8], line);
        inside(&b[..3], r[7], line);
        let z = v::<5>(r[5]);
        assert_eq!(ws(&a[3..]), ws(&z[3..]));
        if native {
            assert_eq!(ws(&c.linear_rgba), r[4]);
            assert_eq!(ws(&a), r[5]);
            assert_eq!(ws(&b), r[5]);
        }
    }
    assert_eq!(count, 1080);
}
#[test]
fn explicit_multiple_keys_and_distinct_metadata() {
    let mut k = [0; 31];
    k[0] = 1;
    let mut j = k;
    j[0] = 3;
    let make = |h| ResolvedMaterialHDRColor {
        linear_rgba: [0.25, 0.5, 0.75, 0.5],
        headroom: Some(h),
    };
    let a = ResolvedMaterialVector::from_resolved(
        1.,
        [0., 0.],
        vec![(j, 1.), (k, 1.)],
        &[(2, make(5.)), (1, make(1.))],
    )
    .unwrap();
    let b = ResolvedMaterialVector::from_resolved(1., [0., 0.], vec![(k, 1.)], &[(1, make(4.))])
        .unwrap();
    let z = a.combine(&b, true).unwrap();
    assert_eq!(z.styles, vec![(j, 1.)]);
    assert_eq!(z.tints[0], (1, [0., 0., 0., 0., 4.]));
    assert_eq!(a.tints.iter().map(|e| e.0).collect::<Vec<_>>(), vec![1, 2]);
    assert!(a.norm(&[k, k], &[1, 2]).is_err());
    assert!(a.norm(&[k, j], &[2, 2]).is_err());
    let q = ResolvedMaterialVector {
        scalar: 1.,
        pair: [0., 0.],
        styles: vec![],
        tints: vec![
            (1, [1e8, 0., 0., 0., 1.]),
            (2, [1., 0., 0., 0., 1.]),
            (3, [1., 0., 0., 0., 1.]),
        ],
    };
    assert_ne!(
        q.norm(&[], &[1, 2, 3]).unwrap().total,
        q.norm(&[], &[2, 3, 1]).unwrap().total
    );
}

#[test]
fn four_tint_native_strengthening() {
    use liquid_plexiglass_26::optics::bindings::{
        resolved_material_hdr_norm, ResolvedMaterialSpringNormOrders, ResolvedMaterialSpringOrder,
        ResolvedMaterialSpringState, ResolvedSpringParameters,
    };
    let order = |s: &str, t: &str| ResolvedMaterialSpringOrder {
        styles: list(s).into_iter().map(key).collect(),
        tints: list(t).into_iter().map(|k| k.parse().unwrap()).collect(),
    };
    let mut counts = [0; 5];
    let mut normal_finish = 0;
    for row in
        include_str!("../evidence/qualification/native-mixed-strengthening-v1/replay.tsv").lines()
    {
        let a: Vec<_> = row.split_whitespace().collect();
        match a[0] {
            "A" => {
                counts[0] += 1;
                assert_eq!(
                    words(vector(a[2]).combine(&vector(a[3]), a[1] == "1").unwrap()),
                    a[4]
                );
            }
            "S" => {
                counts[1] += 1;
                assert_eq!(words(vector(a[2]).scale(d(a[1])).unwrap()), a[3]);
            }
            "N" => {
                counts[2] += 1;
                let v = vector(a[1]);
                let o = order(a[2], a[3]);
                let n = v.norm(&o.styles, &o.tints).unwrap();
                let colors: Vec<_> = o
                    .tints
                    .iter()
                    .map(|k| v.tints.iter().find(|e| e.0 == *k).unwrap().1)
                    .collect();
                assert_eq!(w(resolved_material_hdr_norm(&colors).unwrap()), a[6]);
                assert_eq!(w(n.partial), a[4]);
                assert_eq!(w(n.total), a[5]);
            }
            "G" => {
                counts[3] += 1;
                assert_eq!(d(a[2]), 0.0036);
                let done = d(a[1]) <= d(a[2]) && (d(a[3]) <= 0. || d(a[4]) <= d(a[3]));
                assert_eq!(done, a[5] == "1");
                normal_finish += usize::from(done);
            }
            "P" => {
                counts[4] += 1;
                let mut s = ResolvedMaterialSpringState::zero();
                s.position = vector(a[2]);
                s.velocity = vector(a[3]);
                s.acceleration = vector(a[4]);
                let o = ResolvedMaterialSpringNormOrders {
                    velocity: order(a[5], a[6]),
                    acceleration: order(a[7], a[8]),
                    tolerance: order("-", "-"),
                    residual: order("-", "-"),
                };
                let p = ResolvedSpringParameters {
                    response: d(a[9]),
                    damping_fraction: d(a[10]),
                    blend_duration: d(a[11]),
                };
                let q = s.advance(p, &vector(a[1]), 0., &o).unwrap();
                assert!(!q.finished);
                assert_eq!(words(q.position), words(s.position));
                assert_eq!(words(q.velocity), words(s.velocity));
                assert_eq!(words(q.acceleration), words(s.acceleration));
            }
            _ => panic!("unexpected fixture"),
        }
    }
    assert_eq!(counts, [142, 125, 102, 50, 17]);
    assert_eq!(normal_finish, 1);
}
