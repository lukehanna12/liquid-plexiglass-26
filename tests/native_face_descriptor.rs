use liquid_plexiglass_26::{
    public::{
        native_regular_capsule_notification_binding, transition_effect, Effect, EffectContainer,
        Glass, PublicShape, Scheme, Transition,
    },
    Face, Interaction, Scene, Viewport,
};

#[test]
fn resolved_native_face_rows_survive_public_descriptor_lifecycle() {
    let g = Glass::REGULAR.appearance(Scheme::Light);
    let words = native_regular_capsule_notification_binding(0.5, Scheme::Light).unwrap();
    let other = native_regular_capsule_notification_binding(0.25, Scheme::Light).unwrap();
    let rect = [0., 0., 320., 64.];
    let a = Effect::new("a", rect, g, PublicShape::Capsule)
        .unwrap()
        .with_native_face_binding(Some(words))
        .unwrap();
    let direct = g
        .surface_with_native_face_binding(rect, PublicShape::Capsule, None, words, false)
        .unwrap();
    let scene = Scene::new(1, 1, vec![[0.2, 0.3, 0.4, 1.]], [0., 0.], [1., 1.]).unwrap();
    let point = [160., 32.];
    assert_eq!(a.native_face_binding(), Some(words));
    assert_eq!(
        a.sample(&scene, point, Interaction::default()).unwrap(),
        direct.evaluate(&scene, point).unwrap()
    );
    let air = a.clone().with_air_background(true).unwrap();
    assert!(matches!(
        air.resolve(Interaction::default()).unwrap().material.face,
        Face::AirBackground { .. }
    ));
    let b = Effect::new("a", [2., 4., 320., 64.], g, PublicShape::Capsule)
        .unwrap()
        .with_native_face_binding(Some(words))
        .unwrap();
    let (mid, _) = transition_effect(&a, &b, 0.5, Transition::Matched).unwrap();
    assert_eq!(mid.native_face_binding(), Some(words));
    assert!(transition_effect(
        &a,
        &b.clone().with_native_face_binding(Some(other)).unwrap(),
        0.5,
        Transition::Matched
    )
    .is_err());
    let mut group = EffectContainer::new(100.).unwrap();
    group.add(a.clone()).unwrap();
    group
        .add(
            b.clone()
                .with_identity("b", "default")
                .unwrap()
                .with_native_face_binding(Some(other))
                .unwrap(),
        )
        .unwrap();
    assert_eq!(group.groups().len(), 2);
    let plain = a.clone().with_native_face_binding(None).unwrap();
    assert_eq!(plain.native_face_binding(), None);
    let mut invalid = words;
    invalid[0][0] = 0x7c00;
    assert!(a.clone().with_native_face_binding(Some(invalid)).is_err());
    assert!(Effect::new("x", rect, Glass::CLEAR, PublicShape::Capsule)
        .unwrap()
        .with_native_face_binding(Some(words))
        .is_err());
    let mut single = EffectContainer::new(0.).unwrap();
    single.add(a).unwrap();
    let viewport = Viewport {
        origin: [150., 25.],
        width: 2,
        height: 2,
        density: 1.,
        magnification: 1.,
        samples: 1,
    };
    assert_eq!(
        single
            .render(&scene, &viewport, Interaction::default())
            .unwrap(),
        single
            .render_rebased(
                &scene,
                &viewport,
                Interaction::default(),
                [150., 25.],
                [0., 0.],
            )
            .unwrap()
    );
}
