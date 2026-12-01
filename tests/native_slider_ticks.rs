use liquid_plexiglass_26::native_controls::*;
#[test]
fn native_slider_tick_words() {
    let mut n = 0;
    for line in
        include_str!("../evidence/qualification/native-controls/slider-ticks/slider-ticks.txt")
            .lines()
    {
        let a: Vec<_> = line.split_whitespace().collect();
        let mut s = State::new(Kind::Slider);
        s.rtl = a[1] == "1";
        s.steps = a[2].parse::<usize>().unwrap() - 1;
        let x: f64 = a[3].parse().unwrap();
        let want: f64 = a[4].parse().unwrap();
        s = s
            .advance(
                Event::Set,
                0.,
                Input {
                    value: Some(x),
                    ..Input::default()
                },
            )
            .unwrap();
        assert_eq!(s.value.to_bits(), want.to_bits(), "{line}");
        n += 1;
    }
    assert_eq!(n, 28350);
}
