use liquid_plexiglass_26::{
    air_foreground,
    air_optics::{MipSource, Point},
    native_filter::{BindingLayoutV1, BindingWordsV1},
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
fn replay(input: &str, foreground: bool, expected: usize) {
    let (mut binding, mut source, mut edr, mut bleed, mut name) = (None, None, 0, false, "");
    let mut resolved = None;
    let mut words = 0;
    for line in input.lines() {
        let r: Vec<_> = line.split('\t').collect();
        if r[0] == "C" {
            name = r[1];
            let b: Vec<u8> = (0..r[2].len())
                .step_by(2)
                .map(|i| u8::from_str_radix(&r[2][i..i + 2], 16).unwrap())
                .collect();
            binding = Some(
                BindingWordsV1::unpack(
                    &b,
                    if foreground {
                        BindingLayoutV1::Sdf128
                    } else {
                        BindingLayoutV1::Sdf272
                    },
                )
                .unwrap(),
            );
            edr = r[3].parse().unwrap();
            bleed = r[4] == "1";
            if !foreground {
                resolved = binding.as_ref().unwrap().decode_background(bleed, edr).ok();
            }
            source = Some(
                MipSource::from_bgra8_bytes(
                    r[5].split(',')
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
                .unwrap(),
            );
        } else {
            let f = |i: usize| r[i].parse::<f64>().unwrap();
            let want = if foreground {
                [8, 9, 10, 11]
            } else {
                [9, 10, 11, 12]
            }
            .map(|i| value(r[i].parse().unwrap()));
            let b = binding.as_ref().unwrap();
            let s = source.as_ref().unwrap();
            let got = if foreground {
                b.evaluate_native_foreground(
                    edr,
                    air_foreground::Point {
                        uv: [f(1), f(2)],
                        normal: [f(3), f(4)],
                        distance: f(5),
                        fwidth: f(6),
                        field_opacity: f(7),
                    },
                    s,
                )
                .unwrap()
            } else {
                let point = Point {
                    uv: [f(1), f(2)],
                    normal: [f(3), f(4)],
                    distance: f(5),
                    coverage: f(6),
                    shadow_distance: f(7),
                    shadow_shape_opacity: f(8),
                };
                let raw = b
                    .evaluate_native_background(bleed, edr, point, s)
                    .unwrap()
                    .rgba;
                if let Some(producer) = &resolved {
                    assert_eq!(
                        producer
                            .evaluate_native_background(bleed, point, s)
                            .unwrap()
                            .rgba,
                        raw
                    );
                }
                raw
            };
            assert_eq!(got, want, "{name} word {words}");
            words += 4;
        }
    }
    assert_eq!(words, expected);
}
#[test]
fn exact_bgra8_foreground() {
    replay(
        include_str!("../evidence/qualification/native-optical-bgra-v1/foreground/runtime.tsv"),
        true,
        100352,
    )
}
#[test]
fn exact_bgra8_background() {
    replay(
        include_str!("../evidence/qualification/native-optical-bgra-v1/background/runtime.tsv"),
        false,
        421888,
    )
}
