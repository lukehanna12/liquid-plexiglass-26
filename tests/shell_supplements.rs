use liquid_plexiglass_26::{
    clock_font::{clock_font_paths, ClockGlyph, ClockRun},
    public::Scheme,
    shell::*,
    shell_native_material::{source_from_scene, ShellMaterial},
    Scene, Viewport,
};
fn flatten(layers: &[Layer]) -> Vec<f64> {
    let mut r = vec![layers.len() as f64];
    for l in layers {
        r.extend(l.rect);
        r.extend([l.radius, l.opacity]);
        match l.kind {
            LayerKind::Glass => r.extend([0.; 5]),
            LayerKind::Solid(c) => {
                r.push(1.);
                r.extend(c);
            }
        }
        if let Some([a, b]) = l.segment {
            r.push(1.);
            r.extend(a);
            r.extend(b);
        } else {
            r.extend([0.; 5]);
        }
        if let Some(ring) = l.ring {
            r.push(1.);
            r.extend(ring);
        } else {
            r.extend([0.; 4]);
        }
        r.push(match l.native_profile {
            None => 0.,
            Some(ShellMaterial::Notification) => 1.,
            Some(ShellMaterial::NotificationSubdued) => 2.,
            Some(ShellMaterial::Dock) => 3.,
            Some(ShellMaterial::Apps) => 4.,
            Some(ShellMaterial::Widget) => 5.,
            Some(ShellMaterial::WidgetSubdued) => 6.,
        });
    }
    r
}
fn pose(p: NotificationPose) -> Vec<f64> {
    let mut v = Vec::from(p.translation);
    v.extend(p.scale);
    v.push(p.opacity);
    v
}
fn state(phase: usize, hover: bool, expanded: bool, reason: usize) -> NotificationState {
    use NotificationEvent as E;
    let mut s = NotificationState::new(NotificationStyle::Banner, 3).unwrap();
    if phase == 0 {
        return s;
    }
    s = s.advance(E::Show, true).unwrap();
    if phase == 1 {
        return s;
    }
    s = s.advance(E::Arrive, true).unwrap();
    if hover {
        s = s.advance(E::Hover, true).unwrap();
    }
    if expanded {
        s = s.advance(E::Expand, true).unwrap();
    }
    if phase == 3 || phase == 4 {
        s = s
            .advance(
                [E::Close, E::Timeout, E::Swipe, E::Action, E::Clear][reason],
                true,
            )
            .unwrap();
    }
    if phase == 4 {
        s = s.advance(E::Finish, true).unwrap();
    }
    s
}
#[test]
fn independent_rust_shell_layout_and_frame_parity() {
    let mut count = 0;
    for line in include_str!("../evidence/qualification/shell-supplements/parity.txt").lines() {
        let fields: Vec<_> = line.split('|').collect();
        let i: Vec<f64> = fields[1]
            .split_whitespace()
            .map(|x| x.parse().unwrap())
            .collect();
        let expected: Vec<f64> = fields[2]
            .split_whitespace()
            .map(|x| x.parse().unwrap())
            .collect();
        let scheme = if i[0] == 0. {
            Scheme::Light
        } else {
            Scheme::Dark
        };
        let actual = match fields[0] {
            "widget" => {
                let q = desktop_widget(
                    [10., 20.],
                    i[2],
                    scheme,
                    i[1] == 1.,
                    WidgetStyle::Automatic,
                    None,
                )
                .unwrap();
                let mut r = Vec::from(q.content);
                r.extend(q.host);
                r.extend(flatten(&q.layers));
                r
            }
            "dock" => {
                let o = [
                    DockOrientation::Bottom,
                    DockOrientation::Left,
                    DockOrientation::Right,
                ][i[1] as usize];
                let q = dock_layout(
                    [10., 20.],
                    o,
                    i[2],
                    500. * i[2] / 46.,
                    scheme,
                    &[0.25, 0.75],
                    None,
                )
                .unwrap();
                let mut r = Vec::from(q.rect);
                for z in q.separators {
                    r.extend(z.hit);
                    r.extend(z.line);
                }
                r.extend(flatten(&q.layers));
                r.push(dock_resize(i[2], [5., -7.], o, 16., 128.).unwrap());
                r.push(dock_magnification(i[2], i[2] * 2., 37., 100.).unwrap());
                r
            }
            "apps" => {
                let q = apps_gallery(&AppsOptions {
                    rect: [10., 20., i[1], i[2]],
                    scheme,
                    selected_category: 1,
                    scroll: i[3],
                    slots: vec![AppSlot {
                        rect: [50., 130., 70., 70.],
                        selected: true,
                    }],
                    ..AppsOptions::default()
                })
                .unwrap();
                let mut r = Vec::from(q.rect);
                for v in [
                    q.search,
                    q.search_button,
                    q.placeholder,
                    q.leading,
                    q.trailing,
                    q.divider,
                    q.categories,
                    q.gallery,
                    q.scroll_track,
                    q.scroll_thumb,
                ] {
                    r.extend(v);
                }
                for t in q.tabs {
                    r.extend(t);
                }
                r.extend(flatten(&q.layers));
                r
            }
            "notification" => {
                let s = state(i[1] as usize, i[2] == 1., i[3] == 1., i[4] as usize);
                let q = notification_layout(
                    s,
                    NotificationOptions {
                        scheme,
                        ..NotificationOptions::default()
                    },
                )
                .unwrap();
                let p = notification_pose(s, i[5], 344., 57.).unwrap();
                let t = apply_notification_pose(&q, p).unwrap();
                let mut r = Vec::from(q.rect);
                for c in q.cards {
                    r.extend(c);
                }
                r.extend(flatten(&q.layers));
                r.extend(pose(p));
                r.extend(t.rect);
                r.extend(flatten(&t.layers));
                r
            }
            "drag" => {
                let (p, d) = notification_drag_pose(i[0], 344., 120.).unwrap();
                let mut r = pose(p);
                r.push(if d { 1. } else { 0. });
                r
            }
            "render" => {
                let kind = i[1] as usize;
                let (rect, layers) = match kind {
                    0 | 1 => {
                        let q = desktop_widget(
                            [0., 0.],
                            164.,
                            scheme,
                            kind == 1,
                            WidgetStyle::Automatic,
                            None,
                        )
                        .unwrap();
                        (q.content, q.layers)
                    }
                    2 => {
                        let q = apps_gallery(&AppsOptions {
                            scheme,
                            ..AppsOptions::default()
                        })
                        .unwrap();
                        (q.rect, q.layers)
                    }
                    3 => {
                        let q = dock_layout(
                            [0., 0.],
                            DockOrientation::Bottom,
                            46.,
                            200.,
                            scheme,
                            &[0.5],
                            None,
                        )
                        .unwrap();
                        (q.rect, q.layers)
                    }
                    _ => {
                        let q = notification_layout(
                            state(2, true, false, 0),
                            NotificationOptions {
                                scheme,
                                ..NotificationOptions::default()
                            },
                        )
                        .unwrap();
                        (q.rect, q.layers)
                    }
                };
                let [x, y, w, h] = rect;
                let origin = match kind {
                    2 => [59., 11.],
                    3 => [99.5, 29.],
                    _ => [x + w / 2. - 0.5, y + h / 2. - 0.5],
                };
                let view = Viewport {
                    width: 2,
                    height: 2,
                    origin,
                    density: 1.,
                    magnification: 1.,
                    samples: 2,
                };
                let scene =
                    Scene::new(1, 1, vec![[0.2, 0.4, 0.6, 1.]], [0., 0.], [1., 1.]).unwrap();
                render_layers(&layers, &scene, &view)
                    .unwrap()
                    .into_iter()
                    .flatten()
                    .collect()
            }
            "varied" => {
                let k = i[1] as usize;
                let (rect, layers) = match k {
                    0 | 1 => {
                        let q = desktop_widget(
                            [0., 0.],
                            164.,
                            scheme,
                            k == 1,
                            WidgetStyle::Automatic,
                            None,
                        )
                        .unwrap();
                        (q.content, q.layers)
                    }
                    2 => {
                        let q = apps_gallery(&AppsOptions {
                            scheme,
                            ..AppsOptions::default()
                        })
                        .unwrap();
                        (q.rect, q.layers)
                    }
                    3 => {
                        let q = dock_layout(
                            [0., 0.],
                            DockOrientation::Bottom,
                            46.,
                            200.,
                            scheme,
                            &[],
                            None,
                        )
                        .unwrap();
                        (q.rect, q.layers)
                    }
                    _ => {
                        let q = notification_layout(
                            state(2, false, false, 0),
                            NotificationOptions {
                                scheme,
                                subdued: k == 5,
                                screen: [0., 0., 400., 300.],
                                ..NotificationOptions::default()
                            },
                        )
                        .unwrap();
                        (q.rect, q.layers)
                    }
                };
                let [x, y, w, h] = rect;
                let scene = Scene::new(
                    5,
                    3,
                    (0..15)
                        .map(|i| {
                            std::array::from_fn(|c| {
                                if c == 3 {
                                    1.
                                } else {
                                    ((i * 4 + c) % 17) as f64 / 16.
                                }
                            })
                        })
                        .collect(),
                    [0., 0.],
                    [50., 50.],
                )
                .unwrap();
                let view = Viewport {
                    width: 2,
                    height: 2,
                    origin: [x + w / 2. - 0.5, y + h / 2. - 0.5],
                    density: 1.,
                    magnification: 1.,
                    samples: 2,
                };
                render_layers(&layers, &scene, &view)
                    .unwrap()
                    .into_iter()
                    .flatten()
                    .collect()
            }
            "foreground" => {
                let profiles = [
                    ShellMaterial::Notification,
                    ShellMaterial::NotificationSubdued,
                    ShellMaterial::Dock,
                    ShellMaterial::Apps,
                    ShellMaterial::Widget,
                    ShellMaterial::WidgetSubdued,
                ];
                let profile = profiles[i[1] as usize];
                let scene = Scene::new(
                    5,
                    3,
                    (0..15)
                        .map(|j| {
                            std::array::from_fn(|c| {
                                if c == 3 {
                                    1.
                                } else {
                                    ((j * 4 + c) % 17) as f64 / 16.
                                }
                            })
                        })
                        .collect(),
                    [0., 0.],
                    [50., 50.],
                )
                .unwrap();
                let (source, source_rect) = source_from_scene(&scene).unwrap();
                let layers = [
                    Layer::native_glass("base", [0., 0., 16., 16.], 3., scheme, profile, 1.)
                        .unwrap(),
                    Layer::new(
                        "mark",
                        [4., 4., 8., 8.],
                        1.,
                        scheme,
                        LayerKind::Solid([0.9, 0.1, 0.2, 0.7]),
                        0.8,
                    )
                    .unwrap(),
                ];
                let path = liquid_plexiglass_26::vector::Path::new_with_fill_rule(
                    vec![vec![
                        vec![[4., 4.], [12., 4.]],
                        vec![[12., 4.], [12., 12.]],
                        vec![[12., 12.], [4., 4.]],
                    ]],
                    1e-4,
                    liquid_plexiglass_26::vector::FillRule::NonZero,
                )
                .unwrap();
                let bindings = [ShellForegroundBinding {
                    id: "mark",
                    profile,
                    source: &source,
                    source_rect,
                    lod: 0.4,
                    opacity: 0.6,
                    preserve_hue: i[2] == 1.,
                    path: if i[2] == 1. { Some(&path) } else { None },
                }];
                let view = Viewport {
                    width: 4,
                    height: 4,
                    origin: [4.125, 4.],
                    density: 0.5,
                    magnification: 1.,
                    samples: 2,
                };
                render_layers_foreground(&layers, &scene, &view, &bindings)
                    .unwrap()
                    .into_iter()
                    .flatten()
                    .collect()
            }
            "captured" => {
                let profiles = [
                    ShellMaterial::Notification,
                    ShellMaterial::NotificationSubdued,
                    ShellMaterial::Dock,
                    ShellMaterial::Apps,
                    ShellMaterial::Widget,
                    ShellMaterial::WidgetSubdued,
                ];
                let profile = profiles[i[1] as usize];
                let b = profile.captured_binding(scheme, 1.).unwrap();
                let source_rect = [
                    -8.,
                    -8.,
                    1. / b.uniforms.displacement_matrix[0],
                    -1. / b.uniforms.displacement_matrix[3],
                ];
                let source = if scheme == Scheme::Dark {
                    liquid_plexiglass_26::air_optics::MipSource::from_bgra8_bytes(vec![(
                        2,
                        2,
                        vec![
                            16, 64, 128, 255, 64, 128, 192, 255, 192, 64, 32, 255, 32, 192, 64, 255,
                        ],
                    )])
                    .unwrap()
                } else {
                    liquid_plexiglass_26::air_optics::MipSource::from_half_words(vec![(
                        2,
                        2,
                        vec![
                            0x3400, 0x3800, 0x3a00, 0x3c00, 0x3800, 0x3a00, 0x3400, 0x3c00, 0x3a00,
                            0x3400, 0x3800, 0x3c00, 0x3400, 0x3a00, 0x3800, 0x3c00,
                        ],
                    )])
                    .unwrap()
                };
                let layers =
                    [
                        Layer::native_glass("base", [0., 0., 16., 16.], 3., scheme, profile, 1.)
                            .unwrap(),
                    ];
                let view = Viewport {
                    width: 2,
                    height: 2,
                    origin: [4., 4.],
                    density: 1.,
                    magnification: 1.,
                    samples: 1,
                };
                render_layers_captured(&layers, &source, source_rect, 1., &view, &[])
                    .unwrap()
                    .into_iter()
                    .flatten()
                    .collect()
            }
            "clock" => {
                let run = ClockRun {
                    schema: 1,
                    font: ".SFNS-Regular".into(),
                    size: 63.,
                    metrics: [10., 60., 12.],
                    glyphs: vec![ClockGlyph {
                        font: ".SFNS-Regular".into(),
                        position: [5., 0.],
                        contours: vec![vec![
                            vec![[0., 0.], [1., 2.], [2., 0.]],
                            vec![[2., 0.], [3., 1.], [4., 1.], [5., 0.]],
                            vec![[5., 0.], [0., 0.]],
                        ]],
                    }],
                };
                clock_font_paths(&run, [i[0], i[1]])
                    .unwrap()
                    .into_iter()
                    .flatten()
                    .flatten()
                    .flatten()
                    .flatten()
                    .collect()
            }
            _ => panic!("unknown fixture"),
        };
        assert_eq!(actual.len(), expected.len(), "{line}");
        let tolerance = if matches!(fields[0], "render" | "varied" | "foreground" | "captured") {
            2e-5
        } else {
            1e-9
        };
        for (n, (a, b)) in actual.iter().zip(&expected).enumerate() {
            assert!(
                (a - b).abs() <= tolerance,
                "{} input {:?} lane {}: {} != {}",
                fields[0],
                i,
                n,
                a,
                b
            );
        }
        count += 1;
    }
    assert_eq!(count, 199);
}
#[test]
fn observed_geometry_and_native_event_boundaries() {
    let a = apps_gallery(&AppsOptions::default()).unwrap();
    assert_eq!(a.rect, [0., 0., 844., 577.]);
    assert_eq!(a.search, [59., 11., 729., 34.]);
    assert_eq!(a.search_button, [61., 17., 25., 22.]);
    assert_eq!(a.controls, ["Back", "Search", "More", "Applications"]);
    assert_eq!(a.scroll_thumb, [835., 105., 6., 72.5]);
    let d = dock_layout(
        [0., 0.],
        DockOrientation::Bottom,
        46.,
        1634.,
        Scheme::Dark,
        &[0.5],
        None,
    )
    .unwrap();
    assert_eq!(d.rect, [0., 0., 1634., 59.]);
    assert_eq!(d.separators[0].hit[2], 21.);
    use NotificationEvent as E;
    use NotificationPhase as P;
    let s = NotificationState::new(NotificationStyle::Alert, 1)
        .unwrap()
        .advance(E::Show, true)
        .unwrap()
        .advance(E::Arrive, true)
        .unwrap();
    assert_eq!(s.advance(E::Timeout, true).unwrap().phase, P::Visible);
    let s = s.advance(E::Hover, true).unwrap();
    let q = notification_layout(s, NotificationOptions::default()).unwrap();
    assert_eq!(q.rect, [1350., 50., 344., 57.]);
    assert_eq!(
        notification_hit_test(&q, [q.close[0] + 11., q.close[1] + 11.]).unwrap(),
        Some("close")
    );
    assert_eq!(
        s.advance(E::Close, true).unwrap().reason,
        Some(NotificationCause::Close)
    );
}

