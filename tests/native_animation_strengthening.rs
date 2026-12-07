use liquid_plexiglass_26::{
    optics::bindings::{
        ResolvedAnimationStackWrapper as Wrapper, ResolvedAnimationTransaction as Tx,
        ResolvedCircularKind as Circular, ResolvedInterpolatingSpringParameters as Analytic,
        ResolvedSpringParameters as Fluid, ResolvedTraversalOperation as Op,
    },
    rendering::frame::{
        resolved_native_animation_descriptor as resolve, resolved_temporal_step as step,
        resolved_temporal_zero as zero, ResolvedNativeAnimationFamily as Family,
        ResolvedTemporalAnimation as Animation, ResolvedTemporalVisit as Visit,
    },
};
const ROWS: &str =
    include_str!("../evidence/qualification/native-animation-strengthening-v1/replay.tsv");
fn d(x: &str) -> f64 {
    f64::from_bits(u64::from_str_radix(x, 16).unwrap())
}
fn word(x: Option<f64>) -> String {
    x.map_or("-".into(), |v| format!("{:016x}", v.to_bits()))
}
fn exact(x: Option<f64>, y: &str, line: &str) {
    assert_eq!(word(x), y, "{line}");
}
fn compare(x: Option<f64>, y: &str, analytic: bool, line: &str) {
    if y == "-" {
        assert!(x.is_none(), "{line}");
    } else if analytic {
        let n = d(y);
        let x = x.unwrap();
        assert!(
            (x - n).abs() <= 2e-12 * n.abs().max(1.),
            "{line}: {x} != {n}"
        );
    } else {
        exact(x, y, line);
    }
}
fn identity(x: &str) -> Option<String> {
    (!x.starts_with("nil:")).then(|| x.to_owned())
}
fn descriptor(token: &str) -> Option<(Family, Vec<Wrapper>)> {
    let (f, ws) = token.split_once(';').unwrap();
    let mut parts = f.split(':');
    let kind = parts.next().unwrap();
    if kind == "nil" {
        return None;
    }
    let p: Vec<_> = parts.filter(|x| !x.is_empty()).map(d).collect();
    let wrappers = if ws == "-" {
        vec![]
    } else {
        ws.split(',')
            .map(|w| {
                let a: Vec<_> = w.split(':').collect();
                match a[0] {
                    "r" => Wrapper::Repeat {
                        count: if a[1] == "-" {
                            None
                        } else {
                            Some(a[1].parse().unwrap())
                        },
                        autoreverses: a[2] == "1",
                    },
                    "delay" => Wrapper::Delay(d(a[1])),
                    "speed" => Wrapper::Speed(d(a[1])),
                    "logical" => Wrapper::Logical(d(a[1])),
                    _ => panic!("bad wrapper"),
                }
            })
            .collect()
    };
    let family = match kind {
        "default" => Family::Default,
        "spring" => Family::Fluid(Fluid {
            response: p[0],
            damping_fraction: p[1],
            blend_duration: p[2],
        }),
        "interpolating" => Family::Interpolating(Analytic {
            mass: p[0],
            stiffness: p[1],
            damping: p[2],
            initial_velocity: p[3],
        }),
        "cubic" => Family::Cubic {
            coefficients: p[..6].try_into().unwrap(),
            duration: p[6],
        },
        "circular" => Family::Circular {
            curve: match p[0] as i32 {
                1 => Circular::In,
                2 => Circular::Out,
                3 => Circular::InOut,
                _ => panic!("bad circle"),
            },
            duration: p[1],
        },
        _ => panic!("bad descriptor"),
    };
    Some((family, wrappers))
}
fn spec(token: &str) -> Option<Animation> {
    descriptor(token).map(|(f, w)| resolve(f, w).unwrap())
}
fn tx(id: Option<String>, disabled: bool) -> Tx {
    Tx {
        animation: id,
        disables_animations: disabled,
    }
}
#[test]
fn selected_native_descriptors_and_analytic_wrappers() {
    let mut state = zero(0.).unwrap();
    let mut token = "";
    let mut first = false;
    let mut analytic = false;
    let (mut n, mut visits, mut rejected, mut contexts) = (0, 0, 0, 0);
    for line in ROWS.lines() {
        let a: Vec<_> = line.split('\t').collect();
        match a[0] {
            "Q" => {
                token = a[1];
                analytic = token.starts_with("interpolating:");
                state = step(
                    &zero(0.).unwrap(),
                    0.,
                    Some(&Visit {
                        event_id: 1,
                        root: tx(Some(token.to_owned()), false),
                        operations: vec![Op::Checkpoint],
                        target: d(a[2]),
                        animations: vec![(token.to_owned(), spec(token).unwrap())],
                        merge: false,
                    }),
                )
                .unwrap();
                contexts += 1;
                first = true;
            }
            "X" => {
                assert!(step(&state, d(a[1]), None).is_err(), "{line}");
                rejected += 1;
            }
            "T" => {
                let disabled = a[1] == "1";
                let flag = a[2] == "1";
                let (r, i, e, want) = (a[3], a[4], a[5], a[6]);
                let init = step(
                    &zero(0.).unwrap(),
                    0.,
                    Some(&Visit {
                        event_id: 1,
                        root: tx(None, false),
                        operations: vec![
                            Op::Implicit {
                                animation: identity(i),
                                value: "old".into(),
                            },
                            Op::Checkpoint,
                        ],
                        target: 0.,
                        animations: vec![],
                        merge: false,
                    }),
                )
                .unwrap();
                let mut ops = vec![
                    Op::Checkpoint,
                    Op::Implicit {
                        animation: identity(i),
                        value: "new".into(),
                    },
                ];
                if flag {
                    ops.push(Op::Explicit(identity(e)));
                }
                ops.push(Op::Checkpoint);
                let mut registry = vec![];
                for t in [r, i, e] {
                    if let Some(s) = spec(t) {
                        if !registry.iter().any(|(id, _)| id == t) {
                            registry.push((t.to_owned(), s));
                        }
                    }
                }
                let got = step(
                    &init,
                    0.,
                    Some(&Visit {
                        event_id: 2,
                        root: tx(identity(r), disabled),
                        operations: ops,
                        target: 1.,
                        animations: registry,
                        merge: false,
                    }),
                )
                .unwrap();
                assert_eq!(got.animation_id, identity(want), "{line}");
                assert_eq!(got.animation, spec(want), "{line}");
                if identity(want).is_none() {
                    assert_eq!(got.position, 1.);
                    assert!(got.sample_time.is_none());
                } else {
                    assert_eq!(got.sample_animation_id, identity(want));
                }
                visits += 1;
            }
            "S" => {
                if !first {
                    state = step(&state, d(a[1]), None).unwrap();
                }
                first = false;
                assert_eq!(state.animation_id.as_deref(), Some(token), "{line}");
                assert_eq!(state.sample_animation_id.as_deref(), Some(token), "{line}");
                exact(state.sample_time, a[1], line);
                exact(state.child_time, a[7], line);
                compare(state.sampled_position, a[2], analytic, line);
                exact(state.velocity, a[3], line);
                assert_eq!(state.velocity_singular, a[9] == "1", "{line}");
                assert_eq!(state.child_position.is_some(), a[8] == "1", "{line}");
                assert_eq!(state.logical_complete, a[4] == "1", "{line}");
                assert_eq!(state.finished, a[2] == "-", "{line}");
                assert_eq!(state.stack.cycle, a[5].parse::<u64>().unwrap(), "{line}");
                exact(Some(state.stack.start), a[6], line);
                if a[2] != "-" && d(a[2]) != 0. {
                    compare(Some(state.position), a[2], analytic, line);
                }
                if state.finished {
                    let later = step(&state, state.time + 1., None).unwrap();
                    assert_eq!(later.sample_time, state.sample_time);
                    assert_eq!(later.sample_animation_id, state.sample_animation_id);
                }
                n += 1;
            }
            _ => panic!("bad fixture"),
        }
    }
    assert_eq!((n, visits, rejected, contexts), (13420, 288, 12, 1648));
}
#[test]
fn singular_velocity_and_descriptor_rejection() {
    assert!(resolve(
        Family::Cubic {
            coefficients: [1., 2., 3., 4., 5., 6.],
            duration: 0.5
        },
        vec![]
    )
    .is_err());
    assert!(resolve(
        Family::Interpolating(Analytic {
            mass: 1.,
            stiffness: 100.,
            damping: 20.,
            initial_velocity: 0.
        }),
        vec![Wrapper::Speed(-1.)]
    )
    .is_err());
    let a = resolve(
        Family::Circular {
            curve: Circular::InOut,
            duration: 0.5,
        },
        vec![],
    )
    .unwrap();
    let mut s = step(
        &zero(0.).unwrap(),
        0.,
        Some(&Visit {
            event_id: 1,
            root: tx(Some("native".into()), false),
            operations: vec![Op::Checkpoint],
            target: 1.,
            animations: vec![("native".into(), a)],
            merge: false,
        }),
    )
    .unwrap();
    assert_eq!(s.velocity, Some(0.));
    assert!(!s.velocity_singular);
    s = step(&s, 0.25, None).unwrap();
    assert_eq!(s.velocity, None);
    assert!(s.velocity_singular);
    s = step(&s, 0.75, None).unwrap();
    assert_eq!(s.velocity, None);
    assert!(!s.velocity_singular);
}
