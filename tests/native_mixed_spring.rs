use liquid_plexiglass_26::optics::bindings::{
    ResolvedMaterialSpringNormOrders, ResolvedMaterialSpringOrder, ResolvedMaterialSpringState,
    ResolvedMaterialStyleKey, ResolvedMaterialVector, ResolvedSpringParameters,
};
fn d(s: &str) -> f64 {
    f64::from_bits(u64::from_str_radix(s, 16).unwrap())
}
fn w(x: f64) -> String {
    format!("{:016x}", x.to_bits())
}
fn keys() -> [ResolvedMaterialStyleKey; 2] {
    let mut a = [0; 31];
    a[0] = 1;
    let mut b = a;
    b[0] = 3;
    [a, b]
}
fn order() -> ResolvedMaterialSpringNormOrders {
    let o = ResolvedMaterialSpringOrder {
        styles: keys().to_vec(),
        tints: vec![1, 2],
    };
    ResolvedMaterialSpringNormOrders {
        velocity: o.clone(),
        acceleration: o.clone(),
        tolerance: o.clone(),
        residual: o,
    }
}
fn vector(s: &str) -> ResolvedMaterialVector {
    let a: Vec<_> = s.split(',').collect();
    assert_eq!(a.len(), 15);
    ResolvedMaterialVector {
        scalar: d(a[0]) as f32,
        pair: [d(a[1]), d(a[2])],
        styles: keys()
            .into_iter()
            .zip([d(a[3]), d(a[4])])
            .filter(|e| e.1 != 0.)
            .collect(),
        tints: (0..2)
            .filter(|i| a[5 + i * 5] != "-")
            .map(|i| {
                (
                    (i + 1) as u64,
                    std::array::from_fn(|j| d(a[5 + i * 5 + j]) as f32),
                )
            })
            .collect(),
    }
}
fn words(v: &ResolvedMaterialVector) -> String {
    let mut a = vec![w(v.scalar as f64), w(v.pair[0]), w(v.pair[1])];
    for k in keys() {
        a.push(w(v.styles.iter().find(|e| e.0 == k).map_or(0., |e| e.1)));
    }
    for k in 1..=2 {
        if let Some(e) = v.tints.iter().find(|e| e.0 == k) {
            a.extend(e.1.map(|x| w(x as f64)));
        } else {
            a.extend((0..5).map(|_| "-".to_string()));
        }
    }
    a.join(",")
}
fn params(a: &[&str]) -> ResolvedSpringParameters {
    ResolvedSpringParameters {
        response: d(a[0]),
        damping_fraction: d(a[1]),
        blend_duration: d(a[2]),
    }
}
#[test]
fn native_generic_mixed_sequences() {
    let (mut state, mut old, mut target) = (
        ResolvedMaterialSpringState::zero(),
        ResolvedSpringParameters {
            response: 0.5,
            damping_fraction: 1.,
            blend_duration: 0.,
        },
        ResolvedMaterialSpringState::zero().position,
    );
    let orders = order();
    let mut counts = [0; 3];
    for line in include_str!("../evidence/qualification/native-mixed-spring-v1/replay.tsv").lines()
    {
        let a: Vec<_> = line.split_whitespace().collect();
        match a[0] {
            "Z" => {
                state = ResolvedMaterialSpringState::zero();
                counts[0] += 1;
            }
            "R" => {
                state = state
                    .retarget(old, &target, params(&a[1..]), d(a[4]), &orders)
                    .unwrap();
                counts[1] += 1;
            }
            "A" => {
                old = params(&a[1..]);
                target = vector(a[4]);
                state = state.advance(old, &target, d(a[5]), &orders).unwrap();
                counts[2] += 1;
                assert_eq!(state.finished, a[6] == "1", "{line}");
                assert_eq!(state.logical_complete, a[7] == "1", "{line}");
                if !state.finished {
                    assert_eq!(words(&state.position), a[8], "{line}");
                }
                assert_eq!(words(&state.velocity), a[9], "{line}");
            }
            _ => panic!("unexpected fixture"),
        }
    }
    assert_eq!(counts, [150, 180, 1651]);
}
#[test]
fn prior_sample_and_order_guards() {
    let x = ResolvedMaterialVector {
        scalar: 1.,
        pair: [0.25, -0.5],
        styles: vec![(keys()[0], 1.)],
        tints: vec![(1, [0.5, 0.25, 0.125, 0.75, 3.])],
    };
    let s = ResolvedMaterialSpringState::from_sample(x.clone(), 0.125, true).unwrap();
    assert_eq!(s.position, x);
    assert!(s.logical_complete);
    assert_eq!(s.velocity.norm(&[], &[]).unwrap().total, 0.);
    let p = ResolvedSpringParameters {
        response: 0.5,
        damping_fraction: 1.,
        blend_duration: 0.1,
    };
    assert!(s.advance(p, &x, 0.125, &order()).unwrap().finished);
    let mut bad = order();
    bad.tolerance.styles.clear();
    bad.tolerance.tints.clear();
    assert!(ResolvedMaterialSpringState::zero()
        .advance(p, &x, 0., &bad)
        .is_err());
    let mut bad = order();
    bad.velocity.styles.push(keys()[0]);
    assert!(ResolvedMaterialSpringState::zero()
        .advance(p, &x, 0.1, &bad)
        .is_err());
    assert!(ResolvedMaterialSpringState::zero()
        .advance(
            ResolvedSpringParameters {
                damping_fraction: 0.,
                ..p
            },
            &x,
            0.1,
            &order()
        )
        .is_err());
    assert!(s.advance(p, &x, 0.05, &order()).is_err());
}

