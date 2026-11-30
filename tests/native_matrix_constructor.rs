use liquid_plexiglass_26::public::{native_face_matrix, native_face_words};

#[test]
fn native_matrix_exact_trace() {
    let fixture = include_str!("../evidence/qualification/native-matrix/words.txt");
    let mut count = 0;
    for line in fixture.lines() {
        let w: Vec<u32> = line
            .split_whitespace()
            .map(|x| u32::from_str_radix(x, 16).unwrap())
            .collect();
        assert_eq!(w.len(), 27);
        let fill = std::array::from_fn(|i| f32::from_bits(w[3 + i]));
        let got = native_face_matrix(
            f32::from_bits(w[0]),
            f32::from_bits(w[1]),
            f32::from_bits(w[2]),
            fill,
        )
        .unwrap();
        for (a, b) in got.iter().zip(&w[7..]) {
            assert_eq!(a.to_bits(), *b);
            count += 1;
        }
    }
    assert_eq!(count, 2400);
    let words = native_face_words(0.775, 0.175, 1., [0.5625; 4]).unwrap();
    assert_eq!(
        words,
        [
            [0x3668, 0xb002, 0xa274, 0x391d],
            [0xa8c3, 0x34ff, 0xa279, 0x391d],
            [0xa8c4, 0xb001, 0x36cc, 0x391d]
        ]
    );
}
