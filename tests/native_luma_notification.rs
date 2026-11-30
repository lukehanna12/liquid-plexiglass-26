use liquid_plexiglass_26::public::{
    native_luma_notification, native_regular_capsule_lattice_binding,
    native_regular_capsule_notification_binding, Scheme,
};
#[test]
fn exact_unit_notification_boundaries_and_handoff() {
    for i in 0..=64 {
        let v = i as f32 / 64.;
        assert_eq!(native_luma_notification(v).unwrap(), v);
        for s in [Scheme::Light, Scheme::Dark] {
            assert_eq!(
                native_regular_capsule_notification_binding(v, s).unwrap(),
                native_regular_capsule_lattice_binding(((i + 1) / 2) as u8, s).unwrap()
            );
        }
    }
    for i in 0..64 {
        let v = (i as f32 + 0.5) / 64.;
        for (x, want) in [
            (f32::from_bits(v.to_bits() - 1), i),
            (v, i + 1),
            (f32::from_bits(v.to_bits() + 1), i + 1),
        ] {
            assert_eq!(native_luma_notification(x).unwrap(), want as f32 / 64.);
        }
    }
    assert!(native_luma_notification(f32::NAN).is_err());
    assert!(native_regular_capsule_notification_binding(0.2, Scheme::Light).is_err());
    let mut count = 0;
    for line in
        include_str!("../evidence/qualification/native-luma-notification/half-rows.txt").lines()
    {
        let v: Vec<_> = line.split_whitespace().collect();
        let s = match v[1] {
            "light" => Scheme::Light,
            "dark" => Scheme::Dark,
            _ => panic!("invalid appearance"),
        };
        let n = v[2].parse::<u8>().unwrap() as f32 / 64.;
        let got = native_regular_capsule_notification_binding(n, s)
            .unwrap()
            .iter()
            .flatten()
            .flat_map(|w| w.to_le_bytes())
            .map(|b| format!("{b:02x}"))
            .collect::<String>();
        assert_eq!(got, v[3]);
        count += 1;
    }
    assert_eq!(count, 8);
}
