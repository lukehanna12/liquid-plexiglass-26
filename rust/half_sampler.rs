//! Finite M2/G14G half texture sampler arithmetic; not a native shader proof.
use super::{Error, Result};

fn log2i(x: u32) -> i32 {
    x.ilog2() as i32
}

fn round_shift(x: u32, n: i32) -> u32 {
    if n <= 0 {
        x << (-n as u32)
    } else if n >= 32 {
        0
    } else {
        (x + (1 << (n - 1))) >> n
    }
}

fn pack(sum: i32, scale: i32) -> Result<u16> {
    if sum == 0 {
        return Ok(0);
    }
    let sign = if sum < 0 { 0x8000 } else { 0 };
    let m = sum.unsigned_abs();
    let mut e = log2i(m) + scale;
    if e < -14 {
        return Ok(sign | round_shift(m, -(scale + 24)) as u16);
    }
    let mut sig = round_shift(m, e - scale - 10);
    if sig == 2048 {
        e += 1;
        sig = 1024;
    }
    if e > 15 {
        return Err(Error("unexpected half sampler overflow"));
    }
    Ok(sign | (((e + 15) as u16) << 10) | ((sig - 1024) as u16))
}

/// Inputs are exact binary16 words; kx and ky are unsigned Q8 weights.
pub fn blend_bits(taps: [u16; 4], kx: u32, ky: u32) -> Result<u16> {
    if kx > 256 || ky > 256 || taps.iter().any(|b| b & 0x7c00 == 0x7c00) {
        return Err(Error("finite half words and Q8 weights required"));
    }
    let weights = [
        (256 - kx) * (256 - ky),
        kx * (256 - ky),
        (256 - kx) * ky,
        kx * ky,
    ];
    let mut products = [0u32; 4];
    let mut exponents = [0i32; 4];
    let mut common = -128;
    for i in 0..4 {
        let b = taps[i];
        let e = ((b >> 10) & 31) as i32;
        let m = (b & 1023) as u32 + if e == 0 { 0 } else { 1024 };
        let w = weights[i];
        if m == 0 || w == 0 {
            continue;
        }
        let scale = if e == 0 { -24 } else { e - 25 };
        products[i] = m * w;
        exponents[i] = scale;
        common = common.max(scale + log2i(m) + log2i(w) - 16);
    }
    if common == -128 {
        return Ok(0);
    }
    let mut sum = 0i32;
    for i in 0..4 {
        if products[i] == 0 {
            continue;
        }
        let shift = exponents[i] + 1 - common;
        let v = if shift >= 0 {
            products[i] << (shift as u32)
        } else if shift <= -32 {
            0
        } else {
            products[i] >> (-shift as u32)
        } as i32;
        sum += if taps[i] & 0x8000 != 0 { -v } else { v };
    }
    pack(sum, common - 17)
}

/// Native coordinate witness: f32 multiplication, f32 subtraction, Q8 ties up.
pub fn axis(u: f64, n: usize) -> Result<(usize, usize, u32)> {
    if !u.is_finite() || n == 0 || n > 4096 {
        return Err(Error("invalid normalized half sampler coordinate"));
    }
    let z = (u as f32 * n as f32 - 0.5).clamp(0., (n - 1) as f32);
    if !z.is_finite() {
        return Err(Error("half coordinate transport overflow"));
    }
    let i = z.floor() as usize;
    Ok((
        i,
        (i + 1).min(n - 1),
        ((z - i as f32) * 256.).round() as u32,
    ))
}

pub struct Texture {
    width: usize,
    height: usize,
    words: Vec<u16>,
}
impl Texture {
    pub fn new(width: usize, height: usize, words: Vec<u16>) -> Result<Self> {
        if width == 0
            || height == 0
            || width > 4096
            || height > 4096
            || width.checked_mul(height).and_then(|n| n.checked_mul(4)) != Some(words.len())
            || words.iter().any(|b| b & 0x7c00 == 0x7c00)
        {
            return Err(Error("invalid finite RGBA16Float texture"));
        }
        Ok(Self {
            width,
            height,
            words,
        })
    }
    pub fn sample_bits(&self, u: f64, v: f64, c: usize) -> Result<u16> {
        if c > 3 {
            return Err(Error("invalid half channel"));
        }
        let (a, b, x) = axis(u, self.width)?;
        let (d, e, y) = axis(v, self.height)?;
        let at = |x, y| self.words[(y * self.width + x) * 4 + c];
        blend_bits([at(a, d), at(b, d), at(a, e), at(b, e)], x, y)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn controls() {
        assert_eq!(blend_bits([0x3c00; 4], 123, 87).unwrap(), 0x3c00);
        assert_eq!(blend_bits([0x3c00, 0xbc00, 0, 0], 128, 0).unwrap(), 0);
        assert_eq!(blend_bits([0x0001, 0, 0, 0], 128, 0).unwrap(), 1);
        assert_eq!(axis(0.12548828125, 4).unwrap(), (0, 1, 1));
        assert!(blend_bits([0x7c00; 4], 0, 0).is_err());
    }
}
