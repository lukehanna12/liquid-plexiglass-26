use liquid_plexiglass_26::air_optics::MipSource;
#[test]
fn bgra8_native_float32_lod_transport_precedes_half() {
    let source =
        MipSource::from_bgra8_bytes(vec![(2, 2, [0, 0, 0, 255].repeat(4)), (1, 1, vec![255; 4])])
            .unwrap();
    let mid = 1. / 64. - 2f64.powi(-18);
    let below = mid - 2f64.powi(-36);
    let above = mid + 2f64.powi(-36);
    assert_eq!(f64::from(below as f32), mid);
    assert_eq!(f64::from(above as f32), mid);
    assert_eq!(
        source.sample([0.5, 0.5], below).unwrap(),
        [0.01568603515625, 0.01568603515625, 0.01568603515625, 1.]
    );
    assert_eq!(
        source.sample([0.5, 0.5], above).unwrap(),
        source.sample([0.5, 0.5], mid).unwrap()
    );
    assert_eq!(
        source.sample([0.5, 0.5], mid - 2f64.powi(-29)).unwrap(),
        [0., 0., 0., 1.]
    );
}
