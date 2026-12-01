use liquid_plexiglass_26::native_controls::*;
#[test]
fn interruption_replays_and_momentum() {
    let mut stats = std::collections::BTreeMap::<String, (usize, f64, f64)>::new();
    for line in
        include_str!("../evidence/qualification/native-controls/interrupted-motion/replay.tsv")
            .lines()
    {
        let a: Vec<_> = line.split_whitespace().collect();
        let vals: Vec<f64> = a[2..].iter().map(|x| x.parse().unwrap()).collect();
        let (age, t, v, g, m) = (vals[0], vals[1], vals[2], vals[3], vals[4]);
        let init = State::new(if a[0] == "dark" {
            Kind::Toggle
        } else {
            Kind::GlassToggle
        });
        let mut add = |kind: &str, old: f64, new: f64, y: f64| {
            let r = stats.entry(format!("{}{}", a[0], kind)).or_default();
            r.0 += 1;
            r.1 += (old - y).powi(2);
            r.2 += (new - y).powi(2);
        };
        if a[1].starts_with("reverse") {
            let on = init
                .advance(
                    Event::Set,
                    0.,
                    Input {
                        value: Some(1.),
                        ..Input::default()
                    },
                )
                .unwrap();
            let off = on
                .advance(
                    Event::Set,
                    age,
                    Input {
                        value: Some(0.),
                        ..Input::default()
                    },
                )
                .unwrap();
            let from = on.pose(age).unwrap().value;
            assert_eq!(from, off.pose(age).unwrap().value);
            add(
                "position",
                from * (1. - timing(Motion::ToggleSet, t).unwrap()),
                off.pose(age + t).unwrap().value,
                v,
            );
        } else {
            let on = init
                .advance(
                    Event::Down,
                    0.,
                    Input {
                        position: Some(0.1),
                        ..Input::default()
                    },
                )
                .unwrap();
            let off = on.advance(Event::Cancel, age, Input::default()).unwrap();
            let p = on.pose(age).unwrap();
            let q = off.pose(age + t).unwrap();
            let rest = init
                .advance(
                    Event::Down,
                    0.,
                    Input {
                        position: Some(0.1),
                        ..Input::default()
                    },
                )
                .unwrap()
                .advance(Event::Cancel, 0.4, Input::default())
                .unwrap();
            let prior = rest.pose(0.4 + t).unwrap();
            assert!((off.pose(age).unwrap().thumb_progress[0] - p.thumb_progress[0]).abs() < 1e-12);
            assert!((off.pose(age).unwrap().thumb_material - p.thumb_material).abs() < 1e-12);
            add(
                "lift_geometry",
                p.thumb_progress[0] * prior.thumb_progress[0],
                q.thumb_progress[0],
                g,
            );
            add(
                "lift_material",
                p.thumb_material * prior.thumb_material,
                q.thumb_material,
                m,
            );
        }
    }
    assert_eq!(stats.values().map(|v| v.0).sum::<usize>(), 1640);
    for (k, (n, old, new)) in stats {
        assert!(
            (new / n as f64).sqrt() < 0.75 * (old / n as f64).sqrt(),
            "{k}: {new} vs {old}"
        );
    }
    let mut s = State::new(Kind::Toggle);
    for i in 0..1000 {
        let t = i as f64 * 0.019;
        s = s
            .advance(
                Event::Set,
                t,
                Input {
                    value: Some((i % 2) as f64),
                    ..Input::default()
                },
            )
            .unwrap();
        let p = s.pose(t + 0.009).unwrap();
        assert!((-0.1..=1.1).contains(&p.value));
    }
}
