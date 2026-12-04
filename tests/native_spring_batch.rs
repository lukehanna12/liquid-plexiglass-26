use liquid_plexiglass_26::optics::bindings::{
    resolved_spring_advance as advance, resolved_spring_retarget as retarget,
    resolved_spring_zero as zero, ResolvedSpringKind as Kind, ResolvedSpringParameters as Params,
    ResolvedSpringState as State,
};
fn d(x: &str) -> f64 {
    f64::from_bits(u64::from_str_radix(x, 16).unwrap())
}
fn w(x: f64, k: Kind) -> String {
    if k == Kind::Scalar32 {
        format!("{:08x}", (x as f32).to_bits())
    } else {
        format!("{:016x}", x.to_bits())
    }
}
fn replay<const N: usize>(lines: &[&str], kind: Kind) -> (usize, usize, usize) {
    let mut s: State<N> = zero(kind).unwrap();
    let mut params = Params {
        response: 0.,
        damping_fraction: 0.,
        blend_duration: 0.,
    };
    let mut target = [0.; N];
    let (mut matched, mut merges, mut rejected) = (0, 0, 0);
    for line in lines {
        let a: Vec<_> = line.split_whitespace().collect();
        let p = Params {
            response: d(a[1]),
            damping_fraction: d(a[2]),
            blend_duration: d(a[3]),
        };
        if a[0] == "R" {
            s = retarget(s, params, target, p, d(a[4])).unwrap();
            merges += 1;
            continue;
        }
        let x: Vec<f64> = a[4]
            .split(',')
            .map(d)
            .map(|x| {
                if kind == Kind::Scalar32 {
                    f64::from(x as f32)
                } else {
                    x
                }
            })
            .collect();
        let x: [f64; N] = x.try_into().unwrap();
        let res = advance(s, p, x, d(a[5]));
        if a[0] == "X" {
            assert!(res.is_err(), "{line}");
            rejected += 1;
            continue;
        }
        assert_eq!(a[0], "A");
        s = res.unwrap();
        assert_eq!(s.finished, a[6] == "1", "{line}");
        assert_eq!(s.logical_complete, a[7] == "1", "{line}");
        if !s.finished {
            assert_eq!(s.position.map(|v| w(v, kind)).join(","), a[8], "{line}");
        }
        assert_eq!(s.velocity.map(|v| w(v, kind)).join(","), a[9], "{line}");
        params = p;
        target = x;
        matched += 1;
    }
    (matched, merges, rejected)
}
#[test]
fn native_resolved_spring_batch() {
    let fixture = include_str!("../evidence/qualification/native-spring-batch/replay.tsv");
    let mut sum = (0, 0, 0, 0);
    for run in fixture.split("Z ").filter(|x| !x.is_empty()) {
        let mut lines = run.lines();
        let kind = lines.next().unwrap();
        let lines: Vec<_> = lines.collect();
        let result = match kind {
            "scalar32" => replay::<1>(&lines, Kind::Scalar32),
            "scalar64" => replay::<1>(&lines, Kind::Scalar64),
            "pair64" => replay::<4>(&lines, Kind::Pair64),
            _ => panic!("unknown vector"),
        };
        sum.0 += 1;
        sum.1 += result.0;
        sum.2 += result.1;
        sum.3 += result.2;
    }
    assert_eq!(sum, (532, 6196, 198, 8));
}
#[test]
fn resolved_spring_invalid_inputs() {
    assert!(zero::<4>(Kind::Scalar32).is_err());
    let s = zero::<1>(Kind::Scalar32).unwrap();
    let p = Params {
        response: 0.5,
        damping_fraction: 1.,
        blend_duration: 0.,
    };
    assert!(advance(s, p, [0.1], 0.01).is_err());
    assert!(advance(s, p, [1.], f64::INFINITY).is_err());
    assert!(advance(s, p, [1.], -1.).is_err());
}
