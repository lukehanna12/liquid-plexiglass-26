use liquid_plexiglass_26::{
    air_optics::MipSource,
    native_controls::{
        button_resolved_face_optics, layout, render_frame, Kind, LayoutOptions, State, Style,
    },
    native_interaction::resolved_backdrop_style_face,
    public::{native_face_words, Scheme},
    Viewport,
};

#[test]
fn mixed_style_face_and_derived_binding_words() {
    let mut words = 0;
    let mut suites = std::collections::HashSet::new();
    for line in
        include_str!("../evidence/qualification/native-interactive-style-v1/replay.tsv").lines()
    {
        let r: Vec<_> = line.split_whitespace().collect();
        let f = |i: usize| r[i].parse::<f64>().unwrap();
        let fill = [
            (f(8) * f(11)) as f32,
            (f(9) * f(11)) as f32,
            (f(10) * f(11)) as f32,
            f(11) as f32,
        ];
        let face = resolved_backdrop_style_face(f(3) as f32, f(4), f(5) as f32, fill).unwrap();
        assert_eq!(face.white.to_bits(), (f(6) as f32).to_bits(), "{line}");
        assert_eq!(face.black, f(5) as f32);
        assert_eq!(face.saturation, f(7) as f32);
        assert_eq!(face.premultiplied_fill, fill);
        let binding = button_resolved_face_optics(
            Style::Regular,
            Scheme::Light,
            false,
            [94., 24.],
            [-16., -16., 320., 160.],
            1.,
            face,
        )
        .unwrap();
        assert!(binding.bytes.is_empty());
        let half = native_face_words(
            face.white,
            face.black,
            face.saturation,
            face.premultiplied_fill,
        )
        .unwrap();
        let hex: String = half
            .into_iter()
            .flatten()
            .flat_map(u16::to_le_bytes)
            .map(|v| format!("{v:02x}"))
            .collect();
        assert_eq!(hex, r[12], "{line}");
        // Projected optical frames, not native captured pixels. Keep the
        // same explicit source and template on each independent CPU path.
        let gray = f(3);
        let src = MipSource::new(vec![(1, 1, vec![[gray, gray, gray, 1.]])]).unwrap();
        let mut state = State::new(Kind::Button);
        state.scheme = Scheme::Light;
        state.style = Style::Regular;
        let l = layout(&state, 0., LayoutOptions::new([0., 0., 94., 24.])).unwrap();
        for density in [1., 2.] {
            let view = Viewport {
                width: 4,
                height: 3,
                origin: [30.125, 8.125],
                density,
                magnification: 1.,
                samples: 2,
            };
            let frame =
                render_frame(&l, &src, [-16., -16., 320., 160.], &view, Some(&binding)).unwrap();
            assert!(frame.iter().flatten().all(|v| v.is_finite()));
            println!(
                "STYLE_FRAME {}:{}:{}:{density} {}",
                r[0],
                r[1],
                r[2],
                frame
                    .iter()
                    .flatten()
                    .map(|v| format!("{v:.17}"))
                    .collect::<Vec<_>>()
                    .join(",")
            );
        }
        words += 12;
        suites.insert(r[0]);
    }
    assert_eq!(words, 576);
    assert_eq!(suites.len(), 4);
}
#[test]
fn mixed_style_face_guards() {
    assert!(resolved_backdrop_style_face(0.5_f32, f64::NAN, 0.2, [0., 0., 0., 0.5]).is_err());
    assert!(resolved_backdrop_style_face(0.5, 1.001, 0.2, [0., 0., 0., 0.5]).is_err());
    assert!(resolved_backdrop_style_face(0.5, 0.5, 0.2, [0.6, 0., 0., 0.5]).is_err());
}
