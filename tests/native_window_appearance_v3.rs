// Reuse the original binding and independent Rust rendering harness verbatim.
include!("native_window_appearance_v2.rs");
#[test]
fn settled_activation_graphs_v3() {
    let mut states = std::collections::HashMap::new();
    let mut count = 0;
    for line in
        include_str!("../evidence/qualification/native-window-appearance-v3/graph.tsv").lines()
    {
        let a: Vec<_> = line.split('\t').collect();
        let key = a[0].rsplit_once(':').unwrap().0;
        let active = a[3] == "1";
        let mut s = states
            .get(key)
            .copied()
            .unwrap_or_else(|| NativeWindowMaterialState::new(observation(&a, true)).unwrap());
        s = s.request(observation(&a, active)).unwrap();
        if s.committed.active != active {
            s = s.commit(s.revision).unwrap();
        }
        states.insert(key, s);
        let o = options(&a);
        let z = s.resolved_appearance(o).unwrap();
        assert_eq!(z.branch, scheme(a[5]), "{}", a[0]);
        for (v, h) in [(z.face, a[8]), (z.shadow, a[9]), (z.bleed, a[10])] {
            assert_eq!(mword(v), h, "{}", a[0]);
        }
        assert_eq!(f32hex(z.clamp), a[11]);
        assert_eq!(f32hex(z.raw_shadow_alpha), a[12]);
        assert_eq!(z.bleed_darken, a[13] == "1");
        assert_eq!(matrix_hex(z.foreground.vibrancy), a[14]);
        assert_eq!(z.foreground.vibrancy_opacity, if active { 1. } else { 0. });
        assert_eq!(scalar_words(z.scalars).as_slice(), &a[15..54]);
        produce(&a, s);
        count += 1;
    }
    assert_eq!(count, 59);
}
