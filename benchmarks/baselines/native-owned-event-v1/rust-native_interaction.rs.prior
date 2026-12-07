//! Measured stable button appearance; host hit testing and cancellation are explicit.
use crate::public::Scheme;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ButtonAppearance {
    pub text_matrix: [f32; 20],
    pub overlay_matrix: Option<[f32; 20]>,
    /// Native measurements include both invariant and changing backdrop scalars.
    pub backdrop_scalars_unchanged: Option<bool>,
}

fn matrix(scheme: Scheme, a: f32) -> [f32; 20] {
    let s = if scheme == Scheme::Dark { 1. } else { -1. };
    [
        1., 0., 0., 0., s, 0., 1., 0., 0., s, 0., 0., 1., 0., s, 0., 0., 0., a, 0.,
    ]
}

pub fn appearance(scheme: Scheme, pressed: bool) -> ButtonAppearance {
    let a = match (scheme, pressed) {
        (Scheme::Dark, false) => 0.28,
        (Scheme::Light, false) => 0.3,
        (Scheme::Dark, true) => 0.95,
        (Scheme::Light, true) => 1.,
    };
    ButtonAppearance {
        text_matrix: matrix(scheme, a),
        overlay_matrix: pressed.then(|| matrix(scheme, 0.08)),
        backdrop_scalars_unchanged: None,
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct ButtonState {
    tracking: bool,
    pub pressed: bool,
    pub activate: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ButtonEvent {
    Down,
    Move,
    Up,
    Cancel,
}

impl ButtonState {
    pub fn advance(self, event: ButtonEvent, inside: bool) -> Self {
        match event {
            ButtonEvent::Down => Self {
                tracking: inside,
                pressed: inside,
                activate: false,
            },
            ButtonEvent::Move => Self {
                tracking: self.tracking,
                pressed: self.tracking && inside,
                activate: false,
            },
            ButtonEvent::Up | ButtonEvent::Cancel => Self {
                tracking: false,
                pressed: false,
                activate: event == ButtonEvent::Up && self.tracking && inside,
            },
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn button_state_and_matrix_words() {
        let s = ButtonState::default().advance(ButtonEvent::Down, true);
        assert!(s.pressed);
        let s = s.advance(ButtonEvent::Move, false);
        assert!(!s.pressed);
        let s = s.advance(ButtonEvent::Move, true);
        assert!(s.pressed);
        assert!(!s.advance(ButtonEvent::Up, false).activate);
        assert!(s.advance(ButtonEvent::Up, true).activate);
        let a = appearance(Scheme::Dark, true);
        assert_eq!(a.text_matrix[18].to_bits(), 0x3f733333);
        assert_eq!(a.overlay_matrix.unwrap()[18].to_bits(), 0x3da3d70a);
        assert_eq!(
            appearance(Scheme::Light, false).text_matrix[18].to_bits(),
            0x3e99999a
        );
    }
}
