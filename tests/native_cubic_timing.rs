use liquid_plexiglass_26::optics::bindings::{
    resolved_cubic_animation as animation, resolved_cubic_curve as curve,
    ResolvedSpringKind as Kind,
};
fn d(x: &str) -> f64 {
    f64::from_bits(u64::from_str_radix(x, 16).unwrap())
}
fn w(x: f64) -> String {
    format!("{:016x}", x.to_bits())
}
#[test]
fn native_cubic_curve_and_animation_words() {
    let (mut curves, mut animations, mut singular) = (0, 0, 0);
    for line in include_str!("../evidence/qualification/native-cubic-timing/replay.tsv").lines() {
        let a: Vec<_> = line.split_whitespace().collect();
        let c = std::array::from_fn(|i| d(a[i + 1]));
        if a[0] == "C" {
            let r = curve(c, d(a[5])).unwrap();
            assert_eq!(w(r.value), a[6], "{line}");
            if a[7] == "-" {
                assert!(r.velocity.is_none(), "{line}");
                singular += 1;
            } else {
                assert_eq!(w(r.velocity.unwrap()), a[7], "{line}");
            }
            curves += 1;
        } else {
            for (kind, expected) in [(Kind::Scalar64, a[7]), (Kind::Scalar32, a[8])] {
                let r = animation(kind, c, d(a[5]), [2.5], d(a[6])).unwrap();
                assert_eq!(r.finished, expected == "-", "{line}");
                assert!(r.velocity.is_none() && !r.logical_complete, "{line}");
                let v = r
                    .position
                    .map(|p| {
                        if kind == Kind::Scalar32 {
                            format!("{:08x}", (p[0] as f32).to_bits())
                        } else {
                            w(p[0])
                        }
                    })
                    .unwrap_or_else(|| "-".into());
                assert_eq!(v, expected, "{line}");
            }
            animations += 1;
        }
    }
    assert_eq!((curves, animations, singular), (25832, 13870, 19));
}
#[test]
fn invalid_curve_inputs() {
    assert!(curve([-0.1, 0., 1., 1.], 0.5).is_err());
    assert!(curve([0., 0., 1., 1.], f64::NAN).is_err());
    assert!(curve([0., 5., 1., 1.], 0.5).is_err());
    assert!(animation(Kind::Scalar32, [0., 0., 1., 1.], 1., [0.1], 0.5).is_err());
}

#[test]
fn native_cubic_to_fluid_handoff() {
    use liquid_plexiglass_26::optics::bindings::{
        resolved_spring_advance as advance, resolved_spring_from_sample as from_sample,
        ResolvedSpringParameters as Params, ResolvedSpringState as State,
    };
    fn replay<const N: usize>(lines: &[&str], kind: Kind) -> usize {
        let vector = |text: &str| -> [f64; N] {
            text.split(',')
                .map(d)
                .map(|x| {
                    if kind == Kind::Scalar32 {
                        f64::from(x as f32)
                    } else {
                        x
                    }
                })
                .collect::<Vec<_>>()
                .try_into()
                .unwrap()
        };
        let word = |x: f64| {
            if kind == Kind::Scalar32 {
                format!("{:08x}", (x as f32).to_bits())
            } else {
                w(x)
            }
        };
        let init: Vec<_> = lines[0].split_whitespace().collect();
        assert_eq!(init[0], "I");
        let controls = std::array::from_fn(|i| d(init[i + 1]));
        let old = vector(init[5]);
        let time = d(init[6]);
        let sample = animation(kind, controls, 0.5, old, time).unwrap();
        let mut s: State<N> = from_sample(
            kind,
            sample.position.unwrap_or(old),
            time,
            sample.logical_complete,
        )
        .unwrap();
        for line in &lines[1..] {
            let a: Vec<_> = line.split_whitespace().collect();
            assert_eq!(a[0], "A");
            s = advance(
                s,
                Params {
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
                assert_eq!(s.position.map(word).join(","), a[8], "{line}");
            }
            assert_eq!(s.velocity.map(word).join(","), a[9], "{line}");
        }
        lines.len() - 1
    }
    let (mut contexts, mut samples) = (0, 0);
    for run in include_str!("../evidence/qualification/native-cubic-timing/handoff.tsv")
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
    assert_eq!((contexts, samples), (675, 4758));
}
