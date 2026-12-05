use liquid_plexiglass_26::optics::bindings::{
    resolved_material_color as resolve, resolved_material_hdr_encode as encode,
    resolved_material_linear_p3 as matrix, ResolvedMaterialColorSpace as Space,
};
use liquid_plexiglass_26::optics::blur::native_mounted_filter_scalars as geometry;

fn d(x: &str) -> f32 {
    f32::from_bits(u32::from_str_radix(x, 16).unwrap())
}
fn w(x: f32) -> String {
    format!("{:08x}", x.to_bits())
}
fn d64(x: &str) -> f64 {
    f64::from_bits(u64::from_str_radix(x, 16).unwrap())
}
fn w64(x: f64) -> String {
    format!("{:016x}", x.to_bits())
}
fn v<const N: usize>(x: &str) -> [f32; N] {
    x.split(',').map(d).collect::<Vec<_>>().try_into().unwrap()
}
fn ws(x: &[f32]) -> String {
    x.iter().copied().map(w).collect::<Vec<_>>().join(",")
}
fn inside(x: &[f32], s: &str, line: &str) {
    let r = s.split(',').map(d).collect::<Vec<_>>();
    assert_eq!(r.len(), x.len() * 2);
    assert!(
        x.iter()
            .enumerate()
            .all(|(i, &x)| x.is_finite() && x >= r[2 * i] && x <= r[2 * i + 1]),
        "{line}; actual {}",
        ws(x)
    );
}
#[test]
fn sparse_and_signed_transfer_regression() {
    let c = resolve(Space::Srgb, [d("3cb12f70"), -0., 0., 1.], &[], None).unwrap();
    assert_eq!(ws(&c.linear_rgba), "3adb6cae,80000000,00000000,3f800000");
    assert_eq!(w(matrix([-0., 0., d("0009e839")]).unwrap()[0]), "80000000");
}
#[test]
fn environment_word_replay() {
    let Ok(path) = std::env::var("LP_ENVIRONMENT_CASES") else {
        return;
    };
    let native = std::env::var("LP_ENVIRONMENT_NATIVE").as_deref() == Ok("1");
    let text = std::fs::read_to_string(path).unwrap();
    let mut counts = [0; 3];
    for line in text.lines() {
        let r = line.split_whitespace().collect::<Vec<_>>();
        match r[0] {
            "P" => {
                counts[1] += 1;
                let out = d(r[1]).powf(d(r[2])).to_bits();
                assert!(out.abs_diff(d(r[3]).to_bits()) <= 1, "{line}");
                if native {
                    assert_eq!(out, d(r[4]).to_bits(), "{line}");
                }
            }
            "G" => {
                counts[2] += 1;
                let rect = r[3]
                    .split(',')
                    .map(d64)
                    .collect::<Vec<_>>()
                    .try_into()
                    .unwrap();
                let q = geometry(r[1] == "regular", rect, d64(r[2])).unwrap();
                let a = [
                    q.inner_amount,
                    q.inner_height,
                    q.bleed_amount,
                    q.bleed_height,
                    q.shadow_amount,
                    q.shadow_height,
                    q.radius,
                    q.refraction_distance0,
                    q.refraction_distance1,
                ];
                assert_eq!(a.map(w64).join(","), r[4], "{line}");
                assert_eq!(q.snapped_size.map(w64).join(","), r[5], "{line}");
            }
            "C" => {
                counts[0] += 1;
                let space = match r[1] {
                    "0" => Space::Srgb,
                    "1" => Space::Linear,
                    "2" => Space::P3,
                    _ => panic!(),
                };
                let h = d(r[4]);
                let c = resolve(space, v(r[2]), &v::<2>(r[3]), Some(h)).unwrap();
                let expected = v::<4>(r[5]);
                let expected_hdr = v::<5>(r[6]);
                assert_eq!(w(c.headroom.unwrap()), r[4], "{line}");
                assert_eq!(w(c.linear_rgba[3]), w(expected[3]), "{line}");
                if native || space == Space::Linear {
                    assert_eq!(ws(&c.linear_rgba), r[5], "{line}");
                }
                if space == Space::P3 {
                    assert_eq!(ws(&matrix(v(r[10])).unwrap()), ws(&expected[..3]), "{line}");
                }
                inside(&c.linear_rgba[..3], r[7], line);
                let direct = encode(expected, Some(h)).unwrap();
                let composed = encode(c.linear_rgba, Some(h)).unwrap();
                inside(&direct[..3], r[8], line);
                inside(&composed[..3], r[9], line);
                assert_eq!(ws(&direct[3..]), ws(&expected_hdr[3..]), "{line}");
                assert_eq!(ws(&composed[3..]), ws(&expected_hdr[3..]), "{line}");
                if native {
                    assert_eq!(ws(&direct), r[6], "{line}");
                    assert_eq!(ws(&composed), r[6], "{line}");
                }
            }
            _ => panic!("{line}"),
        }
    }
    assert_eq!(counts[0], 11928);
    assert_eq!(counts[2], 256);
    assert!(counts[1] > 10000);
}
