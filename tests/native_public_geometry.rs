use liquid_plexiglass_26::vector::{
    native_public_outline, native_public_path, native_public_path_elements, Path,
    PublicPathElement, PublicPathShape,
};
fn decode(s: &str) -> f64 {
    f64::from_bits(u64::from_str_radix(s, 16).unwrap())
}
fn numbers(s: &str) -> Vec<f64> {
    s.split(',').map(decode).collect()
}
fn shape(s: &str) -> PublicPathShape {
    use PublicPathShape::*;
    match s {
        "rectangle" => Rectangle,
        "circle" => Circle,
        "capsule" => Capsule,
        "capsule-circular" => CircularCapsule,
        "continuous" => Continuous,
        "circular" => Circular,
        "uneven-continuous" => UnevenContinuous,
        "uneven-circular" => UnevenCircular,
        _ => panic!("unknown shape"),
    }
}
#[test]
fn model_replay() {
    let mut count = 0;
    for line in
        include_str!("../evidence/qualification/native-public-geometry-refinement/shape-replay.tsv")
            .lines()
    {
        let a: Vec<_> = line.split('\t').collect();
        let rect: [f64; 4] = numbers(a[3]).try_into().unwrap();
        let radii = numbers(a[4]).try_into().unwrap();
        let transform: [f64; 6] = numbers(a[5]).try_into().unwrap();
        let result = native_public_path(shape(a[2]), rect, radii, transform).unwrap();
        let expected: Vec<_> = a[6].split(';').collect();
        assert_eq!(result.len(), expected.len(), "{} {}", a[0], a[1]);
        let scale = rect
            .iter()
            .chain(&transform[4..])
            .fold(f64::MIN_POSITIVE, |a, b| a.max(b.abs()));
        for (got, s) in result.iter().zip(expected) {
            let (k, words) = s.split_once(':').unwrap();
            assert_eq!(got.kind, k.parse::<u8>().unwrap());
            let expected = if words.is_empty() {
                vec![]
            } else {
                numbers(words)
            };
            let actual: Vec<_> = got.points.iter().flatten().copied().collect();
            assert_eq!(actual.len(), expected.len());
            for (x, y) in actual.iter().zip(expected) {
                assert!((x - y).abs() <= scale * 4e-15, "{} {} {x} {y}", a[0], a[1]);
            }
        }
        count += 1;
    }
    assert_eq!(count, 14130);
}
#[test]
fn outline_signed_geometry() {
    for kind in [
        "rectangle",
        "circle",
        "capsule",
        "capsule-circular",
        "continuous",
        "circular",
        "uneven-continuous",
        "uneven-circular",
    ] {
        for s in [2f64.powi(-30), 1., 2f64.powi(30)] {
            for t in [[1., 0., 0., 1., 0., 0.], [-1., 0., 0., 1., 0., 0.]] {
                let c = native_public_outline(
                    shape(kind),
                    [-20. * s, -10. * s, 40. * s, 20. * s],
                    [4., 6., 8., 2.].map(|x| x * s),
                    t,
                )
                .unwrap();
                let path = Path::new(c, s * 1e-4).unwrap();
                assert!(path.field([0., 0.]).unwrap().distance < 0.);
                assert!(path.field([0., 30. * s]).unwrap().distance > 0.);
            }
        }
    }
    assert!(native_public_outline(
        shape("rectangle"),
        [0., 0., 0., 1.],
        [0.; 4],
        [1., 0., 0., 1., 0., 0.]
    )
    .is_err());
    assert!(native_public_outline(
        shape("circle"),
        [0., 0., 1., 1.],
        [0.; 4],
        [1., 0., 0., 0., 0., 0.]
    )
    .is_err());
}
#[test]
fn extreme_continuous_scale() {
    for s in [2f64.powi(-400), 2f64.powi(400)] {
        let c = native_public_outline(
            PublicPathShape::Rectangle,
            [-s, -s, 2. * s, 2. * s],
            [0.; 4],
            [1., 0., 0., 1., 0., 0.],
        )
        .unwrap();
        let p = Path::new(c, s * 1e-5).unwrap();
        assert!((p.field([s / 4., 0.]).unwrap().distance / s + 0.75).abs() < 1e-12);
    }
    assert!(native_public_path(
        PublicPathShape::UnevenCircular,
        [0., 0., 10., 10.],
        [1e100, 1., 1., 1.],
        [1., 0., 0., 1., 0., 0.]
    )
    .is_err());
}
#[test]
fn native_winding() {
    use liquid_plexiglass_26::vector::FillRule;
    let mut count = 0;
    for line in
        include_str!("../evidence/qualification/native-public-geometry/vector-replay.tsv").lines()
    {
        let a: Vec<_> = line.split('\t').collect();
        let contours: Vec<Vec<Vec<[f64; 2]>>> = a[2]
            .split('|')
            .map(|co| {
                co.split(';')
                    .map(|s| numbers(s).chunks_exact(2).map(|v| [v[0], v[1]]).collect())
                    .collect()
            })
            .collect();
        for (rule, expected) in [(FillRule::NonZero, a[4]), (FillRule::EvenOdd, a[5])] {
            let p = Path::new_with_fill_rule(contours.clone(), decode(a[1]) * 0.002, rule).unwrap();
            for (v, e) in a[3].split(';').zip(expected.bytes()) {
                let point = numbers(v);
                assert_eq!(
                    p.field([point[0], point[1]]).unwrap().distance < 0.,
                    e == b'1',
                    "{}",
                    a[0]
                );
                count += 1;
            }
        }
    }
    assert_eq!(count, 3456);
}

