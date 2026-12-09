use liquid_plexiglass_26::output_color::{
    native_reference_white_tone_map, normalize_owned_edr_target,
};
#[test]
fn actual_reference_white_words() {
    let data = std::fs::read(concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/evidence/qualification/native-display-edr-v1/consumer.bin"
    ))
    .unwrap();
    assert_eq!(data.len(), 768 * 92);
    for (i, row) in data.chunks_exact(92).enumerate() {
        let v: Vec<f32> = row
            .chunks_exact(4)
            .map(|b| f32::from_le_bytes(b.try_into().unwrap()))
            .collect();
        let out = native_reference_white_tone_map(
            v[..3].try_into().unwrap(),
            v[3..20].try_into().unwrap(),
        )
        .unwrap();
        for j in 0..3 {
            assert_eq!(out[j].to_bits(), v[20 + j].to_bits(), "case {i}/{j}");
        }
    }
    assert_eq!(normalize_owned_edr_target(-1.).unwrap(), 0.);
    assert_eq!(normalize_owned_edr_target(0.5).unwrap(), 1.);
    assert!(normalize_owned_edr_target(f32::NAN).is_err());
    assert!(native_reference_white_tone_map([1.; 3], [0.; 17]).is_err());
}
