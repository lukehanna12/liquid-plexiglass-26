//! Explicit no-bleed LPH AIR continuous real arithmetic, not G14G execution.
use super::*;
use air_material::{composite, Composite, EPSILON};
#[derive(Clone, Copy, Debug)]
pub struct Uniforms {
    pub displacement_matrix: [f64; 4],
    pub face_rows: [[f64; 4]; 3],
    pub shadow_rows: [[f64; 4]; 3],
    pub blur_weights: [f64; 4],
    pub blur_distances: [f64; 4],
    pub inner_amount: f64,
    pub inner_height: f64,
    pub outer_amount: f64,
    pub outer_height: f64,
    pub blur_word: f64,
    pub shadow_amount: f64,
    pub shadow_height: f64,
    pub shadow_distance_offset: f64,
    pub shadow_coverage_scale: f64,
    pub shadow_blur_word: f64,
    pub face_opacity: f64,
    pub shadow_opacity: f64,
    pub shadow_face_opacity: f64,
    pub shadow_base_alpha: f64,
    pub outer_opacity: f64,
    pub outer_start: f64,
    pub outer_end: f64,
    pub complex: bool,
    pub composite: Composite,
}
#[derive(Clone, Copy, Debug)]
pub struct Point {
    pub uv: Vec2,
    pub normal: Vec2,
    pub distance: f64,
    pub shadow_distance: f64,
    pub coverage: f64,
    pub shadow_shape_opacity: f64,
}
#[derive(Clone, Copy, Debug)]
pub struct Evaluation {
    pub rgba: Color,
    pub discarded: bool,
    pub inner_lod: Option<f64>,
    pub outer_lod: Option<f64>,
    pub shadow_lod: Option<f64>,
    pub shadow_weight: f64,
}
fn unit(x: f64) -> bool {
    (0. ..=1.).contains(&x)
}
fn snap(x: f64) -> f64 {
    if x.abs() < EPSILON {
        0.
    } else {
        x
    }
}
pub fn continuous_lod(x: f64) -> Result<f64> {
    let a = if x < 2. { 0.5 * x + 1. } else { x };
    if !x.is_finite() || a <= 0. {
        return Err(Error("outside positive AIR logarithm domain"));
    }
    Ok(a.log2().max(0.))
}
pub fn coverage(distance: f64, fwidth: f64, opacity: f64) -> Result<f64> {
    if !finite(&[distance, fwidth]) || fwidth < 0. || !unit(opacity) {
        return Err(Error("invalid AIR coverage"));
    }
    Ok(opacity * sat(0.5 - distance / fwidth.max(EPSILON)))
}
fn matrix(rows: [[f64; 4]; 3], rgb: [f64; 3], scale: f64) -> [f64; 3] {
    rows.map(|r| scale * (r[0] * rgb[0] + r[1] * rgb[1] + r[2] * rgb[2]) + r[3])
}
// The measured active-window and clock-text terminal ramps are limiting steps.
// Exact equality uses the portable left-side convention.
fn window_blur_step(u: &Uniforms) -> bool {
    let p = u.face_opacity;
    let [a, b, c, d] = u.blur_weights;
    let [x, y, z, w] = u.blur_distances;
    let k = p * (0.2 + 0.3 * p);
    if p > 0.
        && a == p
        && x < y
        && y == -p
        && z == 0.
        && w == 0.
        && c == 0.
        && b > 0.
        && d < 0.
        && (b - (p - k)).abs() <= 0.002 * p
        && (d + k).abs() <= 0.002 * p
    {
        return true;
    }
    u.blur_distances[1..] == [-1., 0., 0.]
        && ((u.blur_distances[0] < -1. && u.blur_weights == [1., 0.5, 0., -0.5])
            || (u.blur_distances[0] == -24. && u.blur_weights == [0.5, -0.5, 0.5, -0.5]))
}
fn distribution(d: f64, u: &Uniforms) -> f64 {
    u.blur_weights[0]
        - (0..3)
            .map(|i| {
                if u.blur_weights[i + 1] == 0. {
                    0.
                } else if u.blur_distances[i + 1] == u.blur_distances[i] {
                    u.blur_weights[i + 1] * f64::from(u8::from(d > u.blur_distances[i]))
                } else {
                    u.blur_weights[i + 1]
                        * sat((d - u.blur_distances[i])
                            / (u.blur_distances[i + 1] - u.blur_distances[i]))
                }
            })
            .sum::<f64>()
}
/// Explicit recovered edge-bleed parameters; no private selector or producer.
#[derive(Clone, Copy, Debug)]
pub struct Bleed {
    pub rows: [[f64; 4]; 3],
    pub darken: Vec2,
    pub amount: f64,
    pub height: f64,
    pub blur_word: f64,
    pub start: f64,
    pub end: f64,
    pub opacity: f64,
}
impl Bleed {
    pub fn validate(&self) -> Result<()> {
        if self.rows.iter().any(|r| !finite(r))
            || !finite(&self.darken)
            || !finite(&[
                self.amount,
                self.height,
                self.blur_word,
                self.start,
                self.end,
                self.opacity,
            ])
            || self.height <= 0.
            || self.blur_word < 0.
            || !unit(self.opacity)
            || (self.start == self.end && self.opacity != 0.)
        {
            return Err(Error("invalid AIR bleed operands"));
        }
        Ok(())
    }
}
pub fn evaluate(
    p: Point,
    u: &Uniforms,
    sampler: impl FnMut(Vec2, f64) -> Result<Color>,
) -> Result<Evaluation> {
    evaluate_background(p, u, sampler, None)
}
pub fn evaluate_background(
    p: Point,
    u: &Uniforms,
    mut sampler: impl FnMut(Vec2, f64) -> Result<Color>,
    bleed: Option<&Bleed>,
) -> Result<Evaluation> {
    if let Some(b) = bleed {
        b.validate()?;
    }
    if !finite(&[
        u.composite.holding_opacity,
        u.composite.holding_start,
        u.composite.holding_end,
        u.composite.holding_white,
        u.composite.clamp_limit,
        u.composite.edr,
    ]) || !unit(u.composite.holding_opacity)
        || u.composite.holding_end < u.composite.holding_start
        || u.composite.edr < 0.
        || !finite(&p.uv)
        || !finite(&p.normal)
        || !finite(&[p.distance, p.shadow_distance])
        || !unit(p.coverage)
        || !unit(p.shadow_shape_opacity)
        || !finite(&u.displacement_matrix)
        || u.face_rows.iter().any(|r| !finite(r))
        || u.shadow_rows.iter().any(|r| !finite(r))
        || !finite(&u.blur_weights)
        || !finite(&u.blur_distances)
        || !finite(&[
            u.inner_amount,
            u.inner_height,
            u.outer_amount,
            u.outer_height,
            u.blur_word,
            u.shadow_amount,
            u.shadow_height,
            u.shadow_distance_offset,
            u.shadow_coverage_scale,
            u.shadow_blur_word,
            u.outer_start,
            u.outer_end,
        ])
        || u.inner_height <= 0.
        || u.outer_height <= 0.
        || u.shadow_height <= 0.
        || u.blur_word < 0.
        || u.shadow_blur_word < 0.
        || u.shadow_coverage_scale < 0.
        || (u.complex && u.outer_opacity > 0. && u.outer_end == u.outer_start)
        || ![
            u.face_opacity,
            u.shadow_opacity,
            u.shadow_face_opacity,
            u.shadow_base_alpha,
            u.outer_opacity,
        ]
        .into_iter()
        .all(unit)
        || u.blur_distances.windows(2).enumerate().any(|(i, w)| {
            w[1] < w[0]
                || w[1] == w[0] && u.blur_weights[i + 1] != 0. && !(i == 2 && window_blur_step(u))
        })
    {
        return Err(Error("invalid explicit AIR operands"));
    }
    let n = [
        u.displacement_matrix[0] * p.normal[0] + u.displacement_matrix[1] * p.normal[1],
        u.displacement_matrix[2] * p.normal[0] + u.displacement_matrix[3] * p.normal[1],
    ];
    let displaced = |d: f64| [p.uv[0] + n[0] * d, p.uv[1] + n[1] * d];
    let mut read = |uv: Vec2, lod: f64| {
        if !finite(&uv) {
            return Err(Error("nonfinite AIR coordinate"));
        }
        let c = sampler(uv, lod)?;
        if !finite(&c) || !unit(c[3]) {
            return Err(Error("invalid source sample"));
        }
        Ok(c)
    };
    let mut out = Evaluation {
        rgba: [0.; 4],
        discarded: false,
        inner_lod: None,
        outer_lod: None,
        shadow_lod: None,
        shadow_weight: 0.,
    };
    let mut shadow = [0.; 4];
    let mut face = [0.; 4];
    if p.coverage < 1. {
        let shift = envelope(
            p.distance + u.shadow_distance_offset,
            u.shadow_amount,
            u.shadow_height,
        )?;
        let t = 4. * sat(0.25 * u.shadow_coverage_scale * p.shadow_distance + 0.5) - 2.;
        let z = t * t;
        let c = [0x1a0du16, 0xa869, 0x3162, 0xb87c, 0x3800].map(|b| {
            let sign = if b & 0x8000 != 0 { -1. } else { 1. };
            sign * (1024 + (b & 1023)) as f64 * 2f64.powi(((b >> 10) & 31) as i32 - 25)
        });
        out.shadow_weight = ((((c[0] * z + c[1]) * z + c[2]) * z + c[3]) * t + c[4])
            * p.shadow_shape_opacity
            * u.shadow_opacity;
        if out.shadow_weight < EPSILON && p.coverage == 0. {
            out.discarded = true;
            return Ok(out);
        }
        let (rgb, alpha) = if u.shadow_face_opacity > EPSILON {
            let l = continuous_lod(u.shadow_blur_word)?;
            out.shadow_lod = Some(l);
            let a = read(displaced(shift), l)?;
            let rgb = [0, 1, 2].map(|i| snap(a[i] / a[3].max(EPSILON)));
            (
                matrix(u.shadow_rows, rgb, u.shadow_face_opacity),
                mix(u.shadow_base_alpha, 1., u.shadow_face_opacity),
            )
        } else {
            (
                [
                    u.shadow_rows[0][3],
                    u.shadow_rows[1][3],
                    u.shadow_rows[2][3],
                ],
                u.shadow_base_alpha,
            )
        };
        shadow = [rgb[0], rgb[1], rgb[2], alpha].map(|v| v * out.shadow_weight);
    }
    if p.coverage > 0. {
        let mut src = if u.complex {
            let shift = envelope(p.distance, u.inner_amount, u.inner_height)?;
            let l = continuous_lod(u.blur_word * distribution(shift + p.distance, u))?;
            out.inner_lod = Some(l);
            let a = read(displaced(shift), l)?;
            [snap(a[0]), snap(a[1]), snap(a[2]), a[3]]
        } else {
            let l = continuous_lod(u.blur_word)?;
            out.inner_lod = Some(l);
            let a = read(p.uv, l)?;
            [snap(a[0]), snap(a[1]), snap(a[2]), a[3]]
        };
        if u.complex && u.outer_opacity > 0. {
            let shift = envelope(p.distance, u.outer_amount, u.outer_height)?;
            let l = continuous_lod(u.blur_word * distribution(shift + p.distance, u))?;
            out.outer_lod = Some(l);
            let a = read(displaced(shift), l)?;
            let b = [snap(a[0]), snap(a[1]), snap(a[2]), a[3]];
            let t =
                u.outer_opacity * sat((p.distance - u.outer_start) / (u.outer_end - u.outer_start));
            src = std::array::from_fn(|i| mix(src[i], b[i], t));
        }
        let rgb = [0, 1, 2].map(|i| src[i] / src[3].max(EPSILON));
        let mapped = matrix(u.face_rows, rgb, 1.);
        face = [
            mix(rgb[0], mapped[0], u.face_opacity),
            mix(rgb[1], mapped[1], u.face_opacity),
            mix(rgb[2], mapped[2], u.face_opacity),
            1.,
        ];
        if let Some(b) = bleed.filter(|b| b.opacity != 0.) {
            let shift = envelope(p.distance, b.amount, b.height)?;
            let a = read(displaced(shift), continuous_lod(b.blur_word)?)?;
            let straight = [0, 1, 2].map(|i| snap(a[i] / a[3].max(EPSILON)));
            let mapped = matrix(b.rows, straight, 1.);
            let t = sat((p.distance - b.start) / (b.end - b.start));
            let dark = b.darken[0]
                * sat(face[0] * 0.2125244140625
                    + face[1] * 0.71533203125
                    + face[2] * 0.07208251953125)
                + b.darken[1];
            let w = dark * dark * t;
            for i in 0..3 {
                face[i] = mix(face[i], mapped[i], w * w * b.opacity);
            }
        }
    }
    out.rgba = composite(
        shadow,
        face,
        p.coverage,
        Composite {
            distance: p.distance,
            ..u.composite
        },
    )?;
    Ok(out)
}

