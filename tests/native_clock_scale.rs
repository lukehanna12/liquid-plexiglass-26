use liquid_plexiglass_26::clock_font::{
    clock_glass_plan, clock_optical_master_weight, native_clock_glass_profile,
    native_clock_glass_vibrant_layer, ClockGlassVariant, ClockGlyph, ClockOpticalMasters, ClockRun,
};
use liquid_plexiglass_26::native_appearance::{matrix_rows, vibrant_color_matrix, Vibrant};

#[test]
fn observed_clock_scalars_and_exact_matrix_words() {
    let mut n = 0;
    for l in include_str!("../evidence/qualification/native-clock-scale/scalars.txt").lines() {
        let a: Vec<_> = l.split('|').collect();
        let p = native_clock_glass_profile(if a[0] == "0" {
            ClockGlassVariant::Settled
        } else {
            ClockGlassVariant::Alternate
        });
        let v: f64 = a[3].parse().unwrap();
        let actual = if a[1] == "scalar" {
            p.scalars.iter().find(|x| x.0 == a[2]).unwrap().1
        } else {
            let i: usize = a[2].parse().unwrap();
            f64::from(p.matrices[i / 20][i % 20])
        };
        assert_eq!(actual.to_bits(), v.to_bits(), "{l}");
        n += 1;
    }
    assert!(n > 200);
    for variant in [ClockGlassVariant::Settled, ClockGlassVariant::Alternate] {
        let p = native_clock_glass_profile(variant);
        for highlight in [false, true] {
            let q = Vibrant {
                source_alpha: 0.6,
                sampled: [0.2, 0.4, 0.7, 1.],
                destination: [0.3, 0.2, 0.1, 1.],
                matrix: matrix_rows(p.matrices[usize::from(highlight)]),
                clamp_limit: if highlight { p.highlight_clamp } else { 0. },
                preserve_hue: false,
            };
            assert_eq!(
                native_clock_glass_vibrant_layer(variant, highlight, q).unwrap(),
                vibrant_color_matrix(q).unwrap()
            );
        }
    }
}
fn run(size: f64, shift: f64) -> ClockRun {
    let a = [0., 0.];
    let b = [size + shift, 0.];
    let c = [0., size];
    ClockRun {
        schema: 1,
        font: ".SFNS-Regular".into(),
        size,
        metrics: [size, 0., 0.],
        glyphs: vec![ClockGlyph {
            font: ".SFNS-Regular".into(),
            position: [0., 0.],
            contours: vec![vec![vec![a, b], vec![b, c], vec![c, a]]],
        }],
    }
}
#[test]
fn exact_current_size_and_native_optical_master_projection() {
    let direct = run(20., 0.5);
    let p = clock_glass_plan(&direct, 20., 20., ClockGlassVariant::Settled, [3., 4.]).unwrap();
    assert_eq!(p.glyphs[0][0][0], vec![[3., 4.], [23.5, 4.]]);
    assert!(clock_glass_plan(&direct, 63., 63., ClockGlassVariant::Settled, [0.; 2]).is_err());
    assert!(clock_glass_plan(&direct, 20., 63., ClockGlassVariant::Settled, [0.; 2]).is_err());
    assert_eq!(clock_optical_master_weight(17.).unwrap(), 1.);
    assert_eq!(clock_optical_master_weight(28.).unwrap(), 0.);
    assert_eq!(clock_optical_master_weight(96.).unwrap(), 0.);
    assert!((clock_optical_master_weight(20.).unwrap() - 0.763663219343541).abs() < 1e-12);
    let m = ClockOpticalMasters::prepare(&run(17., 1.7), &run(28., 0.), &[42], &[42]).unwrap();
    let z = m.paths(20., 20., &[[10., 20.]], [0.; 2]).unwrap();
    assert!(
        (z[0][0][0][1][0] - (30. + 2. * clock_optical_master_weight(20.).unwrap())).abs() < 1e-12
    );
    assert_eq!(
        m.paths(56., 56., &[[0., 0.]], [0.; 2]).unwrap()[0][0][0],
        vec![[0., 0.], [56., 0.]]
    );
    assert!(m.paths(20., 63., &[[0., 0.]], [0.; 2]).is_err());
    assert!(ClockOpticalMasters::prepare(&run(17., 0.), &run(28., 0.), &[42], &[43]).is_err());
}
