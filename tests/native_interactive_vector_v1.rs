use liquid_plexiglass_26::optics::bindings::{
    ResolvedMaterialSpringNormOrders, ResolvedMaterialSpringOrder, ResolvedMaterialSpringState,
    ResolvedMaterialStyleKey, ResolvedMaterialVector, ResolvedSpringParameters,
};
fn d(s: &str) -> f64 {
    f64::from_bits(u64::from_str_radix(s, 16).unwrap())
}
fn key(s: &str) -> ResolvedMaterialStyleKey {
    assert_eq!(s.len(), 62);
    std::array::from_fn(|i| u8::from_str_radix(&s[2 * i..2 * i + 2], 16).unwrap())
}
fn vector(s: &str, keys: &[ResolvedMaterialStyleKey]) -> ResolvedMaterialVector {
    let a: Vec<_> = s.split(',').map(d).collect();
    assert_eq!(a.len(), 3 + keys.len());
    ResolvedMaterialVector {
        scalar: a[0] as f32,
        pair: [a[1], a[2]],
        styles: keys
            .iter()
            .copied()
            .zip(a[3..].iter().copied())
            .filter(|e| e.1 != 0.)
            .collect(),
        tints: vec![],
    }
}
fn words(v: &ResolvedMaterialVector, keys: &[ResolvedMaterialStyleKey]) -> String {
    [v.scalar as f64, v.pair[0], v.pair[1]]
        .into_iter()
        .chain(
            keys.iter()
                .map(|k| v.styles.iter().find(|e| e.0 == *k).map_or(0., |e| e.1)),
        )
        .map(|v| format!("{:016x}", v.to_bits()))
        .collect::<Vec<_>>()
        .join(",")
}
#[test]
fn owned_interactive_vector_residuals() {
    let (mut n, mut mixed, mut residual, mut continuous, mut contexts) = (0, 0, 0, 0, 0);
    let mut state = ResolvedMaterialSpringState::zero();
    for line in
        include_str!("../evidence/qualification/native-interactive-vector-v1/replay.tsv").lines()
    {
        let a: Vec<_> = line.split_whitespace().collect();
        assert_eq!(a.len(), 11);
        let keys: Vec<_> = if a[3] == "-" {
            vec![]
        } else {
            a[3].split(',').map(key).collect()
        };
        let lhs = vector(a[4], &keys);
        let rhs = vector(a[5], &keys);
        assert_eq!(
            words(&lhs.combine(&rhs, true).unwrap(), &keys),
            a[6],
            "{line}"
        );
        let o = ResolvedMaterialSpringOrder {
            styles: keys.clone(),
            tints: vec![],
        };
        let orders = ResolvedMaterialSpringNormOrders {
            velocity: o.clone(),
            acceleration: o.clone(),
            residual: o.clone(),
            tolerance: o,
        };
        let s = ResolvedMaterialSpringState::zero()
            .advance(
                ResolvedSpringParameters {
                    response: 0.5,
                    damping_fraction: 1.,
                    blend_duration: 0.,
                },
                &lhs,
                d(a[2]),
                &orders,
            )
            .unwrap();
        assert_eq!(words(&s.position, &keys), a[7], "{line}");
        assert_eq!(s.finished, a[8] == "1");
        if a[9] == "1" {
            state = ResolvedMaterialSpringState::zero();
            contexts += 1;
        }
        state = state
            .advance(
                ResolvedSpringParameters {
                    response: 0.5,
                    damping_fraction: 1.,
                    blend_duration: 0.,
                },
                &lhs,
                d(a[2]),
                &orders,
            )
            .unwrap();
        assert_eq!(words(&state.position, &keys), a[5], "{line}");
        assert_eq!(state.finished, a[10] == "1", "{line}");
        continuous += 1;
        if a[5] != a[7] {
            assert_eq!(a[0], "trace");
            assert_eq!(a[1], "1005");
            assert!(d(a[2]) > 1.);
            residual += 1;
        }
        mixed += usize::from(keys.len() == 2);
        n += 1;
    }
    assert_eq!(
        (n, mixed, residual, continuous, contexts),
        (58, 24, 1, 58, 8)
    );
}
