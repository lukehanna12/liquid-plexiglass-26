use liquid_plexiglass_26::{
    native_controls::*,
    optics::bindings::{
        ResolvedMaterialSpringNormOrders, ResolvedMaterialSpringOrder, ResolvedMaterialSpringState,
        ResolvedMaterialStyleKey, ResolvedMaterialVector, ResolvedSpringParameters,
    },
    public::Scheme,
};
const FIXTURE: &str =
    include_str!("../evidence/qualification/native-control-integration-v1/fixtures.txt");
fn n(s: &str) -> f64 {
    s.parse().unwrap()
}
fn u(s: &str) -> usize {
    s.parse().unwrap()
}
fn b(s: &str) -> bool {
    s == "1"
}
fn scheme(s: &str) -> Scheme {
    if s == "dark" {
        Scheme::Dark
    } else {
        Scheme::Light
    }
}
fn rect(x: &[&str]) -> Rect {
    [n(x[0]), n(x[1]), n(x[2]), n(x[3])]
}
fn kind(s: &str) -> Kind {
    match s {
        "button" | "button-regular" | "button-clear" | "button-prominent" => Kind::Button,
        "segmented" => Kind::Segmented,
        "glass-segmented" => Kind::GlassSegmented,
        "toolbar-segmented" => Kind::ToolbarSegmented,
        "slider" => Kind::Slider,
        "toggle" => Kind::Toggle,
        "glass-toggle" => Kind::GlassToggle,
        "dropdown" | "menu" => Kind::Dropdown,
        _ => panic!("{s}"),
    }
}
fn size(s: &str) -> IntrinsicControlSize {
    match s {
        "regular" => IntrinsicControlSize::Regular,
        "small" => IntrinsicControlSize::Small,
        "mini" => IntrinsicControlSize::Mini,
        "large" => IntrinsicControlSize::Large,
        _ => panic!("{s}"),
    }
}
fn key(s: &str) -> Key {
    match s {
        "right" => Key::Right,
        "left" => Key::Left,
        "home" => Key::Home,
        "end" => Key::End,
        "space" => Key::Space,
        "enter" => Key::Enter,
        _ => panic!("{s}"),
    }
}
fn make(route: &str, sc: &str, rtl: bool) -> State {
    let mut s = State::new(kind(route));
    s.scheme = scheme(sc);
    s.rtl = rtl;
    s.style = match route {
        "button-clear" => Style::Clear,
        "button-prominent" => Style::Prominent,
        _ => Style::Regular,
    };
    s
}
#[test]
fn intrinsic_and_events() {
    let mut counts = [0; 5];
    for line in FIXTURE.lines() {
        let x: Vec<_> = line.split_whitespace().collect();
        match x[0] {
            "intrinsic" => {
                let k = kind(x[1]);
                let m = u(x[6]);
                let labels: Vec<_> = x[7..7 + m].iter().map(|s| n(s)).collect();
                let r = intrinsic_metrics(k, size(x[4]), &labels, b(x[5]), b(x[3]), None).unwrap();
                let a = &x[7 + m..];
                assert_eq!(r.fit, [n(a[0]), n(a[1])]);
                assert_eq!(r.frame, [n(a[2]), n(a[3])]);
                let items: Vec<_> = a[4..].chunks_exact(4).map(rect).collect();
                assert_eq!(r.items, items);
                if k == Kind::Segmented {
                    let mut s = make(x[1], x[2], b(x[3]));
                    s.count = m;
                    let l = layout_with_intrinsic(
                        &s,
                        0.,
                        LayoutOptions::new([0., 0., 1., 1.]),
                        [0., 0.],
                        size(x[4]),
                        &labels,
                        None,
                    )
                    .unwrap();
                    assert_eq!(l.rect, [0., 0., r.frame[0], r.frame[1]]);
                    assert_eq!(l.items, items);
                }
                counts[0] += 1;
            }
            "key" => {
                let mut s = make(x[1], x[2], b(x[3]));
                s.count = u(x[7]);
                s.enabled = b(x[5]);
                s.focused = b(x[6]);
                let segment = x[1].contains("segmented");
                if segment {
                    s.selected = u(x[8]);
                } else {
                    s.value = n(x[8]);
                    s.from = s.value;
                    s.target = s.value;
                }
                let r = advance_focused_control_key(&s, key(x[4]), 0.1).unwrap();
                let v = if segment { r.selected as f64 } else { r.value };
                assert!((v - n(x[9])).abs() < 1e-15, "{line}");
                counts[1] += 1;
            }
            "button" => {
                let mut s = make(x[1], x[2], b(x[3]));
                let mut actions = 0;
                for (i, phase) in [
                    "down-settled",
                    "exit-settled",
                    "reenter-settled",
                    "up-settled",
                    "disabled-click",
                ]
                .iter()
                .enumerate()
                {
                    let t = i as f64 * 0.1;
                    if i == 4 {
                        s = s
                            .advance(Event::Enable(false), t, Input::default())
                            .unwrap();
                        s = s.advance(Event::Down, t, Input::default()).unwrap();
                        s = s.advance(Event::Up, t, Input::default()).unwrap();
                    } else {
                        s = s
                            .advance(
                                if i == 0 {
                                    Event::Down
                                } else if i == 3 {
                                    Event::Up
                                } else {
                                    Event::Move
                                },
                                t,
                                Input {
                                    inside: i != 1,
                                    ..Default::default()
                                },
                            )
                            .unwrap();
                    }
                    actions += s.activate as usize;
                    if *phase == x[4] {
                        assert_eq!(actions, u(x[5]));
                        break;
                    }
                }
                counts[2] += 1;
            }
            "placement" => {
                let f = rect(&x[6..10]);
                assert_eq!(
                    appkit_menu_placement(rect(&x[2..6]), [f[2], f[3]], rect(&x[10..14]), b(x[1]))
                        .unwrap(),
                    f
                );
                counts[3] += 1;
            }
            "command" => {
                let mut s = CommandMenuState::new(u(x[3])).unwrap();
                s.scheme = scheme(x[1]);
                s.rtl = b(x[2]);
                s.disabled_items = vec![1];
                let choose = |i| Input {
                    index: Some(i),
                    ..Default::default()
                };
                if x[4] == "disabled" {
                    s = s.advance(Event::Open, 0., Input::default()).unwrap();
                    s = s.advance(Event::Choose, 0.1, choose(0)).unwrap();
                }
                s = s.advance(Event::Open, 0.2, Input::default()).unwrap();
                assert!(s
                    .layout(LayoutOptions::new([0., 0., 100., 24.]))
                    .unwrap()
                    .popup
                    .is_some());
                s = s
                    .advance(
                        if x[4] == "cancel" {
                            Event::Dismiss
                        } else {
                            Event::Choose
                        },
                        0.3,
                        choose(if x[4] == "disabled" { 1 } else { 0 }),
                    )
                    .unwrap();
                assert_eq!(s.invoked, if x[4] == "command" { Some(0) } else { None });
                assert_eq!(
                    s.last_command,
                    if x[4] == "cancel" { None } else { Some(0) }
                );
                assert_eq!(s.open, x[4] == "disabled");
                s = s.advance(Event::Dismiss, 0.4, Input::default()).unwrap();
                assert!(!s.open && s.invoked.is_none());
                counts[4] += 1;
            }
            "face" => {}
            _ => panic!("{line}"),
        }
    }
    assert_eq!(counts, [512, 92, 60, 88, 12]);
    let mut s = State::new(Kind::Button);
    s.enabled = false;
    assert!(advance_focused_control_key(&s, Key::Right, 0.).is_err());
    assert!(advance_focused_control_key(&State::new(Kind::Slider), Key::Right, 0.).is_err());
    let s = CommandMenuState::new(3)
        .unwrap()
        .advance(Event::Enable(false), 0., Input::default())
        .unwrap()
        .advance(Event::Open, 0.1, Input::default())
        .unwrap();
    assert!(!s.open);
    assert!(s
        .advance(
            Event::Choose,
            0.2,
            Input {
                index: Some(0),
                ..Default::default()
            }
        )
        .unwrap()
        .invoked
        .is_none());
}
fn trace_bindings(mut f: impl FnMut(f64, f64, f32)) {
    let mut s = ResolvedMaterialSpringState::zero();
    let mut count = 0;
    for line in FIXTURE.lines().filter(|x| x.starts_with("face ")) {
        let x: Vec<_> = line.split_whitespace().collect();
        if b(x[1]) {
            s = ResolvedMaterialSpringState::zero();
        }
        let base = n(x[2]);
        let target = n(x[3]);
        let t = n(x[4]);
        let len = u(x[5]);
        let keys: Vec<ResolvedMaterialStyleKey> = x[6..6 + len]
            .iter()
            .map(|h| std::array::from_fn(|i| u8::from_str_radix(&h[2 * i..2 * i + 2], 16).unwrap()))
            .collect();
        let p = 6 + len;
        let delta = ResolvedMaterialVector {
            scalar: n(x[p]) as f32,
            pair: [0., 0.],
            styles: keys
                .iter()
                .zip(&x[p + 1..p + 1 + len])
                .map(|(k, v)| (*k, n(v)))
                .collect(),
            tints: vec![],
        };
        let order = ResolvedMaterialSpringOrder {
            styles: keys.clone(),
            tints: vec![],
        };
        let orders = ResolvedMaterialSpringNormOrders {
            velocity: order.clone(),
            acceleration: order.clone(),
            residual: order.clone(),
            tolerance: order,
        };
        s = s
            .advance(
                ResolvedSpringParameters {
                    response: 0.5,
                    damping_fraction: 1.,
                    blend_duration: 0.,
                },
                &delta,
                t,
                &orders,
            )
            .unwrap();
        let j = p + 1 + len;
        let m = |k: &ResolvedMaterialStyleKey| {
            s.position
                .styles
                .iter()
                .find(|v| &v.0 == k)
                .map_or(0., |v| v.1)
        };
        assert_eq!(s.position.scalar as f64, n(x[j]));
        for (i, k) in keys.iter().enumerate() {
            assert_eq!(m(k), n(x[j + 1 + i]));
        }
        let end = j + 1 + len;
        assert_eq!(s.finished, b(x[end]));
        let q = if s.finished {
            target
        } else {
            (base + s.position.scalar as f64) as f32 as f64
        };
        let d = if s.finished {
            f64::from(target < 7. / 32.)
        } else {
            f64::from(base < 7. / 32.) + keys.iter().find(|k| k[30] == 1).map_or(0., m)
        };
        assert_eq!(q, n(x[end + 1]));
        assert_eq!(d, n(x[end + 2]));
        let black = active_control_face_black(q, d).unwrap();
        assert_eq!(black as f64, n(x[end + 3]));
        f(q, d, black);
        count += 1;
    }
    assert_eq!(count, 35);
}
#[test]
fn active_spring_black() {
    trace_bindings(|_, _, _| {});
    assert!(active_control_face_black(1.1, 0.5).is_err());
}

