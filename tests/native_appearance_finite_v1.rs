use liquid_plexiglass_26::native_appearance::{Highlight, Vibrant};
fn half(w: u16) -> f64 {
    let e = (w >> 10) & 31;
    let m = w & 1023;
    let x = if e == 0 {
        f64::from(m) * 2f64.powi(-24)
    } else {
        f64::from(m + 1024) * 2f64.powi(i32::from(e) - 25)
    };
    if w & 0x8000 != 0 {
        -x
    } else {
        x
    }
}
#[test]
fn replay_direct_target_appearance() {
    let mut count = 0;
    for line in
        include_str!("../evidence/qualification/native-appearance-finite-v1/runtime.tsv").lines()
    {
        let mut it = line.split('\t');
        let name = it.next().unwrap();
        let idx = it.next().unwrap();
        let a: Vec<f64> = it.map(|v| v.parse().unwrap()).collect();
        let v = |i: usize| [a[i], a[i + 1], a[i + 2], a[i + 3]];
        let (out, discard) = if a[0] == 3. {
            let q = Highlight {
                fwidth: a[1],
                field: v(4),
                key: v(8),
                fill: v(12),
                shaping: v(16),
                key_color: v(20),
                fill_color: v(24),
            };
            let r = q.evaluate_finite(true).unwrap();
            assert!(q.evaluate_finite(false).is_err());
            (r.rgba, r.discarded)
        } else {
            let q = Vibrant {
                source_alpha: a[1],
                clamp_limit: a[2],
                preserve_hue: a[3] > 0.,
                sampled: v(4),
                destination: v(8),
                matrix: std::array::from_fn(|i| std::array::from_fn(|j| a[12 + i * 5 + j])),
            };
            (q.evaluate_finite().unwrap(), false)
        };
        assert_eq!(discard, a[a.len() - 5] != 0., "{name} {idx}");
        assert_eq!(
            out.map(f64::to_bits),
            std::array::from_fn(|i| half(a[a.len() - 4 + i] as u16).to_bits()),
            "{name} {idx}"
        );
        count += 1;
    }
    assert_eq!(count, 50176);
}

#[test]
fn replay_varying_normal_refinement() {
    let mut count = 0;
    for line in
        include_str!("../evidence/qualification/native-spatial-highlight-gate-v1/runtime.tsv")
            .lines()
    {
        let mut it = line.split('\t');
        let name = it.next().unwrap();
        let idx = it.next().unwrap();
        let a: Vec<f64> = it.map(|v| v.parse().unwrap()).collect();
        let v = |i: usize| [a[i], a[i + 1], a[i + 2], a[i + 3]];
        let q = Highlight {
            fwidth: a[1],
            field: v(4),
            key: v(8),
            fill: v(12),
            shaping: v(16),
            key_color: v(20),
            fill_color: v(24),
        };
        let r = q.evaluate_finite_resolved_derivative().unwrap();
        assert_eq!(r.discarded, a[a.len() - 5] != 0., "{name} {idx}");
        assert_eq!(
            r.rgba.map(f64::to_bits),
            std::array::from_fn(|i| half(a[a.len() - 4 + i] as u16).to_bits()),
            "{name} {idx}"
        );
        count += 1;
    }
    assert_eq!(count, 31744);
}
