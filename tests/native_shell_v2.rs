use liquid_plexiglass_26::{public::Scheme, shell::*, Scene, Viewport};
fn rows(s: &str) -> impl Iterator<Item = Vec<f64>> + '_ {
    s.lines()
        .map(|l| l.split_whitespace().map(|v| v.parse().unwrap()).collect())
}
fn items(n: usize, a: usize, b: usize) -> Vec<CrowdedDockItem> {
    (0..n)
        .map(|i| CrowdedDockItem {
            id: i.to_string(),
            separator: i == a || i == b,
        })
        .collect()
}
fn dock(n: usize, a: usize, b: usize, scheme: Scheme) -> CrowdedDockLayout {
    native_dock_crowded_layout(
        [0., 0., 1710., 1107.],
        46.,
        DockOrientation::Bottom,
        false,
        &items(n, a, b),
        scheme,
        20.,
    )
    .unwrap()
}
fn metrics(t: usize, b: usize, k: usize) -> NativeNotificationLineMetrics {
    NativeNotificationLineMetrics {
        title_lines: t,
        body_lines: b,
        body_prefix_hard_breaks: k,
    }
}
fn visible() -> NotificationState {
    NotificationState::new(NotificationStyle::Banner, 1)
        .unwrap()
        .advance(NotificationEvent::Show, true)
        .unwrap()
        .advance(NotificationEvent::Arrive, true)
        .unwrap()
}
fn apps(mode: bool, ext: f64, scheme: Scheme) -> NativeAppsView {
    native_apps_view(
        if mode {
            NativeAppsViewMode::Category
        } else {
            NativeAppsViewMode::Catalog
        },
        &AppsOptions {
            scheme,
            ..Default::default()
        },
        if mode { &[16] } else { &[7, 28] },
        &[0],
        ext,
    )
    .unwrap()
}
#[test]
fn independent_observed_geometry() {
    let mut max = 0f64;
    let mut count = 0;
    for r in rows(include_str!(
        "../evidence/qualification/native-shell-v2/dock-rows.txt"
    )) {
        let q = dock(r[0] as usize, r[1] as usize, r[2] as usize, Scheme::Dark);
        assert_eq!(q.shell.rect, r[3..7]);
        for (region, a) in q.shell.regions.iter().zip(r[7..].chunks_exact(4)) {
            for (v, w) in region.rect.iter().zip(a) {
                max = max.max((v - w).abs());
            }
        }
        count += 1;
    }
    assert_eq!(count, 21);
    assert!(max > 0. && max <= 2f64.powi(-12));
    eprintln!("Dock maximum rectangle residual {max}");
    assert!(native_dock_crowded_layout(
        [0., 0., 1710., 1107.],
        46.,
        DockOrientation::Bottom,
        true,
        &items(39, 1, 2),
        Scheme::Dark,
        20.
    )
    .is_err());
    let mut admitted = 0;
    for r in rows(include_str!(
        "../evidence/qualification/native-shell-v2/notification-rows.txt"
    )) {
        let m = metrics(r[0] as usize, r[1] as usize, r[2] as usize);
        if r[3] == 0. {
            assert!(native_notification_intrinsic(m).is_err());
            continue;
        }
        let (q, i) =
            native_notification_layout(visible(), m, NotificationOptions::default()).unwrap();
        assert_eq!(q.rect, [1350., 50., 344., r[4]]);
        assert_eq!(i.title_height, r[5]);
        assert_eq!(i.body_height, r[6]);
        admitted += 1;
    }
    assert_eq!(admitted, 24);
    for r in rows(include_str!(
        "../evidence/qualification/native-shell-v2/apps-rows.txt"
    )) {
        let q = apps(r[0] != 0., r[1], Scheme::Dark);
        assert_eq!(q.layout.gallery, r[2..6]);
        assert_eq!(
            q.grid.slots.iter().flat_map(|s| s.rect).collect::<Vec<_>>(),
            r[6..]
        );
        assert_eq!(q.category_strip_visible, r[0] == 0.);
        assert_eq!(q.scrollbar_visible, r[0] == 0.);
    }
    for r in rows(include_str!(
        "../evidence/qualification/native-shell-v2/widget-rows.txt"
    )) {
        let q = native_square_widget_host(
            r[..4].try_into().unwrap(),
            r[4] != 0.,
            Scheme::Dark,
            false,
            20.,
        )
        .unwrap();
        assert_eq!(q.content, [r[0] + 8., r[1] + 8., 164., 164.]);
        assert_eq!(q.layers.len(), r[4] as usize);
    }
}
#[test]
fn independent_integrated_render() {
    let mut max = 0f64;
    let input = include_str!("../evidence/qualification/native-shell-v2/frame-inputs.txt").lines();
    let expected = rows(include_str!(
        "../evidence/qualification/native-shell-v2/projected-render.txt"
    ));
    let mut n = 0;
    for (index, (line, expected)) in input.zip(expected).enumerate() {
        let mut p = line.split_whitespace();
        let kind = p.next().unwrap();
        let a: Vec<f64> = p.map(|v| v.parse().unwrap()).collect();
        let scheme = if index % 2 == 1 {
            Scheme::Light
        } else {
            Scheme::Dark
        };
        let subdued = index % 3 == 1;
        let (rect, layers) = match kind {
            "dock" => {
                let q = dock(a[0] as usize, a[1] as usize, a[2] as usize, scheme).shell;
                (q.rect, q.layers)
            }
            "notification" => {
                let (q, _) = native_notification_layout(
                    visible(),
                    metrics(a[0] as usize, a[1] as usize, a[2] as usize),
                    NotificationOptions {
                        scheme,
                        subdued,
                        ..Default::default()
                    },
                )
                .unwrap();
                (q.rect, q.layers)
            }
            "apps" => {
                let q = apps(a[0] != 0., a[1], scheme).layout;
                (q.rect, q.layers)
            }
            "observation" => {
                let phases = [
                    NotificationObservationPhase::Unseen,
                    NotificationObservationPhase::BeforeSettlement,
                    NotificationObservationPhase::Settled,
                    NotificationObservationPhase::AfterSettlement,
                    NotificationObservationPhase::Absent,
                ];
                let (phase, q) = native_notification_observation(
                    phases[a[3] as usize],
                    metrics(a[0] as usize, a[1] as usize, a[2] as usize),
                    if a[5] != 0. {
                        Some(a[6..10].try_into().unwrap())
                    } else {
                        None
                    },
                    NotificationOptions {
                        scheme,
                        subdued,
                        ..Default::default()
                    },
                    1.,
                )
                .unwrap();
                assert_eq!(phase, phases[a[4] as usize]);
                (q.rect, q.layers)
            }
            "widget" => {
                let q = native_square_widget_host(
                    a[..4].try_into().unwrap(),
                    a[4] != 0.,
                    scheme,
                    subdued,
                    20.,
                )
                .unwrap();
                (q.content, q.layers)
            }
            _ => panic!("unknown shell"),
        };
        let [x, y, w, h] = rect;
        let g = (index % 7 + 1) as f64 / 8.;
        let step = [w / 3., h / 3.];
        let data = (0..9)
            .map(|i| {
                [
                    g,
                    (g + i as f64 / 8.) / 2.,
                    (1. - g + i as f64 / 8.) / 2.,
                    1.,
                ]
            })
            .collect();
        let scene = Scene::new(3, 3, data, [x + step[0] / 2., y + step[1] / 2.], step).unwrap();
        let edge = index % 2 == 1;
        let origin = if edge {
            [x + 5., y + 5.]
        } else if kind == "apps" {
            [x + 76., y + if a[0] != 0. { 68. } else { 113. } + 45.]
        } else {
            [x + w / 2. - 1.5, y + h / 2. - 1.]
        };
        let view = Viewport {
            width: 3,
            height: 2,
            origin,
            density: if edge { 2. } else { 1. },
            magnification: 1.,
            samples: 1,
        };
        let actual: Vec<f64> = render_layers(&layers, &scene, &view)
            .unwrap()
            .into_iter()
            .flatten()
            .collect();
        assert_eq!(actual.len(), 24);
        assert_eq!(expected[0], index as f64);
        for (v, e) in actual.iter().zip(&expected[1..]) {
            let d = (v - e).abs();
            max = max.max(d);
            assert!(d <= 2e-5, "{index} {d} {v} {e}");
        }
        n += 1;
    }
    assert_eq!(n, 55);
    eprintln!("55 projected frames, maximum independent Rust/JS error {max}");
}

#[test]
fn public_notification_occurrence_observations() {
    use NotificationObservationPhase as P;
    let phases = [
        P::Unseen,
        P::BeforeSettlement,
        P::Settled,
        P::AfterSettlement,
        P::Absent,
    ];
    for a in rows(include_str!(
        "../evidence/qualification/native-shell-v2/notification-observations.txt"
    )) {
        let (phase, q) = native_notification_observation(
            phases[a[3] as usize],
            metrics(a[0] as usize, a[1] as usize, a[2] as usize),
            if a[5] != 0. {
                Some(a[6..10].try_into().unwrap())
            } else {
                None
            },
            NotificationOptions::default(),
            1.,
        )
        .unwrap();
        assert_eq!(phase, phases[a[4] as usize]);
        assert_eq!(q.layers.len(), a[5] as usize);
        if a[5] != 0. {
            assert!((q.rect[0] - a[6]).abs() <= 2f64.powi(-40));
        }
    }
}