#[test]
fn projected_sequences() {
    use liquid_plexiglass_26::{air_optics::MipSource, native_filter::Matrix, Viewport};
    let mut frames = 0;
    let sr = [-16., -16., 640., 240.];
    let mut render =
        |l: &ControlLayout,
         gray: f64,
         binding: Option<&liquid_plexiglass_26::native_filter::Binding>| {
            let r = l.thumb.or_else(|| l.popup).unwrap_or(l.rect);
            let origin = [r[0] + 0.125, r[1] + r[3] / 2. - 1.5];
            let source = MipSource::new(vec![(1, 1, vec![[gray, gray, gray, 1.]])]).unwrap();
            let view = Viewport {
                width: 4,
                height: 3,
                origin,
                density: 1.,
                magnification: 1.,
                samples: 1,
            };
            let pixels = render_frame(l, &source, sr, &view, binding).unwrap();
            println!(
                "INT_FRAME {}",
                pixels
                    .iter()
                    .flatten()
                    .map(|v| v.to_string())
                    .collect::<Vec<_>>()
                    .join(" ")
            );
            frames += 1;
        };
    for line in
        include_str!("../evidence/qualification/native-control-integration-v1/frames.txt").lines()
    {
        let x: Vec<_> = line.split_whitespace().collect();
        let route = x[0];
        let mut s = make(route, x[1], b(x[2]));
        s.count = u(x[5]);
        s.value = if s.kind == Kind::Slider {
            0.13
        } else if matches!(s.kind, Kind::Toggle | Kind::GlassToggle) {
            0.
        } else {
            0.25
        };
        s.from = s.value;
        s.target = s.value;
        let o = LayoutOptions::new([0., 0., n(x[3]), n(x[4])]);
        let mut m = CommandMenuState::new(s.count).unwrap();
        m.scheme = s.scheme;
        m.rtl = s.rtl;
        m.disabled_items = vec![1];
        for i in 0..4 {
            let t = i as f64 * 0.2;
            if route == "menu" {
                if i == 1 {
                    m = m.advance(Event::Open, t, Input::default()).unwrap();
                }
                if i == 2 {
                    m = m
                        .advance(
                            Event::Choose,
                            t,
                            Input {
                                index: Some(0),
                                ..Default::default()
                            },
                        )
                        .unwrap();
                }
                if i == 3 {
                    m = m.advance(Event::Open, t, Input::default()).unwrap();
                    m = m
                        .advance(
                            Event::Choose,
                            t,
                            Input {
                                index: Some(1),
                                ..Default::default()
                            },
                        )
                        .unwrap();
                }
                render(
                    &m.layout(o).unwrap(),
                    if i % 2 == 0 { n(x[6]) } else { 0.875 },
                    None,
                );
                continue;
            }
            if i > 0 {
                let (e, inp) = match s.kind {
                    Kind::Button => (
                        [Event::Tick, Event::Down, Event::Move, Event::Up][i],
                        Input {
                            inside: i != 2,
                            ..Default::default()
                        },
                    ),
                    Kind::Segmented | Kind::GlassSegmented | Kind::ToolbarSegmented => (
                        Event::Set,
                        Input {
                            index: Some(if i == 1 {
                                1
                            } else if i == 2 {
                                2
                            } else {
                                0
                            }),
                            ..Default::default()
                        },
                    ),
                    Kind::Slider => (
                        Event::Set,
                        Input {
                            value: Some(if i == 1 {
                                0.67
                            } else if i == 2 {
                                0.31
                            } else {
                                0.13
                            }),
                            ..Default::default()
                        },
                    ),
                    Kind::Toggle | Kind::GlassToggle => (
                        Event::Set,
                        Input {
                            value: Some(if i == 1 { 1. } else { 0. }),
                            ..Default::default()
                        },
                    ),
                    Kind::Dropdown => (
                        [Event::Tick, Event::Open, Event::Dismiss, Event::Open][i],
                        Input::default(),
                    ),
                };
                s = s.advance(e, t, inp).unwrap();
            }
            let l = layout(&s, t + if i == 0 { 0. } else { 0.12 }, o).unwrap();
            render(&l, if i % 2 == 0 { n(x[6]) } else { 0.875 }, None);
        }
    }
    // Same native spring-derived black -> explicit remaining face operands ->
    // established half transport -> independent optical frame. White/fill are
    // deliberately fixed projection inputs, NOT admitted native descriptor values.
    trace_bindings(|q, _, black| {
        let s = make("button-regular", "light", false);
        let l = layout(&s, 0., LayoutOptions::new([0., 0., 94., 24.])).unwrap();
        let binding = button_resolved_face_optics(
            Style::Regular,
            Scheme::Light,
            false,
            [94., 24.],
            sr,
            1.,
            Matrix {
                white: 0.85,
                black,
                saturation: 1.,
                premultiplied_fill: [0., 0., 0., 0.2],
            },
        )
        .unwrap();
        render(&l, q, Some(&binding));
    });
    assert_eq!(frames, 203);
}