#[test]
fn exact_native_shell_capture_words() {
    let kinds = [
        ShellMaterial::Notification,
        ShellMaterial::NotificationSubdued,
        ShellMaterial::Dock,
        ShellMaterial::Apps,
        ShellMaterial::Widget,
        ShellMaterial::WidgetSubdued,
    ];
    let text = include_str!("../evidence/qualification/shell-materials/profiles.txt");
    for (i, line) in text.lines().enumerate() {
        let (_, hex) = line.split_once('|').unwrap();
        let expected: Vec<u8> = hex
            .as_bytes()
            .chunks_exact(2)
            .map(|p| u8::from_str_radix(std::str::from_utf8(p).unwrap(), 16).unwrap())
            .collect();
        let scheme = if i % 2 == 0 {
            Scheme::Light
        } else {
            Scheme::Dark
        };
        let kind = kinds[i / 2];
        assert_eq!(kind.bytes(scheme), expected);
        let capture = kind.captured_binding(scheme, 1.).unwrap();
        let raw = kind.bytes(scheme);
        let expected_matrix = std::array::from_fn(|i| {
            f64::from(f32::from_le_bytes(
                raw[48 + i * 4..52 + i * 4].try_into().unwrap(),
            ))
        });
        assert_eq!(capture.uniforms.displacement_matrix, expected_matrix);
        let (size, scale) = kind.capture_geometry(scheme);
        assert_eq!(
            size,
            match kind {
                ShellMaterial::Notification | ShellMaterial::NotificationSubdued => [344., 57.],
                ShellMaterial::Dock => [500., 59.],
                ShellMaterial::Apps => [844., 577.],
                _ => [164., 164.],
            }
        );
        assert_eq!(
            scale,
            if kind == ShellMaterial::Dock {
                0.5
            } else {
                0.25
            }
        );
        let b = kind.binding(scheme, [10., 20., 256., 128.], 1.).unwrap();
        assert_eq!(
            b.uniforms.displacement_matrix,
            [1. / 256., 0., 0., -1. / 128.]
        );
    }
    assert_eq!(text.lines().count(), 12);
}

