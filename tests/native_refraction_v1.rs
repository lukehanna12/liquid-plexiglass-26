// Independent finite noncontracted AIR coordinate reference, not native lowering.
use liquid_plexiglass_26::native_filter::envelope_half_v1;
fn value(bits: u16) -> f64 {
    let s = if bits & 0x8000 != 0 { -1. } else { 1. };
    let e = (bits >> 10) & 31;
    let m = bits & 1023;
    if e == 0 {
        s * f64::from(m) * 2f64.powi(-24)
    } else {
        s * f64::from(m + 1024) * 2f64.powi(i32::from(e) - 25)
    }
}
fn word(x: f64) -> u16 {
    let a = x.abs();
    let sign = if x.is_sign_negative() { 0x8000 } else { 0 };
    assert!(a < 65520. && a.is_finite());
    if a == 0. {
        return sign;
    }
    let e = (a.log2().floor() as i32).max(-14);
    let step = 2f64.powi(e - 10);
    let m = (a / step).round_ties_even() as u16;
    if e == -14 && m < 1024 {
        return sign | m;
    }
    sign | (((e + 15) as u16) << 10) + m - 1024
}
fn h(x: f64) -> f64 {
    value(word(x))
}
#[test]
fn independent_noncontracted_coordinate_words() {
    let mut count = 0;
    for line in
        include_str!("../evidence/qualification/native-refraction-v1/coordinates.tsv").lines()
    {
        let r: Vec<f64> = line
            .split_whitespace()
            .map(|x| x.parse().unwrap())
            .collect();
        let d = r[0];
        let n = [5, 7]
            .map(|i| h(((r[i] as f32 * r[3] as f32) + (r[i + 1] as f32 * r[4] as f32)) as f64));
        let coord = |a: f64, inv: f64| {
            let s = value(envelope_half_v1(word(d), word(a), word(inv)).unwrap()[3]);
            [
                word(s),
                word(h(r[1]) + h(n[0] * s)),
                word(h(r[2]) + h(n[1] * s)),
            ]
        };
        let a = coord(r[9], r[10]);
        let b = coord(r[11], r[12]);
        let w = if r[16] > 0. && r[15] > 0. {
            let den = (r[14] - r[13]) as f32;
            let t = (h(d) as f32).mul_add(1. / den, -(r[13] as f32) / den);
            word(r[15] * h(f64::from(t.clamp(0., 1.))))
        } else {
            0
        };
        let got = [a[0], a[1], a[2], b[0], b[1], b[2], w];
        assert_eq!(
            got.as_slice(),
            r[18..]
                .iter()
                .map(|x| *x as u16)
                .collect::<Vec<_>>()
                .as_slice(),
            "{line}"
        );
        count += 7;
    }
    assert_eq!(count, 16128);
}
