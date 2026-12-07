use liquid_plexiglass_26::optics::bindings::{
    resolved_animation_traversal, resolved_circular_animation, resolved_circular_curve,
    resolved_cubic_animation, resolved_cubic_curve, resolved_interpolating_spring,
    resolved_spring_advance, resolved_spring_zero, ResolvedAnimationTransaction as Tx,
    ResolvedCircularKind as Circle, ResolvedInterpolatingSpringParameters as Analytic,
    ResolvedSpringKind as Kind, ResolvedTraversalOperation as Op,
};
use liquid_plexiglass_26::rendering::frame::{
    resolved_native_animation_preset as preset, resolved_temporal_step as step,
    resolved_temporal_zero as zero, ResolvedNativeAnimationPreset as Preset,
    ResolvedTemporalAnimation as Animation, ResolvedTemporalFamily as Family,
    ResolvedTemporalVisit as Visit,
};
const FIXTURE: &str =
    include_str!("../evidence/qualification/native-animation-selection-v1/replay.tsv");
const KIND: Kind = Kind::Scalar64;
const ANALYTIC: Analytic = Analytic {
    mass: 1.,
    stiffness: 150.,
    damping: 15.,
    initial_velocity: 0.2,
};
fn d(x: &str) -> f64 {
    f64::from_bits(u64::from_str_radix(x, 16).unwrap())
}
fn w(x: f64) -> String {
    format!("{:016x}", x.to_bits())
}
fn words(x: Option<[f64; 1]>) -> String {
    x.map_or("-".into(), |v| w(v[0]))
}
fn close(x: f64, y: f64, line: &str) {
    assert!(
        (x - y).abs() <= 2e-12 * y.abs().max(1.),
        "{line}: {x} != {y}"
    );
}
fn identity(n: &str) -> Option<String> {
    match n {
        "none" => None,
        "withAnimationDefault" => Some("default".into()),
        _ => Some(n.into()),
    }
}
fn named(n: &str) -> Animation {
    if n == "interpolatingSpring" {
        return Animation {
            family: Family::Interpolating(ANALYTIC),
            wrappers: vec![],
        };
    }
    preset(match n {
        "default" => Preset::Default,
        "spring" | "springExplicit" | "springDuration" => Preset::Spring,
        "smooth" => Preset::Smooth,
        "snappy" => Preset::Snappy,
        "bouncy" => Preset::Bouncy,
        "interactiveSpring" => Preset::InteractiveSpring,
        "linear" => Preset::Linear,
        "easeIn" => Preset::EaseIn,
        "easeOut" => Preset::EaseOut,
        "easeInOut" => Preset::EaseInOut,
        _ => panic!("bad preset"),
    })
}
fn circle(n: &str) -> Circle {
    match n {
        "in" => Circle::In,
        "out" => Circle::Out,
        "inOut" => Circle::InOut,
        _ => panic!("bad circle"),
    }
}
fn analytic(a: &[&str]) -> Analytic {
    Analytic {
        mass: d(a[1]),
        stiffness: d(a[2]),
        damping: d(a[3]),
        initial_velocity: d(a[4]),
    }
}
#[test]
fn pinned_named_native_animation_and_mounted_transactions() {
    let (mut n, mut tx, mut joined) = (0, 0, 0);
    let mut key = ("", "");
    let mut state = resolved_spring_zero::<1>(KIND).unwrap();
    let mut animation = named("default");
    let mut sticky = false;
    let mut integrated = zero(0.).unwrap();
    let mut integrating = false;
    for line in FIXTURE.lines() {
        let a: Vec<_> = line.split_whitespace().collect();
        if a[0] == "T" {
            let r = resolved_animation_traversal(
                &["old".into()],
                Tx {
                    animation: identity(a[1]),
                    disables_animations: a[3] == "1",
                },
                1,
                &[
                    Op::Checkpoint,
                    Op::Implicit {
                        animation: identity(a[2]),
                        value: "new".into(),
                    },
                    Op::Checkpoint,
                ],
            )
            .unwrap();
            assert_eq!(r.checkpoints[0].animation, identity(a[1]), "{line}");
            assert_eq!(r.checkpoints[1].animation, identity(a[4]), "{line}");
            tx += 1;
            continue;
        }
        if a[0] != "S" {
            continue;
        }
        let (x, t) = (d(a[2]), d(a[3]));
        if key != (a[1], a[2]) {
            key = (a[1], a[2]);
            state = resolved_spring_zero(KIND).unwrap();
            sticky = false;
            animation = named(a[1]);
            integrating = true;
            integrated = step(
                &zero(0.).unwrap(),
                0.,
                Some(&Visit {
                    event_id: 1,
                    root: Tx {
                        animation: Some("selected".into()),
                        disables_animations: false,
                    },
                    operations: vec![Op::Checkpoint],
                    target: x,
                    animations: vec![("selected".into(), animation.clone())],
                    merge: false,
                }),
            )
            .unwrap();
        }
        let (p, v, l) = match animation.family {
            Family::Spring(params) => {
                state = resolved_spring_advance(state, params, [x], t).unwrap();
                (
                    (!state.finished).then_some(state.position),
                    Some(state.velocity),
                    state.logical_complete,
                )
            }
            Family::Cubic { controls, duration } => {
                let r = resolved_cubic_animation(KIND, controls, duration, [x], t).unwrap();
                (r.position, r.velocity, r.logical_complete)
            }
            Family::Interpolating(params) => {
                let r = resolved_interpolating_spring(KIND, params, [x], t, sticky).unwrap();
                sticky = r.logical_complete;
                (r.position, r.velocity, r.logical_complete)
            }
            _ => unreachable!(),
        };
        if matches!(animation.family, Family::Interpolating(_)) && a[4] != "-" {
            close(p.unwrap()[0], d(a[4]), line);
        } else {
            assert_eq!(words(p), a[4], "{line}");
        }
        assert_eq!(words(v), a[5], "{line}");
        assert_eq!(l, a[6] == "1", "{line}");
        if integrating {
            if t != 0. {
                integrated = step(&integrated, t, None).unwrap();
            }
            assert_eq!(integrated.finished, a[4] == "-", "{line}");
            assert_eq!(integrated.logical_complete, l, "{line}");
            if a[4] == "-" {
                assert_eq!(integrated.position, x);
                integrating = false;
            } else if matches!(animation.family, Family::Interpolating(_)) {
                close(integrated.position, d(a[4]), line);
            } else if d(a[4]) == 0. {
                assert_eq!(integrated.position, 0.);
            } else {
                assert_eq!(w(integrated.position), a[4], "{line}");
            }
            joined += 1;
        }
        n += 1;
    }
    assert_eq!((n, tx), (1560, 48));
    assert!(joined > 900);
}
#[test]
fn discriminating_root_singular_and_terminal_boundary_controls() {
    let (mut curves, mut zeros, mut boundaries, mut guarded, mut admitted) = (0, 0, 0, 0, 0);
    for line in FIXTURE.lines() {
        let a: Vec<_> = line.split_whitespace().collect();
        match a[0] {
            "C" | "R" => {
                let r = if a[0] == "C" {
                    resolved_cubic_curve(std::array::from_fn(|i| d(a[i + 1])), d(a[5])).unwrap()
                } else {
                    resolved_circular_curve(circle(a[1]), d(a[2])).unwrap()
                };
                assert_eq!(w(r.value), a[a.len() - 2], "{line}");
                assert_eq!(r.velocity.map_or("-".into(), w), a[a.len() - 1], "{line}");
                curves += 1;
            }
            "V" => {
                let r = resolved_circular_animation(KIND, circle(a[1]), d(a[2]), [0.], d(a[3]))
                    .unwrap();
                assert_eq!(words(r.position), a[4], "{line}");
                assert_eq!(words(r.velocity), a[5], "{line}");
                assert_eq!(r.velocity_singular, a[4] != "-" && a[5] == "-");
                assert_eq!(r.finished, a[4] == "-");
                assert!(!r.logical_complete);
                zeros += 1;
            }
            "B" => {
                let r = resolved_interpolating_spring(KIND, analytic(&a), [1.], 0., false).unwrap();
                if a[5] == "-" {
                    assert!(r.settling_time.is_none());
                } else {
                    assert!(
                        r.settling_time
                            .unwrap()
                            .to_bits()
                            .abs_diff(d(a[5]).to_bits())
                            <= 8,
                        "{line}"
                    );
                }
                boundaries += 1;
            }
            "G" => {
                assert!(
                    resolved_interpolating_spring(KIND, analytic(&a), [d(a[5])], d(a[6]), false)
                        .is_err(),
                    "{line}"
                );
                guarded += 1;
            }
            "A" => {
                let r =
                    resolved_interpolating_spring(KIND, analytic(&a), [d(a[5])], d(a[6]), false)
                        .unwrap();
                assert_eq!(r.finished, a[7] == "-", "{line}");
                assert_eq!(r.logical_complete, a[8] == "1", "{line}");
                assert!(r.velocity.is_none());
                if a[7] != "-" {
                    close(r.position.unwrap()[0], d(a[7]), line);
                }
                admitted += 1;
            }
            _ => {}
        }
    }
    assert_eq!(
        (curves, zeros, boundaries, guarded, admitted),
        (182, 60, 405, 1620, 11340)
    );
}
