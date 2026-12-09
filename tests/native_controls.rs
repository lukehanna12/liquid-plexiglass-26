use liquid_plexiglass_26::{air_optics::MipSource, native_controls::*, public::Scheme, Viewport};
fn source() -> MipSource {
    MipSource::new(vec![(1, 1, vec![[0.3, 0.4, 0.5, 1.]])]).unwrap()
}
#[test]
fn state_and_timing() {
    let mut s = State::new(Kind::Button);
    s = s.advance(Event::Down, 0., Input::default()).unwrap();
    assert!(s.pressed);
    s = s
        .advance(
            Event::Move,
            0.01,
            Input {
                inside: false,
                ..Input::default()
            },
        )
        .unwrap();
    assert!(!s.pressed);
    s = s.advance(Event::Move, 0.02, Input::default()).unwrap();
    assert!(s.pressed);
    s = s.advance(Event::Up, 0.03, Input::default()).unwrap();
    assert!(s.activate);
    let mut s = State::new(Kind::Dropdown);
    s = s.advance(Event::Open, 0., Input::default()).unwrap();
    s = s
        .advance(
            Event::Choose,
            0.01,
            Input {
                index: Some(2),
                ..Input::default()
            },
        )
        .unwrap();
    assert_eq!(s.selected, 0);
    assert!(!s.activate);
    s = s.advance(Event::Tick, 0.4, Input::default()).unwrap();
    assert_eq!(s.selected, 2);
    assert!(s.activate);
    let s = State::new(Kind::Slider)
        .advance(
            Event::Down,
            0.,
            Input {
                position: Some(0.8),
                ..Input::default()
            },
        )
        .unwrap();
    assert_eq!(s.pose(0.).unwrap().value, 0.25);
    assert_eq!(s.pose(0.36).unwrap().value, 0.8);
    for m in [Motion::SliderTap, Motion::MenuCancel, Motion::MenuChoose] {
        let mut old = timing(m, 0.).unwrap();
        for i in 1..401 {
            let v = timing(m, i as f64 / 1000.).unwrap();
            assert!((0. ..=1.).contains(&v));
            assert!(if m == Motion::SliderTap {
                v >= old - 1e-12
            } else {
                v <= old + 1e-12
            });
            old = v;
        }
    }
}
#[test]
fn all_captured_bindings() {
    for style in [Style::Regular, Style::Clear, Style::Prominent] {
        for scheme in [Scheme::Dark, Scheme::Light] {
            for pressed in [false, true] {
                let (b, c) = optics(style, scheme, pressed, [0., 0., 320., 160.], 1.).unwrap();
                assert!(c);
                assert_eq!(b.bytes.len(), 264);
                assert!(button_matrix(style, scheme, pressed, "text").is_some());
            }
        }
    }
}
#[test]
fn parity_cases() {
    for m in [Motion::SliderTap, Motion::MenuCancel, Motion::MenuChoose] {
        for t in [0., 0.015, 0.047, 0.095, 0.145, 0.21, 0.26, 0.35, 0.4] {
            println!("CONTROL_CASE T {}", timing(m, t).unwrap());
        }
    }
    let src = source();
    let sr = [-16., -16., 320., 160.];
    for scheme in [Scheme::Dark, Scheme::Light] {
        for kind in [
            Kind::Button,
            Kind::Segmented,
            Kind::Slider,
            Kind::Dropdown,
            Kind::GlassSegmented,
            Kind::ToolbarSegmented,
            Kind::Toggle,
            Kind::GlassToggle,
        ] {
            for i in 0..3 {
                let mut s = State::new(kind);
                s.scheme = scheme;
                let t = match kind {
                    Kind::Button => {
                        s.style = [Style::Regular, Style::Clear, Style::Prominent][i];
                        if i > 0 {
                            s = s.advance(Event::Down, 0., Input::default()).unwrap();
                        }
                        0.
                    }
                    Kind::Segmented | Kind::GlassSegmented | Kind::ToolbarSegmented => {
                        s = s
                            .advance(
                                Event::Down,
                                0.,
                                Input {
                                    index: Some(1),
                                    ..Input::default()
                                },
                            )
                            .unwrap();
                        if i > 0 {
                            s = s
                                .advance(
                                    Event::Up,
                                    0.01,
                                    Input {
                                        index: Some(1),
                                        ..Input::default()
                                    },
                                )
                                .unwrap();
                        }
                        0.1
                    }
                    Kind::Slider => {
                        s = s
                            .advance(
                                Event::Down,
                                0.,
                                Input {
                                    position: Some(0.8),
                                    ..Input::default()
                                },
                            )
                            .unwrap();
                        [0., 0.145, 0.4][i]
                    }
                    Kind::Dropdown => {
                        s = s.advance(Event::Open, 0., Input::default()).unwrap();
                        s = s
                            .advance(
                                Event::Move,
                                0.,
                                Input {
                                    index: Some(1),
                                    ..Input::default()
                                },
                            )
                            .unwrap();
                        if i > 0 {
                            s = s
                                .advance(
                                    if i == 1 {
                                        Event::Dismiss
                                    } else {
                                        Event::Choose
                                    },
                                    0.01,
                                    Input {
                                        index: Some(1),
                                        ..Input::default()
                                    },
                                )
                                .unwrap();
                        }
                        if i == 0 {
                            0.
                        } else {
                            0.15
                        }
                    }
                    Kind::Toggle | Kind::GlassToggle => {
                        s = s
                            .advance(
                                Event::Down,
                                0.,
                                Input {
                                    position: Some(0.),
                                    thumb: true,
                                    ..Input::default()
                                },
                            )
                            .unwrap();
                        if i == 2 {
                            s = s
                                .advance(
                                    Event::Up,
                                    0.24,
                                    Input {
                                        position: Some(0.),
                                        inside: true,
                                        ..Input::default()
                                    },
                                )
                                .unwrap();
                        }
                        [0.10, 0.24, 0.38][i]
                    }
                };
                let l = layout(
                    &s,
                    t,
                    LayoutOptions::new([
                        0.,
                        0.,
                        match kind {
                            Kind::Slider => 240.,
                            Kind::GlassSegmented => 169.5,
                            Kind::ToolbarSegmented => 184.5,
                            Kind::Toggle | Kind::GlassToggle => 54.,
                            _ => 94.,
                        },
                        match kind {
                            Kind::Slider => 16.,
                            Kind::ToolbarSegmented => 36.,
                            _ => 24.,
                        },
                    ]),
                )
                .unwrap();
                let mut origins = vec![[2.125, 5.125], [42.125, 48.125]];
                if let Some(t) = l.thumb {
                    origins.extend([[t[0] + 5.125, 5.125], [t[0] - 3.125, 16.125]]);
                }
                if kind == Kind::Dropdown {
                    origins.push([42.125, 62.125]);
                }
                for origin in origins {
                    let v = Viewport {
                        width: 4,
                        height: 3,
                        origin,
                        density: 1.,
                        magnification: 1.,
                        samples: 2,
                    };
                    let f = render_frame(&l, &src, sr, &v, None).unwrap();
                    print!("CONTROL_CASE F");
                    for c in f {
                        for a in c {
                            print!(" {a}");
                        }
                    }
                    println!();
                }
            }
        }
    }
    for scheme in [Scheme::Dark, Scheme::Light] {
        let opts = LayoutOptions::new([0., 0., 240., 16.]);
        let mut s = State::new(Kind::Slider);
        s.scheme = scheme;
        let input = hit_test(&layout(&s, 0., opts).unwrap(), [69., 8.]).unwrap();
        s = s.advance(Event::Down, 0., input).unwrap();
        for (time, release) in [(0.03, false), (0.12, false), (0.24, false), (0.30, true)] {
            if release {
                s = s.advance(Event::Up, 0.24, Input::default()).unwrap();
            }
            let l = layout(&s, time, opts).unwrap();
            let t = l.thumb.unwrap();
            for origin in [
                [t[0] + 2.125, t[1] + 2.125],
                [t[0] - 3.125, t[1] + t[3] + 0.125],
            ] {
                let v = Viewport {
                    width: 4,
                    height: 3,
                    origin,
                    density: 1.,
                    magnification: 1.,
                    samples: 2,
                };
                let f = render_frame(&l, &src, sr, &v, None).unwrap();
                print!("CONTROL_CASE F");
                for c in f {
                    for a in c {
                        print!(" {a}");
                    }
                }
                println!();
            }
        }
    }
    for age in [0.08, 0.14, 0.22, 0.34] {
        let a = State::new(Kind::Toggle)
            .advance(
                Event::Set,
                0.,
                Input {
                    value: Some(1.),
                    ..Input::default()
                },
            )
            .unwrap();
        let b = a
            .advance(
                Event::Set,
                age,
                Input {
                    value: Some(0.),
                    ..Input::default()
                },
            )
            .unwrap();
        for dt in [0., 0.013, 0.024, 0.05, 0.1, 0.2, 0.35, 0.52, 0.6] {
            let p = b.pose(age + dt).unwrap();
            println!("CONTROL_CASE T {}", p.value);
        }
    }
    for age in [0.08, 0.14, 0.2] {
        let a = State::new(Kind::GlassToggle)
            .advance(
                Event::Down,
                0.,
                Input {
                    position: Some(0.1),
                    ..Input::default()
                },
            )
            .unwrap();
        let b = a.advance(Event::Cancel, age, Input::default()).unwrap();
        for dt in [0., 0.013, 0.024, 0.05, 0.1, 0.2, 0.35] {
            let p = b.pose(age + dt).unwrap();
            println!(
                "CONTROL_CASE T {} {}",
                p.thumb_progress[0], p.thumb_material
            );
        }
    }
    for age in [0.045, 0.075, 0.11, 0.14, 0.18] {
        let a = State::new(Kind::Slider)
            .advance(
                Event::Down,
                0.,
                Input {
                    position: Some(0.25),
                    thumb: true,
                    ..Input::default()
                },
            )
            .unwrap();
        let b = a.advance(Event::Up, age, Input::default()).unwrap();
        for dt in [0., 0.002, 0.004, 0.03, 0.07, 0.13, 0.32, 0.36, 0.4] {
            let p = b.pose(age + dt).unwrap();
            println!(
                "CONTROL_CASE T {} {}",
                p.thumb_progress[0], p.thumb_material
            );
        }
    }
}

