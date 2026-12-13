//! V20 finite UIKit filter operations with explicit source and coordinates.
use crate::{
    half_sampler::{axis, Texture},
    output_color::{decode_half, half_bits},
    Error, Result,
};
#[derive(Clone, Copy, Debug)]
pub enum SegmentRestFilterV1 {
    Downsample([f64; 4]),
    Narrow(f64),
}
pub fn segment_rest_filter_sample_v1(
    source: &Texture,
    uv: [f32; 2],
    offsets: [[f32; 2]; 4],
    kind: SegmentRestFilterV1,
    edr: f64,
    defined: [usize; 4],
) -> Result<[u16; 4]> {
    let half = |x: f64| x.is_finite() && decode_half(half_bits(x)) == x;
    if !uv
        .iter()
        .chain(offsets.iter().flatten())
        .all(|x| x.is_finite())
        || !half(edr)
        || edr < 0.
        || match kind {
            SegmentRestFilterV1::Downsample(w) => !w.into_iter().all(half),
            SegmentRestFilterV1::Narrow(w) => !half(w),
        }
    {
        return Err(Error("invalid finite UIKit filter operands"));
    }
    let [x, y, w, h] = defined;
    if w == 0
        || h == 0
        || x.checked_add(w).is_none_or(|v| v > source.dimensions()[0])
        || y.checked_add(h).is_none_or(|v| v > source.dimensions()[1])
    {
        return Err(Error("invalid UIKit source domain"));
    }
    let coords = offsets.map(|o| [uv[0] + o[0], uv[1] + o[1]]);
    for [u, v] in coords {
        let (a, b, k) = axis(f64::from(u), source.dimensions()[0])?;
        let (c, d, l) = axis(f64::from(v), source.dimensions()[1])?;
        if (k != 256 && (a < x || a >= x + w))
            || (k != 0 && (b < x || b >= x + w))
            || (l != 256 && (c < y || c >= y + h))
            || (l != 0 && (d < y || d >= y + h))
        {
            return Err(Error("filter tap outside defined source"));
        }
    }
    let round = |v| decode_half(half_bits(v));
    let mut out = [0; 4];
    for c in 0..4 {
        let mut taps = [0.; 4];
        for (i, [u, v]) in coords.into_iter().enumerate() {
            taps[i] = decode_half(source.sample_bits(f64::from(u), f64::from(v), c)?);
        }
        let mut z = match kind {
            SegmentRestFilterV1::Downsample(weights) => taps
                .into_iter()
                .zip(weights)
                .fold(0., |a, (v, w)| round(a + v * w)),
            SegmentRestFilterV1::Narrow(w) => {
                round(round(round(round(taps[0] + taps[1]) + taps[2]) + taps[3]) * w)
            }
        };
        if c < 3 {
            z = round(z * edr);
        }
        if !z.is_finite() {
            return Err(Error("filter half arithmetic overflow"));
        }
        out[c] = half_bits(z);
    }
    Ok(out)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn explicit_filters() {
        let source = Texture::new(4, 4, vec![0x3800; 64]).unwrap();
        assert_eq!(
            segment_rest_filter_sample_v1(
                &source,
                [0.5, 0.5],
                [[0.; 2]; 4],
                SegmentRestFilterV1::Narrow(0.25),
                1.,
                [0, 0, 4, 4]
            )
            .unwrap(),
            [0x3800; 4]
        );
        assert!(segment_rest_filter_sample_v1(
            &source,
            [0.5, 0.5],
            [[0.; 2]; 4],
            SegmentRestFilterV1::Narrow(0.25),
            1.,
            [0, 0, 1, 1]
        )
        .is_err());
    }
}
