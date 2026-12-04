use liquid_plexiglass_26::optics::bindings::{
    resolved_material_color as resolve, resolved_material_hdr_encode as encode,
    resolved_material_linear_p3 as matrix, ResolvedMaterialColorSpace as Space,
};
fn d(x: &str) -> f32 {
    f32::from_bits(u32::from_str_radix(x, 16).unwrap())
}
fn w(x: f32) -> String {
    format!("{:08x}", x.to_bits())
}
fn v<const N: usize>(x: &str) -> [f32; N] {
    x.split(',').map(d).collect::<Vec<_>>().try_into().unwrap()
}
fn words<const N: usize>(x: [f32; N]) -> String {
    x.map(w).join(",")
}
fn compare(a: &[f32], b: &[f32], t: f64, exact_rgb: bool) {
    for (i, (&x, &y)) in a.iter().zip(b).enumerate() {
        if i >= 3 || exact_rgb {
            assert_eq!(w(x), w(y));
        } else {
            assert!(
                (f64::from(x) - f64::from(y)).abs() <= t * f64::from(y).abs().max(1.),
                "{x} vs {y}"
            );
        }
    }
}
#[test]
fn native_color_resolution() {
    let mut counts = [0; 4];
    for l in include_str!("../evidence/qualification/native-color-resolution/replay.tsv").lines() {
        let r: Vec<_> = l.split_whitespace().collect();
        match r[0] {
            "P" => {
                counts[0] += 1;
                assert_eq!(words(matrix(v(r[1])).unwrap()), r[2]);
            }
            "M" => {
                counts[3] += 1;
                for i in [4, 5] {
                    let a = resolve(Space::Linear, v(r[1]), &[d(r[2]), d(r[3])], Some(d(r[i])))
                        .unwrap();
                    assert_eq!(words(a.linear_rgba), r[6]);
                    assert_eq!(w(a.headroom.unwrap()), r[i]);
                }
            }
            "C" | "H" => {
                let space = match r[1] {
                    "srgb" => Space::Srgb,
                    "linear" => Space::Linear,
                    "p3" => Space::P3,
                    _ => panic!(),
                };
                let a = resolve(space, v(r[2]), &[], None).unwrap();
                if r[0] == "H" {
                    counts[2] += 1;
                    compare(
                        &encode(a.linear_rgba, a.headroom).unwrap(),
                        &v::<5>(r[3]),
                        0.001,
                        false,
                    );
                } else {
                    counts[1] += 1;
                    compare(
                        &a.linear_rgba,
                        &v::<4>(r[3]),
                        if space == Space::P3 { 2e-6 } else { 5e-7 },
                        space == Space::Linear,
                    );
                }
            }
            _ => panic!("{l}"),
        }
    }
    assert_eq!(counts, [8192, 24576, 3072, 2048]);
}
#[test]
fn guards() {
    let a = resolve(Space::Linear, [-2., 3., -0., 2.], &[0.5], Some(-1.)).unwrap();
    assert_eq!(words(a.linear_rgba), words([-2., 3., -0., 1.]));
    assert_eq!(a.headroom, Some(-1.));
    assert!(resolve(Space::Linear, [0., 0., 0., 1.], &[f32::NAN], None).is_err());
    assert!(matrix([0., 0., f32::NAN]).is_err());
}
