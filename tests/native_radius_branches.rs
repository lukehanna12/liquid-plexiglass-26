use liquid_plexiglass_26::{
    native_resolved_radius_interpolation as interpolate, NativeRadiusInterpolationInput,
};

#[test]
fn retained_paths_and_fragment_exits() {
    let q = NativeRadiusInterpolationInput {
        coordinate: 2.5,
        domain: [0., 10.],
        values: [2., 6.],
        flags: [0, 1, 1],
        tail: Some([10., 10.]),
    };
    assert_eq!(interpolate(q).unwrap(), 3.);
    assert_eq!(
        interpolate(NativeRadiusInterpolationInput {
            flags: [1, 1, 1],
            ..q
        })
        .unwrap(),
        5.
    );
    let tail = NativeRadiusInterpolationInput {
        coordinate: 15.,
        flags: [0, 0, 0],
        ..q
    };
    assert_eq!(interpolate(tail).unwrap(), 8.);
    for v in [[-1., 10.], [0., 10.], [10., 5.]] {
        assert!(interpolate(NativeRadiusInterpolationInput {
            tail: Some(v),
            ..tail
        })
        .is_err());
    }
    assert!(interpolate(NativeRadiusInterpolationInput {
        flags: [1, 0, 0],
        ..tail
    })
    .is_err());
}

#[test]
fn independent_compiled_finite_branch_witness() {
    let Ok(file) = std::env::var("LP_RADIUS_BRANCH_CASES") else {
        return;
    };
    let text = std::fs::read_to_string(file).unwrap();
    let mut n = 0;
    for line in text.lines() {
        let a = line.split_whitespace().collect::<Vec<_>>();
        let v = |i: usize| a[i].parse::<f64>().unwrap();
        let q = NativeRadiusInterpolationInput {
            coordinate: v(0),
            domain: [v(1), v(2)],
            values: [v(3), v(4)],
            flags: std::array::from_fn(|i| a[5 + i].parse::<u8>().unwrap()),
            tail: Some([v(8), v(9)]),
        };
        assert_eq!(
            interpolate(q).unwrap().to_bits(),
            u64::from_str_radix(a[10], 16).unwrap(),
            "{line}"
        );
        n += 1;
    }
    assert_eq!(n, 40000);
}
