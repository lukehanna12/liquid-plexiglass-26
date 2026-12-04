use liquid_plexiglass_26::optics::bindings::{
    resolved_material_focus_decode as decode, resolved_material_focus_encode as encode,
    resolved_material_norm as norm,
};
fn d(x: &str) -> f64 {
    f64::from_bits(u64::from_str_radix(x, 16).unwrap())
}
fn w(x: f64) -> String {
    format!("{:016x}", x.to_bits())
}
fn pair(x: &str) -> [f64; 2] {
    let (a, b) = x.split_once(',').unwrap();
    [d(a), d(b)]
}
fn words(x: [f64; 2]) -> String {
    format!("{},{}", w(x[0]), w(x[1]))
}
#[test]
fn native_focus_coordinate() {
    let mut n = 0;
    for l in include_str!("../evidence/qualification/native-focus-coordinate/replay.tsv").lines() {
        let a: Vec<_> = l.split_whitespace().collect();
        let x = encode(pair(a[0])).unwrap();
        let y = encode(pair(a[1])).unwrap();
        assert_eq!(words(x), a[2]);
        assert_eq!(words(y), a[3]);
        assert_eq!(words(std::array::from_fn(|i| x[i] + y[i])), a[4]);
        assert_eq!(words(std::array::from_fn(|i| x[i] - y[i])), a[5]);
        assert_eq!(words(x.map(|v| v * d(a[8]))), a[6]);
        assert_eq!(words(decode(pair(a[5])).unwrap()), a[7]);
        assert_eq!(w(norm(0., x, &[], 0.).unwrap().total), a[9]);
        n += 1;
    }
    assert_eq!(n, 10240);
}
#[test]
fn guards() {
    assert_eq!(words(encode([-0., 1.]).unwrap()), words([-0., 128.]));
    assert_eq!(words(decode([-0., 128.]).unwrap()), words([-0., 1.]));
    assert!(encode([f64::MAX, 0.]).is_err());
    assert!(encode([f64::NAN, 0.]).is_err());
    assert!(decode([f64::INFINITY, 0.]).is_err());
}
use liquid_plexiglass_26::optics::bindings::{
    resolved_spring_advance as advance, resolved_spring_zero as zero, ResolvedSpringKind as Kind,
    ResolvedSpringParameters as Params,
};
#[test]
fn composed_native_focus_spring() {
    let mut s = zero::<4>(Kind::Pair64).unwrap();
    let mut p = Params {
        response: 0.,
        damping_fraction: 0.,
        blend_duration: 0.,
    };
    let mut a = [0.; 2];
    let mut target = [0.; 4];
    let (mut contexts, mut frames, mut terminal) = (0, 0, 0);
    for line in include_str!("../evidence/qualification/native-focus-coordinate/spring.tsv").lines()
    {
        let r: Vec<_> = line.split_whitespace().collect();
        if r[0] == "Z" {
            contexts += 1;
            s = zero(Kind::Pair64).unwrap();
            p = Params {
                response: d(r[1]),
                damping_fraction: d(r[2]),
                blend_duration: 0.,
            };
            a = encode(pair(r[3])).unwrap();
            let b = encode(pair(r[4])).unwrap();
            target = [b[0] - a[0], b[1] - a[1], 0., 0.];
            assert_eq!(words([target[0], target[1]]), r[5]);
        } else {
            frames += 1;
            s = advance(s, p, target, d(r[1])).unwrap();
            assert_eq!(s.finished, r[2] == "1");
            assert_eq!(s.logical_complete, r[3] == "1");
            if s.finished {
                terminal += 1;
            } else {
                assert_eq!(words([s.position[0], s.position[1]]), r[4]);
            }
            assert_eq!(words([s.velocity[0], s.velocity[1]]), r[5]);
            let v = if s.finished { target } else { s.position };
            assert_eq!(words(decode([a[0] + v[0], a[1] + v[1]]).unwrap()), r[6]);
        }
    }
    assert_eq!((contexts, frames, terminal), (512, 7853, 327));
}
