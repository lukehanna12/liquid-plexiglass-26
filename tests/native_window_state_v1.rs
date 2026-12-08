use liquid_plexiglass_26::{
    air_optics::MipSource,
    public::{
        native_material_scalars, ContainerMaterialProfile, Effect, Glass, NativeMaterialScalars,
        PublicShape, Scheme, Style,
    },
    window_appearance::*,
    Viewport,
};
fn style(s: &str) -> Style {
    if s == "regular" {
        Style::Regular
    } else {
        Style::Clear
    }
}
fn scheme(s: &str) -> Scheme {
    if s == "dark" {
        Scheme::Dark
    } else {
        Scheme::Light
    }
}
fn w(x: f64) -> String {
    x.to_le_bytes().iter().map(|b| format!("{b:02x}")).collect()
}
fn scalar_words(q: NativeMaterialScalars) -> [String; 39] {
    let s = q.filter;
    [
        s.blur_radius,
        s.inner_amount,
        s.inner_height,
        s.outer_amount,
        s.outer_height,
        s.bleed_amount,
        s.bleed_height,
        s.bleed_blur_radius,
        s.bleed_opacity,
        s.shadow_amount,
        s.shadow_height,
        s.shadow_radius,
        s.shadow_blur_radius,
        s.shadow_opacity,
        s.shadow_vibrancy_contribution,
        s.sdr_shadow_opacity,
        s.blur_distance0,
        s.blur_distance4,
        q.refraction_distance0,
        q.refraction_distance1,
        q.blur_distances[1],
        q.blur_distances[2],
        q.blur_distances[3],
        q.blur_opacities[0],
        q.blur_opacities[1],
        q.blur_opacities[2],
        q.blur_opacities[3],
        q.blur_opacities[4],
        q.refraction_opacity,
        q.sdr_gradient_distances[0],
        q.sdr_gradient_distances[1],
        f64::from(u8::from(q.sdr_holding_tone_enabled)),
        q.sdr_holding_tone_white,
        q.shadow_distance_offset,
        q.face_opacity,
        q.bleed_distances[0],
        q.bleed_distances[1],
        f64::from(u8::from(q.clamp_preserve_hue)),
        q.max_headroom,
    ]
    .map(w)
}
fn matrix_hex(m: [f32; 20]) -> String {
    m.into_iter()
        .flat_map(f32::to_le_bytes)
        .map(|b| format!("{b:02x}"))
        .collect()
}
fn read_state<'a>(
    a: &[&'a str],
    state: &mut Option<NativeWindowMaterialState>,
    suite: &mut &'a str,
) -> NativeWindowMaterialState {
    let o = NativeWindowObservation {
        app_active: a[4] == "1",
        frontmost: a[5] == "1",
        key: a[6] == "1",
        main: a[7] == "1",
        visible: a[8] == "1",
        scheme: scheme(a[9]),
        display_scale: 2.,
    };
    let mut s = if *suite != a[0] {
        *suite = a[0];
        NativeWindowMaterialState::new(o).unwrap()
    } else {
        state.unwrap().request(o).unwrap()
    };
    if a[10] == "1" {
        s = s.commit(s.revision).unwrap();
    }
    assert_eq!(s.revision, a[11].parse::<u64>().unwrap());
    assert_eq!(s.committed.active, a[12] == "1");
    assert_eq!(s.committed.scheme, scheme(a[13]));
    *state = Some(s);
    s
}
#[test]
fn exact_state_and_material() {
    let mut count = 0;
    for l in include_str!("../evidence/qualification/native-window-state-v1/retained.tsv").lines() {
        let a: Vec<_> = l.split('\t').collect();
        let d = a[5].parse::<f64>().unwrap();
        let active = a[4] == "1";
        let q = native_material_scalars(
            style(a[2]),
            scheme(a[3]),
            if active {
                ContainerMaterialProfile::Active
            } else {
                ContainerMaterialProfile::Inactive
            },
            d,
            d,
            2.,
        )
        .unwrap();
        assert_eq!(scalar_words(q).as_slice(), &a[6..45], "{} {}", a[0], a[1]);
        let fg = window_glass_foreground(style(a[2]), scheme(a[3]), active, None, None).unwrap();
        assert_eq!(matrix_hex(fg.vibrancy), a[45]);
        assert_eq!(fg.vibrancy_opacity, f64::from(u8::from(active)));
        count += 1;
    }
    assert_eq!(count, 286);
    let mut state = None;
    let mut suite = "";
    count = 0;
    for l in include_str!("../evidence/qualification/native-window-state-v1/state.tsv").lines() {
        let a: Vec<_> = l.split('\t').collect();
        let s = read_state(&a, &mut state, &mut suite);
        let d = a[3].parse::<f64>().unwrap();
        let q = s.scalars(style(a[2]), d, d).unwrap();
        assert_eq!(scalar_words(q).as_slice(), &a[14..53], "{} {}", a[0], a[1]);
        let fg = s.foreground(style(a[2])).unwrap();
        assert_eq!(matrix_hex(fg.vibrancy), a[53]);
        assert_eq!(fg.vibrancy_opacity, f64::from(u8::from(s.committed.active)));
        if d == 48. {
            let b = s
                .captured_binding(style(a[2]), [240., 48.], None, 1.)
                .unwrap();
            let expected = native_window_captured_binding(
                style(a[2]),
                s.committed.scheme,
                s.committed.active,
                None,
                1.,
            )
            .unwrap();
            assert_eq!(b.uniforms.outer_amount, expected.uniforms.outer_amount);
            assert_eq!(b.uniforms.blur_word, expected.uniforms.blur_word);
            assert_eq!(b.uniforms.face_rows, expected.uniforms.face_rows);
        }
        count += 1;
    }
    assert_eq!(count, 567);
}
#[test]
fn commit_and_admission() {
    let o = NativeWindowObservation {
        app_active: true,
        frontmost: true,
        key: true,
        main: true,
        visible: true,
        scheme: Scheme::Dark,
        display_scale: 2.,
    };
    let s = NativeWindowMaterialState::new(o).unwrap();
    assert_eq!(
        s.request(NativeWindowObservation { key: false, ..o })
            .unwrap(),
        s
    );
    let a = s
        .request(NativeWindowObservation {
            key: false,
            main: false,
            ..o
        })
        .unwrap();
    assert!(a.committed.active);
    let b = a
        .request(NativeWindowObservation {
            scheme: Scheme::Light,
            ..o
        })
        .unwrap();
    assert_eq!(b.commit(a.revision).unwrap().committed, s.committed);
    assert_eq!(
        b.commit(b.revision).unwrap().committed.scheme,
        Scheme::Light
    );
    assert!(b.commit(b.revision + 1).is_err());
    assert!(NativeWindowMaterialState::new(NativeWindowObservation {
        display_scale: 1.5,
        ..o
    })
    .is_err());
    assert!(NativeWindowMaterialState::new(NativeWindowObservation {
        frontmost: false,
        ..o
    })
    .is_err());
    assert!(NativeWindowMaterialState::new(NativeWindowObservation { main: false, ..o }).is_err());
    assert!(b
        .captured_binding(Style::Regular, [160., 72.], None, 1.)
        .is_err());
}
fn source() -> MipSource {
    MipSource::new(
        [(8, 6), (4, 3), (2, 1), (1, 1)]
            .into_iter()
            .enumerate()
            .map(|(l, (w, h))| {
                (
                    w,
                    h,
                    (0..w * h)
                        .map(|i| {
                            let a = ((i * 13 + l * 7) % 19 + 1) as f64 / 20.;
                            [
                                a * ((i * 29 + l * 11) % 97) as f64 / 96.,
                                a * ((i * 31 + l * 13) % 89) as f64 / 88.,
                                a * ((i * 37 + l * 17) % 83) as f64 / 82.,
                                a,
                            ]
                        })
                        .collect(),
                )
            })
            .collect(),
    )
    .unwrap()
}

