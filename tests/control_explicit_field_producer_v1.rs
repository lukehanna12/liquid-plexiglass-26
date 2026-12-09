use liquid_plexiglass_26::air_optics::{
    explicit_sdf_field_word_v1 as field, explicit_sdf_gradient_word_v1 as gradient,
};
#[test]
fn explicit_field_gradient_words() {
    let rows =
        include_str!("../evidence/qualification/control-explicit-field-producer-v1/points.tsv");
    let mut n = 0;
    for row in rows.lines() {
        let a: Vec<&str> = row.split('\t').collect();
        let w = |i: usize| a[i].parse::<u16>().unwrap();
        let f = |i: usize| a[i].parse::<f32>().unwrap();
        let actual = if a[0] == "f" {
            field([w(1), w(2)], [w(3), w(4)], w(5), w(6), f(7), f(8), f(9)).unwrap()
        } else {
            gradient([w(1), w(2), w(3), w(4), w(5)], f(6), f(7), f(8), f(9)).unwrap()
        };
        assert_eq!(actual, [w(10), w(11), w(12), w(13)], "{row}");
        n += 4;
    }
    assert_eq!(n, 66416);
    assert!(gradient([0; 5], 1., 0., 1., 0.).is_err());
}
