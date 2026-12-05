use liquid_plexiglass_26::{
    native_sdf_bind_prefix, native_sdf_select_shape, NativeSdfPrivateShape,
};

#[test]
fn retained_cpu_words() {
    let Ok(path) = std::env::var("LP_NUMERIC_CASES") else {
        return;
    };
    let text = std::fs::read_to_string(path).unwrap();
    assert_eq!(text.lines().count(), 15972);
    for line in text.lines() {
        let mut parts = line.split_whitespace();
        let op: u8 = parts.next().unwrap().parse().unwrap();
        let [a, b, c, expected] =
            std::array::from_fn(|_| u64::from_str_radix(parts.next().unwrap(), 16).unwrap());
        let (x, y, z) = (
            f32::from_bits(a as u32),
            f32::from_bits(b as u32),
            f32::from_bits(c as u32),
        );
        let (u, v, w) = (f64::from_bits(a), f64::from_bits(b), f64::from_bits(c));
        let got = match op {
            0 => u64::from(x.mul_add(y, z).to_bits()),
            1 => u.mul_add(v, w).to_bits(),
            2 => u64::from((u as f32).to_bits()),
            3 => u64::from((x + y).to_bits()),
            4 => u64::from((x * y).to_bits()),
            5 => u64::from((x / y).to_bits()),
            6 => u.round().to_bits(),
            7 => u64::from((a as u32 as f32).to_bits()),
            // The Rust crate's internal IEEE half conversion is checked
            // separately by its unit test; the public output converter
            // deliberately uses a different, truncation policy.
            8 | 9 => continue,
            10 => u64::from(x.sqrt().to_bits()),
            _ => panic!("unexpected operation"),
        };
        assert_eq!(got, expected, "{line}");
    }
}

#[test]
fn transport_retains_opaque_words() {
    let mut prefix = [0u8; 48];
    for (i, x) in [1f32, 2., 4., 0., 1., 0., 0., 1., 1., 1., 1., 0.]
        .iter()
        .enumerate()
    {
        prefix[i * 4..i * 4 + 4].copy_from_slice(&x.to_le_bytes());
    }
    for n in [264, 272] {
        let template: Vec<u8> = (0..n).map(|i| (i * 31 + 17) as u8).collect();
        let bound = native_sdf_bind_prefix(&template, &prefix).unwrap();
        assert_eq!(&bound[..48], &prefix);
        assert_eq!(&bound[48..], &template[48..]);
    }
    let automatic = native_sdf_select_shape(NativeSdfPrivateShape {
        radius_bits: Some(0x7fe00000),
        source_size: Some([4., 8.]),
        ..Default::default()
    })
    .unwrap();
    assert!(
        matches!(automatic, liquid_plexiglass_26::NativeSdfMaterializer::Mode4 { radius } if radius == 2.)
    );
}

#[test]
fn backdrop_signed_zero_and_invalid_input_policy() {
    use liquid_plexiglass_26::optics::bindings::{native_backdrop_luma, BackdropLumaInput};
    let zero = native_backdrop_luma(BackdropLumaInput::RgbaSums {
        rgba: [-0., 0., -0., 1.],
        scale: 1.,
    })
    .unwrap();
    assert_eq!(zero.to_bits(), 0);
    assert!(native_backdrop_luma(BackdropLumaInput::RgbaSums {
        rgba: [1., 2., 3., f32::INFINITY],
        scale: 1.,
    })
    .is_err());
}

#[test]
fn public_unit_point_boundary_words() {
    use liquid_plexiglass_26::optics::bindings::{
        resolved_material_focus_decode as decode, resolved_material_focus_encode as encode,
        resolved_material_norm as norm,
    };
    let Ok(path) = std::env::var("LP_UNIT_POINT_CASES") else {
        return;
    };
    let text = std::fs::read_to_string(path).unwrap();
    assert_eq!(text.lines().count(), 1024);
    for line in text.lines() {
        let mut parts = line.split_whitespace();
        let [a, b, c, d, x, y, n, u, v] =
            std::array::from_fn(|_| u64::from_str_radix(parts.next().unwrap(), 16).unwrap());
        let point = [a, b].map(f64::from_bits);
        let pair = [x, y].map(f64::from_bits);
        assert_eq!(
            decode([c, d].map(f64::from_bits))
                .unwrap()
                .map(f64::to_bits),
            [u, v],
            "{line}"
        );
        if pair.iter().all(|w| w.is_finite()) {
            assert_eq!(encode(point).unwrap().map(f64::to_bits), [x, y], "{line}");
            if f64::from_bits(n).is_finite() {
                assert_eq!(
                    norm(0., pair, &[], 0.).unwrap().total.to_bits(),
                    n,
                    "{line}"
                );
            } else {
                assert!(norm(0., pair, &[], 0.).is_err());
            }
        } else {
            assert!(encode(point).is_err());
        }
    }
}
