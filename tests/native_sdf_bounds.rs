use liquid_plexiglass_26::{native_sdf_bounds, native_sdf_scissor, NativeSdfBoundsInput};

#[test]
fn rectangle_and_scissor_branches() {
    let r = native_sdf_bounds(NativeSdfBoundsInput {
        bounds: [10., 20., 40., 30.],
        offset: [5., -3.],
        area_scale: 2.,
        face_outset: 4.,
        shifted_outset: 6.,
    })
    .unwrap();
    assert_eq!(r.face_bounds, [8., 18., 44., 34.]);
    assert_eq!(r.shifted_bounds, [12., 14., 46., 36.]);
    assert_eq!(r.union_bounds, [8., 14., 50., 38.]);
    assert_eq!(
        native_sdf_scissor([0.2, -0.7, 3.1, 5.4]).unwrap(),
        [0, -1, 4, 6]
    );
    assert_eq!(
        native_sdf_scissor([-536870912., -536870912., 1073741825., 1073741825.]).unwrap(),
        [-536870911, -536870911, 1073741823, 1073741823]
    );
    assert!(native_sdf_scissor([536870913., 0., 1., 1.]).is_err());
}

#[test]
fn independent_compiled_rectangle_witness() {
    let Ok(file) = std::env::var("LP_SDF_BOUNDS_CASES") else {
        return;
    };
    let data = std::fs::read_to_string(file).unwrap();
    let mut n = 0;
    for line in data.lines() {
        let a = line.split_whitespace().collect::<Vec<_>>();
        let r = native_sdf_bounds(NativeSdfBoundsInput {
            bounds: std::array::from_fn(|i| a[i].parse().unwrap()),
            offset: std::array::from_fn(|i| a[i + 4].parse().unwrap()),
            area_scale: a[6].parse().unwrap(),
            face_outset: a[7].parse().unwrap(),
            shifted_outset: a[8].parse().unwrap(),
        })
        .unwrap();
        let actual = r
            .face_bounds
            .into_iter()
            .chain(r.shifted_bounds)
            .chain(r.union_bounds);
        for (v, expected) in actual.zip(&a[9..21]) {
            let expected = f64::from_bits(u64::from_str_radix(expected, 16).unwrap());
            assert_eq!(v, expected);
        }
        assert_eq!(
            native_sdf_scissor(r.union_bounds).unwrap(),
            std::array::from_fn(|i| a[i + 21].parse::<i32>().unwrap())
        );
        n += 1;
    }
    assert_eq!(n, 40000);
}
