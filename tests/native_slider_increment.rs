use liquid_plexiglass_26::native_controls::*;
#[test]
fn native_configured_slider_increment() {
    let mut n = 0;
    for line in include_str!(
        "../evidence/qualification/native-controls/slider-increment/slider-increment.txt"
    )
    .lines()
    {
        let a: Vec<f64> = line
            .split_whitespace()
            .map(|v| v.parse().unwrap())
            .collect();
        let mut s = State::new(Kind::Slider);
        s.rtl = a[1] != 0.;
        s.steps = (a[2] as usize).saturating_sub(1);
        s.value = a[4];
        s.from = a[4];
        s.target = a[4];
        s.increment = [
            0.,
            0.01,
            0.02,
            0.3,
            1.5,
            -0.1,
            1.,
            1.0000000000000002,
            0.9999999999999999,
        ][a[0] as usize];
        let k = [Key::Left, Key::Right, Key::Up, Key::Down][a[3] as usize];
        let s = s.advance(Event::Key(k), 0., Input::default()).unwrap();
        assert_eq!(s.value.to_bits(), a[6].to_bits(), "{line}");
        assert_eq!(s.pose(0.).unwrap().value, s.value);
        assert_eq!(s.activate, a[7] != 0.);
        assert_eq!(s.changed, a[4] != a[6]);
        n += 1;
    }
    assert_eq!(n, 3600);
}
