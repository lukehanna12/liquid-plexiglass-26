use liquid_plexiglass_26::{
    clock_font::{
        clock_glass_aligned_plan, resolved_clock_flush_offset, ClockGlassVariant, ClockGlyph,
        ClockRun, ClockTextAlignment,
    },
    public::Scheme,
    shell::*,
    shell_native_material::ShellMaterial,
    Scene, Viewport,
};
#[test]
fn exact_tab_free_coretext_flush() {
    let mut count = 0;
    for line in include_str!("../evidence/qualification/native-shell-v1/clock-align.txt").lines() {
        let a: Vec<f64> = line
            .split_whitespace()
            .map(|x| x.parse().unwrap())
            .collect();
        assert_eq!(
            resolved_clock_flush_offset(a[0], a[1], a[2], a[3]).unwrap(),
            a[4],
            "{line}"
        );
        count += 1;
    }
    assert_eq!(count, 5850);
    assert!(resolved_clock_flush_offset(1., 2., 10., 0.5).is_err());
    let run = ClockRun {
        schema: 1,
        font: ".SFNS-Regular".into(),
        size: 63.,
        metrics: [12., 60., 12.],
        glyphs: vec![ClockGlyph {
            font: ".SFNS-Regular".into(),
            position: [5., 0.],
            contours: vec![vec![
                vec![[0., 0.], [3., 0.]],
                vec![[3., 0.], [0., 4.]],
                vec![[0., 4.], [0., 0.]],
            ]],
        }],
    };
    let alignment = ClockTextAlignment {
        tab_free: true,
        trailing_whitespace: 2.,
        width: 30.,
        flush: 0.5,
        baseline_origin: [8., 10.],
    };
    let plan =
        clock_glass_aligned_plan(&run, 63., 63., ClockGlassVariant::Settled, alignment).unwrap();
    assert_eq!(plan.flush_offset, 10.);
    assert_eq!(plan.baseline_origin, [18., 10.]);
    assert_eq!(plan.plan.glyphs[0][0][0], vec![[23., 10.], [26., 10.]]);
    assert!(clock_glass_aligned_plan(
        &run,
        63.,
        63.,
        ClockGlassVariant::Settled,
        ClockTextAlignment {
            tab_free: false,
            ..alignment
        }
    )
    .is_err());
}
#[test]
fn resolved_shell_projection_matches_independent_js() {
    let inputs: Vec<_> = include_str!("../evidence/qualification/native-shell-v1/shell-inputs.txt")
        .lines()
        .collect();
    assert_eq!(inputs.len(), 80);
    let mut count = 0;
    let mut max_error = 0f64;
    for line in
        include_str!("../evidence/qualification/native-shell-v1/projected-render.txt").lines()
    {
        let a: Vec<f64> = line
            .split_whitespace()
            .map(|x| x.parse().unwrap())
            .collect();
        let index = a[0] as usize;
        let input: Vec<_> = inputs[index].split_whitespace().collect();
        let kind = match input[0] {
            "apps" => ResolvedShellKind::Apps,
            "dock" => ResolvedShellKind::Dock,
            "notification" => ResolvedShellKind::Notification,
            "widget" => ResolvedShellKind::Widget,
            _ => panic!("invalid kind"),
        };
        let scheme = if input[1] == "dark" {
            Scheme::Dark
        } else {
            Scheme::Light
        };
        let subdued = input[2] == "1";
        let profile = match (kind, subdued) {
            (ResolvedShellKind::Apps, false) => ShellMaterial::Apps,
            (ResolvedShellKind::Dock, false) => ShellMaterial::Dock,
            (ResolvedShellKind::Notification, false) => ShellMaterial::Notification,
            (ResolvedShellKind::Notification, true) => ShellMaterial::NotificationSubdued,
            (ResolvedShellKind::Widget, false) => ShellMaterial::Widget,
            (ResolvedShellKind::Widget, true) => ShellMaterial::WidgetSubdued,
            _ => panic!("invalid profile"),
        };
        let w: f64 = input[3].parse().unwrap();
        let h: f64 = input[4].parse().unwrap();
        let g: f64 = input[5].parse().unwrap();
        let radius: f64 = input[6].parse().unwrap();
        let rect = [5.25, -3.5, w, h];
        let mode = a[1] as usize;
        let edge = mode == 1;
        let mut panels = vec![ResolvedShellPanel {
            id: "panel".into(),
            rect,
            radius,
            opacity: 1.,
            subdued,
        }];
        if mode == 2 {
            panels.push(ResolvedShellPanel {
                id: "front".into(),
                rect,
                radius,
                opacity: 0.5,
                subdued: !subdued,
            });
        }
        let q = resolved_shell_layout(kind, scheme, rect, &panels, &[]).unwrap();
        assert_eq!(q.layers[0].native_profile, Some(profile));
        let layers = if mode == 3 {
            let grid = resolved_apps_grid(&ResolvedAppsGridOptions {
                section_counts: vec![7, 28],
                selected: vec![0, 34],
                ..Default::default()
            })
            .unwrap();
            apps_gallery(&AppsOptions {
                rect,
                scheme,
                slots: grid.slots,
                ..Default::default()
            })
            .unwrap()
            .layers
        } else {
            q.layers
        };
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
        let scene = Scene::new(
            3,
            3,
            data,
            [rect[0] + step[0] / 2., rect[1] + step[1] / 2.],
            step,
        )
        .unwrap();
        let origin = if edge {
            [rect[0] + radius * 0.25, rect[1] + radius * 0.25]
        } else if mode == 3 {
            [rect[0] + 20. + 57.5 - 1.5, rect[1] + 113. + 46. - 1.]
        } else {
            [rect[0] + w / 2. - 1.5, rect[1] + h / 2. - 1.]
        };
        let view = Viewport {
            width: 3,
            height: 2,
            origin,
            density: if edge { 2. } else { 1. },
            magnification: 1.,
            samples: 1,
        };
        let out: Vec<f64> = render_layers(&layers, &scene, &view)
            .unwrap()
            .into_iter()
            .flatten()
            .collect();
        assert_eq!(out.len(), a.len() - 2);
        for (actual, expected) in out.iter().zip(&a[2..]) {
            let e = (actual - expected).abs();
            max_error = max_error.max(e);
            assert!(e < 2e-5, "{index} {edge}: {e} {actual} {expected}");
        }
        count += 1;
    }
    assert_eq!(count, 104);
    eprintln!("104 projected frames, maximum Rust/JS error {max_error}");
}
#[test]
fn host_hit_routing_and_ordered_notification_layers() {
    let rect = [0., 0., 40., 30.];
    let panels = [
        ResolvedShellPanel {
            id: "back".into(),
            rect,
            radius: 8.,
            opacity: 1.,
            subdued: true,
        },
        ResolvedShellPanel {
            id: "front".into(),
            rect: [4., 4., 36., 26.],
            radius: 8.,
            opacity: 1.,
            subdued: false,
        },
    ];
    let regions = [
        ResolvedShellRegion {
            id: "base".into(),
            rect,
            enabled: true,
        },
        ResolvedShellRegion {
            id: "front".into(),
            rect: [4., 4., 10., 10.],
            enabled: true,
        },
        ResolvedShellRegion {
            id: "disabled".into(),
            rect: [4., 4., 10., 10.],
            enabled: false,
        },
    ];
    let q = resolved_shell_layout(
        ResolvedShellKind::Notification,
        Scheme::Light,
        rect,
        &panels,
        &regions,
    )
    .unwrap();
    assert_eq!(
        q.layers[0].native_profile,
        Some(ShellMaterial::NotificationSubdued)
    );
    assert_eq!(
        q.layers[1].native_profile,
        Some(ShellMaterial::Notification)
    );
    assert_eq!(
        resolved_shell_hit_test(&q, [5., 5.]).unwrap(),
        Some("front")
    );
    assert_eq!(
        resolved_shell_hit_test(&q, [14., 5.]).unwrap(),
        Some("base")
    );
    assert_eq!(resolved_shell_hit_test(&q, [40., 5.]).unwrap(), None);
    assert!(resolved_shell_layout(
        ResolvedShellKind::Dock,
        Scheme::Light,
        rect,
        &panels,
        &regions
    )
    .is_err());
}

