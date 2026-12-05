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
    let (sum, e) = align(taps, mip_weights(kx, ky, 64)?);
    pack(sum, e - 17)
}

fn align(taps: [u16; 4], weights: [u32; 4]) -> (i32, i32) {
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
        return (0, -128);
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
    (sum, common)
}

pub fn mip_weights(kx: u32, ky: u32, r: u32) -> Result<[u32; 4]> {
    if kx > 256 || ky > 256 || r > 64 {
        return Err(Error("invalid half mip weights"));
    }
    let a = ((256 - kx) * (256 - ky) * r + 32) / 64;
    let b = (kx * (256 - ky) * r + 32) / 64;
    Ok([a, b, (256 - kx) * r * 4 - a, kx * r * 4 - b])
}

pub fn trilinear_bits(
    a: [u16; 4],
    b: [u16; 4],
    a_weights: [u32; 2],
    b_weights: [u32; 2],
    r: u32,
) -> Result<u16> {
    if r > 63 || a.iter().chain(b.iter()).any(|w| w & 0x7c00 == 0x7c00) {
        return Err(Error("invalid finite half mip operands"));
    }
    let (sa, ea) = align(a, mip_weights(a_weights[0], a_weights[1], 64 - r)?);
    let (sb, eb) = align(b, mip_weights(b_weights[0], b_weights[1], r)?);
    let e = ea.max(eb);
    let rebase = |s: i32, exp: i32| {
        let shift = e - exp;
        if shift >= 32 {
            0
        } else {
            (s.unsigned_abs() >> shift) as i32 * s.signum()
        }
    };
    pack(rebase(sa, ea) + rebase(sb, eb), e - 17)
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

#[derive(Clone, Debug)]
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
    fn taps(&self, u: f64, v: f64, c: usize) -> Result<([u16; 4], [u32; 2])> {
        if c > 3 {
            return Err(Error("invalid half channel"));
        }
        let (a, b, x) = axis(u, self.width)?;
        let (d, e, y) = axis(v, self.height)?;
        let at = |x, y| self.words[(y * self.width + x) * 4 + c];
        Ok(([at(a, d), at(b, d), at(a, e), at(b, e)], [x, y]))
    }
    pub fn sample_bits(&self, u: f64, v: f64, c: usize) -> Result<u16> {
        let (taps, [x, y]) = self.taps(u, v, c)?;
        blend_bits(taps, x, y)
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

/// Explicit half mip texture with the recovered per-level alignment rule.
#[derive(Clone, Debug)]
pub struct MipTexture {
    levels: Vec<Texture>,
}
impl MipTexture {
    pub fn new(levels: Vec<Texture>) -> Result<Self> {
        if levels.is_empty()
            || levels.len() > 12
            || levels.windows(2).any(|l| {
                l[1].width != (l[0].width / 2).max(1) || l[1].height != (l[0].height / 2).max(1)
            })
        {
            return Err(Error("invalid half mip chain"));
        }
        Ok(Self { levels })
    }
    pub fn dimensions(&self) -> [usize; 2] {
        [self.levels[0].width, self.levels[0].height]
    }
    pub fn sample_bits(&self, u: f64, v: f64, lod: f64, c: usize) -> Result<u16> {
        if !lod.is_finite() {
            return Err(Error("finite mip LOD required"));
        }
        let last = self.levels.len() - 1;
        // Clamp before half conversion; integral endpoints are exactly representable.
        let l = (lod as f32 as f64).clamp(0., last as f64);
        let exp = if l == 0. {
            -24
        } else {
            ((l.log2().floor() as i32).max(-14)) - 10
        };
        let step = 2f64.powi(exp);
        let a = (l / step).floor();
        let fraction = l / step - a;
        let rounded = (a + if fraction > 0.5 || fraction == 0.5 && a % 2. != 0. {
            1.
        } else {
            0.
        }) * step;
        let q = (rounded * 64.).floor() as usize;
        let level = q / 64;
        let r = (q % 64) as u32;
        let (a, aw) = self.levels[level].taps(u, v, c)?;
        if r == 0 {
            return blend_bits(a, aw[0], aw[1]);
        }
        let (b, bw) = self.levels[(level + 1).min(last)].taps(u, v, c)?;
        trilinear_bits(a, b, aw, bw, r)
    }
}

/// Explicit public Metal blit mip model, not the private Glass diamond.
/// Center-aligned source-space Q8 weights, exact dyadic sum, half-away return.
/// The retained witness compares signed zero numerically; ties in spatial
/// quantization use the reference model's nearest-even convention.
pub fn public_blit_half_downsample(
    words: &[u16],
    width: usize,
    height: usize,
) -> Result<(usize, usize, Vec<u16>)> {
    if width == 0
        || height == 0
        || width > 4096
        || height > 4096
        || width.max(height) < 2
        || words.len() != width * height * 4
        || words.iter().any(|b| b & 0x7c00 == 0x7c00)
    {
        return Err(Error("invalid public half mip source"));
    }
    let (w, h) = ((width / 2).max(1), (height / 2).max(1));
    let axis = |i: usize, n: usize, d: usize| {
        let den = 2 * d;
        let num = ((2 * i + 1) * n - d).min((n - 1) * den);
        let lo = num / den;
        let v = (num % den) * 256;
        let q = v / den;
        let r = v % den;
        (
            lo,
            (lo + 1).min(n - 1),
            q + usize::from(2 * r > den || 2 * r == den && q % 2 == 1),
        )
    };
    let integer = |b: u16| -> i64 {
        let e = (b >> 10) & 31;
        let m = i64::from((b & 1023) + if e != 0 { 1024 } else { 0 });
        let v = m << e.saturating_sub(1);
        if b & 32768 != 0 {
            -v
        } else {
            v
        }
    };
    let round = |n: i64| -> u16 {
        if n == 0 {
            return 0;
        }
        let sign = if n < 0 { 32768 } else { 0 };
        let m = n.unsigned_abs();
        let mut e = m.ilog2() as i32 - 40;
        let shift = (e + 30).max(16) as u32;
        let mut s = ((m + (1u64 << (shift - 1))) >> shift) as u16;
        if s == 0 {
            return 0;
        }
        if e < -14 {
            return sign | s;
        }
        if s == 2048 {
            e += 1;
            s = 1024;
        }
        sign | (((e + 15) as u16) << 10) | (s - 1024)
    };
    let mut out = vec![0; w * h * 4];
    for y in 0..h {
        for x in 0..w {
            let (a, b, k) = axis(x, width, w);
            let (d, e, l) = axis(y, height, h);
            let weights = [(256 - k) * (256 - l), k * (256 - l), (256 - k) * l, k * l];
            let indices = [d * width + a, d * width + b, e * width + a, e * width + b];
            for c in 0..4 {
                let sum = (0..4)
                    .map(|i| integer(words[indices[i] * 4 + c]) * weights[i] as i64)
                    .sum();
                out[(y * w + x) * 4 + c] = round(sum);
            }
        }
    }
    Ok((w, h, out))
}
