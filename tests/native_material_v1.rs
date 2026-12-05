use liquid_plexiglass_26::optics::blur::*;
use liquid_plexiglass_26::public::{ContainerMaterialProfile, Scheme, Style};
fn style(v: &str) -> Style {
    if v == "regular" {
        Style::Regular
    } else {
        Style::Clear
    }
}
fn scheme(v: &str) -> Scheme {
    if v == "dark" {
        Scheme::Dark
    } else {
        Scheme::Light
    }
}
fn d(v: &str) -> f64 {
    v.parse().unwrap()
}
fn bytes(v: &str) -> Vec<u8> {
    (0..v.len())
        .step_by(2)
        .map(|i| u8::from_str_radix(&v[i..i + 2], 16).unwrap())
        .collect()
}
fn w(v: f64) -> String {
    v.to_le_bytes().iter().map(|b| format!("{b:02x}")).collect()
}
fn f(v: f32) -> String {
    v.to_le_bytes().iter().map(|b| format!("{b:02x}")).collect()
}
#[test]
fn scalar_words() {
    let mut n = 0;
    for line in include_str!("../evidence/qualification/native-material-v1/scalars.tsv").lines() {
        let r: Vec<_> = line.split('\t').collect();
        let q = native_material_scalars(
            style(r[2]),
            scheme(r[3]),
            if r[4] == "active" {
                ContainerMaterialProfile::Active
            } else {
                ContainerMaterialProfile::Inactive
            },
            d(r[5]),
            d(r[6]),
            d(r[7]),
        )
        .unwrap();
        let s = q.filter;
        let v = [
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
        .map(w);
        assert_eq!(v.as_slice(), &r[8..], "{}", r[1]);
        n += 1;
    }
    assert_eq!(n, 431);
}
#[test]
fn appkit_geometry() {
    let mut n = 0;
    for line in include_str!("../evidence/qualification/native-material-v1/appkit.tsv").lines() {
        let r: Vec<_> = line.split('\t').collect();
        let q = native_appkit_inactive_material(
            style(r[1]),
            scheme(r[2]),
            std::array::from_fn(|i| d(r[i + 3])),
        )
        .unwrap();
        assert_eq!(q.frame, std::array::from_fn(|i| d(r[i + 7])), "{}", r[0]);
        assert_eq!(f64::from(q.raw_layer_scale), d(r[11]));
        assert_eq!(q.empty, q.frame[2] == 0. || q.frame[3] == 0.);
        n += 1;
    }
    assert_eq!(n, 124);
}
#[test]
fn exact_encoder_words() {
    let mut n = 0;
    for line in include_str!("../evidence/qualification/native-material-v1/chains.tsv").lines() {
        let r: Vec<_> = line.split('\t').collect();
        let q = native_appkit_inactive_material(
            style(r[1]),
            scheme(r[2]),
            std::array::from_fn(|i| d(r[i + 3])),
        )
        .unwrap();
        let radius = q.material.filter.blur_radius;
        let c = native_material_blur_chain(NativeMaterialBlurChainInput {
            radius,
            other_radius: radius,
            raw_layer_scale: q.raw_layer_scale,
            renderer_reciprocal: 0,
            helper_width: r[11].parse().unwrap(),
            helper_height: r[12].parse().unwrap(),
            readback_affine: std::array::from_fn(|i| d(r[i + 7])),
            global_mip_gate: r[13].parse().unwrap(),
            pre_mipmap_scale: None,
            render_affine: None,
        })
        .unwrap();
        assert_eq!(w(radius), r[18]);
        assert_eq!(w(c.transform_scale), r[19]);
        assert_eq!(f64::from(q.raw_layer_scale), d(r[14]));
        assert_eq!(
            [c.mip.available, c.mip.level, c.mip.surface_flags],
            std::array::from_fn(|i| r[i + 15].parse::<u32>().unwrap())
        );
        assert_eq!(
            [
                f(c.radius_operand),
                f(c.other_operand),
                f(c.selected_surface_scale as f32),
                f(c.uniform_factor),
                f(c.blur_word)
            ],
            [r[20], r[20], r[21], r[22], r[23]]
        );
        let expected = bytes(r[24]);
        let mut template = expected.clone();
        template[88..92].fill(0xff);
        let actual = native_bind_material_blur_word(&template, c.blur_word_bits).unwrap();
        assert_eq!(actual, expected);
        let decoded = liquid_plexiglass_26::native_filter::decode(
            &actual,
            liquid_plexiglass_26::native_filter::Layout::Sdf264,
            1.,
        )
        .unwrap();
        assert_eq!(decoded.uniforms.blur_word, f64::from(c.blur_word));
        if r[1] == "clear" {
            assert_eq!(decoded.bleed.height, 1.);
            let mut bad = actual.clone();
            bad[228..230].copy_from_slice(&0x3c00u16.to_le_bytes());
            assert!(liquid_plexiglass_26::native_filter::decode(
                &bad,
                liquid_plexiglass_26::native_filter::Layout::Sdf264,
                1.
            )
            .is_err());
        }
        assert_eq!(&template[88..92], &[255; 4]);
        n += 1;
    }
    assert_eq!(n, 36);
}
#[test]
fn explicit_writers_and_guards() {
    let c = NativeMaterialBlurChainInput {
        radius: 4.,
        other_radius: 12.,
        raw_layer_scale: 0.25,
        renderer_reciprocal: 0,
        helper_width: 512,
        helper_height: 256,
        readback_affine: [1., 0., 1., 1.],
        global_mip_gate: 0,
        pre_mipmap_scale: None,
        render_affine: None,
    };
    let base = native_material_blur_chain(c).unwrap();
    let q = native_material_blur_chain(NativeMaterialBlurChainInput {
        pre_mipmap_scale: Some(0.75),
        render_affine: Some([2., 0., 0., 2.]),
        ..c
    })
    .unwrap();
    assert_eq!(base.radius_operand, q.radius_operand);
    assert_eq!(q.selected_surface_scale, 0.375);
    assert_eq!(q.blur_word, 4. * (0.75 * 1.6f32));
    assert_eq!(
        native_material_blur_chain(NativeMaterialBlurChainInput {
            global_mip_gate: 1,
            ..c
        })
        .unwrap()
        .mip
        .surface_flags,
        2
    );
    assert_eq!(
        native_material_blur_chain(NativeMaterialBlurChainInput {
            renderer_reciprocal: 8,
            ..c
        })
        .unwrap()
        .capture_scale,
        0.125
    );
    assert!(native_material_blur_chain(NativeMaterialBlurChainInput {
        radius: f64::NAN,
        ..c
    })
    .is_err());
    assert!(native_material_blur_chain(NativeMaterialBlurChainInput {
        helper_width: 0,
        ..c
    })
    .is_err());
    assert!(native_material_blur_chain(NativeMaterialBlurChainInput {
        pre_mipmap_scale: Some(0.),
        ..c
    })
    .is_err());
    assert!(native_material_scalars(
        Style::Regular,
        Scheme::Light,
        ContainerMaterialProfile::Active,
        24.,
        24.,
        1.25
    )
    .is_err());
    assert!(native_material_scalars(
        Style::Identity,
        Scheme::Light,
        ContainerMaterialProfile::Inactive,
        24.,
        24.,
        2.
    )
    .is_err());
    for n in [224, 264, 272] {
        let t = vec![17; n];
        let o = if n == 224 { 40 } else { 88 };
        let v = native_bind_material_blur_word(&t, 0x3f800000).unwrap();
        assert_eq!(&v[o..o + 4], &0x3f800000u32.to_le_bytes());
        assert_eq!(t[o], 17);
    }
    assert!(native_bind_material_blur_word(&[0; 263], 0).is_err());
    assert!(native_bind_material_blur_word(&[0; 264], 0x7f800000).is_err());
}
