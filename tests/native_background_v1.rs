use liquid_plexiglass_26::{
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
#[test]
fn exact_finite_bound_background() {
    let mut binding = None;
    let mut source = None;
    let mut edr = 0;
    let mut bleed = false;
    let mut name = "";
    let mut words = 0;
    for line in include_str!("../evidence/qualification/native-background-v1/runtime.tsv").lines() {
        let r: Vec<_> = line.split('\t').collect();
        if r[0] == "C" {
            name = r[1];
            let b: Vec<u8> = (0..r[2].len())
                .step_by(2)
                .map(|i| u8::from_str_radix(&r[2][i..i + 2], 16).unwrap())
                .collect();
            binding = Some(BindingWordsV1::unpack(&b, BindingLayoutV1::Sdf272).unwrap());
            edr = r[3].parse().unwrap();
            bleed = r[4] == "1";
            source = Some(
                MipSource::from_half_words(
                    r[5].split(',')
                        .enumerate()
                        .map(|(i, file)| {
                            let bytes = std::fs::read(
                                std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join(file),
                            )
                            .unwrap();
                            (
                                32 >> i,
                                32 >> i,
                                bytes
                                    .chunks_exact(2)
                                    .map(|x| u16::from_le_bytes(x.try_into().unwrap()))
                                    .collect(),
                            )
                        })
                        .collect(),
                )
                .unwrap(),
            );
        } else {
            let f = |i: usize| r[i].parse::<f64>().unwrap();
            let p = Point {
                uv: [f(1), f(2)],
                normal: [f(3), f(4)],
                distance: f(5),
                coverage: f(6),
                shadow_distance: f(7),
                shadow_shape_opacity: f(8),
            };
            let want = [9, 10, 11, 12].map(|i| value(r[i].parse().unwrap()));
            let got = binding
                .as_ref()
                .unwrap()
                .evaluate_native_background(bleed, edr, p, source.as_ref().unwrap())
                .unwrap()
                .rgba;
            assert_eq!(got, want, "{name} word {words}");
            words += 4;
        }
    }
    assert_eq!(words, 1234944);
}
