use liquid_plexiglass_26::{
    output_color::{decode_srgb, encode_srgb},
    public::{Effect, Glass, PublicShape, Scheme},
    Interaction, Scene, Viewport,
};
#[test]
fn default_material_selects_qualified_faces_and_zero_alpha_tint() {
    let mut count = 0;
    for line in include_str!("../evidence/qualification/native-tint-v1/center-rows.txt").lines() {
        let p: Vec<_> = line.split_whitespace().collect();
        let glass = if p[0] == "clear" {
            Glass::CLEAR
        } else {
            Glass::REGULAR
        }
        .appearance(if p[1] == "dark" {
            Scheme::Dark
        } else {
            Scheme::Light
        });
        let input = [2, 3, 4].map(|i| decode_srgb(p[i].parse::<f64>().unwrap() / 255.).unwrap());
        let expected = [5, 6, 7].map(|i| p[i].parse::<u8>().unwrap());
        let make =
            |g| Effect::new("tint-v1", [0., 0., 128., 84.], g, PublicShape::Capsule).unwrap();
        let base = make(glass);
        let transparent = make(glass.tint([0.25, 0.7, 0.125, 0.]).unwrap());
        for rgb in [input, input.map(|x| f64::from(x as f32))] {
            let scene =
                Scene::new(1, 1, vec![[rgb[0], rgb[1], rgb[2], 1.]], [0., 0.], [1., 1.]).unwrap();
            let selected = transparent.resolve_scene_material(&scene).unwrap().unwrap();
            assert!(selected.glass().has_tint);
            assert_eq!(selected.glass().rgba, [0.25, 0.7, 0.125, 0.]);
            assert!(base.resolve_scene_material(&scene).unwrap().is_some());
            let v = base
                .sample(&scene, [64., 42.], Interaction::default())
                .unwrap();
            assert_eq!(
                [0, 1, 2].map(|i| (255. * encode_srgb(v[i]).unwrap()).round() as u8),
                expected,
                "{line}"
            );
            assert_eq!(
                v,
                transparent
                    .sample(&scene, [64., 42.], Interaction::default())
                    .unwrap()
            );
            for density in [1., 2.] {
                let view = Viewport {
                    width: 4,
                    height: 4,
                    origin: [0., 40.],
                    density,
                    magnification: 1.,
                    samples: 1,
                };
                assert_eq!(
                    base.render(&scene, &view, Interaction::default()).unwrap(),
                    transparent
                        .render(&scene, &view, Interaction::default())
                        .unwrap()
                );
            }
            let opaque = make(glass.tint([1., 0., 0., 0.5]).unwrap());
            assert!(opaque.resolve_scene_material(&scene).unwrap().is_none());
            assert!(
                make(glass.tint([1., 0., 0., 0.]).unwrap().interactive(true))
                    .resolve_scene_material(&scene)
                    .unwrap()
                    .is_none()
            );
        }
        count += 1;
    }
    assert_eq!(count, 48);
}

#[test]
fn host_confirmed_inactive_descriptor_to_foreground_matrix() {
    for line in include_str!("../evidence/qualification/native-tint-v1/model-rows.txt").lines() {
        let p: Vec<_> = line.split_whitespace().collect();
        let g = if p[0] == "clear" {
            Glass::CLEAR
        } else {
            Glass::REGULAR
        }
        .appearance(if p[1] == "dark" {
            Scheme::Dark
        } else {
            Scheme::Light
        });
        let glass = if p[2] == "-" {
            g
        } else {
            g.tint([0.2, 0.7, 0.4, p[2].parse().unwrap()]).unwrap()
        };
        let effect = Effect::new(
            "foreground",
            [0., 0., 128., 84.],
            glass,
            PublicShape::Capsule,
        )
        .unwrap();
        let fg = effect.inactive_window_foreground().unwrap();
        let encode = |m: [f32; 20]| {
            m.iter()
                .flat_map(|v| v.to_bits().to_le_bytes())
                .map(|v| format!("{v:02x}"))
                .collect::<String>()
        };
        assert_eq!(fg.vibrancy_opacity, 0.);
        assert_eq!(encode(fg.vibrancy), p[6]);
        assert_eq!(fg.tint_matrix.map(encode).unwrap_or("-".to_string()), p[5]);
        let operands = liquid_plexiglass_26::native_appearance::Vibrant {
            source_alpha: 0.75,
            sampled: [0.13, 0.27, 0.39, 0.8],
            destination: [0.31, 0.12, 0.2, 0.9],
            matrix: [[0.; 5]; 4],
            clamp_limit: 0.,
            preserve_hue: false,
        };
        let q = liquid_plexiglass_26::window_appearance::window_glass_foreground_query(
            &fg, true, operands,
        )
        .unwrap();
        assert_eq!(q.is_none(), p[2] == "-");
        if p[2] == "0" {
            assert_eq!(
                liquid_plexiglass_26::window_appearance::window_glass_foreground_layer(
                    &fg, true, operands
                )
                .unwrap()
                .unwrap(),
                operands.destination
            );
        }
    }
}