#[test]
fn native_shell_vibrancy_graph_words() {
    let kinds = [
        ShellMaterial::Notification,
        ShellMaterial::NotificationSubdued,
        ShellMaterial::Dock,
        ShellMaterial::Apps,
        ShellMaterial::Widget,
        ShellMaterial::WidgetSubdued,
    ];
    let text = include_str!("../evidence/qualification/shell-materials/vibrancy.txt");
    for (i, line) in text.lines().enumerate() {
        let (_, hex) = line.split_once('|').unwrap();
        let expected: Vec<u8> = hex
            .as_bytes()
            .chunks_exact(2)
            .map(|p| u8::from_str_radix(std::str::from_utf8(p).unwrap(), 16).unwrap())
            .collect();
        let scheme = if i % 2 == 0 {
            Scheme::Light
        } else {
            Scheme::Dark
        };
        let kind = kinds[i / 2];
        let v = kind.vibrancy(scheme);
        assert_eq!(v.bytes.as_slice(), expected);
        assert_eq!(v.clamp_limit, 1.);
        assert_eq!(v.backdrop_aware, None);
        assert_eq!(v.preserve_hue, None);
        let sampled = [0.1, 0.2, 0.3, 0.5];
        let dst = [0.2, 0.3, 0.4, 0.6];
        assert_eq!(
            kind.vibrant_layer(scheme, 0., sampled, dst, false).unwrap(),
            dst
        );
        assert!(kind
            .vibrant_layer(scheme, 0.5, sampled, dst, true)
            .unwrap()
            .iter()
            .all(|x| x.is_finite()));
    }
    assert_eq!(text.lines().count(), 12);
}
