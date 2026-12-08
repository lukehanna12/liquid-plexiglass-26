use liquid_plexiglass_26::{
    air_optics::MipSource,
    native_filter::{BindingLayoutV1, BindingWordsV1, Layout, Matrix},
    native_sdf_resolved_prefix,
    public::{Effect, Glass, NativeMaterialScalars, PublicShape, Scheme, Style},
    window_appearance::*,
    NativeSdfMaterializer, NativeSdfResolvedGeometry, Viewport,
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
fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}
fn bytes(s: &str) -> Vec<u8> {
    s.as_bytes()
        .chunks_exact(2)
        .map(|b| u8::from_str_radix(std::str::from_utf8(b).unwrap(), 16).unwrap())
        .collect()
}
fn f32hex(x: f32) -> String {
    hex(&x.to_le_bytes())
}
fn w(x: f64) -> String {
    hex(&x.to_le_bytes())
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

fn mword(m: Matrix) -> String {
    [
        m.white,
        m.black,
        m.saturation,
        m.premultiplied_fill[0],
        m.premultiplied_fill[1],
        m.premultiplied_fill[2],
        m.premultiplied_fill[3],
    ]
    .into_iter()
    .map(f32hex)
    .collect()
}
fn observation(a: &[&str], active: bool) -> NativeWindowObservation {
    NativeWindowObservation {
        app_active: true,
        frontmost: true,
        key: active,
        main: active,
        visible: true,
        scheme: scheme(a[2]),
        display_scale: 2.,
    }
}
fn options(a: &[&str]) -> WindowAppearanceOptionsV2 {
    let fresh = a[58] == "1";
    WindowAppearanceOptionsV2 {
        style: style(a[1]),
        dimension: a[4].parse().unwrap(),
        feedback: if a[6] == "-" {
            None
        } else {
            Some(WindowFeedbackV2 {
                luminance: a[6].parse().unwrap(),
                branch: if fresh { None } else { Some(scheme(a[5])) },
                fresh_mount: fresh,
                shadow_fill_alpha: a[7].parse().ok(),
                inactive_face_black: a[59].parse().ok(),
            })
        },
    }
}
#[test]
fn clamp_pairs() {
    let mut n = 0;
    for l in
        include_str!("../evidence/qualification/native-window-appearance-v2/clamps.tsv").lines()
    {
        let a: Vec<_> = l.split('\t').collect();
        let w = f32::from_le_bytes(bytes(a[0]).try_into().unwrap());
        assert_eq!(f32hex(native_window_face_clamp(w).unwrap()), a[1], "{w}");
        n += 1;
    }
    assert_eq!(n, 62);
}
#[test]
fn graph_and_retained_binding() {
    let mut n = 0;
    for l in include_str!("../evidence/qualification/native-window-appearance-v2/graph.tsv").lines()
    {
        let a: Vec<_> = l.split('\t').collect();
        let s = NativeWindowMaterialState::new(observation(&a, a[3] == "1")).unwrap();
        let o = options(&a);
        let z = s.resolved_appearance(o).unwrap();
        assert_eq!(z.branch, scheme(a[5]), "{}", a[0]);
        for (v, h) in [(z.face, a[8]), (z.shadow, a[9]), (z.bleed, a[10])] {
            assert_eq!(mword(v), h, "{}", a[0]);
        }
        assert_eq!(f32hex(z.clamp), a[11], "{}", a[0]);
        assert_eq!(f32hex(z.raw_shadow_alpha), a[12], "{}", a[0]);
        assert_eq!(z.bleed_darken, a[13] == "1");
        assert_eq!(matrix_hex(z.foreground.vibrancy), a[14], "{}", a[0]);
        assert_eq!(
            z.foreground.vibrancy_opacity,
            if a[3] == "1" { 1. } else { 0. }
        );
        assert_eq!(scalar_words(z.scalars).as_slice(), &a[15..54], "{}", a[0]);
        let raw = if a[57] == "-" {
            vec![0; 264]
        } else {
            bytes(a[57])
        };
        let b = s.appearance_bytes(&raw, Layout::Sdf264, o, 2.2).unwrap();
        for (i, offset) in [128, 152, 176].into_iter().enumerate() {
            assert_eq!(hex(&b[offset..offset + 24]), a[54 + i], "{}", a[0]);
        }
        if a[57] != "-" {
            assert_eq!(b, raw, "{}", a[0]);
        }
        n += 1;
    }
    assert_eq!(n, 105);
}
fn produce(a: &[&str], s: NativeWindowMaterialState) {
    let o = options(a);
    let size = [a[60].parse::<f64>().unwrap(), a[61].parse::<f64>().unwrap()];
    let rgb: Vec<f32> = a[62].split(',').map(|v| v.parse().unwrap()).collect();
    let prefix = native_sdf_resolved_prefix(NativeSdfResolvedGeometry {
        transform: None,
        size,
        inset: 0.,
        normal_blend: 1.,
        shape_flags: 0,
        face_enabled: true,
        materializer: NativeSdfMaterializer::Mode4 {
            radius: o.dimension / 2.,
        },
    })
    .unwrap();
    let mut raw = vec![0; 264];
    raw[..48].copy_from_slice(&prefix);
    let words = BindingWordsV1::unpack(&raw, BindingLayoutV1::Sdf264).unwrap();
    let b = s
        .resolve_material_binding(
            &words,
            1.,
            WindowBindingContextV2 {
                source_dimensions: [8, 6],
                transform_scale: 1.,
                selected_surface_scale: 0.25,
                shadow_offset: [0., 0.],
                gamma: 2.2,
                debug_clamp_override: 0.,
                resolved_auxiliary_blur_words: None,
            },
            o,
        )
        .unwrap();
    for (i, offset) in [128, 152, 176].into_iter().enumerate() {
        assert_eq!(hex(&b.bytes[offset..offset + 24]), a[54 + i], "{}", a[0]);
    }
    let linear = liquid_plexiglass_26::optics::bindings::resolved_material_color(
        liquid_plexiglass_26::optics::bindings::ResolvedMaterialColorSpace::Srgb,
        [rgb[0], rgb[1], rgb[2], 1.],
        &[],
        None,
    )
    .unwrap()
    .linear_rgba;
    let g = if o.style == Style::Regular {
        Glass::REGULAR
    } else {
        Glass::CLEAR
    };
    let surface = Effect::new(
        "material",
        [0., 0., size[0], size[1]],
        g.appearance(s.committed.scheme),
        PublicShape::Capsule,
    )
    .unwrap();
    let view = Viewport {
        width: 5,
        height: 4,
        origin: [1., size[1] / 2. - 2.],
        density: 1.,
        magnification: 1.,
        samples: 2,
    };
    for pattern in [false, true] {
        let source = MipSource::new(
            [(8, 6), (4, 3), (2, 1), (1, 1)]
                .into_iter()
                .enumerate()
                .map(|(l, (w, h))| {
                    (
                        w,
                        h,
                        (0..w * h)
                            .map(|i| {
                                let f = if pattern {
                                    ((i * 13 + l * 7) % 19 + 1) as f64 / 20.
                                } else {
                                    1.
                                };
                                [
                                    f64::from(linear[0]) * f,
                                    f64::from(linear[1]) * f,
                                    f64::from(linear[2]) * f,
                                    1.,
                                ]
                            })
                            .collect(),
                    )
                })
                .collect(),
        )
        .unwrap();
        let frame = surface
            .render_air_background_frame(
                &source,
                &b.uniforms,
                &view,
                [-16., -16., 320., 160.],
                b.shadow_offset,
                Some(&b.bleed),
            )
            .unwrap();
        println!(
            "APPEARANCE_FRAME {} {} {} {}",
            a[0],
            u8::from(pattern),
            hex(&b.bytes),
            frame
                .into_iter()
                .flatten()
                .map(|x| format!("{x:.17}"))
                .collect::<Vec<_>>()
                .join(" ")
        );
    }
}
#[test]
fn frames() {
    let mut seq = std::collections::HashMap::new();
    let rows: Vec<Vec<&str>> =
        include_str!("../evidence/qualification/native-window-appearance-v2/graph.tsv")
            .lines()
            .map(|l| l.split('\t').collect())
            .collect();
    for a in rows
        .iter()
        .filter(|a| a[0].contains(":inactive-") || a[0].contains(":return-"))
    {
        let suite = a[0].split(':').next().unwrap();
        let key = (suite, a[1]);
        let mut s = seq
            .get(&key)
            .copied()
            .unwrap_or_else(|| NativeWindowMaterialState::new(observation(a, true)).unwrap());
        s = s.request(observation(a, a[63] == "1")).unwrap();
        if s.committed.active != (a[3] == "1") {
            s = s.commit(s.revision).unwrap();
        }
        assert_eq!(s.committed.active, a[3] == "1");
        seq.insert(key, s);
        produce(a, s);
    }
    for a in rows.iter().filter(|a| a[0].starts_with("remount")) {
        produce(
            a,
            NativeWindowMaterialState::new(observation(a, true)).unwrap(),
        );
    }
}