#[test]
fn native_menu_replay_active_words() {
    let data = include_str!("../evidence/qualification/native-controls/menu-replay-words.txt");
    for line in data.lines() {
        let a: Vec<_> = line.split_whitespace().collect();
        let scheme = if a[0].starts_with("dark") {
            Scheme::Dark
        } else {
            Scheme::Light
        };
        let size = [a[1].parse().unwrap(), a[2].parse().unwrap()];
        let raw = menu_replay_bytes(scheme, size, 0.25).unwrap();
        let observed: Vec<_> = (0..a[3].len())
            .step_by(2)
            .map(|i| u8::from_str_radix(&a[3][i..i + 2], 16).unwrap())
            .collect();
        assert_eq!(&raw[64..], &observed[64..], "{}", a[0]);
    }
}

#[test]
fn native_slider_tracking_and_geometry() {
    let opts = LayoutOptions::new([0., 0., 240., 16.]);
    let data = include_str!("../evidence/qualification/native-controls/slider-tracking-words.txt");
    for line in data.lines() {
        let a: Vec<_> = line.split_whitespace().collect();
        let mut s = State::new(Kind::Slider);
        s.scheme = if a[1] == "dark" {
            Scheme::Dark
        } else {
            Scheme::Light
        };
        let offset: f64 = a[2].parse().unwrap();
        let first = hit_test(&layout(&s, 0., opts).unwrap(), [65. + offset, 8.]).unwrap();
        s = s.advance(Event::Down, 0., first).unwrap();
        if a[0] == "drag" {
            let t = if a[3] == "1" { 0.48 } else { 0. };
            for pair in a[6..].chunks_exact(2) {
                let x = pair[0].parse().unwrap();
                let value: f64 = pair[1].parse().unwrap();
                let input = hit_test(&layout(&s, t, opts).unwrap(), [x, 8.]).unwrap();
                s = s.advance(Event::Move, t, input).unwrap();
                assert!((s.value - value).abs() < 1e-12, "{line}: {}", s.value);
            }
        } else {
            let mut t: f64 = a[4].parse().unwrap();
            if a[3] == "up" {
                s = s.advance(Event::Up, 0.48, Input::default()).unwrap();
                t += 0.48;
            }
            let thumb = layout(&s, t, opts).unwrap().thumb.unwrap();
            for i in 0..2 {
                let expected: f64 = a[5 + i].parse().unwrap();
                let elapsed: f64 = a[4].parse().unwrap();
                let tolerance = if elapsed == 0. || elapsed >= 0.24 {
                    1e-10
                } else {
                    1.5
                };
                assert!(
                    (thumb[2 + i] - expected).abs() <= tolerance,
                    "{line}: {thumb:?}"
                );
            }
        }
    }
}

