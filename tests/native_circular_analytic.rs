use liquid_plexiglass_26::optics::bindings::{
    resolved_circular_animation as anim, resolved_circular_curve as curve,
    resolved_interpolating_spring as spring, ResolvedCircularKind as Curve,
    ResolvedInterpolatingSpringParameters as Params, ResolvedSpringKind as Kind,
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
fn name(x: &str) -> Curve {
    match x {
        "1" => Curve::In,
        "2" => Curve::Out,
        "3" => Curve::InOut,
        _ => panic!("bad curve"),
    }
}
fn words<const N: usize>(xs: Option<[f64; N]>, k: Kind) -> String {
    xs.map(|a| a.map(|x| w(x, k)).join(","))
        .unwrap_or_else(|| "-".into())
}
fn close(x: f64, y: f64, line: &str) {
    assert!(
        (x - y).abs() <= 2e-12 * y.abs().max(1.),
        "{line}: {x} != {y}"
    );
}
fn circular<const N: usize>(
    k: Kind,
    c: Curve,
    duration: f64,
    ts: [f64; N],
    t: f64,
    p: &str,
    v: &str,
    line: &str,
) {
    let r = anim(k, c, duration, ts, t).unwrap();
    assert_eq!(words(r.position, k), p, "{line}");
    assert_eq!(words(r.velocity, k), v, "{line}");
    assert_eq!(r.finished, p == "-", "{line}");
    assert_eq!(r.velocity_singular, !r.finished && v == "-", "{line}");
    assert!(!r.logical_complete);
}
fn analytic<const N: usize>(
    k: Kind,
    p: Params,
    ts: [f64; N],
    t: f64,
    sticky: bool,
    expected: &str,
    logical: bool,
    line: &str,
) {
    let r = spring(k, p, ts, t, sticky).unwrap();
    assert_eq!(r.finished, expected == "-", "{line}");
    assert_eq!(r.logical_complete, logical, "{line}");
    assert!(r.velocity.is_none());
    if expected != "-" {
        if k == Kind::Scalar32 {
            assert_eq!(words(r.position, k), expected, "{line}");
        } else {
            for (x, y) in r
                .position
                .unwrap()
                .into_iter()
                .zip(expected.split(',').map(d))
            {
                close(x, y, line);
            }
        }
    }
}
#[test]
fn native_circular_analytic_words() {
    let mut counts = [0usize; 5];
    let mut p = Params {
        mass: 1.,
        stiffness: 100.,
        damping: 4.,
        initial_velocity: 0.,
    };
    let (mut target, mut sticky) = (0., false);
    for line in
        include_str!("../evidence/qualification/native-circular-analytic/replay.tsv").lines()
    {
        let a: Vec<_> = line.split_whitespace().collect();
        match a[0] {
            "C" => {
                counts[0] += 1;
                let r = curve(name(a[1]), d(a[2])).unwrap();
                assert_eq!(w(r.value, Kind::Scalar64), a[3], "{line}");
                assert_eq!(
                    r.velocity
                        .map(|x| w(x, Kind::Scalar64))
                        .unwrap_or_else(|| "-".into()),
                    a[4],
                    "{line}"
                );
            }
            "T" => {
                counts[1] += 1;
                let (c, dur, t, scalar) = (name(a[1]), d(a[2]), d(a[3]), d(a[4]));
                let pair = a[5]
                    .split(',')
                    .map(d)
                    .collect::<Vec<_>>()
                    .try_into()
                    .unwrap();
                circular(Kind::Scalar64, c, dur, [scalar], t, a[6], a[9], line);
                circular(
                    Kind::Scalar32,
                    c,
                    dur,
                    [f64::from(scalar as f32)],
                    t,
                    a[7],
                    a[10],
                    line,
                );
                circular::<4>(Kind::Pair64, c, dur, pair, t, a[8], a[11], line);
            }
            "Z" => {
                counts[2] += 1;
                p = Params {
                    mass: d(a[1]),
                    stiffness: d(a[2]),
                    damping: d(a[3]),
                    initial_velocity: d(a[4]),
                };
                target = d(a[5]);
                sticky = false;
            }
            "A" => {
                counts[3] += 1;
                let (t, logical) = (d(a[1]), a[2] == "1");
                analytic(Kind::Scalar64, p, [target], t, sticky, a[3], logical, line);
                analytic(
                    Kind::Scalar32,
                    p,
                    [f64::from(target as f32)],
                    t,
                    sticky,
                    a[4],
                    logical,
                    line,
                );
                if a[5] != "-" || a[3] == "-" {
                    analytic(
                        Kind::Pair64,
                        p,
                        [1.25, -2.5, 0.125, 9.],
                        t,
                        sticky,
                        a[5],
                        logical,
                        line,
                    );
                }
                sticky = logical;
            }
            "B" => {
                counts[4] += 1;
                let p = Params {
                    mass: d(a[1]),
                    stiffness: d(a[2]),
                    damping: d(a[3]),
                    initial_velocity: d(a[4]),
                };
                let r = spring(Kind::Scalar64, p, [1.], 0., false).unwrap();
                let native = d(a[5]);
                if native.is_finite() {
                    close(r.settling_time.unwrap(), native, line)
                } else {
                    assert!(r.settling_time.is_none());
                }
            }
            _ => panic!("bad row"),
        }
    }
    assert_eq!(counts, [6201, 363, 768, 15360, 384]);
}
#[test]
fn invalid_inputs_and_boundary_guard() {
    assert!(curve(Curve::In, -1.).is_err());
    assert!(anim(Kind::Scalar32, Curve::In, 1., [0.1], 0.5).is_err());
    let p = Params {
        mass: 1.,
        stiffness: 100.,
        damping: 4.,
        initial_velocity: 0.,
    };
    let t = spring(Kind::Scalar64, p, [1.], 0., false)
        .unwrap()
        .settling_time
        .unwrap();
    assert!(spring(Kind::Scalar64, p, [1.], t, false).is_err());
}

#[test]
fn interpolating_to_fluid_handoff() {
    use liquid_plexiglass_26::optics::bindings::{
        resolved_spring_advance as advance, resolved_spring_from_sample as from_sample,
        ResolvedSpringParameters as Fluid,
    };
    fn replay<const N: usize>(lines: &[&str], kind: Kind) -> usize {
        let vector = |x: &str| -> [f64; N] {
            x.split(',')
                .map(d)
                .map(|v| {
                    if kind == Kind::Scalar32 {
                        f64::from(v as f32)
                    } else {
                        v
                    }
                })
                .collect::<Vec<_>>()
                .try_into()
                .unwrap()
        };
        let init: Vec<_> = lines[0].split_whitespace().collect();
        assert_eq!(init[0], "I");
        let old = vector(init[1]);
        let t = d(init[2]);
        let r = spring(
            kind,
            Params {
                mass: 1.,
                stiffness: 150.,
                damping: 15.,
                initial_velocity: 0.2,
            },
            old,
            t,
            false,
        )
        .unwrap();
        let mut s = from_sample(kind, r.position.unwrap_or(old), t, r.logical_complete).unwrap();
        let check = |actual: [f64; N], expected: &str, line: &str| {
            if kind == Kind::Scalar32 {
                assert_eq!(words(Some(actual), kind), expected, "{line}");
            } else {
                for (v, y) in actual.into_iter().zip(expected.split(',').map(d)) {
                    close(v, y, line);
                }
            }
        };
        for line in &lines[1..] {
            let a: Vec<_> = line.split_whitespace().collect();
            assert_eq!(a[0], "A");
            s = advance(
                s,
                Fluid {
                    response: d(a[1]),
                    damping_fraction: d(a[2]),
                    blend_duration: d(a[3]),
                },
                vector(a[4]),
                d(a[5]),
            )
            .unwrap();
            assert_eq!(s.finished, a[6] == "1", "{line}");
            assert_eq!(s.logical_complete, a[7] == "1", "{line}");
            if !s.finished {
                check(s.position, a[8], line);
            }
            check(s.velocity, a[9], line);
        }
        lines.len() - 1
    }
    let (mut contexts, mut samples) = (0, 0);
    for run in include_str!("../evidence/qualification/native-circular-analytic/handoff.tsv")
        .split("Z ")
        .filter(|x| !x.is_empty())
    {
        let mut lines = run.lines();
        let kind = lines.next().unwrap();
        let lines: Vec<_> = lines.collect();
        samples += match kind {
            "scalar32" => replay::<1>(&lines, Kind::Scalar32),
            "scalar64" => replay::<1>(&lines, Kind::Scalar64),
            "pair64" => replay::<4>(&lines, Kind::Pair64),
            _ => panic!("unsupported kind"),
        };
        contexts += 1;
    }
    assert_eq!((contexts, samples), (135, 954));
}
