use liquid_plexiglass_26::optics::bindings::{
    native_backdrop_observer_target as target, native_resolved_backdrop_reduction as reduce,
    resolved_backdrop_delivery as deliver, BackdropDelivery as Delivery,
    ResolvedBackdropReduction as Input,
};
fn word(s: &str) -> f32 {
    f32::from_bits(u32::from_str_radix(s, 16).unwrap())
}
#[test]
fn signed_and_partial_native_reduction() {
    let (mut total, mut tail) = (0, 0);
    for data in [
        include_str!("../evidence/qualification/native-feedback-v1/reducer-0.tsv"),
        include_str!("../evidence/qualification/native-feedback-v1/reducer-1.tsv"),
    ] {
        for line in data.lines() {
            let v: Vec<_> = line.split(' ').collect();
            let e = word(v.last().unwrap());
            let a = if v[0] == "r" {
                reduce(Input::RgbaSums {
                    rgba: std::array::from_fn(|i| word(v[i + 1])),
                    scale: word(v[5]),
                })
                .unwrap()
            } else {
                let n: usize = v[2].parse().unwrap();
                let len: usize = v[3].parse().unwrap();
                let tiles: Vec<_> = (0..len)
                    .map(|i| [word(v[4 + 2 * i]), word(v[5 + 2 * i])])
                    .collect();
                let scale = word(v[1]);
                let a = reduce(Input::LumaAlphaTiles {
                    tiles: &tiles,
                    count: n,
                    scale,
                })
                .unwrap();
                assert_eq!(
                    a.to_bits(),
                    reduce(Input::LumaAlphaTiles {
                        tiles: &tiles[..n - n % 8],
                        count: n - n % 8,
                        scale
                    })
                    .unwrap()
                    .to_bits()
                );
                tail += 1;
                a
            };
            assert_eq!(a.to_bits(), e.to_bits(), "{line}");
            total += 1;
        }
    }
    assert!(total >= 12000 && tail >= 4000);
    eprintln!("{total} exact words, {tail} tail controls");
}
#[test]
fn explicit_delivery() {
    for i in 0..=64 {
        assert_eq!(target(i as f32 / 64.).unwrap(), ((i + 1) / 2) as f32 / 32.);
    }
    let a = Input::RgbaSums {
        rgba: [0.828125, 0.828125, 0.828125, 1.],
        scale: 1.,
    };
    let out = deliver(a, Delivery::Accepted).unwrap();
    assert_eq!(out.target, Some(27. / 32.));
    assert_eq!(deliver(a, Delivery::Stale).unwrap().raw, None);
    assert_eq!(deliver(a, Delivery::Cancelled).unwrap().raw, None);
}

#[test]
fn actual_observer_and_settled_face_words() {
    use liquid_plexiglass_26::optics::bindings::native_backdrop_face;
    use liquid_plexiglass_26::public::Scheme;
    let mut n = 0;
    for line in include_str!("../evidence/qualification/native-feedback-v1/targets.tsv").lines() {
        let v: Vec<_> = line.split(' ').collect();
        let t = target(word(v[1])).unwrap();
        assert_eq!(t.to_bits(), word(v[2]).to_bits());
        let f = native_backdrop_face(
            t,
            if v[0] == "light" {
                Scheme::Light
            } else {
                Scheme::Dark
            },
        )
        .unwrap();
        assert_eq!(
            [f.black, f.white, f.premultiplied_fill[3]].map(f32::to_bits),
            [word(v[3]), word(v[4]), word(v[5])].map(f32::to_bits)
        );
        n += 1;
    }
    assert_eq!(n, 6);
}
