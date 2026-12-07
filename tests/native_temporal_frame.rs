use liquid_plexiglass_26::{
    compositor::{
        FiniteSpatialOperator as Operator, FiniteSpatialSource as Source,
        FiniteSpatialStage as Stage,
    },
    native_filter::{BindingLayoutV1 as Layout, BindingWordsV1 as Binding},
    optics::bindings::{
        ResolvedAnimationStackWrapper as Wrapper, ResolvedAnimationTransaction as Tx,
        ResolvedCircularKind as Curve, ResolvedSpringParameters as Spring,
        ResolvedTraversalOperation as Op,
    },
    public::{Effect, Glass, PublicShape},
    rendering::frame::*,
    Viewport,
};
fn bytes(s: &str) -> Vec<u8> {
    s.as_bytes()
        .chunks_exact(2)
        .map(|x| u8::from_str_radix(std::str::from_utf8(x).unwrap(), 16).unwrap())
        .collect()
}
fn words(s: &str) -> Vec<u16> {
    bytes(s)
        .chunks_exact(2)
        .map(|x| u16::from_le_bytes([x[0], x[1]]))
        .collect()
}
fn n(s: &str) -> f64 {
    s.parse().unwrap()
}
fn f(s: &str) -> f64 {
    f64::from_bits(u64::from_str_radix(s, 16).unwrap())
}
fn bit(s: &str) -> bool {
    s == "1"
}
fn id(s: &str) -> Option<String> {
    (s != "-").then(|| s.to_owned())
}
fn half(x: f64) -> u16 {
    if x == 0. {
        return if x.is_sign_negative() { 0x8000 } else { 0 };
    }
    let sign = if x < 0. { 0x8000 } else { 0 };
    let a = x.abs();
    let e = a.log2().floor() as i32;
    if e < -14 {
        let m = a * 16777216.;
        assert_eq!(m, m.round());
        return sign | m as u16;
    }
    let m = a * 2f64.powi(10 - e);
    assert_eq!(m, m.round());
    sign | (((e + 15) as u16) << 10) | ((m as u16) - 1024)
}
fn stage(a: &[&str]) -> Stage {
    let kind = a[1];
    let coverage = n(a[13]);
    let operator = match kind {
        "vibrant" | "backdrop" => Operator::Vibrancy {
            uniform: Box::new(words(a[2]).try_into().unwrap()),
            coverage,
            backdrop: kind == "backdrop",
        },
        "mask" => Operator::Mask { coverage },
        "highlight" => Operator::Highlight {
            uniform: Box::new(words(a[2]).try_into().unwrap()),
            normal: [n(a[14]), n(a[15])],
        },
        "background" | "foreground" => Operator::Optical {
            source: if a[16] == "-" {
                Source::Original(0)
            } else {
                Source::Current([a[16].parse().unwrap(), a[17].parse().unwrap()])
            },
            binding: Binding::unpack(
                &bytes(a[2]),
                if kind == "foreground" {
                    Layout::Sdf128
                } else {
                    Layout::Sdf272
                },
            )
            .unwrap(),
            edr_word: half(n(a[3])),
            bleed_positive: if kind == "foreground" {
                None
            } else {
                Some(bit(a[4]))
            },
        },
        _ => panic!("bad stage"),
    };
    Stage {
        operator,
        mapping_rect: [0., 0., 64., 4.],
        sdf_rect: std::array::from_fn(|i| n(a[5 + i])),
        scissor: std::array::from_fn(|i| a[9 + i].parse().unwrap()),
    }
}
fn animation(s: &str) -> ResolvedTemporalAnimation {
    let (spec, ws) = s.split_once(';').unwrap();
    let a: Vec<_> = spec.split(':').collect();
    let family = match a[0] {
        "cubic" => ResolvedTemporalFamily::Cubic {
            controls: std::array::from_fn(|i| n(a[i + 1])),
            duration: n(a[5]),
        },
        "circular" => ResolvedTemporalFamily::Circular {
            curve: match a[1] {
                "in" => Curve::In,
                "out" => Curve::Out,
                "inOut" => Curve::InOut,
                _ => panic!("bad curve"),
            },
            duration: n(a[2]),
        },
        "spring" => ResolvedTemporalFamily::Spring(Spring {
            response: n(a[1]),
            damping_fraction: n(a[2]),
            blend_duration: n(a[3]),
        }),
        _ => panic!("bad animation"),
    };
    let wrappers = if ws == "-" {
        vec![]
    } else {
        ws.split(',')
            .map(|w| {
                let a: Vec<_> = w.split(':').collect();
                match a[0] {
                    "delay" => Wrapper::Delay(n(a[1])),
                    "speed" => Wrapper::Speed(n(a[1])),
                    "logical" => Wrapper::Logical(n(a[1])),
                    "r" => Wrapper::Repeat {
                        count: if a[1] == "-" {
                            None
                        } else {
                            Some(a[1].parse().unwrap())
                        },
                        autoreverses: bit(a[2]),
                    },
                    _ => panic!("bad wrapper"),
                }
            })
            .collect()
    };
    ResolvedTemporalAnimation { family, wrappers }
}
fn visit(a: &[&str]) -> Option<ResolvedTemporalVisit> {
    if a[9] == "-" {
        return None;
    }
    let mut ops = vec![
        Op::Checkpoint,
        Op::Implicit {
            animation: Some("b".into()),
            value: a[13].into(),
        },
    ];
    if a[14] != "none" {
        ops.push(Op::Explicit(id(a[14])));
    }
    ops.push(Op::Checkpoint);
    Some(ResolvedTemporalVisit {
        event_id: a[9].parse().unwrap(),
        target: n(a[10]),
        root: Tx {
            animation: id(a[11]),
            disables_animations: bit(a[12]),
        },
        operations: ops,
        merge: bit(a[15]),
        animations: vec![
            ("a".into(), animation(a[16])),
            ("b".into(), animation(a[17])),
        ],
    })
}
#[test]
fn resolved_time_to_spatial_attachments() {
    let e = Effect::new(
        "temporal",
        [0., 0., 64., 4.],
        Glass::REGULAR,
        PublicShape::Capsule,
    )
    .unwrap();
    let view = Viewport {
        width: 64,
        height: 4,
        origin: [0., 0.],
        density: 1.,
        magnification: 1.,
        samples: 1,
    };
    let source_rect = [-96., -14., 256., 32.];
    let mut state = resolved_temporal_zero(0.).unwrap();
    let (mut stages, mut tracks, mut sources, mut initials) = (vec![], vec![], vec![], vec![]);
    let lines: Vec<_> =
        include_str!("../evidence/qualification/native-temporal-frame-v1/fixture.tsv")
            .lines()
            .collect();
    let (mut i, mut frames, mut total, mut changes, mut captures) = (0, 0, 0, 0, 0);
    while i < lines.len() {
        let a: Vec<_> = lines[i].split('\t').collect();
        i += 1;
        match a[0] {
            "Q" => {
                state = resolved_temporal_zero(0.).unwrap();
                stages.clear();
                tracks.clear();
                sources.clear();
                initials.clear();
            }
            "I" => {
                initials.push(words(a[2]));
                sources.push(words(a[3]));
            }
            "S" => stages.push(stage(&a)),
            "T" => tracks.push(ResolvedTemporalTrack {
                stage: a[1].parse().unwrap(),
                kind: match a[2] {
                    "coverage" => ResolvedTemporalTrackKind::Coverage,
                    "edr" => ResolvedTemporalTrackKind::Edr,
                    "sdfX" => ResolvedTemporalTrackKind::SdfX,
                    _ => panic!("bad track"),
                },
                from: n(a[3]),
                to: n(a[4]),
            }),
            "F" => {
                let time = n(a[2]);
                let generation: u64 = a[3].parse().unwrap();
                let index = generation as usize % 2;
                let src = [sources[index].as_slice()];
                let initial = &initials[index];
                let visit = visit(&a);
                let frame = e
                    .render_resolved_temporal_frame(
                        &src,
                        &stages,
                        &tracks,
                        &view,
                        source_rect,
                        initial,
                        &state,
                        time,
                        visit.as_ref(),
                        generation,
                    )
                    .unwrap();
                assert_eq!(
                    frame.state.position.to_bits(),
                    f(a[4]).to_bits(),
                    "{}",
                    a[1]
                );
                assert_eq!(frame.state.logical_complete, bit(a[5]));
                assert_eq!(frame.state.finished, bit(a[6]));
                assert_eq!(frame.state.stack.cycle, a[7].parse::<u64>().unwrap());
                assert_eq!(frame.state.stack.start.to_bits(), f(a[8]).to_bits());
                assert_eq!(
                    frame.source_changed,
                    state.source_generation != Some(generation)
                );
                assert!(!frame.reused_prior_frame);
                assert_eq!(frame.current_captures, 1);
                assert_eq!(
                    frame.position_changed,
                    frame.state.position != state.position
                );
                changes += usize::from(frame.source_changed);
                captures += frame.current_captures;
                state = frame.state;
                let resolved =
                    resolved_temporal_spatial_stages(&stages, &tracks, state.position).unwrap();
                for j in 0..stages.len() {
                    let a2: Vec<_> = lines[i].split('\t').collect();
                    i += 1;
                    assert_eq!(a2[0], "A");
                    let expected = words(a2[1]);
                    // The integrated call returns the final attachment. Prefix renders
                    // independently reproduce every earlier stage from original inputs.
                    let got = if j + 1 == stages.len() {
                        frame.rgba.clone()
                    } else {
                        e.render_air_finite_spatial_frame(
                            &src,
                            &resolved[..=j],
                            &view,
                            source_rect,
                            initial,
                        )
                        .unwrap()
                    };
                    let got: Vec<_> = got.into_iter().flat_map(|c| c.map(half)).collect();
                    assert_eq!(got, expected, "{} stage {}", a[1], j);
                    total += got.len();
                }
                frames += 1;
            }
            _ => panic!("unknown record"),
        }
    }
    assert_eq!((frames, total, changes, captures), (56, 229376, 24, 56));
}
#[test]
fn marked_dispatch_and_default_replay_preserve_active_state() {
    let a = ResolvedTemporalAnimation {
        family: ResolvedTemporalFamily::Cubic {
            controls: [0., 0., 1., 1.],
            duration: 0.5,
        },
        wrappers: vec![Wrapper::Repeat {
            count: Some(2),
            autoreverses: true,
        }],
    };
    let plan = ResolvedTemporalDispatchPlan {
        operations: vec![
            Op::Checkpoint,
            Op::Implicit {
                animation: Some("a".into()),
                value: String::new(),
            },
            Op::Checkpoint,
        ],
        animations: vec![("a".into(), a)],
    };
    let write = |target, value: &str| ResolvedTemporalDispatchAction::Write {
        event_id: 1,
        root: Tx {
            animation: Some("a".into()),
            disables_animations: false,
        },
        target,
        values: vec![value.into()],
    };
    let s = resolved_temporal_dispatch(
        &resolved_temporal_zero(0.).unwrap(),
        0.,
        write(0.5, "one"),
        &plan,
    )
    .unwrap();
    let s = resolved_temporal_dispatch(&s, 0., write(1., "two"), &plan).unwrap();
    assert!(s.pending.is_some());
    assert_eq!(s.position, 0.);
    let s =
        resolved_temporal_dispatch(&s, 0., ResolvedTemporalDispatchAction::Drain, &plan).unwrap();
    assert_eq!(s.target, 1.);
    assert_eq!(s.event_id, 0);
    assert_eq!(s.values, vec!["two"]);
    assert!(!s.finished);
    assert!(s.pending.is_none());
    let s = resolved_temporal_step(&s, 0.75, None).unwrap();
    assert_eq!(s.stack.cycle, 1);
    let n =
        resolved_temporal_dispatch(&s, 0.75, ResolvedTemporalDispatchAction::Drain, &plan).unwrap();
    let mut expected = s.clone();
    expected.dispatch_time = 0.75;
    assert_eq!(expected, n);
    assert!(resolved_temporal_step(&n, 0.5, None).is_err());
}
#[test]
fn new_mounted_transaction_checkpoint_corpus() {
    use liquid_plexiglass_26::optics::bindings::resolved_animation_traversal;
    let mut previous = vec![];
    let mut policy = 0;
    let mut no = false;
    let mut ni = false;
    let mut count = 0;
    let id = |s: &str| if s == "0" { None } else { Some(s.to_owned()) };
    for l in include_str!("../evidence/qualification/native-temporal-frame-v1/unmarked.tsv").lines()
    {
        let a: Vec<_> = l.split('\t').collect();
        if a[0] == "Q" {
            previous.clear();
            policy = a[1].parse::<i32>().unwrap();
            no = a[2] == "1";
            ni = a[3] == "1";
            continue;
        }
        let v: Vec<_> = a[1].split(',').collect();
        let mut ops = vec![
            Op::Checkpoint,
            Op::Implicit {
                animation: if no { None } else { id("11") },
                value: v[1].into(),
            },
            Op::Checkpoint,
        ];
        if policy == 1 || policy == 2 {
            ops.push(Op::Explicit(if policy == 1 { id("13") } else { None }));
        }
        if policy == 3 || policy == 4 {
            ops.push(Op::Disable(policy == 3));
        }
        ops.extend([
            Op::Checkpoint,
            Op::Checkpoint,
            Op::Implicit {
                animation: if ni { None } else { id("12") },
                value: v[2].into(),
            },
            Op::Checkpoint,
        ]);
        let r = resolved_animation_traversal(
            &previous,
            Tx {
                animation: id(v[3]),
                disables_animations: v[4] == "1",
            },
            v[0].parse().unwrap(),
            &ops,
        )
        .unwrap();
        let got = r
            .checkpoints
            .iter()
            .map(|x| {
                format!(
                    "{}:{}",
                    x.animation.as_deref().unwrap_or("0"),
                    usize::from(x.disables_animations)
                )
            })
            .collect::<Vec<_>>()
            .join(",");
        assert_eq!(got, a[2]);
        previous = r.values;
        count += 1;
    }
    assert_eq!(count, 1374);
}
