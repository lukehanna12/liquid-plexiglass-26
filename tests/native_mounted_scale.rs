use liquid_plexiglass_26::optics::blur::native_mounted_filter_scalars as resolve;
fn d(x: &str) -> f64 {
    f64::from_bits(u64::from_str_radix(x, 16).unwrap())
}
fn w(x: f64) -> String {
    format!("{:016x}", x.to_bits())
}
#[test]
fn mounted_scale() {
    let mut n = 0;
    for line in include_str!("../evidence/qualification/native-mounted-scale/replay.tsv").lines() {
        let r: Vec<_> = line.split_whitespace().collect();
        let q = resolve(
            r[0] == "regular",
            r[2].split(',')
                .map(d)
                .collect::<Vec<_>>()
                .try_into()
                .unwrap(),
            d(r[1]),
        )
        .unwrap();
        let v = [
            q.inner_amount,
            q.inner_height,
            q.bleed_amount,
            q.bleed_height,
            q.shadow_amount,
            q.shadow_height,
            q.radius,
            q.refraction_distance0,
            q.refraction_distance1,
        ]
        .map(w)
        .join(",");
        assert_eq!(v, r[3], "{line}");
        if r[4] != "-" {
            assert_eq!(q.snapped_size.map(w).join(","), r[4], "{line}");
        }
        n += 1;
    }
    assert_eq!(n, 260);
}
#[test]
fn guards() {
    assert!(resolve(true, [-1., 0., 3., 3.], 1.).is_err());
    assert!(resolve(true, [0., 0., 0.1, 0.1], 1.).is_err());
    assert!(resolve(true, [0., 0., 3., 3.], 0.).is_err());
    assert!(resolve(true, [0., 0., 3., 3.], f64::INFINITY).is_err());
    assert!(resolve(true, [f64::MAX, 0., 3., 3.], 2.).is_err());
    assert_eq!(
        resolve(true, [0., 0., 1.5, 2.5], 1.).unwrap().snapped_size,
        [2., 3.]
    );
}