#[test]
fn mixed_cross_family_continuations() {
    let mut state = ResolvedMaterialSpringState::zero();
    let orders = order();
    let (mut contexts, mut samples) = (0, 0);
    for line in
        include_str!("../evidence/qualification/native-mixed-spring-v1/cross-replay.tsv").lines()
    {
        let a: Vec<_> = line.split_whitespace().collect();
        match a[0] {
            "I" => {
                state =
                    ResolvedMaterialSpringState::from_sample(vector(a[1]), d(a[2]), a[3] == "1")
                        .unwrap();
                contexts += 1;
            }
            "A" => {
                state = state
                    .advance(params(&a[1..]), &vector(a[4]), d(a[5]), &orders)
                    .unwrap();
                assert_eq!(state.finished, a[6] == "1");
                assert_eq!(state.logical_complete, a[7] == "1");
                if !state.finished {
                    assert_eq!(words(&state.position), a[8]);
                }
                assert_eq!(words(&state.velocity), a[9]);
                samples += 1;
            }
            _ => panic!("unexpected fixture"),
        }
    }
    assert_eq!((contexts, samples), (360, 2430));
}
#[test]
fn actual_spring_position_to_face_descriptor() {
    use liquid_plexiglass_26::{
        optics::bindings::native_regular_backdrop_feedback, public::Scheme,
    };
    let f = |x: &str| f32::from_bits(u32::from_str_radix(x, 16).unwrap().swap_bytes());
    let (mut n, mut black, mut alpha) = (0, 0, 0);
    for line in
        include_str!("../evidence/qualification/native-mixed-spring-v1/face-replay.tsv").lines()
    {
        let a: Vec<_> = line.split_whitespace().collect();
        let r = native_regular_backdrop_feedback(
            a[1].parse().unwrap(),
            a[2].parse().unwrap(),
            if a[0] == "light" {
                Scheme::Light
            } else {
                Scheme::Dark
            },
            a[3].parse().unwrap(),
        )
        .unwrap();
        assert_eq!(r.luminance.to_bits(), f(a[4]).to_bits());
        assert_eq!(r.settled, a[5] == "1");
        assert_eq!(r.face.white.to_bits(), f(a[7]).to_bits());
        black += usize::from(r.face.black.to_bits() != f(a[6]).to_bits());
        alpha += usize::from(r.face.premultiplied_fill[3].to_bits() != f(a[8]).to_bits());
        n += 1;
    }
    assert_eq!((n, black, alpha), (53, 9, 19));
}
