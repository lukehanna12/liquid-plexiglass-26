use liquid_plexiglass_26::{
    native_mounted_affine_chain, native_mounted_transformed_shape_bounds,
    native_public_affine_concat, native_public_affine_point, native_sdf_prepare,
    native_sdf_transform, MountedShape, NativeSdfDescriptorInput, NativeSdfPrepared,
};
fn numbers(s: &str) -> Vec<f64> {
    s.split(',')
        .map(|v| f64::from_bits(u64::from_str_radix(v, 16).unwrap()))
        .collect()
}
fn words(v: &[f64]) -> String {
    v.iter()
        .map(|x| format!("{:016x}", x.to_bits()))
        .collect::<Vec<_>>()
        .join(",")
}
fn arr<const N: usize>(s: &str) -> [f64; N] {
    numbers(s).try_into().unwrap()
}
#[test]
fn public_exact_affines() {
    let mut n = 0;
    for l in
        include_str!("../evidence/qualification/native-transform-source/public-replay.tsv").lines()
    {
        let a: Vec<_> = l.split('\t').collect();
        assert_eq!(
            words(&native_public_affine_concat(arr(a[2]), arr(a[3])).unwrap()),
            a[5],
            "{} {}",
            a[0],
            a[1]
        );
        assert_eq!(
            words(&native_public_affine_point(arr(a[2]), arr(a[4])).unwrap()),
            a[6],
            "{} {}",
            a[0],
            a[1]
        );
        n += 1;
    }
    assert_eq!(n, 12288);
}
#[test]
fn mounted_adjacent() {
    let mut n = 0;
    let mut residual = 0;
    for l in
        include_str!("../evidence/qualification/native-transform-source/mounted-replay.tsv").lines()
    {
        let a: Vec<_> = l.split('\t').collect();
        let v = numbers(a[6]);
        let stages: Vec<[f64; 6]> = v.chunks_exact(6).map(|v| v.try_into().unwrap()).collect();
        assert_eq!(stages.len(), a[5].parse::<usize>().unwrap());
        let r = native_mounted_affine_chain(&stages, arr(a[2]), arr::<1>(a[3])[0], a[4] == "1")
            .unwrap();
        let got: Vec<_> = r.lanes.into_iter().chain(r.position).collect();
        let expected = numbers(a[9]);
        assert_eq!(words(&got), a[7], "{} {}", a[0], a[1]);
        assert_eq!(r.discarded, a[8].parse::<usize>().unwrap());
        assert_eq!(r.lanes, expected[..4]);
        for i in 0..2 {
            assert!((r.position[i] - expected[i + 4]).abs() <= 1e-12);
            residual += usize::from(r.position[i].to_bits() != expected[i + 4].to_bits());
        }
        n += 1;
    }
    assert_eq!(n, 420);
    assert_eq!(residual, 4);
    assert_eq!(
        native_mounted_affine_chain(&[[1., 2., 2., 4., 3., 9.]], [4., 5.], 60., false)
            .unwrap()
            .discarded,
        1
    );
    assert_eq!(
        native_mounted_affine_chain(
            &[[1., 0., 0., 2f64.powi(-45), 3., 9.]],
            [4., 5.],
            60.,
            false
        )
        .unwrap()
        .discarded,
        0
    );
    assert!(native_public_affine_point([1., 0., 0., 1., 0., f64::INFINITY], [0., 0.]).is_err());
}
#[test]
fn public_clip_local_coordinates() {
    let mut n = 0;
    for l in include_str!("../evidence/qualification/native-transform-source/coordinate-replay.tsv")
        .lines()
    {
        let a: Vec<_> = l.split('\t').collect();
        let mut p = arr::<2>(a[3]);
        for s in a[4].split(';') {
            let v = arr::<14>(s);
            let [x, y, w, h, ax, ay, px, py, aa, b, c, d, tx, ty] = v;
            p = native_public_affine_point(
                [aa, b, c, d, tx, ty],
                [p[0] - x - ax * w, p[1] - y - ay * h],
            )
            .unwrap();
            p = [p[0] + px, p[1] + py];
        }
        assert_eq!(words(&p), a[5], "{} {} {}", a[0], a[1], a[2]);
        let e = arr::<2>(a[6]);
        assert!(p.iter().zip(e).all(|(x, y)| (x - y).abs() <= 1e-12));
        n += 1;
    }
    assert_eq!(n, 1680);
}
#[test]
fn explicit_rebased_affine_descriptions() {
    let a = [1.25, 0.25, -0.125, 0.75, 3.25, -7.5];
    let b = [0.75, -0.125, 0.25, 1.5, -2.75, 5.125];
    let p = [2.5, 7.25];
    assert_eq!(
        native_public_affine_point(native_public_affine_concat(a, b).unwrap(), p).unwrap(),
        native_public_affine_point(b, native_public_affine_point(a, p).unwrap()).unwrap()
    );
    let anchor = 2f64.powi(60);
    let local = native_mounted_affine_chain(&[a, b], p, 80., true).unwrap();
    let far = native_mounted_affine_chain(&[a, b], [anchor, -anchor], 80., true).unwrap();
    assert_ne!(
        [far.position[0] - anchor, far.position[1] + anchor],
        local.position
    );
    assert_eq!(
        native_mounted_affine_chain(&[a, b], p, 80., true).unwrap(),
        local
    );
    let t = [1., 0.25, 0.5, 1., 0., 0.];
    let near = native_mounted_transformed_shape_bounds(MountedShape::Rectangle, [80., 40.], t, 2.)
        .unwrap();
    let far = native_mounted_transformed_shape_bounds(
        MountedShape::Rectangle,
        [80., 40.],
        [1., 0.25, 0.5, 1., 128., -256.],
        2.,
    )
    .unwrap();
    assert!(near.iter().zip(far).all(|(x, y)| (x - y).abs() < 1e-10));
    let q = NativeSdfDescriptorInput {
        layer_flags_high: 0,
        layer_flags_byte: 0,
        shape_flags_word: 1,
        descriptor_bounds: [0., 0., 80., 40.],
        layer_bounds: None,
        transform: Some([1., 0.25, 0.5, 1.]),
        offset: [0.; 2],
        face_outset: 0.,
        shifted_outset: 0.,
        clip_accepted: true,
        clipped_bounds: Some([0., 0., 80., 40.]),
        surface_present: true,
        radius_bits: Some(0x40800000),
        cached_radii: None,
        indirect_radii: None,
        normal_blend: 0.,
    };
    let NativeSdfPrepared::Ready(near) = native_sdf_prepare(q).unwrap() else {
        panic!("expected ready")
    };
    let NativeSdfPrepared::Ready(far) = native_sdf_prepare(NativeSdfDescriptorInput {
        descriptor_bounds: [128., -256., 80., 40.],
        clipped_bounds: Some([128., -256., 80., 40.]),
        ..q
    })
    .unwrap() else {
        panic!("expected ready")
    };
    assert_eq!(near.prefix, far.prefix);
    assert_eq!(far.scissor, [128, -256, 80, 40]);
    assert_eq!(
        native_sdf_transform(Some([-1., 0., 0., 1.]))
            .unwrap()
            .area_scale,
        -1.
    );
    assert!(native_sdf_prepare(NativeSdfDescriptorInput {
        transform: Some([-1., 0., 0., 1.]),
        ..q
    })
    .is_err());
}
