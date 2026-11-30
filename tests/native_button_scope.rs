use liquid_plexiglass_26::{
    native_interaction::{appearance, ButtonEvent, ButtonState},
    public::Scheme,
};

#[test]
fn all_button_matrix_lanes_and_event_endpoints_preserve_evidence_scope() {
    for (scheme, sign, idle, pressed) in [
        (Scheme::Dark, 1., 0.28, 0.95),
        (Scheme::Light, -1., 0.3, 1.),
    ] {
        let matrix = |alpha: f32| -> [f32; 20] {
            [
                1., 0., 0., 0., sign, 0., 1., 0., 0., sign, 0., 0., 1., 0., sign, 0., 0., 0.,
                alpha, 0.,
            ]
        };
        let mut state = ButtonState::default();
        for (event, inside, expected, activates) in [
            (ButtonEvent::Move, true, false, false),
            (ButtonEvent::Down, true, true, false),
            (ButtonEvent::Move, false, false, false),
            (ButtonEvent::Move, true, true, false),
            (ButtonEvent::Up, false, false, false),
            (ButtonEvent::Down, true, true, false),
            (ButtonEvent::Up, true, false, true),
            (ButtonEvent::Down, true, true, false),
            (ButtonEvent::Cancel, true, false, false),
        ] {
            state = state.advance(event, inside);
            assert_eq!(state.pressed, expected);
            assert_eq!(state.activate, activates);
            let a = appearance(scheme, state.pressed);
            assert_eq!(
                a.text_matrix.map(f32::to_bits),
                matrix(if expected { pressed } else { idle }).map(f32::to_bits)
            );
            assert_eq!(
                a.overlay_matrix.map(|m| m.map(f32::to_bits)),
                expected.then(|| matrix(0.08).map(f32::to_bits))
            );
            assert_eq!(a.backdrop_scalars_unchanged, None);
        }
    }
}