#[test]
fn apps_native_cell_grid_and_notification_explicit_height() {
    let expected: Vec<Rect> =
        include_str!("../evidence/qualification/native-shell-v1/apps-grid.txt")
            .lines()
            .map(|s| {
                let a: Vec<f64> = s.split_whitespace().map(|x| x.parse().unwrap()).collect();
                a.try_into().unwrap()
            })
            .collect();
    let o = ResolvedAppsGridOptions {
        section_counts: vec![7, 28],
        selected: vec![0, 34],
        ..Default::default()
    };
    let grid = resolved_apps_grid(&o).unwrap();
    assert_eq!(
        grid.sections,
        vec![[20., 113., 804., 92.], [20., 230., 804., 398.]]
    );
    assert_eq!(
        grid.slots.iter().map(|s| s.rect).collect::<Vec<_>>(),
        expected
    );
    assert_eq!(expected.len(), 35);
    let q = apps_gallery(&AppsOptions {
        slots: grid.slots.clone(),
        ..Default::default()
    })
    .unwrap();
    assert!(q.layers.iter().any(|l| l.id == "apps-slot-0"));
    assert!(!q.layers.iter().any(|l| l.id == "apps-slot-34"));
    let rtl = resolved_apps_grid(&ResolvedAppsGridOptions { rtl: true, ..o }).unwrap();
    assert_eq!(rtl.slots[0].rect[0], grid.slots[6].rect[0]);
    let mut state = NotificationState::new(NotificationStyle::Banner, 1).unwrap();
    state = state
        .advance(NotificationEvent::Show, true)
        .unwrap()
        .advance(NotificationEvent::Arrive, true)
        .unwrap();
    for height in [57., 104.5] {
        let q = notification_layout(
            state,
            NotificationOptions {
                height,
                ..Default::default()
            },
        )
        .unwrap();
        assert_eq!(q.rect, [1350., 50., 344., height]);
    }
}
