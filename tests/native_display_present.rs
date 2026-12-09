use liquid_plexiglass_26::output_color::{
    encode_fixed_attachment, native_reference_white_tone_map, AttachmentSourceFormat, Format,
};

#[test]
fn owned_drawable_successor() {
    let fixture = include_bytes!("../evidence/qualification/native-display-present-v1/fixture.bin");
    let tone = include_bytes!("../evidence/qualification/native-display-edr-v1/consumer.bin");
    assert_eq!(fixture.len(), 98304);
    assert_eq!(tone.len(), 768 * 92);
    let formats = [
        Format::Rgba16Float,
        Format::Bgra8Unorm,
        Format::Bgra8UnormSrgb,
        Format::Bgra10Xr,
        Format::Bgra10XrSrgb,
    ];
    let mut words = 0;
    let mut tone_words = 0;
    for seed in 0..2 {
        for phase in 0..2 {
            let start = (seed * 2 + phase) * 24576;
            let original = &fixture[start..start + 8192];
            let mut src = original.to_vec();
            for k in 12..16 {
                let offset = ((seed * 383 + phase * 71 + k * 13) % 768) * 92;
                let a: [f32; 20] = std::array::from_fn(|j| {
                    f32::from_le_bytes(tone[offset + j * 4..offset + j * 4 + 4].try_into().unwrap())
                });
                let rgb = native_reference_white_tone_map(
                    a[..3].try_into().unwrap(),
                    a[3..].try_into().unwrap(),
                )
                .unwrap();
                for y in 0..4 {
                    for x in k * 4..k * 4 + 4 {
                        let p = (y * 64 + x) * 16;
                        for (j, c) in rgb.into_iter().chain([1.]).enumerate() {
                            src[p + j * 4..p + j * 4 + 4].copy_from_slice(&c.to_le_bytes());
                        }
                    }
                }
                tone_words += 3;
            }
            assert_eq!(src, original);
            let mut p = start + 8192;
            for fmt in formats {
                let out = encode_fixed_attachment(&src, AttachmentSourceFormat::Rgba32Float, fmt)
                    .unwrap();
                assert_eq!(out, fixture[p..p + out.len()], "{fmt:?} {seed}/{phase}");
                p += out.len();
                words += 2048;
            }
            assert_eq!(p, start + 24576);
        }
    }
    assert_eq!(tone_words, 48);
    assert_eq!(words, 40960);
}
