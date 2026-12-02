use liquid_plexiglass_26::{
    native_public_blur_radius,
    public::{
        native_readback_transform_scale, native_resolved_blur, Effect, Glass, PublicShape,
        ResolvedBlurContext,
    },
    Interaction, Kernel,
};
fn word(s: &str) -> u32 {
    u32::from_le_bytes(core::array::from_fn(|i| {
        u8::from_str_radix(&s[2 * i..2 * i + 2], 16).unwrap()
    }))
}
fn double(s: &str) -> f64 {
    f64::from_le_bytes(core::array::from_fn(|i| {
        u8::from_str_radix(&s[2 * i..2 * i + 2], 16).unwrap()
    }))
}
#[test]
fn all_retained_affine_words_and_effects() {
    let mut count = 0;
    let mut halved = 0;
    for line in include_str!("../evidence/qualification/affine-blur/words.txt").lines() {
        let a: Vec<_> = line.split_whitespace().collect();
        let regular = a[0] == "regular";
        let n = |i: usize| a[i].parse::<f64>().unwrap();
        let size = [n(1), n(2)];
        let c = ResolvedBlurContext {
            readback_affine: [n(3), n(4), n(5), n(6)],
            pre_mipmap_scale: n(7),
            surface_flags: a[8].parse().unwrap(),
        };
        let radius = native_public_blur_radius(regular, size).unwrap();
        let r = native_resolved_blur(radius, c).unwrap();
        assert_eq!(r.transform_scale.to_bits(), double(a[9]).to_bits());
        assert_eq!((r.selected_surface_scale as f32).to_bits(), word(a[10]));
        assert_eq!(r.blur_word.to_bits(), word(a[11]));
        let g = if regular {
            Glass::REGULAR
        } else {
            Glass::CLEAR
        };
        let effect = Effect::new(
            "affine",
            [0., 0., size[0], size[1]],
            g,
            PublicShape::Rectangle,
        )
        .unwrap()
        .with_resolved_blur(c)
        .unwrap();
        let s = effect.resolve(Interaction::default()).unwrap();
        let pitch =
            (2f64.powf(liquid_plexiglass_26::blur_lod(r.blur_word, 1.).unwrap()) / 4.).max(0.125);
        assert!(matches!(s.material.kernel, Kernel::Diamond{pitch:p} if p==[pitch;2]));
        if regular && r.selected_surface_scale == 0.125 {
            halved += 1;
        }
        count += 1;
    }
    assert_eq!((count, halved), (80, 6));
}
#[test]
fn resolved_affine_rejects_invalid_inputs() {
    assert_eq!(
        native_readback_transform_scale([0., 1., -1., 0.]).unwrap(),
        1.
    );
    assert!(native_readback_transform_scale([0.; 4]).is_err());
    assert_eq!(
        native_readback_transform_scale([1e200, 0., 0., 1e-200]).unwrap(),
        1e200
    );
    assert_eq!(
        native_readback_transform_scale([1e-200, 0., 0., 0.]).unwrap(),
        1e-200
    );
    let c = ResolvedBlurContext {
        readback_affine: [1., 0., 1., 1.],
        pre_mipmap_scale: 1e-100,
        surface_flags: 130,
    };
    assert!(native_resolved_blur(3., c).is_err());
}
