use liquid_plexiglass_26::optics::bindings::{native_backdrop_luma, BackdropLumaInput};
#[test]
fn independent_arm_callback_words() {
    let mut count = 0;
    for line in include_str!("../evidence/qualification/backdrop-feedback/arithmetic.tsv").lines() {
        let v: Vec<_> = line.split_whitespace().collect();
        let f = |i: usize| f32::from_bits(u32::from_str_radix(v[i], 16).unwrap());
        let tiles: Vec<[f32; 2]> = if v[0] == "t" {
            (0..v[2].parse::<usize>().unwrap())
                .map(|i| [f(3 + 2 * i), f(4 + 2 * i)])
                .collect()
        } else {
            vec![]
        };
        let input = match v[0] {
            "b" => BackdropLumaInput::Bgra8(std::array::from_fn(|i| v[i + 1].parse().unwrap())),
            "r" => BackdropLumaInput::RgbaSums {
                rgba: [f(1), f(2), f(3), f(4)],
                scale: f(5),
            },
            "t" => BackdropLumaInput::LumaAlphaTiles {
                tiles: &tiles,
                scale: f(1),
            },
            _ => panic!("unknown fixture"),
        };
        assert_eq!(
            native_backdrop_luma(input).unwrap().to_bits(),
            u32::from_str_radix(v.last().unwrap(), 16).unwrap(),
            "{line}"
        );
        count += 1;
    }
    assert_eq!(count, 8448);
}

#[test]
fn joined_native_face_trajectories() {
    use liquid_plexiglass_26::{
        optics::bindings::native_regular_backdrop_feedback, public::Scheme,
    };
    let mut count = 0;
    let mut max = 0_f32;
    for line in
        include_str!("../evidence/qualification/backdrop-feedback/face-trajectories.tsv").lines()
    {
        let v: Vec<_> = line.split_whitespace().collect();
        let s = if v[0] == "light" {
            Scheme::Light
        } else {
            Scheme::Dark
        };
        let f = |i: usize| v[i].parse::<f32>().unwrap();
        let a = native_regular_backdrop_feedback(f(1), f(2), s, v[3].parse().unwrap()).unwrap();
        for (actual, expected) in [
            (a.face.black, f(4)),
            (a.face.white, f(5)),
            (a.face.premultiplied_fill[3], f(6)),
        ] {
            max = max.max((actual - expected).abs());
        }
        count += 1;
    }
    assert_eq!(count, 90);
    assert!(max <= 9e-8, "{max}");
}

#[test]
fn joined_native_scalar_drift_words() {
    use liquid_plexiglass_26::{
        optics::bindings::native_regular_backdrop_feedback, public::Scheme,
    };
    let mut count = 0;
    for line in
        include_str!("../evidence/qualification/native-vector-dispatch/scalar-recurrence.tsv")
            .lines()
    {
        let v: Vec<_> = line.split_whitespace().collect();
        let actual = native_regular_backdrop_feedback(
            1.,
            v[0].parse().unwrap(),
            Scheme::Light,
            v[1].parse().unwrap(),
        )
        .unwrap();
        assert_eq!(
            actual.luminance.to_bits(),
            u32::from_str_radix(v[2], 16).unwrap(),
            "{line}"
        );
        count += 1;
    }
    assert_eq!(count, 8);
}

#[test]
fn joined_native_scalar_completion_trajectories() {
    use liquid_plexiglass_26::{
        optics::bindings::native_regular_backdrop_feedback, public::Scheme,
    };
    let mut count = 0;
    for line in
        include_str!("../evidence/qualification/native-spring-state/scalar-completion.tsv").lines()
    {
        let v: Vec<_> = line.split_whitespace().collect();
        let a = native_regular_backdrop_feedback(
            1.,
            v[0].parse().unwrap(),
            Scheme::Light,
            v[1].parse().unwrap(),
        )
        .unwrap();
        assert_eq!(
            a.luminance.to_bits(),
            u32::from_str_radix(v[2], 16).unwrap(),
            "{line}"
        );
        assert_eq!(a.settled, v[3] == "1", "{line}");
        count += 1;
    }
    assert_eq!(count, 26);
}
