use liquid_plexiglass_26::clock_font::{
    clock_content_lanes, clock_glass_union_path, clock_gradient_progress,
    interpret_native_clock_content_word, native_clock_content_format, ClockGlyph, ClockRun,
    Contours,
};
fn rectangle(x: f64, y: f64, w: f64, h: f64) -> Contours {
    let a = [x, y];
    let b = [x + w, y];
    let c = [x + w, y + h];
    let d = [x, y + h];
    vec![vec![vec![a, b], vec![b, c], vec![c, d], vec![d, a]]]
}
#[test]
fn observed_field_and_continuous_lanes() {
    let f = native_clock_content_format();
    assert_eq!(f.bitmap_info, 0x32006);
    assert_eq!(f.producer_scale, 2.);
    assert_eq!(f.color_mode, 16);
    assert!(interpret_native_clock_content_word(0).unwrap().is_none());
    assert!(interpret_native_clock_content_word(1).is_err());
    for d in [0u32, 1, 41, 511, 1023] {
        for x in [0u32, 512, 1023] {
            for y in [0u32, 512, 1023] {
                let q = interpret_native_clock_content_word(0xc0000000 | d << 20 | x << 10 | y)
                    .unwrap()
                    .unwrap();
                assert_eq!(q.distance, 1. - 25. * d as f64 / 1023.);
                assert_eq!(
                    q.normal,
                    [2. * x as f64 / 1023. - 1., 2. * y as f64 / 1023. - 1.]
                );
                let l = clock_content_lanes(q.distance, q.normal).unwrap();
                for (a, b) in l.iter().zip([d, x, y]) {
                    assert!((a - b as f64 / 1023.).abs() < 1e-15);
                }
            }
        }
    }
    assert!(clock_content_lanes(0., [2., 0.]).is_err());
}
#[test]
fn native_cpu_timing_curve_witnesses() {
    let mut n = 0;
    for line in
        include_str!("../evidence/qualification/native-clock-field/gradient-samples.tsv").lines()
    {
        let a: Vec<_> = line.split('\t').collect();
        let i: usize = a[0].parse().unwrap();
        let j: f64 = a[1].parse().unwrap();
        let y: f64 = a[2].parse().unwrap();
        assert!((clock_gradient_progress(i, j / 1024.).unwrap() - y).abs() < 2.3e-5);
        n += 1;
    }
    assert_eq!(n, 2050);
    assert!(clock_gradient_progress(2, 0.5).is_err());
}
#[test]
fn normalized_host_union_has_no_internal_glyph_seam() {
    let mut r = ClockRun {
        schema: 1,
        font: ".SFNS-Regular".into(),
        size: 20.,
        metrics: [15., 10., 0.],
        glyphs: vec![
            ClockGlyph {
                font: ".SFNS-Regular".into(),
                position: [0., 0.],
                contours: rectangle(0., 0., 10., 10.),
            },
            ClockGlyph {
                font: ".SFNS-Regular".into(),
                position: [5., 0.],
                contours: rectangle(0., 0., 10., 10.),
            },
        ],
    };
    let union = rectangle(0., 0., 15., 10.);
    let p = clock_glass_union_path(&r, 20., 20., &union, [3., 4.], 0.001)
        .unwrap()
        .unwrap();
    assert_eq!(p.field([10.5, 9.]).unwrap().distance, -5.);
    assert_eq!(p.field([1., 9.]).unwrap().distance, 2.);
    assert!(clock_glass_union_path(&r, 63., 20., &union, [0., 0.], 0.001).is_err());
    assert!(clock_glass_union_path(&r, 20., 20., &vec![], [0., 0.], 0.001).is_err());
    r.glyphs.clear();
    assert!(
        clock_glass_union_path(&r, 20., 20., &vec![], [0., 0.], 0.001)
            .unwrap()
            .is_none()
    );
}
