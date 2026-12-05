use liquid_plexiglass_26::vector::{
    native_public_outline, native_public_path, Path, PublicPathShape,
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
    for line in include_str!("../evidence/qualification/native-public-geometry/replay.tsv").lines()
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
    assert_eq!(count, 4914);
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
