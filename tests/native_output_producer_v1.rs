use liquid_plexiglass_26::optics::bindings::{resolved_material_color, ResolvedMaterialColorSpace};
use std::{path::Path, process::Command};
fn raw(name: &str) -> Vec<u8> {
    let p = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("evidence/qualification/native-output-boundary-v1")
        .join(format!("{name}.bin.gz"));
    let r = Command::new("gzip").arg("-dc").arg(p).output().unwrap();
    assert!(r.status.success());
    r.stdout
}
#[test]
fn ordinary_color_resolution_exact_on_all_retained_public_words() {
    let c = raw("public-cases");
    let w = raw("public-resolved");
    let p = raw("public-input");
    assert_eq!(c.len(), 6144 * 36);
    for (i, row) in c.chunks_exact(36).enumerate() {
        let space = match u32::from_le_bytes(row[..4].try_into().unwrap()) {
            0 => ResolvedMaterialColorSpace::Srgb,
            1 => ResolvedMaterialColorSpace::Linear,
            2 => ResolvedMaterialColorSpace::P3,
            _ => panic!("invalid space"),
        };
        let rgba = std::array::from_fn(|j| {
            f64::from_le_bytes(row[4 + 8 * j..12 + 8 * j].try_into().unwrap()) as f32
        });
        let v = resolved_material_color(space, rgba, &[], None)
            .unwrap()
            .linear_rgba;
        for j in 0..4 {
            let k = i * 16 + j * 4;
            assert_eq!(
                v[j].to_bits(),
                u32::from_le_bytes(w[k..k + 4].try_into().unwrap()),
                "{i} {j}"
            );
            let premul = if j == 3 { v[j] } else { v[j] * v[3] };
            assert_eq!(
                premul.to_bits(),
                u32::from_le_bytes(p[k..k + 4].try_into().unwrap()),
                "premul {i} {j}"
            );
        }
    }
}
