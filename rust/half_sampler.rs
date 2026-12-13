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
    trilinear_weighted(
        a,
        b,
        mip_weights(a_weights[0], a_weights[1], 64 - r)?,
        mip_weights(b_weights[0], b_weights[1], r)?,
    )
}

// The caller has already validated the finite words and Q16 weights.
fn trilinear_weighted(a: [u16; 4], b: [u16; 4], wa: [u32; 4], wb: [u32; 4]) -> Result<u16> {
    let (sa, ea) = align(a, wa);
    let (sb, eb) = align(b, wb);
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
    pub fn dimensions(&self) -> [usize; 2] { [self.width, self.height] }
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
    // Borrowed immutable texture: constructor has validated every half word.
    fn footprint(&self, u: f64, v: f64, r: u32) -> Result<([usize; 4], [u32; 4])> {
        let (a, b, x) = axis(u, self.width)?;
        let (d, e, y) = axis(v, self.height)?;
        let indices = [
            d * self.width + a,
            d * self.width + b,
            e * self.width + a,
            e * self.width + b,
        ]
        .map(|i| i * 4);
        Ok((indices, mip_weights(x, y, r)?))
    }
    pub fn sample_bits(&self, u: f64, v: f64, c: usize) -> Result<u16> {
        let (taps, [x, y]) = self.taps(u, v, c)?;
        blend_bits(taps, x, y).map(texture_word)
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
    fn lod_parts(&self, lod: f64) -> Result<(usize, u32)> {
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
        Ok((q / 64, (q % 64) as u32))
    }
    pub fn sample_bits(&self, u: f64, v: f64, lod: f64, c: usize) -> Result<u16> {
        let (level, r) = self.lod_parts(lod)?;
        let last = self.levels.len() - 1;
        let (a, aw) = self.levels[level].taps(u, v, c)?;
        if r == 0 {
            return blend_bits(a, aw[0], aw[1]).map(texture_word);
        }
        let (b, bw) = self.levels[(level + 1).min(last)].taps(u, v, c)?;
        trilinear_bits(a, b, aw, bw, r).map(texture_word)
    }

    // All channels use the same spatial footprint and exact integer weights.
    // No input or output is retained after this sample.
    pub(crate) fn sample_rgba_bits(&self, u: f64, v: f64, lod: f64) -> Result<[u16; 4]> {
        let (level, r) = self.lod_parts(lod)?;
        let a = &self.levels[level];
        let (ia, wa) = a.footprint(u, v, 64 - r)?;
        let mut out = [0; 4];
        if r == 0 {
            for (c, v) in out.iter_mut().enumerate() {
                let (sum, e) = align(ia.map(|i| a.words[i + c]), wa);
                *v = texture_word(pack(sum, e - 17)?);
            }
        } else {
            let b = &self.levels[(level + 1).min(self.levels.len() - 1)];
            let (ib, wb) = b.footprint(u, v, r)?;
            for (c, v) in out.iter_mut().enumerate() {
                *v = texture_word(trilinear_weighted(
                    ia.map(|i| a.words[i + c]),
                    ib.map(|i| b.words[i + c]),
                    wa,
                    wb,
                )?);
            }
        }
        Ok(out)
    }
}

/// One explicitly submitted public Metal blit stage, not a fused multi-level
/// dispatch. Sample at native Float32 center coordinates and canonicalize zero
/// at the destination store. The private Glass diamond is separate.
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
    let xs = (0..w)
        .map(|i| axis(f64::from((i as f32 + 0.5) / w as f32), width))
        .collect::<Result<Vec<_>>>()?;
    let ys = (0..h)
        .map(|i| axis(f64::from((i as f32 + 0.5) / h as f32), height))
        .collect::<Result<Vec<_>>>()?;
    let mut out = vec![0; w * h * 4];
    for (y, &(d, e, l)) in ys.iter().enumerate() {
        for (x, &(a, b, k)) in xs.iter().enumerate() {
            let indices = [d * width + a, d * width + b, e * width + a, e * width + b];
            let weights = mip_weights(k, l, 64)?;
            for c in 0..4 {
                let (sum, exponent) = align(indices.map(|j| words[j * 4 + c]), weights);
                out[(y * w + x) * 4 + c] = texture_word(pack(sum, exponent - 17)?);
            }
        }
    }
    Ok((w, h, out))
}

