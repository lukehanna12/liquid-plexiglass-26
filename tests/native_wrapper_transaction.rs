use liquid_plexiglass_26::optics::bindings::{
    resolved_animation_clock as clock, resolved_animation_clock_complete as complete,
    resolved_animation_transaction as transaction, resolved_circular_animation as circular,
    resolved_cubic_animation as cubic, resolved_interpolating_spring as analytic,
    resolved_repeat_advance as repeat, resolved_repeat_clock as repeat_clock,
    resolved_repeat_zero as zero, resolved_spring_advance as spring,
    resolved_spring_zero as spring_zero, ResolvedAnimationTransaction as Transaction,
    ResolvedAnimationWrapper as Wrapper, ResolvedCircularKind as Curve,
    ResolvedInterpolatingSpringParameters as Analytic, ResolvedRepeatState as RepeatState,
    ResolvedSpringKind as Kind, ResolvedSpringParameters as Fluid,
    ResolvedSpringState as SpringState, ResolvedTransactionOperation as Operation,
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
fn bit(x: &str) -> bool {
    x == "1"
}
fn stack(x: &str) -> Vec<Wrapper> {
    x.split(',')
        .map(|x| {
            let (k, v) = x.split_once(':').unwrap();
            match k {
                "0" => Wrapper::Delay(d(v)),
                "1" => Wrapper::Speed(d(v)),
                "2" => Wrapper::Logical(d(v)),
                _ => panic!("bad wrapper"),
            }
        })
        .collect()
}
fn count(x: &str) -> Option<u64> {
    if x == "-" {
        None
    } else {
        Some(x.parse().unwrap())
    }
}
fn words<const N: usize>(xs: Option<[f64; N]>, k: Kind) -> String {
    xs.map(|x| x.map(|v| w(v, k)).join(","))
        .unwrap_or_else(|| "-".into())
}
fn child<const N: usize>(
    base: u32,
    k: Kind,
    target: [f64; N],
    t: f64,
    state: &mut SpringState<N>,
    logical: bool,
) -> (Option<[f64; N]>, bool) {
    match base {
        2 => {
            state.logical_complete = logical;
            *state = spring(
                *state,
                Fluid {
                    response: 0.5,
                    damping_fraction: 0.8,
                    blend_duration: 0.1,
                },
                target,
                t,
            )
            .unwrap();
            (
                (!state.finished).then_some(state.position),
                state.logical_complete,
            )
        }
        3 => {
            let r = analytic(
                k,
                Analytic {
                    mass: 1.,
                    stiffness: 150.,
                    damping: 15.,
                    initial_velocity: 0.2,
                },
                target,
                t,
                logical,
            )
            .unwrap();
            (r.position, r.logical_complete)
        }
        0 => {
            let r = cubic(k, [0., 0., 1., 1.], 0.5, target, t).unwrap();
            (r.position, logical)
        }
        1 => {
            let r = circular(k, Curve::InOut, 0.5, target, t).unwrap();
            (r.position, logical)
        }
        _ => panic!("bad base"),
    }
}
fn direct<const N: usize>(
    lines: &[&str],
    base: u32,
    wrappers: &[Wrapper],
    k: Kind,
    target: [f64; N],
    column: usize,
) {
    let mut state = spring_zero(k).unwrap();
    let mut sticky = false;
    for line in lines {
        let a: Vec<_> = line.split_whitespace().collect();
        let c = clock(wrappers, d(a[1]), sticky).unwrap();
        let (p, logical) = child(base, k, target, c.time, &mut state, sticky);
        sticky = complete(c, logical);
        assert_eq!(words(p, k), a[column], "{line}");
        assert_eq!(sticky, bit(a[4]), "{line}");
    }
}
fn real_repeat<const N: usize>(
    lines: &[&str],
    base: u32,
    count: Option<u64>,
    auto: bool,
    k: Kind,
    target: [f64; N],
    column: usize,
) -> usize {
    let mut state = spring_zero(k).unwrap();
    let mut rs = zero();
    let mut samples = 0;
    for line in lines {
        let a: Vec<_> = line.split_whitespace().collect();
        let expected = a[column];
        if expected == "x" {
            assert!(rs.finished);
            continue;
        }
        let t = d(a[1]);
        let c = repeat_clock(rs, t).unwrap();
        let (p, logical) = child(base, k, target, c.time, &mut state, c.logical_complete);
        let r = repeat(k, rs, count, auto, target, t, p, logical).unwrap();
        if base == 3 && k != Kind::Scalar32 && expected != "-" {
            for (x, y) in r
                .position
                .unwrap()
                .into_iter()
                .zip(expected.split(',').map(d))
            {
                assert!((x - y).abs() <= 2e-12 * y.abs().max(1.), "{line}");
            }
        } else {
            assert_eq!(words(r.position, k), expected, "{line}");
        }
        assert_eq!(r.state.logical_complete, bit(a[column + 1]), "{line}");
        rs = r.state;
        if r.reset_child {
            state = spring_zero(k).unwrap();
        }
        samples += 1;
    }
    samples
}
fn ident(s: &str) -> Option<String> {
    (s != "nil").then(|| s.to_string())
}
fn record(s: &Transaction) -> String {
    format!(
        "{}:{}",
        s.animation.as_deref().unwrap_or("nil"),
        u8::from(s.disables_animations)
    )
}
#[test]
fn native_wrapper_transaction_replay() {
    let lines: Vec<_> =
        include_str!("../evidence/qualification/native-wrapper-transaction/replay.tsv")
            .lines()
            .collect();
    let mut i = 0;
    let mut counts = [0usize; 8];
    let mut vector_samples = 0;
    let mut rs: RepeatState = zero();
    let mut n = None;
    let mut auto = false;
    while i < lines.len() {
        let line = lines[i];
        let a: Vec<_> = line.split_whitespace().collect();
        i += 1;
        match a[0] {
            "C" => {
                counts[0] += 1;
                let c = clock(&stack(a[1]), d(a[2]), bit(a[3])).unwrap();
                assert_eq!(w(c.time, Kind::Scalar64), a[4], "{line}");
                assert_eq!(c.logical_complete, bit(a[3]));
                assert_eq!(
                    c.logical_override,
                    if a[5] == "-" { None } else { Some(bit(a[5])) }
                );
                assert_eq!(complete(c, bit(a[6])), bit(a[7]));
                assert!(!c.delegates_velocity && !c.delegates_merge);
            }
            "R" => {
                counts[1] += 1;
                n = count(a[1]);
                auto = bit(a[2]);
                rs = zero();
            }
            "S" => {
                counts[2] += 1;
                let t = d(a[1]);
                let c = repeat_clock(rs, t).unwrap();
                assert_eq!(w(c.time, Kind::Scalar64), a[2]);
                assert_eq!(c.logical_complete, bit(a[3]));
                let r = repeat(
                    Kind::Scalar64,
                    rs,
                    n,
                    auto,
                    [2.5],
                    t,
                    if a[5] == "-" { None } else { Some([d(a[5])]) },
                    bit(a[4]),
                )
                .unwrap();
                assert_eq!(words(r.position, Kind::Scalar64), a[6]);
                assert_eq!(r.reset_child, bit(a[7]));
                assert_eq!(r.state.logical_complete, bit(a[4]));
                assert!(r.velocity.is_none());
                rs = r.state;
            }
            "Z" => {
                counts[3] += 1;
                let base = a[1].parse().unwrap();
                let wrappers = stack(a[2]);
                let start = i;
                while i < lines.len() && lines[i].starts_with("A ") {
                    i += 1;
                }
                let rows = &lines[start..i];
                counts[4] += rows.len();
                direct(rows, base, &wrappers, Kind::Scalar64, [2.5], 2);
                direct(rows, base, &wrappers, Kind::Scalar32, [2.5], 3);
            }
            "V" => {
                counts[5] += 1;
                let base = a[1].parse().unwrap();
                let n = count(a[2]);
                let auto = bit(a[3]);
                let start = i;
                while i < lines.len() && lines[i].starts_with("W ") {
                    i += 1;
                }
                let rows = &lines[start..i];
                counts[6] += rows.len();
                vector_samples += real_repeat(rows, base, n, auto, Kind::Scalar64, [2.5], 2);
                vector_samples += real_repeat(rows, base, n, auto, Kind::Scalar32, [2.5], 4);
                vector_samples += real_repeat(
                    rows,
                    base,
                    n,
                    auto,
                    Kind::Pair64,
                    [1.25, -2.5, 0.125, 9.],
                    6,
                );
            }
            "T" => {
                counts[7] += 1;
                let mut t = Transaction {
                    animation: ident(if bit(a[1]) { "root" } else { "nil" }),
                    disables_animations: bit(a[2]),
                };
                let mask: u32 = a[3].parse().unwrap();
                let policy: u32 = a[4].parse().unwrap();
                let mut out = vec![record(&t)];
                t = transaction(
                    t,
                    Operation::Implicit {
                        animation: ident(if bit(a[5]) { "nil" } else { "outer" }),
                        changed: mask & 1 != 0,
                    },
                );
                out.push(record(&t));
                if policy == 1 || policy == 2 {
                    t = transaction(
                        t,
                        Operation::Explicit(ident(if policy == 1 { "forced" } else { "nil" })),
                    );
                }
                if policy == 3 || policy == 4 {
                    t = transaction(t, Operation::Disable(policy == 3));
                }
                out.push(record(&t));
                out.push(record(&t));
                t = transaction(
                    t,
                    Operation::Implicit {
                        animation: ident(if bit(a[6]) { "nil" } else { "inner" }),
                        changed: mask & 2 != 0,
                    },
                );
                out.push(record(&t));
                assert_eq!(out, &a[7..], "{line}");
            }
            _ => panic!("{line}"),
        }
    }
    assert_eq!(counts, [9572, 219, 3771, 40, 1108, 96, 5577, 400]);
    assert_eq!(vector_samples, 16243);
}
#[test]
fn hardening() {
    assert!(clock(&[], 0., false).is_err());
    assert!(clock(&[Wrapper::Speed(f64::INFINITY)], 0., false).is_err());
    assert!(clock(&[Wrapper::Speed(2.)], f64::MAX, false).is_err());
    assert!(repeat_clock(zero(), -1.).is_err());
    assert!(repeat(
        Kind::Scalar32,
        zero(),
        Some(2),
        true,
        [0.1],
        0.,
        Some([0.]),
        false
    )
    .is_err());
    let r = repeat(Kind::Scalar64, zero(), Some(1), true, [1.], 1., None, false).unwrap();
    assert!(r.state.finished && repeat_clock(r.state, 2.).is_err());
}
