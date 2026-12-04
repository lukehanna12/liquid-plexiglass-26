use liquid_plexiglass_26::{native_sdf_materialize, NativeSdfMaterializer};
fn f32word(s: &str) -> f32 {
    f32::from_le_bytes(std::array::from_fn(|i| {
        u8::from_str_radix(&s[i * 2..i * 2 + 2], 16).unwrap()
    }))
}
fn f64word(s: &str) -> f64 {
    f64::from_le_bytes(std::array::from_fn(|i| {
        u8::from_str_radix(&s[i * 2..i * 2 + 2], 16).unwrap()
    }))
}
#[test]
fn native_register_witnesses() {
    let mut n = 0;
    for line in include_str!("../evidence/qualification/native-sdf-materializer/words.txt").lines()
    {
        let a = line.split_whitespace().collect::<Vec<_>>();
        let flags = a[1].parse().unwrap();
        let scale = f32word(a[2]);
        let half = [f32word(a[3]), f32word(a[4])];
        let input = if a[0] == "4" {
            NativeSdfMaterializer::Mode4 {
                radius: f64word(a[5]),
            }
        } else {
            NativeSdfMaterializer::Mode5 {
                normalized: std::array::from_fn(|i| f64word(a[5 + i]) as f32),
            }
        };
        let (lanes, extent) = native_sdf_materialize(input, flags, scale, half).unwrap();
        assert_eq!(
            lanes.map(f32::to_bits),
            std::array::from_fn(|i| f32word(a[9 + i]).to_bits())
        );
        assert_eq!(extent.to_bits(), f64word(a[13]).to_bits());
        n += 1;
    }
    assert_eq!(n, 24);
}
