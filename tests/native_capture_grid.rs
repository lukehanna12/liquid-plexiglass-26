use liquid_plexiglass_26::public::native_capture_grid_rect;

#[test]
fn exact_resolved_capture_grid_words() {
    let mut count = 0;
    for line in include_str!("../evidence/qualification/native-capture-grid/vectors.tsv").lines() {
        let v: Vec<_> = line.split('\t').collect();
        let f = |i: usize| f64::from_bits(u64::from_str_radix(v[i], 16).unwrap());
        let actual = native_capture_grid_rect([f(1), f(2), f(3), f(4)], f(5), v[6] == "1").unwrap();
        assert_eq!(
            actual.map(f64::to_bits),
            [f(7), f(8), f(9), f(10)].map(f64::to_bits),
            "{line}"
        );
        count += 1;
    }
    assert_eq!(count, 773);
}
#[test]
fn capture_grid_input_scope() {
    let rect = [13.25, -7.125, 85.4, 31.01];
    assert_eq!(native_capture_grid_rect(rect, 2.5, true).unwrap(), rect);
    assert_eq!(native_capture_grid_rect(rect, 1., false).unwrap(), rect);
    for step in [0., -1., f64::NAN, f64::INFINITY, f64::from_bits(1)] {
        assert!(native_capture_grid_rect(rect, step, false).is_err());
    }
    assert!(native_capture_grid_rect([0., 0., 0., 1.], 2., false).is_err());
    assert!(native_capture_grid_rect([0., 0., f64::MAX, 1.], 2., false).is_err());
}
