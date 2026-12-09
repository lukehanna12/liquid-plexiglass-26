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
fn observed_descriptor(token: &str) -> Option<(ResolvedNativeAnimationFamily, Vec<Wrapper>)> {
    let (family_token, ws) = token.split_once(';').unwrap();
    let mut parts = family_token.split(':');
    let kind = parts.next().unwrap();
    if kind == "nil" {
        return None;
    }
    let p: Vec<_> = parts.filter(|x| !x.is_empty()).map(f).collect();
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
                    "delay" => Wrapper::Delay(f(a[1])),
                    "speed" => Wrapper::Speed(f(a[1])),
                    "logical" => Wrapper::Logical(f(a[1])),
                    _ => panic!("bad wrapper"),
                }
            })
            .collect()
    };
    let family = match kind {
        "default" => ResolvedNativeAnimationFamily::Default,
        "spring" => ResolvedNativeAnimationFamily::Fluid(Spring {
            response: p[0],
            damping_fraction: p[1],
            blend_duration: p[2],
        }),
        "interpolating" => ResolvedNativeAnimationFamily::Interpolating(
            liquid_plexiglass_26::optics::bindings::ResolvedInterpolatingSpringParameters {
                mass: p[0],
                stiffness: p[1],
                damping: p[2],
                initial_velocity: p[3],
            },
        ),
        "cubic" => ResolvedNativeAnimationFamily::Cubic {
            coefficients: p[..6].try_into().unwrap(),
            duration: p[6],
        },
        "circular" => ResolvedNativeAnimationFamily::Circular {
            curve: match p[0] as i32 {
                1 => Curve::In,
                2 => Curve::Out,
                3 => Curve::InOut,
                _ => panic!("bad circle"),
            },
            duration: p[1],
        },
        _ => panic!("bad descriptor"),
    };
    Some((family, wrappers))
}

