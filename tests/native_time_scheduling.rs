use liquid_plexiglass_26::optics::bindings::{
    resolved_animation_schedule as schedule, resolved_animation_stack_advance as advance,
    resolved_animation_stack_clock as clock, resolved_animation_stack_zero as zero,
    resolved_animation_traversal as traversal, resolved_circular_animation as circular,
    resolved_cubic_animation as cubic, resolved_interpolating_spring as analytic,
    resolved_spring_advance as spring, resolved_spring_zero as spring_zero,
    ResolvedAnimationStackWrapper as Wrapper, ResolvedAnimationTransaction as Transaction,
    ResolvedCircularKind as Curve, ResolvedInterpolatingSpringParameters as Analytic,
    ResolvedScheduleAction as Action, ResolvedScheduledInput as Input, ResolvedSpringKind as Kind,
    ResolvedSpringParameters as Fluid, ResolvedSpringState as SpringState,
    ResolvedTraversalOperation as Operation,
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
fn stack(x: &str) -> Vec<Wrapper> {
    x.split(',')
        .map(|w| {
            let a: Vec<_> = w.split(':').collect();
            match a[0] {
                "0" => Wrapper::Delay(d(a[1])),
                "1" => Wrapper::Speed(d(a[1])),
                "2" => Wrapper::Logical(d(a[1])),
                "r" => Wrapper::Repeat {
                    count: count(a[1]),
                    autoreverses: bit(a[2]),
                },
                _ => panic!("bad wrapper"),
            }
        })
        .collect()
}
fn real<const N: usize>(lines: &[&str], base: u32, ws: &[Wrapper], k: Kind, target: [f64; N]) {
    let mut ss = spring_zero(k).unwrap();
    let mut state = zero();
    for line in lines {
        let a: Vec<_> = line.split_whitespace().collect();
        let t = d(a[1]);
        let c = clock(ws, state, t).unwrap();
        let (p, l) = child(base, k, target, c.time, &mut ss, c.logical_complete);
        let r = advance(k, ws, state, target, t, p, l).unwrap();
        if base == 3 && k != Kind::Scalar32 && a[2] != "-" {
            for (x, y) in r.position.unwrap().into_iter().zip(a[2].split(',').map(d)) {
                assert!((x - y).abs() <= 2e-12 * y.abs().max(1.), "{line}");
            }
        } else {
            assert_eq!(words(r.position, k), a[2], "{line}");
        }
        assert_eq!(r.state.logical_complete, bit(a[3]), "{line}");
        state = r.state;
        if r.reset_child {
            ss = spring_zero(k).unwrap();
        }
    }
}
fn ident(x: &str) -> Option<String> {
    (x != "0").then(|| x.to_owned())
}
fn input(s: &str) -> Input {
    let a: Vec<_> = s.split(',').collect();
    Input {
        event_id: a[0].parse().unwrap(),
        payload: a[1].to_owned(),
        values: vec![a[2].to_owned(), a[3].to_owned()],
        root: Transaction {
            animation: ident(a[4]),
            disables_animations: bit(a[5]),
        },
    }
}
fn desc(x: &Input) -> String {
    format!(
        "{},{},{},{},{}",
        x.event_id,
        x.payload,
        x.values.join(","),
        x.root.animation.as_deref().unwrap_or("0"),
        u8::from(x.root.disables_animations)
    )
}
fn visits(xs: &[Input]) -> String {
    if xs.is_empty() {
        "-".into()
    } else {
        xs.iter().map(desc).collect::<Vec<_>>().join(";")
    }
}
fn operations(policy: u32, no: bool, ni: bool, values: &[String]) -> Vec<Operation> {
    let mut a = vec![
        Operation::Checkpoint,
        Operation::Implicit {
            animation: ident(if no { "0" } else { "11" }),
            value: values[0].clone(),
        },
        Operation::Checkpoint,
    ];
    match policy {
        1 => a.push(Operation::Explicit(ident("13"))),
        2 => a.push(Operation::Explicit(None)),
        3 => a.push(Operation::Disable(true)),
        4 => a.push(Operation::Disable(false)),
        _ => (),
    }
    a.extend([
        Operation::Checkpoint,
        Operation::Checkpoint,
        Operation::Implicit {
            animation: ident(if ni { "0" } else { "12" }),
            value: values[1].clone(),
        },
        Operation::Checkpoint,
    ]);
    a
}
#[test]
fn native_time_scheduling_replay() {
    let lines: Vec<_> =
        include_str!("../evidence/qualification/native-time-scheduling-v1/replay.tsv")
            .lines()
            .collect();
    let (mut i, mut nested, mut real_count, mut visits_count, mut schedules) = (0, 0, 0, 0, 0);
    let mut state = zero();
    let mut ws = vec![];
    let mut duration = 0.;
    let mut counter = 0;
    let mut previous = vec![];
    let (mut policy, mut no, mut ni) = (0, false, false);
    let mut pending = None;
    while i < lines.len() {
        let line = lines[i];
        let a: Vec<_> = line.split_whitespace().collect();
        i += 1;
        match a[0] {
            "N" => {
                state = zero();
                duration = d(a[2]);
                ws = stack(a[3]);
                counter = 0;
            }
            "S" => {
                let t = d(a[1]);
                let c = clock(&ws, state, t).unwrap();
                assert_eq!(w(c.time, Kind::Scalar64), a[2], "{line}");
                assert_eq!(c.logical_complete, bit(a[3]));
                assert_eq!(counter, a[4].parse::<u64>().unwrap());
                assert!(!c.delegates_velocity && !c.delegates_merge);
                let p = (c.time <= duration).then_some([2.5 * c.time]);
                let r = advance(
                    Kind::Scalar64,
                    &ws,
                    state,
                    [2.5],
                    t,
                    p,
                    c.logical_complete || c.time >= 0.125,
                )
                .unwrap();
                assert_eq!(words(r.position, Kind::Scalar64), a[5], "{line}");
                assert_eq!(r.state.logical_complete, bit(a[6]));
                assert_eq!(r.reset_child, bit(a[7]));
                assert_eq!(w(r.state.start, Kind::Scalar64), a[8]);
                assert_eq!(r.state.cycle, a[9].parse::<u64>().unwrap());
                assert!(r.velocity.is_none());
                state = r.state;
                counter = if r.reset_child { 0 } else { counter + 1 };
                nested += 1;
            }
            "R" => {
                let base = a[1].parse().unwrap();
                let wrappers = stack(a[4]);
                let start = i;
                while i < lines.len() && lines[i].starts_with("A\t") {
                    i += 1;
                }
                let rows = &lines[start..i];
                real_count += rows.len();
                match a[2] {
                    "0" => real(rows, base, &wrappers, Kind::Scalar64, [2.5]),
                    "1" => real(rows, base, &wrappers, Kind::Scalar32, [2.5]),
                    "2" => real(rows, base, &wrappers, Kind::Pair64, [1.25, -2.5, 0.125, 9.]),
                    _ => panic!("{line}"),
                }
            }
            "T" => {
                previous.clear();
                policy = a[2].parse().unwrap();
                no = bit(a[3]);
                ni = bit(a[4]);
            }
            "V" => {
                let x = input(a[1]);
                let r = traversal(
                    &previous,
                    x.root,
                    x.event_id,
                    &operations(policy, no, ni, &x.values),
                )
                .unwrap();
                assert_eq!(r.event_id, x.event_id);
                assert_eq!(r.values, x.values);
                let out = r
                    .checkpoints
                    .iter()
                    .map(|s| {
                        format!(
                            "{}:{}",
                            s.animation.as_deref().unwrap_or("0"),
                            u8::from(s.disables_animations)
                        )
                    })
                    .collect::<Vec<_>>()
                    .join(",");
                assert_eq!(out, a[2], "{line}");
                previous = r.values;
                visits_count += 1;
            }
            "Q" => {
                pending = None;
                schedules += 1;
            }
            "W" => {
                let r = schedule(pending, Action::Write(input(a[1]))).unwrap();
                assert_eq!(visits(&r.visits), a[2], "{line}");
                pending = r.pending;
            }
            "D" => {
                let r = schedule(pending, Action::Drain).unwrap();
                assert_eq!(visits(&r.visits), a[1], "{line}");
                pending = r.pending;
            }
            _ => panic!("{line}"),
        }
    }
    assert_eq!(
        (nested, real_count, visits_count, schedules),
        (12762, 8123, 2161, 148)
    );
}
#[test]
fn bounded_input_hardening() {
    let ws = [Wrapper::Repeat {
        count: None,
        autoreverses: true,
    }];
    assert!(clock(&ws, zero(), -1.).is_err());
    let mut state = zero();
    state.cycle = 9_007_199_254_740_991;
    assert!(advance(Kind::Scalar64, &ws, state, [1.], 1., None, false).is_err());
    let x = input("1,1,0,0,0,0");
    assert!(traversal(&["x".into()], x.root.clone(), 1, &[Operation::Checkpoint]).is_err());
    let r = schedule(None, Action::Write(x)).unwrap();
    assert!(schedule(r.pending, Action::Write(input("1,2,0,0,1,0"))).is_err());
    assert!(schedule(None, Action::Drain).unwrap().visits.is_empty());
}
