use liquid_plexiglass_26::public::{
    native_regular_capsule_lattice_binding, Glass, PublicShape, Scheme,
};
use liquid_plexiglass_26::Face;
#[test]
fn exact_lattice_bindings_and_public_surface_transport() {
    let mut count = 0;
    for line in include_str!("../evidence/qualification/adaptive-lattice/half-rows.txt").lines() {
        let v: Vec<_> = line.split_whitespace().collect();
        let scheme = match v[0] {
            "dark" => Scheme::Dark,
            "light" => Scheme::Light,
            _ => panic!("invalid scheme"),
        };
        let level: u8 = v[1].parse().unwrap();
        let words = native_regular_capsule_lattice_binding(level, scheme).unwrap();
        let hex = words
            .iter()
            .flatten()
            .flat_map(|w| w.to_le_bytes())
            .map(|b| format!("{b:02x}"))
            .collect::<String>();
        assert_eq!(hex, v[2]);
        let surface = Glass::REGULAR
            .appearance(scheme)
            .surface_with_native_face_binding(
                [0., 0., 320., 64.],
                PublicShape::Capsule,
                None,
                words,
                false,
            )
            .unwrap();
        assert!(matches!(surface.material.face, Face::Regular { .. }));
        count += 1;
    }
    assert_eq!(count, 66);
    assert!(native_regular_capsule_lattice_binding(33, Scheme::Dark).is_err());
}
