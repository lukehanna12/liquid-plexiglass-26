use liquid_plexiglass_26::{
    output_color::decode_srgb,
    public::{Effect, EffectContainer, Glass, PublicShape, Scheme},
    Interaction, Scene, Viewport,
};
#[test]
fn automatic_lattice_matches_all_retained_words_and_logical_frames() {
    for row in include_str!("../evidence/qualification/adaptive-lattice/half-rows.txt").lines() {
        let parts: Vec<_> = row.split_whitespace().collect();
        let scheme = if parts[0] == "light" {
            Scheme::Light
        } else {
            Scheme::Dark
        };
        let level = parts[1].parse::<u8>().unwrap();
        let raw = parts[2].as_bytes();
        let expected: [[u16; 4]; 3] = std::array::from_fn(|i| {
            std::array::from_fn(|j| {
                let p = (i * 4 + j) * 4;
                let a =
                    u8::from_str_radix(std::str::from_utf8(&raw[p..p + 2]).unwrap(), 16).unwrap();
                let b = u8::from_str_radix(std::str::from_utf8(&raw[p + 2..p + 4]).unwrap(), 16)
                    .unwrap();
                u16::from_le_bytes([a, b])
            })
        });
        let effect = Effect::new(
            "auto",
            [0., 0., 320., 64.],
            Glass::REGULAR.appearance(scheme),
            PublicShape::Capsule,
        )
        .unwrap();
        let value = decode_srgb(f64::from(level) / 32.).unwrap();
        for v in [value, f64::from(value as f32)] {
            let scene = Scene::new(2, 2, vec![[v, v, v, 1.]; 4], [0., 0.], [1., 1.]).unwrap();
            let explicit = effect.resolve_scene_material(&scene).unwrap().unwrap();
            assert_eq!(explicit.native_face_binding(), Some(expected));
            for (density, magnification) in [(1., 1.), (2., 8.), (8., 125000.)] {
                let view = Viewport {
                    width: 1,
                    height: 1,
                    origin: [160., 32.],
                    density,
                    magnification,
                    samples: 1,
                };
                assert_eq!(
                    effect
                        .render(&scene, &view, Interaction::default())
                        .unwrap(),
                    explicit
                        .render(&scene, &view, Interaction::default())
                        .unwrap()
                );
            }
            let mut c = EffectContainer::new(0.).unwrap();
            c.add(effect.clone()).unwrap();
            let mut d = EffectContainer::new(0.).unwrap();
            d.add(explicit).unwrap();
            assert_eq!(
                c.sample(&scene, [160., 32.], Interaction::default())
                    .unwrap(),
                d.sample(&scene, [160., 32.], Interaction::default())
                    .unwrap()
            );
        }
    }
}
