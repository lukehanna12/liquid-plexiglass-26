use liquid_plexiglass_26::native_controls::*;
#[test]
fn native_switch_decisions_and_phase_amplitudes() {
    let mut count = 0;
    for line in
        include_str!("../evidence/qualification/native-controls/motion-native/switch-tracking.txt")
            .lines()
            .skip(2)
    {
        let v: Vec<f64> = line
            .split_whitespace()
            .skip(1)
            .map(|x| x.parse().unwrap())
            .collect();
        let (rtl, initial, start, left, width) = (v[0] != 0., v[1], v[2], v[3], v[4]);
        let logical = |x: f64| {
            if rtl {
                (left + width - x) / width
            } else {
                (x - left) / width
            }
        };
        for (i, &want) in v[5..].iter().enumerate() {
            let mut s = State::new(Kind::Toggle);
            s.rtl = rtl;
            s.value = initial;
            s.from = initial;
            s.target = initial;
            s.reduce_motion = true;
            let d = s
                .advance(
                    Event::Down,
                    0.,
                    Input {
                        position: Some(logical(start)),
                        ..Input::default()
                    },
                )
                .unwrap();
            let m = d
                .advance(
                    Event::Move,
                    0.1,
                    Input {
                        position: Some(logical(-6. + 3. * i as f64)),
                        ..Input::default()
                    },
                )
                .unwrap();
            assert_eq!(m.pose(0.1).unwrap().value, want, "{line} {i}");
            assert_eq!(m.value, initial);
            count += 1;
        }
    }
    assert_eq!(count, 828);
    let s = State::new(Kind::Toggle)
        .advance(
            Event::Down,
            0.,
            Input {
                position: Some(0.1),
                ..Input::default()
            },
        )
        .unwrap();
    for line in
        include_str!("../evidence/qualification/native-controls/motion-native/knots.tsv").lines()
    {
        let a: Vec<_> = line.split_whitespace().collect();
        let t: f64 = a[1].parse().unwrap();
        let v: f64 = a[2].parse().unwrap();
        if a[0] == "position" {
            assert!((timing(Motion::ToggleSet, t).unwrap() - v).abs() < 1e-12);
        } else {
            let p = s.pose(t).unwrap();
            assert!((p.thumb_progress[0] - v).abs() < 1e-12);
            assert!((p.thumb_material - v).abs() < 1e-12);
        }
    }
}
