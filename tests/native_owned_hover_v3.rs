use liquid_plexiglass_26::{
    native_appearance::Vibrant,
    native_interaction::{
        active_button_finite_matrix, OwnedHoverCallback, OwnedHoverState, OwnedPressEvent,
        OwnedPressState,
    },
    public::Scheme,
};
use std::collections::HashMap;
fn half(w: u16) -> f64 {
    let e = (w >> 10) & 31;
    let m = w & 1023;
    let x = if e == 0 {
        f64::from(m) * 2f64.powi(-24)
    } else {
        f64::from(m + 1024) * 2f64.powi(i32::from(e) - 25)
    };
    if w & 0x8000 != 0 {
        -x
    } else {
        x
    }
}
fn event(s: &str) -> OwnedPressEvent {
    use OwnedPressEvent::*;
    match s {
        "down" => Down,
        "up" => Up,
        "move" => Move,
        "disable" => Disable,
        "enable" => Enable,
        "directEscape" => DirectEscape,
        "keyLost" => KeyLost,
        "keyRestored" => KeyRestored,
        _ => panic!("unknown {s}"),
    }
}
#[test]
fn owned_hover_and_interruptions() {
    let mut suite = "";
    let mut state = OwnedHoverState::default();
    let mut count = 0;
    for l in include_str!("../evidence/qualification/native-owned-hover-v3/hover.tsv").lines() {
        let a: Vec<_> = l.split('\t').collect();
        if a[0] != suite {
            suite = a[0];
            state = OwnedHoverState::default();
        }
        let n = |i: usize| a[i].parse::<f64>().unwrap();
        let got = state
            .advance([n(2), n(3), n(4), n(5)], [n(6), n(7)])
            .unwrap();
        let want = if a[9] == "-" {
            None
        } else {
            Some([n(9), n(10)])
        };
        assert_eq!(state.point, want);
        let labels = got
            .iter()
            .map(|c| match c {
                OwnedHoverCallback::Active(p) => {
                    assert_eq!(Some(*p), want);
                    "active"
                }
                OwnedHoverCallback::Enter => "enter",
                OwnedHoverCallback::Exit => "exit",
                OwnedHoverCallback::Ended => "ended",
            })
            .collect::<Vec<_>>()
            .join(",");
        assert_eq!(
            labels,
            if a[8] == "-" { "" } else { a[8] },
            "{} {}",
            a[0],
            a[1]
        );
        count += got.len();
    }
    assert_eq!(count, 222);
    assert!(state.advance([0., 0., 0., 1.], [0., 0.]).is_err());
    suite = "";
    let mut state = OwnedPressState::default();
    let mut actions = 0;
    for l in include_str!("../evidence/qualification/native-owned-hover-v3/cancel.tsv").lines() {
        let a: Vec<_> = l.split('\t').collect();
        if a[0] != suite {
            suite = a[0];
            state = OwnedPressState::default();
        }
        if a[2] == "noop" {
            state.button.activate = false;
        } else {
            state = state.advance(event(a[2]), a[3] == "1");
        }
        assert_eq!(
            [state.enabled, state.button.pressed, state.button.activate],
            [a[4] == "1", a[5] == "1", a[6] == "1"],
            "{} {}",
            a[0],
            a[1]
        );
        actions += usize::from(state.button.activate);
    }
    assert_eq!(actions, 12);
}
#[test]
fn event_to_actual_native_optics() {
    let mut states = HashMap::new();
    let mut suite = "";
    let mut state = OwnedPressState::default();
    let mut clicks = 0;
    for l in include_str!("../evidence/qualification/native-owned-hover-v3/optical.tsv").lines() {
        let a: Vec<_> = l.split('\t').collect();
        if a[0] != suite {
            suite = a[0];
            state = OwnedPressState::default();
            clicks = 0;
        }
        state = state.advance(event(a[3]), a[4] == "1");
        clicks += usize::from(state.button.activate);
        assert_eq!(state.button.pressed, a[5] == "1");
        assert_eq!(clicks, a[6].parse::<usize>().unwrap());
        states.insert((a[0], a[1]), state.button.pressed);
    }
    let mut count = 0;
    for l in
        include_str!("../evidence/qualification/native-owned-hover-v3/shader-runtime.tsv").lines()
    {
        let a: Vec<_> = l.split('\t').collect();
        let v = |i: usize| half(a[i].parse::<u16>().unwrap());
        let scheme = if a[2] == "dark" {
            Scheme::Dark
        } else {
            Scheme::Light
        };
        let mut matrix = active_button_finite_matrix(scheme, states[&(a[0], a[1])], a[3] != "text")
            .unwrap()
            .unwrap();
        if a[3] == "counter" {
            matrix[3][3] = 0.;
        }
        let out = Vibrant {
            source_alpha: v(4),
            clamp_limit: v(5),
            preserve_hue: v(6) != 0.,
            sampled: std::array::from_fn(|i| v(7 + i)),
            destination: std::array::from_fn(|i| v(11 + i)),
            matrix,
        }
        .evaluate_finite()
        .unwrap();
        assert_eq!(
            out.map(f64::to_bits),
            std::array::from_fn(|i| v(15 + i).to_bits()),
            "{} {} {}",
            a[0],
            a[1],
            a[3]
        );
        count += 4;
    }
    assert_eq!(count, 53248);
}
