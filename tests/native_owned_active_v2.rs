use liquid_plexiglass_26::components::controls::{
    owned_affine_hit_test, resolved_appearance, OwnedAffineHitView, OwnedDirectEventKind,
    OwnedDirectEventState, ResolvedButtonAppearance,
};

fn transform(x: f64, y: f64, t: f64) -> [f64; 6] {
    let (s, c) = t.to_radians().sin_cos();
    [c, s, -s, c, x, y]
}
fn node(
    id: &str,
    rect: [f64; 4],
    frame: f64,
    local: f64,
    children: Vec<OwnedAffineHitView>,
) -> OwnedAffineHitView {
    let [x, y, w, h] = rect;
    OwnedAffineHitView {
        id: id.into(),
        hit_rect: [0., 0., w, h],
        frame_to_window: transform(x, y, frame),
        local_to_window: transform(x, y, local),
        flipped: false,
        hidden: false,
        content_wrapper: false,
        children,
    }
}
fn scene(suite: &str, mode: &str) -> OwnedAffineHitView {
    let held = suite.contains("-held-");
    let o = if held { 5.25 } else { 0. };
    let children = match mode {
        "direct" => vec![
            node("a", [24. + o, 30., 110., 80.], 0., 0., vec![]),
            node("b", [85. + o, 65., 110., 90.], 0., 0., vec![]),
        ],
        "rotated" => vec![
            node(
                "a",
                [30. + o, 35., 100., 70.],
                if held { -35. } else { 30. },
                if held { -35. } else { 30. },
                vec![],
            ),
            node(
                "b",
                [80. + o, 65., 100., 60.],
                0.,
                if held { 25. } else { -20. },
                vec![],
            ),
        ],
        _ => {
            let rect = [80. + o, 65., 100., 60.];
            let mut glass = node(
                "glass",
                rect,
                0.,
                0.,
                vec![node("glass-content", rect, 0., 0., vec![])],
            );
            glass.content_wrapper = true;
            vec![node("a", [30. + o, 35., 100., 70.], 0., 0., vec![]), glass]
        }
    };
    node("root", [0., 0., 300., 200.], 0., 0., children)
}
#[test]
fn native_active_and_inactive_affine_hit_replay() {
    let mut n = 0;
    let mut max = 0.0_f64;
    for l in include_str!("../evidence/qualification/native-owned-active-v2/hits.tsv").lines() {
        let a: Vec<_> = l.split('\t').collect();
        let root = scene(a[0], a[1]);
        let point = [a[2].parse().unwrap(), a[3].parse().unwrap()];
        let h = owned_affine_hit_test(&root, point).unwrap().unwrap();
        assert_eq!(h.id, a[4], "{l}");
        for i in 0..2 {
            max = max.max((h.local[i] - a[5 + i].parse::<f64>().unwrap()).abs());
        }
        n += 1;
    }
    assert_eq!(n, 3960);
    assert!(max <= 2e-12, "{max}");
    let mut root = scene("held", "rotated");
    assert!(owned_affine_hit_test(&root, [-1., 0.]).unwrap().is_none());
    root.frame_to_window = [0.; 6];
    assert!(owned_affine_hit_test(&root, [1., 1.]).is_err());
}
#[test]
fn native_direct_event_replay() {
    use OwnedDirectEventKind::*;
    let mut state = OwnedDirectEventState::default();
    let mut suite = "";
    let (mut n, mut callbacks) = (0, 0);
    for l in include_str!("../evidence/qualification/native-owned-active-v2/events.tsv").lines() {
        let a: Vec<_> = l.split('\t').collect();
        if suite != a[0] {
            suite = a[0];
            state = OwnedDirectEventState::default();
        }
        let root = scene(suite, "direct");
        let geo = owned_affine_hit_test(&root, [a[4].parse().unwrap(), a[5].parse().unwrap()])
            .unwrap()
            .unwrap();
        assert_eq!(geo.id, a[6]);
        let kind = match a[2] {
            "move" => Move,
            "down" => Down,
            "drag" => Drag,
            "up" => Up,
            "rightDown" => RightDown,
            "rightDrag" => RightDrag,
            "rightUp" => RightUp,
            _ => panic!("{l}"),
        };
        let actual = state
            .advance(
                kind,
                a[3].parse().unwrap(),
                Some(geo.id),
                (a[7] != "-").then_some(a[7]),
            )
            .unwrap();
        assert_eq!(actual.as_deref(), (a[8] != "-").then_some(a[8]), "{l}");
        n += 1;
        callbacks += usize::from(actual.is_some());
    }
    assert_eq!((n, callbacks), (98, 97));
    let mut s = OwnedDirectEventState::default();
    assert!(s.advance(Drag, 1, Some("a"), Some("a")).is_err());
    assert!(s.advance(Down, 2, Some("a"), Some("a")).is_err());
    assert_eq!(s, OwnedDirectEventState::default());
}
#[test]
fn active_resolved_button_matrix_words() {
    let (mut n, mut pressed) = (0, 0);
    for l in include_str!("../evidence/qualification/native-owned-active-v2/appearance.tsv").lines()
    {
        let a: Vec<_> = l.split('\t').collect();
        let p = a[4] == "1";
        let bias = a[5].parse::<f32>().unwrap();
        let alpha = a[6].parse::<f32>().unwrap();
        let r = resolved_appearance(p, ResolvedButtonAppearance::active(bias).unwrap()).unwrap();
        assert_eq!(r.text_matrix[18].to_bits(), alpha.to_bits(), "{l}");
        assert_eq!(r.text_matrix[4].to_bits(), bias.to_bits(), "{l}");
        assert_eq!(r.overlay_matrix.map(|m| m[18]), p.then_some(0.08));
        n += 1;
        pressed += usize::from(p);
    }
    assert_eq!((n, pressed), (368, 90));
    assert!(ResolvedButtonAppearance::active(f32::NAN).is_err());
    assert!(ResolvedButtonAppearance::active(1.01).is_err());
}

