use liquid_plexiglass_26::constant_half_storage_block::try_constant_half_storage_block_v1 as f;
#[test]
fn constant_block_finite_domain() {
    for w in 0..=u16::MAX {
        let a = std::array::from_fn(|i| {
            if i % 4 == 0 {
                w
            } else {
                [0, 0x8000, 0x3c00, 0xbc00][i % 4]
            }
        });
        if w & 0x7c00 == 0x7c00 {
            assert!(f(&a).is_err());
        } else {
            assert_eq!(f(&a).unwrap(), Some(a));
        }
    }
    let mut a = [0u16; 128];
    a[126] = 0x8000;
    assert_eq!(f(&a).unwrap(), None);
    a[127] = 0x7c00;
    assert!(f(&a).is_err());
}
