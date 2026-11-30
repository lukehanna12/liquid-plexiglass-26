use liquid_plexiglass_26::{
    public::{Glass, PublicShape, Scheme},
    Face, Interaction,
};
#[test]
fn native_face_rows_are_exact_and_default_unchanged() {
    let rect = [0., 0., 320., 64.];
    let words = [
        [0x3668, 0xb002, 0xa274, 0x391d],
        [0xa8c3, 0x34ff, 0xa279, 0x391d],
        [0xa8c4, 0xb001, 0x36cc, 0x391d],
    ];
    let expected = [
        [
            0.400390625,
            -0.125244140625,
            -0.012603759765625,
            0.63916015625,
        ],
        [
            -0.037200927734375,
            0.312255859375,
            -0.01264190673828125,
            0.63916015625,
        ],
        [
            -0.0372314453125,
            -0.1251220703125,
            0.4248046875,
            0.63916015625,
        ],
    ];
    let g = Glass::REGULAR.appearance(Scheme::Light);
    let old = g
        .surface(rect, PublicShape::Rectangle, Interaction::default())
        .unwrap();
    for air in [false, true] {
        let adapted = g
            .surface_with_native_face_binding(rect, PublicShape::Rectangle, None, words, air)
            .unwrap();
        let actual = match adapted.material.face {
            Face::Regular { rows } if !air => rows,
            Face::AirBackground { rows } if air => rows,
            _ => panic!("incorrect explicit binding route"),
        };
        assert_eq!(actual, expected);
        assert_eq!(adapted.material.amount, old.material.amount);
        assert_eq!(adapted.material.depth, old.material.depth);
        assert_eq!(adapted.size, old.size);
    }
    let mut invalid = words;
    invalid[0][0] = 0x7c00;
    assert!(g
        .surface_with_native_face_binding(rect, PublicShape::Rectangle, None, invalid, false)
        .is_err());
    assert!(Glass::CLEAR
        .surface_with_native_face_binding(rect, PublicShape::Rectangle, None, words, false)
        .is_err());
    assert!(g
        .interactive(true)
        .surface_with_native_face_binding(rect, PublicShape::Rectangle, None, words, false)
        .is_err());
}
