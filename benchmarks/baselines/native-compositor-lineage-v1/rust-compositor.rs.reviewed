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

/// Observed RGBA16Float blend descriptor, attachment zero only.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum FiniteBlendMode {
    SourceOver,
    DestinationIn,
}

/// Compose one resolved fragment onto a stored half attachment. The caller
/// supplies raster coverage, source fragment words and the distinct secondary
/// attachment. No automatic geometry or resource selection is implied.
pub fn finite_blend(
    mode: FiniteBlendMode,
    source: HalfColor,
    destination: HalfColor,
    secondary: HalfColor,
    covered: bool,
) -> Result<(HalfColor, HalfColor)> {
    if ![source, destination, secondary]
        .iter()
        .all(|c| c.iter().copied().all(valid) && (0. ..=1.).contains(&value(c[3])))
    {
        return Err(Error("finite half colors with unit alpha required"));
    }
    if !covered {
        return Ok((destination, secondary));
    }
    let out = match mode {
        FiniteBlendMode::SourceOver => first_successor(source, destination)?,
        FiniteBlendMode::DestinationIn => destination.map(|w| bits(value(w) * value(source[3]))),
    };
    if !out.into_iter().all(valid) {
        return Err(Error("finite blend overflow"));
    }
    Ok((out, secondary))
}

/// One finite explicit capture-copy/diamond/downsample chain. Source is the
/// actual finite clamp rectangle, with base relative to that rectangle.
/// No automatic crop, dispatch, or source resource selection is implied.
pub fn finite_capture_mips(
    source: &[u16],
    size: [usize; 2],
    base: [i32; 2],
    mip: [usize; 2],
    no_base: bool,
) -> Result<Vec<Vec<u16>>> {
    let [w, h] = size;
    let [dw, dh] = mip;
    if w == 0
        || h == 0
        || w > 4096
        || h > 4096
        || source.len() != w * h * 4
        || source.iter().any(|&v| !valid(v) || value(v).abs() > 4.)
        || ![dw, dh]
            .into_iter()
            .all(|d| (2..=2048).contains(&d) && d.is_power_of_two())
        || base.iter().any(|&x| !(-32768..=32767).contains(&x))
    {
        return Err(Error("invalid finite capture mip operands"));
    }
    let get = |x: i32, y: i32, c: usize| {
        value(
            source[(y.clamp(0, h as i32 - 1) as usize * w + x.clamp(0, w as i32 - 1) as usize) * 4
                + c],
        )
    };
    let half = |x: f64| value(bits(x));
    fn diamond(tap: impl Fn(i32, i32) -> f64) -> f64 {
        let half = |x| value(bits(x));
        let sum = |g: &[(i32, i32)]| {
            g[1..]
                .iter()
                .fold(tap(g[0].0, g[0].1), |s, &(x, y)| half(s + tap(x, y)))
        };
        let a = sum(&[(0, -2), (-2, 0), (2, 0), (0, 2)]);
        let b = sum(&[(-1, -1), (1, -1), (-1, 1), (1, 1)]);
        let c = sum(&[(0, -1), (-1, 0), (1, 0), (0, 1)]);
        let mut z = half(tap(0, 0) * value(0x2ec0));
        for (v, k) in [(b, 0x2cef), (c, 0x2dc6), (a, 0x2b36)] {
            z = half(z + v * value(k));
        }
        z
    }
    let mut levels = Vec::new();
    if !no_base {
        let mut out = Vec::with_capacity(dw * dh * 16);
        for y in 0..2 * dh {
            for x in 0..2 * dw {
                for c in 0..4 {
                    out.push(bits(get(base[0] + x as i32, base[1] + y as i32, c)));
                }
            }
        }
        levels.push(out);
    }
    let mut out = Vec::with_capacity(dw * dh * 4);
    for y in 0..dh {
        for x in 0..dw {
            for c in 0..4 {
                let z = diamond(|a, b| {
                    let xx = base[0] + 2 * (x as i32 + a);
                    let yy = base[1] + 2 * (y as i32 + b);
                    half(
                        half(
                            half(half(get(xx + 1, yy, c) + get(xx, yy, c)) + get(xx, yy + 1, c))
                                + get(xx + 1, yy + 1, c),
                        ) * 0.25,
                    )
                });
                out.push(if c < 3 && z.abs() < value(0x068e) {
                    0
                } else {
                    bits(z)
                });
            }
        }
    }
    let tex = crate::half_sampler::Texture::new(dw, dh, out.clone())?;
    let mut down = Vec::with_capacity(dw * dh);
    let (nw, nh) = (dw / 2, dh / 2);
    for y in 0..nh {
        for x in 0..nw {
            for c in 0..4 {
                let z = diamond(|a, b| {
                    let u = (x as f32 + a as f32 + 0.5) * (1. / nw as f32);
                    let v = (y as f32 + b as f32 + 0.5) * (1. / nh as f32);
                    // Finite bounded source and dimensions validated above.
                    value(
                        tex.sample_bits(u as f64, v as f64, c)
                            .expect("bounded half sample"),
                    )
                });
                down.push(bits(z));
            }
        }
    }
    levels.push(out);
    levels.push(down);
    Ok(levels)
}