#[test]
fn native_lift_geometry_and_material_witnesses() {
    let opts = LayoutOptions::new([0., 0., 240., 16.]);
    let data = include_str!("../evidence/qualification/native-controls/interaction/lift-words.txt");
    let mut count = 0;
    for line in data.lines() {
        let a: Vec<_> = line.split_whitespace().collect();
        let mut s = State::new(Kind::Slider);
        s.scheme = if a[0] == "dark" {
            Scheme::Dark
        } else {
            Scheme::Light
        };
        s = s
            .advance(
                Event::Down,
                0.,
                Input {
                    position: Some(0.25),
                    thumb: true,
                    ..Input::default()
                },
            )
            .unwrap();
        let mut t: f64 = a[2].parse().unwrap();
        if a[1] == "up" {
            s = s.advance(Event::Up, 0.5, Input::default()).unwrap();
            t += 0.5;
        }
        let thumb = layout(&s, t, opts).unwrap().thumb.unwrap();
        let p = s.pose(t).unwrap();
        for i in 0..2 {
            let expected: f64 = a[3 + i].parse().unwrap();
            assert!((thumb[2 + i] - expected).abs() <= 0.75, "{line}");
        }
        let opacity: f64 = a[5].parse().unwrap();
        assert!((p.thumb_material - opacity).abs() <= 0.18, "{line}");
        count += 1;
    }
    assert_eq!(count, 120);
    let s = State::new(Kind::Slider)
        .advance(
            Event::Set,
            0.,
            Input {
                value: Some(0.75),
                ..Input::default()
            },
        )
        .unwrap();
    assert_eq!(s.pose(0.).unwrap().value, 0.75);
    assert_eq!(layout(&s, 0., opts).unwrap().thumb.unwrap()[0], 165.);
    for scheme in [Scheme::Dark, Scheme::Light] {
        for i in 0..2 {
            assert!(slider_thumb_matrix(scheme, i)
                .unwrap()
                .iter()
                .all(|v| v.is_finite()));
        }
    }
}

