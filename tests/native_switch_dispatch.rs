use liquid_plexiglass_26::native_controls::*;
#[test]
fn native_switch_dispatch() {
    let mut count = 0;
    for line in
        include_str!("../evidence/qualification/native-controls/switch-dispatch/switch-event.txt")
            .lines()
    {
        let a: Vec<f64> = line
            .split_whitespace()
            .map(|v| v.parse().unwrap())
            .collect();
        let (continuous, rtl, initial, start, x, y, w, h) =
            (a[0] != 0., a[1] != 0., a[2], a[3], a[5], a[6], a[7], a[8]);
        assert_eq!(a[9], 1.);
        let logical = |p: f64| if rtl { 1. - (p - x) / w } else { (p - x) / w };
        for kind in [Kind::Toggle, Kind::GlassToggle] {
            let mut s = State::new(kind);
            s.rtl = rtl;
            s.continuous = continuous;
            s.reduce_motion = true;
            s.value = initial;
            s.from = initial;
            s.target = initial;
            s = s
                .advance(
                    Event::Down,
                    0.,
                    Input {
                        position: Some(logical(x + start)),
                        ..Input::default()
                    },
                )
                .unwrap();
            let mut actions = 0;
            for (i, e) in a[10..].chunks_exact(6).enumerate() {
                let inside = e[0] >= x && e[0] < x + w && e[1] >= y && e[1] < y + h;
                s = s
                    .advance(
                        if i == 2 { Event::Up } else { Event::Move },
                        0.01 * (i + 1) as f64,
                        Input {
                            inside,
                            position: Some(logical(e[0])),
                            ..Input::default()
                        },
                    )
                    .unwrap();
                actions += usize::from(s.activate);
                assert_eq!(s.value, e[2], "{line} {i}");
                assert_eq!(s.pose(s.time).unwrap().value, e[3], "{line} {i}");
                assert_eq!(s.pressed, e[4] != 0.);
                assert_eq!(actions, e[5] as usize);
                count += 1;
            }
        }
    }
    assert_eq!(count, 576);
}

#[test]
fn switch_half_open_native_track() {
    let mut n = 0;
    for line in
        include_str!("../evidence/qualification/native-controls/switch-dispatch/switch-edges.txt")
            .lines()
    {
        let a: Vec<f64> = line
            .split_whitespace()
            .map(|v| v.parse().unwrap())
            .collect();
        for kind in [Kind::Toggle, Kind::GlassToggle] {
            let mut s = State::new(kind);
            s.rtl = a[0] != 0.;
            s.value = a[1];
            s.from = a[1];
            s.target = a[1];
            let l = layout(&s, 0., LayoutOptions::new([a[2], a[3], a[4], a[5]])).unwrap();
            assert_eq!(
                hit_test(&l, [a[6], a[7]]).unwrap().inside,
                a[8] != 0.,
                "{line}"
            );
            n += 1;
        }
    }
    assert_eq!(n, 128);
}
