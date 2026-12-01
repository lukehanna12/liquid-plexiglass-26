use liquid_plexiglass_26::native_controls::*;
#[test]
fn focused_slider_keys() {
    let mut n = 0;
    for line in
        include_str!("../evidence/qualification/native-controls/slider-focused-keys/replay.tsv")
            .lines()
    {
        let a: Vec<_> = line.split_whitespace().collect();
        let mut s = State::new(Kind::Slider);
        s.value = 0.5;
        s.from = 0.5;
        s.target = 0.5;
        s.increment = if a[1] == "default" { 0. } else { 0.125 };
        s.steps = if a[1] == "ticks" { 4 } else { 0 };
        let k = match a[2] {
            "left" => Key::Left,
            "right" => Key::Right,
            "up" => Key::Up,
            "down" => Key::Down,
            "home" => Key::Home,
            "end" => Key::End,
            _ => panic!(),
        };
        let s = s.advance(Event::Key(k), 0., Input::default()).unwrap();
        let want: f64 = a[4].parse().unwrap();
        assert_eq!(s.value.to_bits(), want.to_bits());
        assert_eq!(s.pose(0.).unwrap().value, want);
        if matches!(k, Key::Home | Key::End) {
            assert!(!s.activate && !s.changed);
        }
        n += 1;
    }
    assert_eq!(n, 84);
}