#[test]
fn glass_toolbar_and_toggle_witnesses() {
    for scheme in [Scheme::Dark, Scheme::Light] {
        let mut s = State::new(Kind::ToolbarSegmented);
        s.scheme = scheme;
        let opts = LayoutOptions::new([0., 0., 184.5, 36.]);
        let l = layout(&s, 0., opts).unwrap();
        assert_eq!(l.backdrop.unwrap().profile, Style::ToolbarWrapper);
        assert_eq!(
            l.solid.iter().find(|l| l.id == "selected").unwrap().rect,
            [4., 4., 56.5, 28.]
        );
        s = s
            .advance(
                Event::Down,
                0.,
                Input {
                    index: Some(0),
                    ..Input::default()
                },
            )
            .unwrap();
        s = s
            .advance(
                Event::Move,
                0.1,
                Input {
                    index: Some(2),
                    ..Input::default()
                },
            )
            .unwrap();
        assert_eq!(s.selected, 0);
        assert_eq!(s.highlight, Some(2));
        s = s
            .advance(
                Event::Up,
                0.2,
                Input {
                    index: Some(2),
                    ..Input::default()
                },
            )
            .unwrap();
        assert_eq!(s.selected, 2);
        assert_eq!(
            layout(&s, 0.2, opts)
                .unwrap()
                .solid
                .iter()
                .find(|l| l.id == "selected")
                .unwrap()
                .rect,
            [125., 4., 55.5, 28.]
        );
        for kind in [Kind::Toggle, Kind::GlassToggle] {
            let mut s = State::new(kind);
            s.scheme = scheme;
            let opts = LayoutOptions::new([0., 0., 54., 24.]);
            assert_eq!(
                layout(&s, 0., opts).unwrap().thumb.unwrap(),
                [2., 2., 32., 20.]
            );
            s = s
                .advance(
                    Event::Down,
                    0.,
                    Input {
                        position: Some(0.),
                        thumb: true,
                        ..Input::default()
                    },
                )
                .unwrap();
            let l = layout(&s, 0.29, opts).unwrap();
            assert_eq!(l.thumb.unwrap(), [-7., -3.5, 50., 31.]);
            assert_eq!(l.glass.unwrap().opacity, 1.);
            s = s
                .advance(
                    Event::Up,
                    0.4,
                    Input {
                        position: Some(0.),
                        ..Input::default()
                    },
                )
                .unwrap();
            assert_eq!(s.value, 1.);
            assert!(layout(&s, 0.76, opts).unwrap().thumb.unwrap()[2] < 32.);
            assert_eq!(
                layout(&s, 1.1, opts).unwrap().thumb.unwrap(),
                [20., 2., 32., 20.]
            );
            s = s
                .advance(
                    Event::Down,
                    1.2,
                    Input {
                        position: Some(1.),
                        thumb: true,
                        ..Input::default()
                    },
                )
                .unwrap();
            s = s
                .advance(
                    Event::Move,
                    1.4,
                    Input {
                        position: Some(0.),
                        ..Input::default()
                    },
                )
                .unwrap();
            assert_eq!(s.value, 1.);
            assert_eq!(s.pose(1.4).unwrap().value, 1.);
            assert!(s.pose(1.55).unwrap().value < 1.);
            s = s
                .advance(
                    Event::Up,
                    1.5,
                    Input {
                        position: Some(0.),
                        ..Input::default()
                    },
                )
                .unwrap();
            assert_eq!(s.value, 0.);
        }
        assert_eq!(
            wrapped_control_matrix(Kind::GlassToggle, scheme, 0)
                .unwrap()
                .1,
            Some(true)
        );
    }
}