#[test]
fn state_frames() {
    let source = source();
    let rect = [-16., -16., 320., 160.];
    let mut state = None;
    let mut suite = "";
    let mut previous: Option<(&str, NativeWindowSelection)> = None;
    for l in include_str!("../evidence/qualification/native-window-state-v1/state.tsv").lines() {
        let a: Vec<_> = l.split('\t').collect();
        let s = read_state(&a, &mut state, &mut suite);
        if a[3] != "48" {
            continue;
        }
        let key = (a[0], s.committed);
        let changed = previous != Some(key) || s.committed != s.requested;
        previous = Some(key);
        if !changed {
            continue;
        }
        let g = if style(a[2]) == Style::Regular {
            Glass::REGULAR
        } else {
            Glass::CLEAR
        };
        let e = Effect::new(
            "state",
            [0., 0., 240., 48.],
            g.appearance(s.committed.scheme),
            PublicShape::Capsule,
        )
        .unwrap();
        let b = s
            .captured_binding(style(a[2]), [240., 48.], Some(rect), 1.)
            .unwrap();
        for view in [
            Viewport {
                width: 5,
                height: 4,
                origin: [1., 22.],
                density: 1.,
                magnification: 1.,
                samples: 2,
            },
            Viewport {
                width: 3,
                height: 2,
                origin: [2.125, 23.75],
                density: 2.,
                magnification: 4.,
                samples: 2,
            },
        ] {
            let out = e
                .render_air_background_frame(
                    &source,
                    &b.uniforms,
                    &view,
                    rect,
                    b.shadow_offset,
                    Some(&b.bleed),
                )
                .unwrap();
            println!(
                "STATE_FRAME {} {} {}",
                a[0],
                a[1],
                out.into_iter()
                    .flatten()
                    .map(|x| format!("{x:.17}"))
                    .collect::<Vec<_>>()
                    .join(" ")
            );
        }
    }
}
