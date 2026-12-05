use liquid_plexiglass_26::{
    air_optics::MipSource,
    native_filter::{resolve_appkit_binding_v2, AppKitBindingContextV2, CapturedSdfMapping},
    native_sdf_draw_bindings_v1,
    public::{Effect, Glass, PublicShape, Scheme, Style},
    NativeSdfDrawRoute, Viewport,
};
fn bytes(s: &str) -> Vec<u8> {
    (0..s.len())
        .step_by(2)
        .map(|i| u8::from_str_radix(&s[i..i + 2], 16).unwrap())
        .collect()
}
#[test]
fn template_free_analytic_draw_producer_and_render() {
    for line in include_str!("../evidence/qualification/native-binding-v2/cases.tsv").lines() {
        let v: Vec<_> = line.split_whitespace().collect();
        let style = if v[1] == "regular" {
            Style::Regular
        } else {
            Style::Clear
        };
        let scheme = if v[2] == "light" {
            Scheme::Light
        } else {
            Scheme::Dark
        };
        let n = |i: usize| v[i].parse::<f64>().unwrap();
        let rect = std::array::from_fn(|i| n(3 + i));
        let dims = [n(13) as u32, n(14) as u32];
        let ctx = AppKitBindingContextV2 {
            corner_radius: n(7),
            readback_affine: std::array::from_fn(|i| n(8 + i)),
            selected_surface_scale: n(12),
            edr_word: 0x3c00,
            clamp_word: 0x3c00,
            settled_inactive: true,
            shadow_fill_alpha: if n(15) < 0. { None } else { Some(n(15) as f32) },
        };
        let a = resolve_appkit_binding_v2(style, scheme, rect, dims, ctx).unwrap();
        assert_eq!(a.bytes, bytes(v[16]), "{}", v[0]);
        let draws = native_sdf_draw_bindings_v1(
            &a.bytes,
            &a.bytes[..48],
            NativeSdfDrawRoute::SplitShifted,
            false,
            None,
        )
        .unwrap();
        for (i, d) in draws.iter().enumerate() {
            assert_eq!(d.binding, bytes(v[16 + i]), "{}", v[0]);
        }
        assert!(resolve_appkit_binding_v2(
            style,
            scheme,
            rect,
            dims,
            AppKitBindingContextV2 {
                edr_word: 0x4000,
                ..ctx
            }
        )
        .is_err());
        let glass = if style == Style::Regular {
            Glass::REGULAR
        } else {
            Glass::CLEAR
        }
        .appearance(scheme);
        let surface = Effect::new(
            v[0],
            rect,
            glass,
            PublicShape::Rounded([ctx.corner_radius; 4]),
        )
        .unwrap()
        .with_window_activity(Some(false))
        .unwrap();
        let source = MipSource::from_bgra8_bytes(vec![(
            dims[0] as usize,
            dims[1] as usize,
            [32, 96, 160, 255].repeat((dims[0] * dims[1]) as usize),
        )])
        .unwrap();
        let center = [rect[0] + rect[2] / 2., rect[1] + rect[3] / 2.];
        let mapping = CapturedSdfMapping {
            center,
            units_per_point: 1.,
            y_sign: 1.,
            fwidth: 1.,
        };
        for density in [1., 2., 3.] {
            let view = Viewport {
                width: 4,
                height: 4,
                origin: [center[0] - 1., center[1] - 1.],
                density,
                magnification: 1.,
                samples: 2,
            };
            let got = surface
                .render_native_analytic(&source, &view, rect, mapping, ctx)
                .unwrap();
            let expected = a
                .render_captured_sdf(&surface, &source, &view, rect, mapping)
                .unwrap();
            assert_eq!(got, expected);
            assert!(got.iter().flatten().any(|x| *x > 0.));
        }
    }
}
