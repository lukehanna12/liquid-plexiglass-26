use liquid_plexiglass_26::explicit_storage_truncation::explicit_half_storage_truncation_v1 as f;
#[test]
fn finite_half_words() {
    let mut count = 0;
    for w in 0..=u16::MAX {
        if w & 0x7c00 == 0x7c00 {
            assert!(f(w).is_err());
        } else {
            assert_eq!(f(w).unwrap(), w & 0xff00);
            count += 1;
        }
    }
    assert_eq!(count, 63488);
    assert_eq!(f(0x8000).unwrap(), 0x8000);
}
