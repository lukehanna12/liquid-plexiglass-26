use liquid_plexiglass_26::air_optics::sampled_sdf_coverage_word_v1 as cover;
#[test]
fn sampled_sdf_coverage_words() {
    let rows = include_str!(
        "../evidence/qualification/control-sampled-sdf-resource-replay-v1/coverage.tsv"
    );
    assert_eq!(rows.lines().count(), 4258);
    for line in rows.lines() {
        let v: Vec<u16> = line.split('\t').map(|x| x.parse().unwrap()).collect();
        assert_eq!(cover(v[0], v[1], v[2]).unwrap(), v[3], "{line}");
    }
    for [d, w, a] in [
        [0x7c00, 0, 0],
        [0, 0xbc00, 0],
        [0, 0, 0x3d00],
        [0xbc00, 0, 0x3c40],
    ] {
        assert!(cover(d, w, a).is_err());
    }
}
