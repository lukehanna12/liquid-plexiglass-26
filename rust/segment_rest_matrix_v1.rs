//! G14G native finite destination color-matrix (V21).
use crate::{
    output_color::{decode_half, half_bits},
    segment_track_v1::segment_rest_material_v1,
    Error, Result,
};
pub fn segment_rest_matrix_binding_v1(dark: bool) -> [u16; 12] {
    let m = segment_rest_material_v1(dark).matrix;
    let mut out = [0; 12];
    for (j, col) in [0, 1, 2, 4].into_iter().enumerate() {
        for c in 0..3 {
            out[j * 3 + c] = half_bits(f64::from(m[c * 5 + col]));
        }
    }
    out
}
pub fn segment_rest_matrix_sample_v1(
    rgba: [f64; 4],
    coefficients: [u16; 12],
    coverage: f64,
) -> Result<[u16; 4]> {
    let h = |v| decode_half(half_bits(v));
    let half = |v: f64| v.is_finite() && h(v) == v;
    if !rgba.into_iter().all(half)
        || !(0. ..=1.).contains(&rgba[3])
        || !half(coverage)
        || !(0. ..=1.).contains(&coverage)
        || coefficients.iter().any(|w| w & 0x7c00 == 0x7c00)
        || !h(h(h(rgba[0] + rgba[1]) + rgba[3]) + rgba[2]).is_finite()
    {
        return Err(Error("invalid finite UIKit matrix operands"));
    }
    let m = coefficients.map(decode_half);
    let mut out = [0; 4];
    for c in 0..3 {
        let mut v = h(rgba[0] * m[c]);
        for j in if c == 2 { [1, 3, 2] } else { [1, 2, 3] } {
            v = h(v + rgba[j] * m[j * 3 + c]);
        }
        let v = h(v * coverage);
        if !v.is_finite() {
            return Err(Error("UIKit matrix arithmetic overflow"));
        }
        out[c] = half_bits(v);
    }
    out[3] = half_bits(h(rgba[3] * coverage));
    Ok(out)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn native_matrix_fixtures() {
        let text = include_str!("../evidence/qualification/control-segment-lens-v21/replay.tsv");
        let mut n = 0;
        for l in text.lines() {
            let t: Vec<_> = l.split('\t').collect();
            let decode = |s: &str| {
                s.split(',')
                    .map(|w| u16::from_str_radix(w, 16).unwrap())
                    .collect::<Vec<_>>()
            };
            let before: [u16; 4] = decode(t[1]).try_into().unwrap();
            let after: [u16; 4] = decode(t[2]).try_into().unwrap();
            assert_eq!(
                segment_rest_matrix_sample_v1(
                    before.map(decode_half),
                    segment_rest_matrix_binding_v1(t[0] == "dark"),
                    1.
                )
                .unwrap(),
                after
            );
            n += 4;
        }
        assert_eq!(n, 2592);
    }
}