fn texture_word(w: u16) -> u16 {
    if w & 0x7fff == 0 {
        0
    } else {
        w
    }
}

#[cfg(test)]
mod shared_sampling_tests {
    use super::*;
    use std::hint::black_box;
    use std::time::Instant;

    #[test]
    fn shared_half_rgba_exact() {
        let mut seed = 0x47ed10a2u32;
        let mut random = || {
            seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
            seed
        };
        let mut levels = Vec::new();
        for (w, h) in [(65, 35), (32, 17), (16, 8), (8, 4), (4, 2), (2, 1), (1, 1)] {
            let words = (0..w * h * 4)
                .map(|i| {
                    let r = random();
                    if i % 13 == 0 {
                        [0, 0x8000, 1, 0x8001, 0x7bff, 0xfbff][i % 6]
                    } else {
                        (r % 0x7c00) as u16 | ((r >> 16) as u16 & 0x8000)
                    }
                })
                .collect();
            levels.push(Texture::new(w, h, words).unwrap());
        }
        let source = MipTexture::new(levels).unwrap();
        let mut points = Vec::new();
        for i in 0..32768 {
            let u = f64::from(random()) / f64::from(u32::MAX) * 1.5 - 0.25;
            let v = f64::from(random()) / f64::from(u32::MAX) * 1.5 - 0.25;
            let lod = if i % 4 == 0 {
                (i % 7) as f64
            } else {
                f64::from(random()) / f64::from(u32::MAX) * 8.0 - 1.0
            };
            points.push((u, v, lod));
        }
        let scalar = |u, v, lod| -> Result<[u16; 4]> {
            let mut out = [0; 4];
            for (c, w) in out.iter_mut().enumerate() {
                *w = source.sample_bits(u, v, lod, c)?;
            }
            Ok(out)
        };
        for &(u, v, lod) in &points {
            let old = scalar(u, v, lod);
            let new = source.sample_rgba_bits(u, v, lod);
            match (old, new) {
                (Ok(a), Ok(b)) => assert_eq!(a, b, "{u} {v} {lod}"),
                (Err(a), Err(b)) => assert_eq!(format!("{a:?}"), format!("{b:?}")),
                (a, b) => panic!("sample error mismatch {a:?} {b:?}"),
            }
        }
        for (u, v, lod) in [
            (f64::NAN, 0., 0.),
            (0., f64::INFINITY, 1.),
            (0., 0., f64::NAN),
        ] {
            assert_eq!(
                format!("{:?}", scalar(u, v, lod)),
                format!("{:?}", source.sample_rgba_bits(u, v, lod))
            );
        }
        // Independent original single-level scalar route.
        let t = &source.levels[0];
        let (w, h, out) = public_blit_half_downsample(&t.words, t.width, t.height).unwrap();
        for y in 0..h {
            for x in 0..w {
                let u = f64::from((x as f32 + 0.5) / w as f32);
                let v = f64::from((y as f32 + 0.5) / h as f32);
                for c in 0..4 {
                    assert_eq!(out[(y * w + x) * 4 + c], t.sample_bits(u, v, c).unwrap());
                }
            }
        }
        if std::env::var_os("LP_BENCH").is_some() {
            let mut timings = [Vec::new(), Vec::new()];
            for round in 0..9 {
                for k in if round % 2 == 0 { [0, 1] } else { [1, 0] } {
                    let t = Instant::now();
                    for &(u, v, lod) in &points {
                        black_box(if k == 0 {
                            scalar(u, v, lod)
                        } else {
                            source.sample_rgba_bits(u, v, lod)
                        })
                        .ok();
                    }
                    timings[k].push(t.elapsed().as_secs_f64() * 1e3);
                }
            }
            println!("LP_RUST_HALF {timings:?}");
        }
    }
}
