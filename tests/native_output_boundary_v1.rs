use liquid_plexiglass_26::output_color::{encode_fixed_attachment, AttachmentSourceFormat, Format};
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
fn owned_native_attachment_output_words() {
    use AttachmentSourceFormat::*;
    use Format::{Bgra10Xr, Bgra10XrSrgb, Bgra8Unorm, Bgra8UnormSrgb};
    let mut words = 0;
    for (group, source, pixels) in [
        ("optical", Rgba16Float, 7168),
        ("half", Rgba16Float, 63488),
        ("float32", Rgba32Float, 18176),
        ("public", Rgba32Float, 6144),
    ] {
        let input = raw(&format!("{group}-input"));
        for (name, target) in [
            ("rgba16Float", Format::Rgba16Float),
            ("bgra8Unorm", Bgra8Unorm),
            ("bgra8Unorm_sRGB", Bgra8UnormSrgb),
            ("bgra10XR", Bgra10Xr),
            ("bgra10XR_sRGB", Bgra10XrSrgb),
        ] {
            let out = encode_fixed_attachment(&input, source, target).unwrap();
            let expected = raw(&format!("{group}-{name}"));
            assert!(out == expected, "{group} {name}");
            words += pixels * 4;
        }
    }
    assert_eq!(words, 1_899_520);
}
#[test]
fn attachment_finite_contract() {
    let h = [0, 128, 0, 0, 0, 60, 0, 0];
    let source = AttachmentSourceFormat::Rgba16Float;
    assert_eq!(
        encode_fixed_attachment(&h, source, Format::Rgba16Float).unwrap(),
        h
    );
    assert!(encode_fixed_attachment(&h[1..], source, Format::Rgba16Float).is_err());
    assert!(
        encode_fixed_attachment(&[0, 124, 0, 0, 0, 0, 0, 0], source, Format::Bgra10Xr).is_err()
    );
    assert!(encode_fixed_attachment(
        &[0, 0, 128, 127, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        AttachmentSourceFormat::Rgba32Float,
        Format::Rgba16Float
    )
    .is_err());
}