fn observed_animation(token: &str) -> ResolvedTemporalAnimation {
    let (family, wrappers) = observed_descriptor(token).unwrap();
    resolved_native_animation_descriptor(family, wrappers).unwrap()
}
fn animation(s: &str) -> ResolvedTemporalAnimation {
    if let Some(token) = s.strip_prefix("observed|") {
        return observed_animation(token);
    }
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
fn replay_spatial_frames(
    data: &str,
    strengthening: bool,
    cross_stage: bool,
) -> (usize, usize, usize, usize) {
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
    let mut palette: Vec<[u16; 4]> = vec![];
    let mut color_words = 0;
    let mut output_words = 0;
    let lines: Vec<_> = data.lines().collect();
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
                assert!(palette.is_empty());
            }
            "P" => {
                use liquid_plexiglass_26::optics::bindings::{
                    resolved_material_color, ResolvedMaterialColorSpace,
                };
                assert!(cross_stage);
                let input: [f32; 4] = a[2]
                    .split(',')
                    .map(|w| f32::from_bits(u32::from_str_radix(w, 16).unwrap()))
                    .collect::<Vec<_>>()
                    .try_into()
                    .unwrap();
                let expected: Vec<u32> = a[3]
                    .split(',')
                    .map(|w| u32::from_str_radix(w, 16).unwrap())
                    .collect();
                let space = match a[1] {
                    "0" => ResolvedMaterialColorSpace::Srgb,
                    "1" => ResolvedMaterialColorSpace::Linear,
                    "2" => ResolvedMaterialColorSpace::P3,
                    _ => panic!("unknown space"),
                };
                let v = resolved_material_color(space, input, &[], None)
                    .unwrap()
                    .linear_rgba;
                assert_eq!(v.map(f32::to_bits).as_slice(), expected);
                color_words += 4;
                palette.push([v[0] * v[3], v[1] * v[3], v[2] * v[3], v[3]].map(half32));
            }
            "I" => {
                let initial = words(a[2]);
                let source = words(a[3]);
                if cross_stage {
                    assert_eq!(palette.len(), 24);
                    let layout = |w: usize, h: usize, salt: usize| {
                        (0..w * h)
                            .flat_map(|i| {
                                let x = i % w;
                                let y = i / w;
                                palette[(x * 3 + y * 5 + salt + (x * y) % 7) % palette.len()]
                            })
                            .collect::<Vec<_>>()
                    };
                    let i = layout(64, 4, 11);
                    let s = layout(32, 32, 0);
                    assert_eq!(i, initial);
                    assert_eq!(s, source);
                    initials.push(i);
                    sources.push(s);
                    palette.clear();
                } else {
                    initials.push(initial);
                    sources.push(source);
                }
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
                if strengthening {
                    let h: Vec<_> = lines[i].split('\t').collect();
                    i += 1;
                    assert_eq!(h[0], "H");
                    let analytic = bit(h[8]);
                    let compare = |x: Option<f64>, y: &str, bounded: bool| {
                        if y == "-" {
                            assert!(x.is_none());
                        } else {
                            let x = x.unwrap();
                            let y = f(y);
                            if bounded {
                                assert!((x - y).abs() <= 2e-12 * y.abs().max(1.));
                            } else {
                                assert_eq!(x.to_bits(), y.to_bits());
                            }
                        }
                    };
                    compare(Some(frame.state.position), a[4], analytic);
                    assert_eq!(frame.state.animation_id.as_deref(), Some(h[1]));
                    assert_eq!(frame.state.sample_animation_id.as_deref(), Some(h[1]));
                    compare(frame.state.sample_time, h[2], false);
                    compare(frame.state.child_time, h[3], false);
                    compare(frame.state.child_position, h[4], analytic);
                    compare(frame.state.sampled_position, h[5], analytic);
                    compare(frame.state.velocity, h[6], false);
                    assert_eq!(frame.state.velocity_singular, bit(h[7]));
                } else {
                    assert_eq!(
                        frame.state.position.to_bits(),
                        f(a[4]).to_bits(),
                        "{}",
                        a[1]
                    );
                }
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
                if cross_stage {
                    use liquid_plexiglass_26::output_color::{
                        encode_fixed_attachment, AttachmentSourceFormat, Format,
                    };
                    let d: Vec<_> = lines[i].split('\t').collect();
                    i += 1;
                    assert_eq!(d[0], "D");
                    let fmt = [
                        Format::Rgba16Float,
                        Format::Bgra8Unorm,
                        Format::Bgra8UnormSrgb,
                        Format::Bgra10Xr,
                        Format::Bgra10XrSrgb,
                    ][d[1].parse::<usize>().unwrap()];
                    let src: Vec<u8> = frame
                        .rgba
                        .iter()
                        .flat_map(|c| c.map(half))
                        .flat_map(u16::to_le_bytes)
                        .collect();
                    assert_eq!(
                        encode_fixed_attachment(&src, AttachmentSourceFormat::Rgba16Float, fmt)
                            .unwrap(),
                        bytes(d[2]),
                        "{} drawable",
                        a[1]
                    );
                    output_words += src.len() / 2;
                }
                frames += 1;
            }
            _ => panic!("unknown record"),
        }
    }
    if cross_stage {
        assert_eq!(color_words, 1536);
        assert_eq!(output_words, 57344);
    }
    (frames, total, changes, captures)
}
#[test]
fn resolved_time_to_spatial_attachments() {
    assert_eq!(
        replay_spatial_frames(
            include_str!("../evidence/qualification/native-temporal-frame-v1/fixture.tsv"),
            false,
            false
        ),
        (56, 229376, 24, 56)
    );
}
#[test]
fn observed_animation_strengthening_spatial_attachments() {
    let (frames, total, changes, captures) = replay_spatial_frames(
        include_str!("../evidence/qualification/native-animation-strengthening-v1/frames.tsv"),
        true,
        false,
    );
    assert!(frames >= 56 && changes > 8);
    assert_eq!(total, frames * 4096);
    assert_eq!(captures, frames);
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

fn half32(x: f32) -> u16 {
    let w = x.to_bits();
    let sign = ((w >> 16) & 0x8000) as u16;
    let e = ((w >> 23) & 255) as i32 - 127;
    assert!(e <= 15);
    if e < -25 {
        return sign;
    }
    let m = (w & 0x7fffff) | 0x800000;
    let shift = if e >= -14 { 13 } else { -e - 1 };
    let q = m >> shift;
    let r = m & ((1 << shift) - 1);
    let mid = 1 << (shift - 1);
    let q = q + u32::from(r > mid || (r == mid && q & 1 != 0));
    sign | if e >= -14 {
        (((e + 15) << 10) as u32 + q - 1024) as u16
    } else {
        q as u16
    }
}
#[test]
fn public_color_time_optics_drawable_chain() {
    let (frames, words, changes, captures) = replay_spatial_frames(
        include_str!("../evidence/qualification/native-cross-stage-v1/fixture.tsv"),
        false,
        true,
    );
    assert_eq!((frames, words, captures), (56, 229376, 56));
    assert!(changes > 0);
}