// Decode the nonnegative finite half returned by encoded UNORM sampling.
fn decode_bgra_half(word: u16) -> f64 {
    let e = (word >> 10) & 31;
    let m = word & 1023;
    if e == 0 {
        f64::from(m) * 2f64.powi(-24)
    } else {
        f64::from(m + 1024) * 2f64.powi(i32::from(e) - 25)
    }
}

/// Immutable fixed-source mip lattice with continuous normalized sampling.
#[derive(Clone, Debug)]
pub struct MipSource {
    levels: Vec<(usize, usize, Vec<Color>)>,
    native_half: Option<crate::half_sampler::MipTexture>,
    native_bgra8: Vec<(usize, usize, Vec<u8>)>,
}
impl MipSource {
    pub fn new(levels: Vec<(usize, usize, Vec<Color>)>) -> Result<Self> {
        if levels.is_empty() || levels.len() > 12 {
            return Err(Error("invalid AIR mip count"));
        }
        let mut count = 0usize;
        for (i, (w, h, values)) in levels.iter().enumerate() {
            if *w == 0
                || *h == 0
                || *w > 4096
                || *h > 4096
                || w * h != values.len()
                || values.iter().any(|v| !finite(v) || !unit(v[3]))
            {
                return Err(Error("invalid AIR mip level"));
            }
            count += w * h;
            if count > 16_777_216 {
                return Err(Error("AIR source budget"));
            }
            if i > 0 && (*w != (levels[i - 1].0 / 2).max(1) || *h != (levels[i - 1].1 / 2).max(1)) {
                return Err(Error("inconsistent mip dimensions"));
            }
        }
        Ok(Self {
            levels,
            native_half: None,
            native_bgra8: Vec::new(),
        })
    }
    /// Explicit retained finite RGBA16Float sampling; no inferred native mip producer.
    pub fn from_half_words(levels: Vec<(usize, usize, Vec<u16>)>) -> Result<Self> {
        let mut count = 0usize;
        let mut textures = Vec::new();
        for (w, h, words) in levels {
            let texels = w.checked_mul(h).ok_or(Error("AIR half source budget"))?;
            count = count
                .checked_add(texels)
                .ok_or(Error("AIR half source budget"))?;
            if count > 16_777_216
                || words
                    .chunks_exact(4)
                    .any(|c| c[3] > 0x3c00 && c[3] != 0x8000)
            {
                return Err(Error("invalid AIR half source alpha or budget"));
            }
            textures.push(crate::half_sampler::Texture::new(w, h, words)?);
        }
        Ok(Self {
            levels: Vec::new(),
            native_half: Some(crate::half_sampler::MipTexture::new(textures)?),
            native_bgra8: Vec::new(),
        })
    }
    /// Explicit finite encoded BGRA8Unorm levels, not a native capture producer.
    pub fn from_bgra8_bytes(levels: Vec<(usize, usize, Vec<u8>)>) -> Result<Self> {
        if levels.is_empty() || levels.len() > 12 {
            return Err(Error("invalid BGRA8 mip count"));
        }
        let mut count = 0usize;
        for (i, (w, h, values)) in levels.iter().enumerate() {
            if *w == 0 || *h == 0 || *w > 4096 || *h > 4096 || w * h * 4 != values.len() {
                return Err(Error("invalid BGRA8 mip level"));
            }
            count += w * h;
            if count > 16_777_216 {
                return Err(Error("BGRA8 source budget"));
            }
            if i > 0 && (*w != (levels[i - 1].0 / 2).max(1) || *h != (levels[i - 1].1 / 2).max(1)) {
                return Err(Error("inconsistent BGRA8 mip dimensions"));
            }
        }
        Ok(Self {
            levels: Vec::new(),
            native_half: None,
            native_bgra8: levels,
        })
    }
    pub fn dimensions(&self) -> [usize; 2] {
        if let Some((w, h, _)) = self.native_bgra8.first() {
            return [*w, *h];
        }
        self.native_half
            .as_ref()
            .map(|s| s.dimensions())
            .unwrap_or_else(|| [self.levels[0].0, self.levels[0].1])
    }
    pub fn sample(&self, uv: Vec2, lod: f64) -> Result<Color> {
        if !finite(&uv) || !lod.is_finite() {
            return Err(Error("invalid AIR source coordinate"));
        }
        if !self.native_bgra8.is_empty() {
            let last = self.native_bgra8.len() - 1;
            // Native Float32 shader transport precedes half LOD conversion.
            let z = f64::from(lod as f32).clamp(0., last as f64);
            let word = crate::output_color::half_bits(z);
            let q = (decode_bgra_half(word) * 64.).floor() as usize;
            let a = q / 64;
            let b = (a + 1).min(last);
            let fraction = (q % 64) as u32;
            let weighted = |index: usize, weight: u32, channel: usize| -> Result<u32> {
                let (w, h, bytes) = &self.native_bgra8[index];
                let axis = |u: f64, n: usize| {
                    let x = ((u as f32 * n as f32) as f64 - 0.5).clamp(0., (n - 1) as f64);
                    let a = x.floor() as usize;
                    (
                        a,
                        (a + 1).min(n - 1),
                        ((x - a as f64) * 256. + 0.5).floor() as u32,
                    )
                };
                let (x, x1, p) = axis(uv[0], *w);
                let (y, y1, q) = axis(uv[1], *h);
                let weights = crate::half_sampler::mip_weights(p, q, weight)?;
                let at = |x, y| u32::from(bytes[(y * w + x) * 4 + channel]);
                Ok(at(x, y) * weights[0]
                    + at(x1, y) * weights[1]
                    + at(x, y1) * weights[2]
                    + at(x1, y1) * weights[3])
            };
            let mut out = [0.; 4];
            for (i, channel) in [2, 1, 0, 3].into_iter().enumerate() {
                let code =
                    (weighted(a, 64 - fraction, channel)? + weighted(b, fraction, channel)? + 2048)
                        / 4096;
                out[i] = decode_bgra_half(crate::output_color::half_bits(f64::from(code) / 4080.));
            }
            return Ok(out);
        }
        if let Some(source) = &self.native_half {
            let mut out = [0.; 4];
            for (c, v) in out.iter_mut().enumerate() {
                let w = source.sample_bits(uv[0], uv[1], lod, c)?;
                let sign = if w & 0x8000 != 0 { -1. } else { 1. };
                let e = (w >> 10) & 31;
                let m = w & 1023;
                *v = if e == 0 {
                    sign * f64::from(m) * 2f64.powi(-24)
                } else {
                    sign * f64::from(m + 1024) * 2f64.powi(i32::from(e) - 25)
                };
            }
            return Ok(out);
        }
        let z = lod.clamp(0., (self.levels.len() - 1) as f64);
        let a = z.floor() as usize;
        let b = (a + 1).min(self.levels.len() - 1);
        let t = z - a as f64;
        let read = |i: usize| {
            let (w, h, v) = &self.levels[i];
            let x = (uv[0] * *w as f64 - 0.5).clamp(0., (*w - 1) as f64);
            let y = (uv[1] * *h as f64 - 0.5).clamp(0., (*h - 1) as f64);
            let ix = x.floor() as usize;
            let iy = y.floor() as usize;
            let jx = (ix + 1).min(*w - 1);
            let jy = (iy + 1).min(*h - 1);
            let tx = x - ix as f64;
            let ty = y - iy as f64;
            std::array::from_fn::<f64, 4, _>(|c| {
                mix(
                    mix(v[iy * w + ix][c], v[iy * w + jx][c], tx),
                    mix(v[jy * w + ix][c], v[jy * w + jx][c], tx),
                    ty,
                )
            })
        };
        let x = read(a);
        if a == b || t == 0. {
            return Ok(x);
        }
        let y = read(b);
        Ok(std::array::from_fn(|i| mix(x[i], y[i], t)))
    }
    pub fn evaluate(&self, p: Point, u: &Uniforms) -> Result<Evaluation> {
        evaluate(p, u, |uv, lod| self.sample(uv, lod))
    }
    pub fn evaluate_background(
        &self,
        p: Point,
        u: &Uniforms,
        bleed: Option<&Bleed>,
    ) -> Result<Evaluation> {
        evaluate_background(p, u, |uv, lod| self.sample(uv, lod), bleed)
    }
    pub fn evaluate_foreground(
        &self,
        p: crate::air_foreground::Point,
        u: &crate::air_foreground::Uniforms,
    ) -> Result<Color> {
        crate::air_foreground::evaluate(p, u, |uv, lod| self.sample(uv, lod))
    }
}
