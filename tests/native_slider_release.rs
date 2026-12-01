use liquid_plexiglass_26::native_controls::*;
#[test]
fn native_slider_release_replay() {
    let down = State::new(Kind::Slider)
        .advance(
            Event::Down,
            0.,
            Input {
                position: Some(0.25),
                thumb: true,
                ..Input::default()
            },
        )
        .unwrap();
    let full = down.advance(Event::Up, 0.3, Input::default()).unwrap();
    let mut stats = std::collections::BTreeMap::<String, (usize, f64, f64)>::new();
    for line in
        include_str!("../evidence/qualification/native-controls/slider-release/replay.tsv").lines()
    {
        let a: Vec<_> = line.split_whitespace().collect();
        let v: Vec<f64> = a[3..].iter().map(|x| x.parse().unwrap()).collect();
        let (age, t, m) = (v[0], v[1], v[3]);
        let before = down.pose(age).unwrap();
        let off = down.advance(Event::Up, age, Input::default()).unwrap();
        let p = off.pose(age + t).unwrap();
        let base = full.pose(0.3 + t).unwrap();
        assert_eq!(off.pose(age).unwrap().thumb_material, before.thumb_material);
        assert!(
            (p.thumb_progress[0] - before.thumb_progress[0] * base.thumb_progress[0]).abs() < 1e-12
        );
        let r = stats.entry(format!("{}-{}", a[0], a[1])).or_default();
        r.0 += 1;
        r.1 += (before.thumb_material * base.thumb_material - m).powi(2);
        r.2 += (p.thumb_material - m).powi(2);
    }
    assert_eq!(stats.values().map(|r| r.0).sum::<usize>(), 2090);
    for (k, (n, old, new)) in stats {
        assert!(
            (new / n as f64).sqrt() < 0.9 * (old / n as f64).sqrt(),
            "{k}"
        );
    }
}
