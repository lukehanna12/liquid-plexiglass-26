use liquid_plexiglass_26::{
    native_public_rect_relations, native_public_rect_transform, native_sdf_bounds,
    native_sdf_scissor, NativeSdfBoundsInput,
};

fn lanes<const N: usize>(s: &str) -> [f64; N] {
    let v: Vec<_> = s
        .split(',')
        .map(|x| f64::from_bits(u64::from_str_radix(x, 16).unwrap()))
        .collect();
    v.try_into().unwrap()
}
fn rect(s: &str) -> [f64; 4] {
    lanes(s)
}
fn words(r: [f64; 4]) -> [u64; 4] {
    r.map(f64::to_bits)
}

#[test]
fn public_same_space_native_rectangles() {
    let data = include_str!("../evidence/qualification/native-public-rectangles/replay.tsv");
    let mut count = 0;
    for line in data.lines() {
        let v: Vec<_> = line.split('\t').collect();
        let a = rect(v[0]);
        let b = rect(v[1]);
        let t = lanes::<6>(v[2]);
        let r = native_public_rect_relations(a, b).unwrap();
        assert_eq!(words(r.standardized_a), words(rect(v[3])), "{line}");
        assert_eq!(
            r.intersection.map(words),
            (v[4] != "null").then(|| words(rect(v[4]))),
            "{line}"
        );
        assert_eq!(words(r.union), words(rect(v[5])), "{line}");
        assert_eq!(r.intersects, v[9] == "1", "{line}");
        assert_eq!(r.intersection_empty, v[10] == "1", "{line}");
        let p = native_public_rect_transform(a, t).unwrap();
        let q = native_public_rect_transform(b, t).unwrap();
        assert_eq!(words(p), words(rect(v[6])), "{line}");
        let rr = native_public_rect_relations(p, q).unwrap();
        assert_eq!(
            rr.intersection.map(words),
            (v[7] != "null").then(|| words(rect(v[7]))),
            "{line}"
        );
        assert_eq!(words(rr.union), words(rect(v[8])), "{line}");
        count += 1;
    }
    assert_eq!(count, 17313);
}

#[test]
fn public_and_private_empty_contracts_are_distinct() {
    let a = [-1., -2., 4., 3.];
    let r = native_public_rect_relations(a, [3., -2., 0., 3.]).unwrap();
    assert_eq!(r.intersection, Some([3., -2., 0., 3.]));
    assert!(!r.intersects);
    assert!(r.intersection_empty);
    assert_eq!(native_sdf_scissor(r.intersection.unwrap()).unwrap(), [0; 4]);
    assert!(
        native_public_rect_relations(a, [-1., -2., 0., 3.])
            .unwrap()
            .intersects
    );
    let private_bounds = native_sdf_bounds(NativeSdfBoundsInput {
        bounds: [0., 0., 4., 4.],
        offset: [20., 20.],
        area_scale: 1.,
        face_outset: -3.,
        shifted_outset: 0.,
    })
    .unwrap();
    assert_eq!(private_bounds.union_bounds, private_bounds.shifted_bounds);
    assert_ne!(
        native_public_rect_relations(private_bounds.face_bounds, private_bounds.shifted_bounds)
            .unwrap()
            .union,
        private_bounds.union_bounds
    );
    assert!(native_public_rect_relations([f64::MAX, 0., 1., 1.], a).is_err());
    assert!(native_public_rect_relations([0., 0., f64::INFINITY, 1.], a).is_err());
    assert!(native_public_rect_relations([0., 0., f64::MAX, 1.], a).is_err());
}
