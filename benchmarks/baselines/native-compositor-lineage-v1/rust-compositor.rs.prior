//! Explicit retained C-stage successor arithmetic. Not active-display equivalence.
use super::{Error, Result};

pub type HalfColor = [u16; 4];

fn valid(w: u16) -> bool {
    w & 0x7c00 != 0x7c00
}

fn units(w: u16) -> i128 {
    let e = (w >> 10) & 31;
    let m = (w & 1023) as i128 + if e > 0 { 1024 } else { 0 };
    let a = m << e.saturating_sub(1);
    if w & 0x8000 != 0 {
        -a
    } else {
        a
    }
}

fn nearest(n: u128, shift: u32) -> u128 {
    let d = 1u128 << shift;
    let q = n / d;
    let r = n % d;
    q + u128::from(2 * r > d || (2 * r == d && q & 1 != 0))
}

fn pack48(n: i128) -> u16 {
    if n == 0 {
        return 0;
    }
    let sign = if n < 0 { 0x8000 } else { 0 };
    let a = n.unsigned_abs();
    let mut e = a.ilog2() as i32 - 48;
    if e < -14 {
        return sign | nearest(a, 24) as u16;
    }
    let mut m = nearest(a, (e + 38) as u32);
    if m == 2048 {
        e += 1;
        m = 1024;
    }
    if e > 15 {
        return sign | 0x7c00;
    }
    sign | (((e + 15) as u16) << 10) | (m as u16 - 1024)
}

fn value(w: u16) -> f64 {
    if w & 0x7c00 == 0x7c00 {
        return if w & 0x8000 == 0 {
            f64::INFINITY
        } else {
            f64::NEG_INFINITY
        };
    }
    if w == 0x8000 {
        return -0.;
    }
    units(w) as f64 / 16777216.
}

fn bits(x: f64) -> u16 {
    crate::output_color::half_bits(x)
}

pub fn first_successor(source: HalfColor, destination: HalfColor) -> Result<HalfColor> {
    if !source.into_iter().chain(destination).all(valid) {
        return Err(Error("finite half source and destination required"));
    }
    let s = source.map(value);
    let d = destination.map(value);
    let inverse = value(bits((1f32 - s[3] as f32) as f64)) as f32;
    Ok(std::array::from_fn(|i| {
        let v = (d[i] as f32 * inverse + s[i] as f32) as f64;
        bits(if i == 3 { v.clamp(0., 1.) } else { v })
    }))
}

pub fn second_successor(
    source: HalfColor,
    dest0: HalfColor,
    dest1: HalfColor,
    mask: u16,
    covered: bool,
) -> Result<(HalfColor, HalfColor)> {
    if !source
        .into_iter()
        .chain(dest0)
        .chain(dest1)
        .chain([mask])
        .all(valid)
        || !(0. ..=1.).contains(&value(mask))
    {
        return Err(Error("finite half colors and unit mask required"));
    }
    if !covered {
        return Ok((dest0, dest1));
    }
    let src = source.map(|w| bits(value(w) * value(mask)));
    let inv = bits(1. - value(src[3]));
    if !src.into_iter().chain([inv]).all(valid) {
        return Err(Error("half source transport overflow"));
    }
    let mut out =
        std::array::from_fn(|i| pack48(units(inv) * units(dest0[i]) + (units(src[i]) << 24)));
    out[3] = bits(value(out[3]).clamp(0., 1.));
    Ok((out, dest1))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn mask_and_secondary_attachment() {
        let s = [0x3800, 0x3400, 0, 0x3800];
        let d = [0x3400, 0x3800, 0x3c00, 0x3c00];
        let other = [0x8000, 1, 0x3c00, 0];
        assert_eq!(
            first_successor(s, d).unwrap(),
            [0x3900, 0x3800, 0x3800, 0x3c00]
        );
        assert_eq!(
            second_successor(s, d, other, 0x3c00, true).unwrap(),
            (first_successor(s, d).unwrap(), other)
        );
        assert_eq!(
            second_successor(s, d, other, 0x3800, false).unwrap(),
            (d, other)
        );
    }
}