#[test]
fn exact_explicit_public_commands() {
    let mut count = 0;
    let mut words = 0;
    for l in
        include_str!("../evidence/qualification/native-public-geometry-refinement/point-replay.tsv")
            .lines()
    {
        let a: Vec<_> = l.split('\t').collect();
        let v = numbers(a[3]);
        let p: Vec<_> = v.chunks_exact(2).map(|v| [v[0], v[1]]).collect();
        let cmd = |kind, range: std::ops::Range<usize>| PublicPathElement {
            kind,
            points: p[range].to_vec(),
        };
        let commands = [
            cmd(0, 0..1),
            cmd(1, 1..2),
            cmd(2, 2..4),
            cmd(3, 4..7),
            cmd(4, 7..7),
        ];
        let got =
            native_public_path_elements(&commands, numbers(a[2]).try_into().unwrap()).unwrap();
        for (e, s) in got.iter().zip(a[4].split(';')) {
            let (k, v) = s.split_once(':').unwrap();
            assert_eq!(e.kind, k.parse::<u8>().unwrap());
            let w: Vec<_> = e
                .points
                .iter()
                .flatten()
                .map(|v| format!("{:016x}", v.to_bits()))
                .collect();
            assert_eq!(w.join(","), v, "{} {}", a[0], a[1]);
            words += w.len();
        }
        count += 1;
    }
    assert_eq!(count, 1724);
    assert_eq!(words, 24136);
    let cmd = |kind, points| PublicPathElement { kind, points };
    assert!(native_public_path_elements(
        &[
            cmd(0, vec![[0., 0.]]),
            cmd(2, vec![[1., 1.]]),
            cmd(4, vec![])
        ],
        [1., 0., 0., 1., 0., 0.]
    )
    .is_err());
}
#[test]
fn finite_collapse_preserves_continuous_outline() {
    let r = [
        -4.423348213286244e-6,
        5.435677055432733e-6,
        1.038342213722716e-10,
        1.0632624268520612e-7,
    ];
    let t = [
        0.05948486038096101,
        0.6165584708365384,
        0.8284687431429649,
        -1.575088466027899,
        -6.777662985274024e-6,
        4.473971107979249e-6,
    ];
    let v = native_public_path(PublicPathShape::CircularCapsule, r, [0.; 4], t).unwrap();
    assert_eq!(
        v.iter().map(|e| e.kind).collect::<Vec<_>>(),
        vec![0, 1, 1, 1, 1, 4]
    );
    assert!(v
        .iter()
        .flat_map(|e| &e.points)
        .all(|p| *p == [f64::from(t[4] as f32), f64::from(t[5] as f32)]));
    assert!(
        native_public_outline(PublicPathShape::CircularCapsule, r, [0.; 4], t).unwrap()[0].len()
            >= 4
    );
}
#[test]
fn fresh_triangle_public_vertex_bounds() {
    let mut count = 0;
    for l in include_str!(
        "../evidence/qualification/native-public-geometry-refinement/triangle-replay.tsv"
    )
    .lines()
    {
        let a: Vec<_> = l.split('\t').collect();
        let [x, y, w, h]: [f64; 4] = numbers(a[1]).try_into().unwrap();
        let commands = [
            PublicPathElement {
                kind: 0,
                points: vec![[x + w / 2., y]],
            },
            PublicPathElement {
                kind: 1,
                points: vec![[x + w, y + h]],
            },
            PublicPathElement {
                kind: 1,
                points: vec![[x, y + h]],
            },
            PublicPathElement {
                kind: 4,
                points: vec![],
            },
        ];
        let p = native_public_path_elements(&commands, [1., 0., 0., 1., 0., 0.]).unwrap();
        let mut lo = [f64::INFINITY; 2];
        let mut hi = [f64::NEG_INFINITY; 2];
        for q in p.iter().flat_map(|e| &e.points) {
            for i in 0..2 {
                lo[i] = lo[i].min(q[i]);
                hi[i] = hi[i].max(q[i]);
            }
        }
        let b = [lo[0], lo[1], hi[0] - lo[0], hi[1] - lo[1]];
        assert_eq!(b.as_slice(), numbers(a[2]).as_slice(), "{}", a[0]);
        count += 1;
    }
    assert_eq!(count, 512);
}
