use liquid_plexiglass_26::{
    air_optics::MipSource,
    native_controls::*,
    native_filter::Matrix,
    native_interaction::{resolved_appearance, ResolvedButtonAppearance},
    public::Scheme,
    Viewport,
};
fn matrix_hex(a: [f32; 20]) -> String {
    a.into_iter()
        .flat_map(f32::to_le_bytes)
        .map(|v| format!("{v:02x}"))
        .collect()
}
#[test]
fn actual_event_matrix_and_face_replay() {
    let mut s = State::new(Kind::Button);
    let (mut suite, mut actions, mut pressed, mut rows) = ("", 0, 0, 0);
    for line in include_str!("../evidence/qualification/native-interactive-v1/replay.tsv").lines() {
        let r: Vec<_> = line.split('\t').collect();
        let f = |i: usize| r[i].parse::<f64>().unwrap();
        if suite != r[0] {
            suite = r[0];
            s = State::new(Kind::Button);
            actions = 0;
            s.style = if r[1] == "clear" {
                Style::Clear
            } else {
                Style::Regular
            };
            s.scheme = if r[2] == "dark" {
                Scheme::Dark
            } else {
                Scheme::Light
            };
            s.enabled = r[3] == "1";
        }
        let event = match r[6] {
            "tick" => Event::Tick,
            "down" => Event::Down,
            "move" => Event::Move,
            "up" => Event::Up,
            _ => panic!("event"),
        };
        s = s
            .advance(
                event,
                f(4) * 3. + f(5),
                Input {
                    inside: r[7] == "1",
                    ..Input::default()
                },
            )
            .unwrap();
        assert_eq!(s.pressed, r[8] == "1", "{suite} {}", r[4]);
        assert_eq!(s.activate, r[9] == "1");
        actions += usize::from(s.activate);
        assert_eq!(actions, r[10].parse().unwrap());
        let resolved = ResolvedButtonAppearance {
            bias: f(20) as f32,
            text_alpha: (!s.pressed).then(|| f(21) as f32),
        };
        let a = resolved_appearance(s.pressed, resolved).unwrap();
        assert_eq!(matrix_hex(a.text_matrix), r[22]);
        assert_eq!(
            a.overlay_matrix.map(matrix_hex).unwrap_or("-".into()),
            r[23]
        );
        let face = Matrix {
            white: f(12) as f32,
            black: f(13) as f32,
            saturation: f(14) as f32,
            premultiplied_fill: [
                (f(15) * f(18)) as f32,
                (f(16) * f(18)) as f32,
                (f(17) * f(18)) as f32,
                f(18) as f32,
            ],
        };
        let sr = [-16., -16., 320., 160.];
        let b = button_resolved_face_optics(s.style, s.scheme, s.pressed, [94., 24.], sr, 1., face)
            .unwrap();
        let words = liquid_plexiglass_26::public::native_face_words(
            face.white,
            face.black,
            face.saturation,
            face.premultiplied_fill,
        )
        .unwrap();
        let hex: String = words
            .into_iter()
            .flatten()
            .flat_map(u16::to_le_bytes)
            .map(|v| format!("{v:02x}"))
            .collect();
        assert_eq!(hex, r[19]);
        assert!(b.bytes.is_empty());
        if r[0].ends_with("-a")
            && (r[4] == "999"
                || (r[5] == "2"
                    && ["1003", "1004", "1005", "1006", "1007", "1010", "1011"].contains(&r[4])))
        {
            let l = layout(&s, f(4) * 3. + f(5), LayoutOptions::new([0., 0., 94., 24.])).unwrap();
            let gray = f(11);
            let src = MipSource::new(vec![(1, 1, vec![[gray, gray, gray, 1.]])]).unwrap();
            let view = Viewport {
                width: 4,
                height: 3,
                origin: [30.125, 8.125],
                density: 2.,
                magnification: 1.,
                samples: 2,
            };
            let frame =
                render_frame_with_button_appearance(&l, &src, sr, &view, Some(&b), resolved)
                    .unwrap();
            assert!(frame.iter().flatten().all(|x| x.is_finite()));
            println!(
                "INTERACTIVE_FRAME {}:{}:{} {}",
                suite,
                r[4],
                r[5],
                frame
                    .iter()
                    .flatten()
                    .map(|x| format!("{x:.17}"))
                    .collect::<Vec<_>>()
                    .join(",")
            );
        }
        pressed += usize::from(s.pressed);
        rows += 1;
    }
    assert_eq!((rows, pressed), (552, 90));
    assert!(resolved_appearance(
        false,
        ResolvedButtonAppearance {
            bias: 0.,
            text_alpha: None
        }
    )
    .is_err());
    assert!(resolved_appearance(
        true,
        ResolvedButtonAppearance {
            bias: 1.1,
            text_alpha: None
        }
    )
    .is_err());
}