#[test]
fn native_control_size_refinement() {
    for (w, h, kw, kh, travel) in [
        (36., 16., 21., 13., 12.),
        (44., 20., 26., 16., 14.),
        (54., 24., 32., 20., 18.),
        (64., 28., 38., 24., 22.),
    ] {
        for rtl in [false, true] {
            for value in [0., 1.] {
                let mut s = State::new(Kind::Toggle);
                s.rtl = rtl;
                s.reduce_motion = true;
                s = s
                    .advance(
                        Event::Set,
                        0.,
                        Input {
                            value: Some(value),
                            ..Input::default()
                        },
                    )
                    .unwrap();
                let l = layout(&s, 0., LayoutOptions::new([0., 0., w, h])).unwrap();
                let p = if rtl { 1. - value } else { value };
                assert_eq!(
                    l.thumb,
                    Some([(w - travel - kw) / 2. + travel * p, (h - kh) / 2., kw, kh])
                );
                assert_eq!(l.track, Some([0., 0., w, h]));
            }
        }
    }
    for (h, kw, bh) in [
        (12., 16., 4.),
        (14., 18., 4.),
        (16., 20., 6.),
        (20., 24., 6.),
    ] {
        let s = State::new(Kind::Slider);
        let l = layout(&s, 0., LayoutOptions::new([0., 0., 240., h])).unwrap();
        assert_eq!(l.thumb, Some([(240. - kw) * 0.25, 0., kw, h]));
        assert_eq!(l.track, Some([0., (h - bh) / 2., 240., bh]));
    }
}

#[test]
fn native_segment_and_wrapped_switch_size_refinement() {
    for (w, h, kw, kh, travel) in [(44., 20., 26., 16., 14.), (64., 28., 38., 24., 22.)] {
        let s = State::new(Kind::GlassToggle);
        let l = layout(&s, 0., LayoutOptions::new([0., 0., w, h])).unwrap();
        assert_eq!(
            l.thumb,
            Some([(w - travel - kw) / 2., (h - kh) / 2., kw, kh])
        );
    }
    for (h, radius, dy, dh) in [(20., 5., 4., 12.), (28., 14., 5., 18.)] {
        for kind in [Kind::Segmented, Kind::Dropdown] {
            let s = State::new(kind);
            let l = layout(&s, 0., LayoutOptions::new([0., 0., 240., h])).unwrap();
            assert_eq!(
                l.solid.iter().find(|v| v.id == "base").unwrap().radius,
                radius
            );
            if kind == Kind::Segmented {
                let d = l
                    .solid
                    .iter()
                    .find(|v| v.id.starts_with("divider-"))
                    .unwrap();
                assert_eq!(d.radius, 0.5);
                assert_eq!(d.rect[1..], [dy, 1., dh]);
            }
        }
    }
}