#[test]
fn active_owned_frame_sequence() {
    use liquid_plexiglass_26::{
        air_optics::MipSource,
        native_appearance::{matrix_rows, vibrant_color_matrix, Vibrant},
        native_controls::*,
        native_filter::Matrix,
        public::Scheme,
        Viewport,
    };
    let mut suite0 = "";
    let mut s = State::new(Kind::Button);
    let mut count = 0;
    for line in include_str!("../evidence/qualification/native-owned-active-v2/frames.tsv").lines()
    {
        let r: Vec<_> = line.split('\t').collect();
        let f = |i: usize| r[i].parse::<f64>().unwrap();
        let suite = r[0];
        let i = r[3].parse::<usize>().unwrap();
        if suite != suite0 {
            suite0 = suite;
            s = State::new(Kind::Button);
            s.scheme = if r[1] == "dark" {
                Scheme::Dark
            } else {
                Scheme::Light
            };
            s.style = if r[2] == "clear" {
                Style::Clear
            } else {
                Style::Regular
            };
        }
        let event = match r[4] {
            "tick" => Event::Tick,
            "down" => Event::Down,
            "move" => Event::Move,
            "up" => Event::Up,
            _ => panic!("{line}"),
        };
        s = s
            .advance(
                event,
                f(3),
                Input {
                    inside: r[5] == "1",
                    ..Input::default()
                },
            )
            .unwrap();
        assert_eq!(s.pressed, r[6] == "1");
        assert_eq!(s.activate, r[7] == "1");
        let selected = matches!(
            suite,
            "interactive-active-discovery-1"
                | "interactive-active-held-2"
                | "interactive-active-vary-1"
                | "interactive-active-vary-control-2"
        );
        if !selected || (i != 0 && i % 3 != 0) {
            continue;
        }
        let small = s.style == Style::Clear;
        let rect = if small {
            [0., 0., 68.5, 20.]
        } else {
            [0., 0., 94., 24.]
        };
        let l = layout(&s, f(3), LayoutOptions::new(rect)).unwrap();
        let sr = [-16., -16., 320., 160.];
        // Only the observed dark face is in the retained native constructor's
        // domain. Other styles deliberately retain the prior captured template.
        let b = if s.scheme == Scheme::Dark {
            button_resolved_face_optics(
                s.style,
                s.scheme,
                s.pressed,
                [rect[2], rect[3]],
                sr,
                1.,
                Matrix {
                    white: 0.45,
                    black: 0.1,
                    saturation: 1.,
                    premultiplied_fill: [0., 0., 0., 0.25],
                },
            )
            .unwrap()
        } else {
            button_size_optics(s.style, s.scheme, s.pressed, [rect[2], rect[3]], sr, 1.)
                .unwrap()
                .0
        };
        let gray = f(8);
        let src = MipSource::new(vec![(1, 1, vec![[gray, gray, gray, 1.]])]).unwrap();
        let view = Viewport {
            width: 4,
            height: 3,
            origin: if i % 2 == 0 {
                [2.125, 5.125]
            } else {
                [30.125, 8.125]
            },
            density: if small { 1. } else { 2. },
            magnification: 1.,
            samples: 1,
        };
        let operands = ResolvedButtonAppearance::active(f(9) as f32).unwrap();
        let frame =
            render_frame_with_button_appearance(&l, &src, sr, &view, Some(&b), operands).unwrap();
        let appearance = resolved_appearance(s.pressed, operands).unwrap();
        // Explicit host glyph coverage and source/destination, not native pixels.
        let text = vibrant_color_matrix(Vibrant {
            source_alpha: if i % 2 == 0 { 0.4 } else { 0.8 },
            sampled: [gray, gray, gray, 1.],
            destination: frame[0],
            matrix: matrix_rows(appearance.text_matrix),
            clamp_limit: 1.,
            preserve_hue: false,
        })
        .unwrap();
        let result = frame
            .iter()
            .flatten()
            .chain(text.iter())
            .map(|v| format!("{v:.17}"))
            .collect::<Vec<_>>()
            .join(",");
        println!("ACTIVE_FRAME {suite}:{i} {result}");
        count += 1;
    }
    assert_eq!(count, 64);
}
