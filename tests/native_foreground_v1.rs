use liquid_plexiglass_26::{
    air_foreground::Point,
    air_optics::MipSource,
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
fn exact_finite_native_foreground() {
    let mut binding = None;
    let mut source = None;
    let mut edr = 0;
    let mut name = "";
    let mut words = 0;
    let mut points = 0;
    for line in include_str!("../evidence/qualification/native-foreground-v1/runtime.tsv").lines() {
        let r: Vec<_> = line.split('\t').collect();
        if r[0] == "C" {
            name = r[1];
            let b: Vec<u8> = (0..r[2].len())
                .step_by(2)
                .map(|i| u8::from_str_radix(&r[2][i..i + 2], 16).unwrap())
                .collect();
            binding = Some(BindingWordsV1::unpack(&b, BindingLayoutV1::Sdf128).unwrap());
            edr = r[3].parse().unwrap();
            let bytes =
                std::fs::read(std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join(r[4])).unwrap();
            source = Some(
                MipSource::from_half_words(vec![(
                    32,
                    32,
                    bytes
                        .chunks_exact(2)
                        .map(|x| u16::from_le_bytes(x.try_into().unwrap()))
                        .collect(),
                )])
                .unwrap(),
            );
        } else {
            let f = |i: usize| r[i].parse::<f64>().unwrap();
            let p = Point {
                uv: [f(1), f(2)],
                normal: [f(3), f(4)],
                distance: f(5),
                fwidth: f(6),
                field_opacity: f(7),
            };
            let want = [8, 9, 10, 11].map(|i| value(r[i].parse().unwrap()));
            let got = binding
                .as_ref()
                .unwrap()
                .evaluate_native_foreground(edr, p, source.as_ref().unwrap())
                .unwrap();
            assert_eq!(got, want, "{name} point {points}");
            words += 4;
            points += 1;
        }
    }
    assert_eq!(points, 25784);
    assert_eq!(words, 103136);
}
