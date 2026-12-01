use liquid_plexiglass_26::native_controls::*;
#[test]
fn native_slider_key_values_and_actions() {
    let mut n = 0;
    for line in
        include_str!("../evidence/qualification/native-controls/slider-keys/slider-keys.txt")
            .lines()
    {
        let a: Vec<f64> = line
            .split_whitespace()
            .map(|v| v.parse().unwrap())
            .collect();
        let mut s = State::new(Kind::Slider);
        s.rtl = a[0] != 0.;
        s.steps = (a[1] as usize).saturating_sub(1);
        s.value = a[3];
        s.from = a[3];
        s.target = a[3];
        let k = [Key::Left, Key::Right, Key::Up, Key::Down][a[2] as usize];
        let s = s.advance(Event::Key(k), 0., Input::default()).unwrap();
        assert_eq!(s.value.to_bits(), a[5].to_bits(), "{line}");
        assert_eq!(s.pose(0.).unwrap().value, s.value);
        assert_eq!(s.activate, a[6] != 0.);
        assert_eq!(s.changed, a[3] != a[5]);
        n += 1;
    }
    assert_eq!(n, 400);
}
