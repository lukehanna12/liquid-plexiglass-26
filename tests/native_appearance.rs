use liquid_plexiglass_26::{
    native_appearance::{
        button_vibrant_layer, key_fill_highlight, tint_vibrant_layer, vibrant_color_matrix,
        Highlight, Vibrant,
    },
    public::{Effect, Glass, PublicShape, Scheme, Style},
    Face, Interaction,
};

#[test]
fn measured_appearance_layers_and_realized_material_are_renderable() {
    let q = Vibrant {
        source_alpha: 0.5,
        sampled: [0.2, 0.3, 0.4, 0.5],
        destination: [0.1, 0.2, 0.3, 0.4],
        matrix: [
            [1., 0., 0., 0., 0.],
            [0., 1., 0., 0., 0.],
            [0., 0., 1., 0., 0.],
            [0., 0., 0., 1., 0.],
        ],
        clamp_limit: 0.,
        preserve_hue: false,
    };
    let a = vibrant_color_matrix(q).unwrap();
    for (x, y) in a.into_iter().zip([0.175, 0.3, 0.425, 0.55]) {
        assert!((x - y).abs() < 1e-12);
    }
    assert!(button_vibrant_layer(Scheme::Dark, false, true, q)
        .unwrap()
        .is_none());
    assert!(button_vibrant_layer(Scheme::Dark, true, true, q)
        .unwrap()
        .is_some());
    assert!(tint_vibrant_layer(Style::Clear, Scheme::Light, Some(0.6), true, q)
        .unwrap()
        .is_some());
    let h = Highlight {
        field: [-1., 1., 0., 0.],
        key: [2., 0., 0., 1.],
        fill: [0., 4., 0., 0.],
        shaping: [0., 1., 1., 0.],
        key_color: [0.6, 0.4, 0.2, 0.8],
        fill_color: [0.1, 0.2, 0.3, 0.5],
        fwidth: 0.1,
    };
    assert_eq!(
        key_fill_highlight(h).unwrap().rgba,
        [0.3, 0.2, 0.1, 0.4]
    );
    let g = Glass::REGULAR.appearance(Scheme::Light);
    let effect = |h| {
        Effect::new("capsule", [0., 0., 320., h], g, PublicShape::Capsule)
            .unwrap()
            .with_resolved_native_luma(0.375)
    };
    let a = effect(64.).unwrap();
    let b = effect(64.5).unwrap();
    assert_ne!(a.native_face_binding(), b.native_face_binding());
    assert!(matches!(
        a.resolve(Interaction::default()).unwrap().material.face,
        Face::AirBackground { .. }
    ));
    assert!(effect(64.25).is_err());
}
