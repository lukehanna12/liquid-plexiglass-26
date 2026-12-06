use liquid_plexiglass_26::{
    air_optics::{MipSource, Point},
    native_filter::{decode_native_refraction, Layout},
};
fn value(w: u16) -> f64 {
    let e = (w >> 10) & 31;
    let m = w & 1023;
    let v = if e == 0 {
        f64::from(m) * 2f64.powi(-24)
    } else {
        f64::from(m + 1024) * 2f64.powi(i32::from(e) - 25)
    };
    if w & 0x8000 != 0 {
        -v
    } else {
        v
    }
}
#[test]
fn exact_bound_refraction_native_readbacks() {
    let mut binding = None;
    let mut source = None;
    let mut name = "";
    let mut words = 0;
    for line in include_str!("../evidence/qualification/native-refraction-v2/runtime.tsv")
        .lines()
        .chain(
            include_str!("../evidence/qualification/native-refraction-v2/runtime-bgra.tsv").lines(),
        )
    {
        let r: Vec<_> = line.split('\t').collect();
        if r[0] == "C" {
            name = r[1];
            let bytes: Vec<u8> = (0..r[2].len())
                .step_by(2)
                .map(|i| u8::from_str_radix(&r[2][i..i + 2], 16).unwrap())
                .collect();
            binding = Some(decode_native_refraction(&bytes, Layout::Sdf272, 1.).unwrap());
            source = Some(if r[3].contains("/native-refraction-v2/bgra/") {
                MipSource::from_bgra8_bytes(
                    r[3].split(',')
                        .enumerate()
                        .map(|(i, file)| {
                            (
                                32 >> i,
                                32 >> i,
                                std::fs::read(
                                    std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join(file),
                                )
                                .unwrap(),
                            )
                        })
                        .collect(),
                )
                .unwrap()
            } else {
                MipSource::from_half_words(
                    r[3].split(',')
                        .enumerate()
                        .map(|(i, file)| {
                            let b = std::fs::read(
                                std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join(file),
                            )
                            .unwrap();
                            (
                                32 >> i,
                                32 >> i,
                                b.chunks_exact(2)
                                    .map(|x| u16::from_le_bytes(x.try_into().unwrap()))
                                    .collect(),
                            )
                        })
                        .collect(),
                )
                .unwrap()
            });
        } else {
            let f = |i: usize| r[i].parse::<f64>().unwrap();
            let p = Point {
                uv: [f(1), f(2)],
                normal: [f(3), f(4)],
                distance: f(5),
                coverage: f(6),
                shadow_distance: 0.,
                shadow_shape_opacity: 0.,
            };
            let result = binding
                .as_ref()
                .unwrap()
                .evaluate_native_refraction(p, source.as_ref().unwrap())
                .unwrap();
            let want: [f64; 4] = std::array::from_fn(|i| value(r[i + 7].parse().unwrap()));
            assert_eq!(result.rgba, want, "{name} {line}");
            words += 4;
        }
    }
    assert_eq!(words, 564032);
}
