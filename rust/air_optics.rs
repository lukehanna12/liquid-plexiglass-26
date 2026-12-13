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
/// Explicit resolved half-word coverage candidate, verified on retained
/// sampled-SDF resource/face-only controls; not a sampler or derivative producer.
pub fn sampled_sdf_coverage_word_v1(distance: u16, width: u16, opacity: u16) -> Result<u16> {
    fn decode(w: u16) -> f64 {
        if w & 0x7c00 == 0x7c00 {
            return f64::NAN;
        }
        let a = decode_bgra_half(w & 0x7fff);
        if w & 0x8000 != 0 {
            -a
        } else {
            a
        }
    }
    let (d, w, a) = (decode(distance), decode(width), decode(opacity));
    if !finite(&[d, w, a]) || w < 0. || !(0. ..=1.0625).contains(&a) {
        return Err(Error("outside observed sampled SDF input domain"));
    }
    let qword = crate::output_color::half_bits(-d / w.max(decode(0x068e)));
    let q = if qword & 0x7fff == 0x7c00 {
        if qword & 0x8000 != 0 {
            f64::NEG_INFINITY
        } else {
            f64::INFINITY
        }
    } else {
        decode(qword)
    };
    let c = decode(crate::output_color::half_bits(sat(0.5 + q)));
    let out = crate::output_color::half_bits(a * c);
    if decode(out) > 1. {
        return Err(Error("outside observed sampled SDF coverage domain"));
    }
    Ok(if out == 0x8000 { 0 } else { out })
}
// Explicit exported field/gradient shader operands. Not automatic control geometry.
fn finite_field_half(w: u16) -> Result<f64> {
    if w & 0x7c00 == 0x7c00 {
        return Err(Error("finite half word required"));
    }
    let x = decode_bgra_half(w & 0x7fff);
    Ok(if w & 0x8000 != 0 { -x } else { x })
}
fn field_half_word(x: f64) -> Result<u16> {
    let w = crate::output_color::half_bits(x);
    finite_field_half(w)?;
    Ok(w)
}
pub fn explicit_sdf_field_word_v1(
    point: [u16; 2],
    seed: [u16; 2],
    point_alpha: u16,
    seed_alpha: u16,
    threshold: f32,
    scale: f32,
    bias: f32,
) -> Result<[u16; 4]> {
    let a = finite_field_half(point_alpha)? as f32;
    let b = finite_field_half(seed_alpha)? as f32;
    if ![threshold, scale, bias].iter().all(|v| v.is_finite())
        || !(0. ..=1.).contains(&a)
        || !(0. ..=1.).contains(&b)
    {
        return Err(Error("invalid explicit field operands"));
    }
    let x = f32::from(point[0]) - f32::from(seed[0]);
    let y = f32::from(point[1]) - f32::from(seed[1]);
    let d = (x * x + y * y).sqrt() * if a > threshold { -1. } else { 1. };
    let z = ((d + 0.5) - b) * scale + bias;
    Ok([field_half_word(f64::from(z))?, 0, 0, 0x3c00])
}
pub fn explicit_sdf_gradient_word_v1(
    distance: [u16; 5],
    scale: f32,
    bias: f32,
    normal_scale: f32,
    normal_bias: f32,
) -> Result<[u16; 4]> {
    if ![scale, bias, normal_scale, normal_bias]
        .iter()
        .all(|v| v.is_finite())
    {
        return Err(Error("invalid explicit gradient operands"));
    }
    let [c, l, r, u, d] = distance.map(finite_field_half);
    let (c, l, r, u, d) = (c?, l?, r?, u?, d?);
    let x = r - l;
    let y = u - d;
    let n = (x * x + y * y).sqrt();
    if n <= 0. {
        return Err(Error("degenerate gradient unresolved"));
    }
    let ns = finite_field_half(field_half_word(f64::from(normal_scale))?)?;
    let nb = finite_field_half(field_half_word(f64::from(normal_bias))?)?;
    let lane = |z: f64| -> Result<u16> {
        field_half_word(ns * finite_field_half(field_half_word(z / n)?)? + nb)
    };
    let z = (c as f32) * scale + bias;
    Ok([field_half_word(f64::from(z))?, lane(x)?, lane(y)?, 0x3c00])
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
// Observed LiftPortal zero-width terminal blur intervals.
fn native_lift_blur(u: &Uniforms) -> bool {
    u.blur_distances == [-10., 0., 0., 0.]
        && u.blur_weights == [0., -0.25, -0.35009765625, -0.199951171875]
}
fn air_blur_step(u: &Uniforms, i: usize) -> bool {
    (i == 2 && window_blur_step(u)) || (i >= 1 && native_lift_blur(u))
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
            u.outer_opacity,
        ]
        .into_iter()
        .all(unit)
        || !(unit(u.shadow_base_alpha)
            || native_lift_blur(u)
                && u.shadow_face_opacity == 0.
                && u.shadow_base_alpha == f64::from(1.08_f32)
            || u.shadow_base_alpha == f64::from(1.091428518295288_f32)
                && u.shadow_face_opacity == 0.
                && u.shadow_amount == 14.
                && u.shadow_opacity == 0.0999755859375
                && u.blur_word == 0.
                && u.blur_weights == [0.; 4]
                && u.blur_distances == [-10., 0., 0., 0.]
                && u.shadow_coverage_scale == 0.125
                && u.inner_amount == -14.)
        || u.blur_distances.windows(2).enumerate().any(|(i, w)| {
            w[1] < w[0] || w[1] == w[0] && u.blur_weights[i + 1] != 0. && !air_blur_step(u, i)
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

// Pass 18: explicitly bound half refraction, distinct from continuous AIR.
pub(crate) fn nrh(v: f64) -> f64 {
    let w = crate::output_color::half_bits(v);
    if w & 0x7c00 == 0x7c00 {
        return v.signum() * f64::INFINITY;
    }
    decode_bgra_half(w & 0x7fff) * if w & 0x8000 != 0 { -1. } else { 1. }
}
pub(crate) fn finite_refraction(
    p: Point,
    u: &Uniforms,
    source: &MipSource,
    bleed: &Bleed,
    inverse: Vec2,
    wide: bool,
) -> Result<Evaluation> {
    let h = nrh;
    let f = |x: f64| f64::from(x as f32);
    if (source.native_half.is_none() && !source.is_native_bgra8())
        || u.face_opacity != 0.
        || u.shadow_opacity != 0.
        || u.composite.holding_opacity != 0.
        || u.composite.preserve_hue
        || u.composite.clamp_limit != 1.
        || u.composite.edr != 1.
        || bleed.opacity != 0.
        || !finite(&p.uv)
        || !p.uv.iter().all(|v| f(*v).is_finite())
        || !finite(&inverse)
        || ![p.normal[0], p.normal[1], p.distance, p.coverage]
            .iter()
            .all(|v| v.is_finite() && h(*v) == *v)
        || !unit(p.coverage)
        || [u.inner_amount, u.outer_amount]
            .iter()
            .zip(inverse)
            .any(|(a, i)| *a != 0. && (!h(i).is_finite() || h(i) <= 0.))
        || ![u.inner_amount, u.outer_amount, u.blur_word]
            .iter()
            .chain(u.displacement_matrix.iter())
            .all(|v| h(*v).is_finite())
        || (0..3)
            .any(|i| u.blur_weights[i + 1] != 0. && u.blur_distances[i] == u.blur_distances[i + 1])
    {
        return Err(Error("outside qualified finite refraction state"));
    }
    let mut out = Evaluation {
        rgba: [0.; 4],
        discarded: p.coverage == 0.,
        inner_lod: None,
        outer_lod: None,
        shadow_lod: None,
        shadow_weight: 0.,
    };
    if out.discarded {
        return Ok(out);
    }
    let d = p.distance;
    let n: Vec2 = std::array::from_fn(|i| {
        h(f(f(u.displacement_matrix[2 * i] * p.normal[0])
            + f(u.displacement_matrix[2 * i + 1] * p.normal[1])))
    });
    let ramp = |d: f64, a: f64, b: f64| {
        let den = (b - a) as f32;
        h(f64::from((d as f32).mul_add(1. / den, -(a as f32) / den)).clamp(0., 1.))
    };
    let lod = |v: f64| -> Result<f64> {
        let v = h(v);
        let a = if v < 2. { h(0.5 * v + 1.) } else { v };
        if !a.is_finite() || a <= 0. {
            return Err(Error("finite refraction LOD domain"));
        }
        Ok(h(a.log2()).max(0.))
    };
    let read = |uv: Vec2, z: f64| -> Result<Color> {
        let mut c = source.sample(uv, z)?;
        for v in &mut c[..3] {
            *v = snap(*v);
        }
        Ok(c)
    };
    let lens = |a: f64, inv: f64| -> Result<(Color, f64)> {
        let t = if a == 0. { 0. } else { sat(h(-d * h(inv))) };
        let r = h(h(h(2. - t) * t).sqrt());
        let s = h(h(a) - h(a) * r);
        let q = h(d + s);
        let w = u.blur_weights;
        let ds = u.blur_distances;
        let v: [f64; 3] = std::array::from_fn(|i| {
            if w[i + 1] == 0. {
                0.
            } else {
                h(w[i + 1] * ramp(q, ds[i], ds[i + 1]))
            }
        });
        let z = lod(f(u.blur_word * h(w[0] - h(v[0] + h(v[1] + v[2])))))?;
        Ok((
            read(std::array::from_fn(|i| f(f(p.uv[i]) + n[i] * s)), z)?,
            z,
        ))
    };
    let mut a;
    if u.complex {
        let (v, z) = lens(u.inner_amount, inverse[0])?;
        a = v;
        out.inner_lod = Some(z);
        if u.outer_opacity > 0. {
            let (b, z) = lens(u.outer_amount, inverse[1])?;
            out.outer_lod = Some(z);
            let w = h(u.outer_opacity * ramp(d, u.outer_start, u.outer_end));
            a = std::array::from_fn(|i| {
                if wide {
                    h(a[i] + (b[i] - a[i]) * w)
                } else {
                    h(h(a[i] * (1. - w)) + b[i] * w)
                }
            });
        }
    } else {
        let z = lod(u.blur_word)?;
        a = read(p.uv.map(f), z)?;
        out.inner_lod = Some(z);
    }
    let c = p.coverage;
    out.rgba = std::array::from_fn(|i| {
        if i == 3 {
            c
        } else {
            let straight = h(a[i] / a[3].max(EPSILON));
            let v = h(straight * c);
            h(h(v / c.max(EPSILON)).clamp(-0.75, 1.) * c)
        }
    });
    if !finite(&out.rgba) {
        return Err(Error("nonfinite refraction result"));
    }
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

// Resolved native BGRA8 encoded intensity in Q4 units. All native optical
// callers still return half; the owned public Float32 path is separate.
fn bgra8_q4(levels: &[(usize, usize, Vec<u8>)], uv: Vec2, lod: f64) -> Result<[u32; 4]> {
    let last = levels.len() - 1;
    // Native Float32 shader transport precedes half LOD conversion.
    let z = f64::from(lod as f32).clamp(0., last as f64);
    let q = (decode_bgra_half(crate::output_color::half_bits(z)) * 64.).floor() as usize;
    let a = q / 64;
    let b = (a + 1).min(last);
    let fraction = (q % 64) as u32;
    let weighted = |index: usize, weight: u32| -> Result<[u32; 4]> {
        let (w, h, bytes) = &levels[index];
        bgra8_weighted(*w, *h, bytes, uv, weight)
    };
    let a = weighted(a, 64 - fraction)?;
    let b = weighted(b, fraction)?;
    Ok(std::array::from_fn(|c| (a[c] + b[c] + 2048) / 4096))
}

fn bgra8_weighted(w: usize, h: usize, bytes: &[u8], uv: Vec2, weight: u32) -> Result<[u32; 4]> {
    if weight == 0 {
        return Ok([0; 4]);
    }
    let axis = |u: f64, n: usize| {
        let x = ((u as f32 * n as f32) as f64 - 0.5).clamp(0., (n - 1) as f64);
        let a = x.floor() as usize;
        (
            a,
            (a + 1).min(n - 1),
            ((x - a as f64) * 256. + 0.5).floor() as u32,
        )
    };
    let (x, x1, p) = axis(uv[0], w);
    let (y, y1, q) = axis(uv[1], h);
    let weights = crate::half_sampler::mip_weights(p, q, weight)?;
    let indices = [
        (y * w + x) * 4,
        (y * w + x1) * 4,
        (y1 * w + x) * 4,
        (y1 * w + x1) * 4,
    ];
    Ok(std::array::from_fn(|c| {
        (0..4)
            .map(|j| u32::from(bytes[indices[j] + c]) * weights[j])
            .sum()
    }))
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
    /// Public standalone encoded BGRA8 Float32 texture return, not the native
    /// Glass half optical consumer. The source must be encoded BGRA8Unorm.
    /// Public standalone encoded BGRA8 Float32 texture return, not the native
    /// Glass half optical consumer. The source must be encoded BGRA8Unorm.
    pub fn sample_bgra8_float32(&self, uv: Vec2, lod: f64) -> Result<[f32; 4]> {
        if self.native_bgra8.is_empty() || !finite(&uv) || !lod.is_finite() {
            return Err(Error("invalid resolved BGRA8 Float32 sample"));
        }
        let codes = bgra8_q4(&self.native_bgra8, uv, lod)?;
        Ok([2, 1, 0, 3].map(|c| (f64::from(codes[c]) / 4080.) as f32))
    }
    pub(crate) fn is_native_half(&self) -> bool {
        self.native_half.is_some()
    }
    pub(crate) fn is_native_bgra8(&self) -> bool {
        !self.native_bgra8.is_empty()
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
            let codes = bgra8_q4(&self.native_bgra8, uv, lod)?;
            return Ok([2, 1, 0, 3].map(|c| {
                decode_bgra_half(crate::output_color::half_bits(f64::from(codes[c]) / 4080.))
            }));
        }
        if let Some(source) = &self.native_half {
            let words = source.sample_rgba_bits(uv[0], uv[1], lod)?;
            let mut out = [0.; 4];
            for (w, v) in words.into_iter().zip(out.iter_mut()) {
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

/// One independently submitted public BGRA8Unorm blit stage; not the private
/// Glass diamond or a fused multi-level generation contract.
pub fn public_blit_bgra8_downsample(
    bytes: &[u8],
    width: usize,
    height: usize,
) -> Result<(usize, usize, Vec<u8>)> {
    if width == 0
        || height == 0
        || width > 4096
        || height > 4096
        || width.max(height) < 2
        || bytes.len() != width * height * 4
    {
        return Err(Error("invalid public BGRA8 mip source"));
    }
    let (w, h) = ((width / 2).max(1), (height / 2).max(1));
    let mut out = vec![0; w * h * 4];
    for y in 0..h {
        for x in 0..w {
            let uv = [
                f64::from((x as f32 + 0.5) / w as f32),
                f64::from((y as f32 + 0.5) / h as f32),
            ];
            let codes = bgra8_weighted(width, height, bytes, uv, 64)?.map(|v| (v + 2048) / 4096);
            for c in 0..4 {
                let q = codes[c];
                let v = (f64::from(q) / 4080.) as f32;
                out[(y * w + x) * 4 + c] =
                    (f64::from(v) * 255.).round_ties_even().clamp(0., 255.) as u8;
            }
        }
    }
    Ok((w, h, out))
}

fn decode_encoded_srgb(raw: usize, xr: bool) -> i64 {
    use std::sync::OnceLock;
    static SRGB: OnceLock<[i64; 256]> = OnceLock::new();
    static XR: OnceLock<[i64; 1024]> = OnceLock::new();
    if xr {
        XR.get_or_init(|| {
            std::array::from_fn(|i| {
                (crate::output_color::decode_srgb((i as f64 - 384.) / 510.).expect("finite scalar")
                    * 8192.
                    + 0.5)
                    .floor() as i64
            })
        })[raw]
    } else {
        SRGB.get_or_init(|| {
            std::array::from_fn(|i| {
                (crate::output_color::decode_srgb(i as f64 / 255.).expect("finite scalar") * 4095.
                    + 0.5)
                    .floor() as i64
            })
        })[raw]
    }
}

/// Explicit owned encoded texture sampling, independent of automatic Glass
/// source format selection, premultiplication or color management.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum EncodedFormat {
    Bgra8Unorm,
    Bgra8UnormSrgb,
    Bgra10Xr,
    Bgra10XrSrgb,
}
#[derive(Clone, Debug)]
pub struct EncodedMipTexture {
    format: EncodedFormat,
    levels: Vec<(usize, usize, Vec<u8>)>,
}
impl EncodedMipTexture {
    pub fn new(format: EncodedFormat, levels: Vec<(usize, usize, Vec<u8>)>) -> Result<Self> {
        let xr = matches!(
            format,
            EncodedFormat::Bgra10Xr | EncodedFormat::Bgra10XrSrgb
        );
        if levels.is_empty() || levels.len() > 12 {
            return Err(Error("invalid encoded mip count"));
        }
        let mut total = 0usize;
        for (i, (w, h, bytes)) in levels.iter().enumerate() {
            if *w == 0
                || *h == 0
                || *w > 4096
                || *h > 4096
                || bytes.len() != w * h * if xr { 8 } else { 4 }
                || (i > 0
                    && (*w != (levels[i - 1].0 / 2).max(1) || *h != (levels[i - 1].1 / 2).max(1)))
            {
                return Err(Error("invalid encoded mip dimensions or bytes"));
            }
            total += w * h;
            if total > 16_777_216 || (xr && bytes.iter().step_by(2).any(|b| b & 63 != 0)) {
                return Err(Error("invalid encoded mip budget or XR words"));
            }
        }
        Ok(Self { format, levels })
    }
    fn values(&self, uv: Vec2, lod: f64) -> Result<[f64; 4]> {
        if !finite(&uv) || !lod.is_finite() {
            return Err(Error("finite encoded sample coordinates required"));
        }
        let last = self.levels.len() - 1;
        let l = f64::from(lod as f32).clamp(0., last as f64);
        let q = (decode_bgra_half(crate::output_color::half_bits(l)) * 64.).floor() as usize;
        let a = q / 64;
        let b = (a + 1).min(last);
        let r = (q % 64) as u32;
        let xr = matches!(
            self.format,
            EncodedFormat::Bgra10Xr | EncodedFormat::Bgra10XrSrgb
        );
        let weighted = |i: usize, r: u32| -> Result<[i64; 4]> {
            if r == 0 {
                return Ok([0; 4]);
            }
            let (w, h, bytes) = &self.levels[i];
            let axis = |u: f64, n: usize| {
                let x = (f64::from(u as f32 * n as f32) - 0.5).clamp(0., (n - 1) as f64);
                let a = x.floor() as usize;
                (
                    a,
                    (a + 1).min(n - 1),
                    ((x - a as f64) * 256. + 0.5).floor() as u32,
                )
            };
            let (x, x1, p) = axis(uv[0], *w);
            let (y, y1, q) = axis(uv[1], *h);
            let ws = crate::half_sampler::mip_weights(p, q, r)?;
            let indices = [(x, y), (x1, y), (x, y1), (x1, y1)].map(|(x, y)| (y * w + x) * 4);
            Ok(std::array::from_fn(|c| {
                let shift = if c == 3 {
                    0
                } else {
                    match self.format {
                        EncodedFormat::Bgra8Unorm => 0,
                        EncodedFormat::Bgra8UnormSrgb => 4,
                        EncodedFormat::Bgra10Xr => 3,
                        EncodedFormat::Bgra10XrSrgb => 7,
                    }
                };
                let mut sum = 0i64;
                for (index, weight) in indices.into_iter().zip(ws) {
                    let at = index + c;
                    let raw = if xr {
                        i64::from(u16::from_le_bytes([bytes[at * 2], bytes[at * 2 + 1]]) >> 6)
                    } else {
                        i64::from(bytes[at])
                    };
                    let v = if c == 3 {
                        if xr {
                            raw.clamp(384, 894)
                        } else {
                            raw
                        }
                    } else {
                        match self.format {
                            EncodedFormat::Bgra8Unorm | EncodedFormat::Bgra10Xr => raw,
                            EncodedFormat::Bgra8UnormSrgb => {
                                decode_encoded_srgb(raw as usize, false)
                            }
                            EncodedFormat::Bgra10XrSrgb => decode_encoded_srgb(raw as usize, true),
                        }
                    };
                    sum += (v * i64::from(weight)) >> shift;
                }
                sum
            }))
        };
        let a = weighted(a, 64 - r)?;
        let b = weighted(b, r)?;
        let mut out = [0.; 4];
        for (j, c) in [2, 1, 0, 3].into_iter().enumerate() {
            let sum = a[c] + b[c];
            out[j] = if xr && c == 3 {
                (((sum + 4096) >> 13) - 3072) as f64 / 4080.
            } else {
                match self.format {
                    EncodedFormat::Bgra8Unorm => ((sum + 2048) >> 12) as f64 / 4080.,
                    EncodedFormat::Bgra8UnormSrgb => {
                        ((sum + 2048) >> 12) as f64 / if c == 3 { 4080. } else { 4095. }
                    }
                    EncodedFormat::Bgra10Xr => (((sum + 256) >> 9) - 6144) as f64 / 8160.,
                    EncodedFormat::Bgra10XrSrgb => ((sum + 256) >> 9) as f64 / 8192.,
                }
            };
        }
        Ok(out)
    }
    #[cfg(test)]
    fn values_scalar_reference(&self, uv: Vec2, lod: f64) -> Result<[f64; 4]> {
        if !finite(&uv) || !lod.is_finite() {
            return Err(Error("finite encoded sample coordinates required"));
        }
        let last = self.levels.len() - 1;
        let l = f64::from(lod as f32).clamp(0., last as f64);
        let q = (decode_bgra_half(crate::output_color::half_bits(l)) * 64.).floor() as usize;
        let a = q / 64;
        let b = (a + 1).min(last);
        let r = (q % 64) as u32;
        let xr = matches!(
            self.format,
            EncodedFormat::Bgra10Xr | EncodedFormat::Bgra10XrSrgb
        );
        let weighted = |i: usize, r: u32, c: usize| -> Result<i64> {
            if r == 0 {
                return Ok(0);
            }
            let (w, h, bytes) = &self.levels[i];
            let axis = |u: f64, n: usize| {
                let x = (f64::from(u as f32 * n as f32) - 0.5).clamp(0., (n - 1) as f64);
                let a = x.floor() as usize;
                (
                    a,
                    (a + 1).min(n - 1),
                    ((x - a as f64) * 256. + 0.5).floor() as u32,
                )
            };
            let (x, x1, p) = axis(uv[0], *w);
            let (y, y1, q) = axis(uv[1], *h);
            let ws = crate::half_sampler::mip_weights(p, q, r)?;
            let shift = if c == 3 {
                0
            } else {
                match self.format {
                    EncodedFormat::Bgra8Unorm => 0,
                    EncodedFormat::Bgra8UnormSrgb => 4,
                    EncodedFormat::Bgra10Xr => 3,
                    EncodedFormat::Bgra10XrSrgb => 7,
                }
            };
            let mut sum = 0i64;
            for ((x, y), weight) in [(x, y), (x1, y), (x, y1), (x1, y1)].into_iter().zip(ws) {
                let at = (y * w + x) * 4 + c;
                let raw = if xr {
                    i64::from(u16::from_le_bytes([bytes[at * 2], bytes[at * 2 + 1]]) >> 6)
                } else {
                    i64::from(bytes[at])
                };
                let v = if c == 3 {
                    if xr {
                        raw.clamp(384, 894)
                    } else {
                        raw
                    }
                } else {
                    match self.format {
                        EncodedFormat::Bgra8Unorm | EncodedFormat::Bgra10Xr => raw,
                        EncodedFormat::Bgra8UnormSrgb => decode_encoded_srgb(raw as usize, false),
                        EncodedFormat::Bgra10XrSrgb => decode_encoded_srgb(raw as usize, true),
                    }
                };
                sum += (v * i64::from(weight)) >> shift;
            }
            Ok(sum)
        };
        let mut out = [0.; 4];
        for (j, c) in [2, 1, 0, 3].into_iter().enumerate() {
            let sum = weighted(a, 64 - r, c)? + weighted(b, r, c)?;
            out[j] = if xr && c == 3 {
                (((sum + 4096) >> 13) - 3072) as f64 / 4080.
            } else {
                match self.format {
                    EncodedFormat::Bgra8Unorm => ((sum + 2048) >> 12) as f64 / 4080.,
                    EncodedFormat::Bgra8UnormSrgb => {
                        ((sum + 2048) >> 12) as f64 / if c == 3 { 4080. } else { 4095. }
                    }
                    EncodedFormat::Bgra10Xr => (((sum + 256) >> 9) - 6144) as f64 / 8160.,
                    EncodedFormat::Bgra10XrSrgb => ((sum + 256) >> 9) as f64 / 8192.,
                }
            };
        }
        Ok(out)
    }
    pub fn sample_float32(&self, uv: Vec2, lod: f64) -> Result<[f32; 4]> {
        Ok(self.values(uv, lod)?.map(|x| x as f32))
    }
    pub fn sample_half(&self, uv: Vec2, lod: f64) -> Result<[f64; 4]> {
        let v = self.values(uv, lod)?;
        Ok(std::array::from_fn(|i| {
            let x = v[i];
            if self.format == EncodedFormat::Bgra10XrSrgb && i < 3 {
                let a = x.abs();
                let step = if a == 0. {
                    2f64.powi(-24)
                } else {
                    2f64.powi(((a.log2().floor() as i32) - 10).max(-24))
                };
                x.signum() * (a / step + 0.5).floor() * step
            } else {
                let w = crate::output_color::half_bits(x);
                if w & 0x8000 != 0 {
                    -decode_bgra_half(w)
                } else {
                    decode_bgra_half(w)
                }
            }
        }))
    }
}

/// Independently submitted public BGRA8 sRGB stage using decoded source
/// sampling followed by the retained fixed-target sRGB store conversion.
pub fn public_blit_bgra8_srgb_downsample(
    bytes: &[u8],
    width: usize,
    height: usize,
) -> Result<(usize, usize, Vec<u8>)> {
    if width.max(height) < 2 {
        return Err(Error("invalid public sRGB mip source"));
    }
    let t = EncodedMipTexture::new(
        EncodedFormat::Bgra8UnormSrgb,
        vec![(width, height, bytes.to_vec())],
    )?;
    let w = (width / 2).max(1);
    let h = (height / 2).max(1);
    let mut out = Vec::with_capacity(w * h * 4);
    for y in 0..h {
        for x in 0..w {
            let uv = [
                f64::from(((x as f64 + 0.5) / w as f64) as f32),
                f64::from(((y as f64 + 0.5) / h as f64) as f32),
            ];
            let rgba = t.sample_float32(uv, 0.)?.map(f64::from);
            out.extend_from_slice(&crate::output_color::encode_fixed_output(
                rgba,
                crate::output_color::Format::Bgra8UnormSrgb,
            )?);
        }
    }
    Ok((w, h, out))
}

/// Independently submitted public XR level. The source sampler returns half
/// before the fixed-target store; XR sRGB uses its native midpoint-away rule.
pub fn public_blit_xr_downsample(
    bytes: &[u8],
    width: usize,
    height: usize,
    format: EncodedFormat,
) -> Result<(usize, usize, Vec<u8>)> {
    let target = match format {
        EncodedFormat::Bgra10Xr => crate::output_color::Format::Bgra10Xr,
        EncodedFormat::Bgra10XrSrgb => crate::output_color::Format::Bgra10XrSrgb,
        _ => return Err(Error("invalid public XR mip format")),
    };
    if width.max(height) < 2 {
        return Err(Error("invalid public XR mip source"));
    }
    let t = EncodedMipTexture::new(format, vec![(width, height, bytes.to_vec())])?;
    let w = (width / 2).max(1);
    let h = (height / 2).max(1);
    let mut out = Vec::with_capacity(w * h * 8);
    for y in 0..h {
        for x in 0..w {
            let uv = [
                f64::from(((x as f64 + 0.5) / w as f64) as f32),
                f64::from(((y as f64 + 0.5) / h as f64) as f32),
            ];
            out.extend_from_slice(&crate::output_color::encode_fixed_output(
                t.sample_half(uv, 0.)?,
                target,
            )?);
        }
    }
    Ok((w, h, out))
}

/// Pass19 finite background with explicitly resolved half field state and
/// raw inverse heights. Separate from the continuous and identity-face routes.
pub(crate) fn finite_background(
    p: Point,
    u: &Uniforms,
    source: &MipSource,
    b: &Bleed,
    inverse: [f64; 4],
    wide: bool,
) -> Result<Evaluation> {
    let h = nrh;
    let f = |v: f64| f64::from(v as f32);
    let hv = |v: f64| v.is_finite() && h(v) == v;
    let fv = |v: f64| v.is_finite() && f(v) == v;
    let o = u.composite;
    if (!source.is_native_half() && !source.is_native_bgra8())
        || !inverse
            .into_iter()
            .all(|v| fv(v) && v > 0. && h(v).is_finite() && h(v) > 0.)
        || !p.uv.into_iter().all(|v| fv(v) && v.abs() <= 4096.)
        || !p.normal.into_iter().all(|v| hv(v) && v.abs() <= 1.)
        || ![
            p.distance,
            p.shadow_distance,
            p.coverage,
            p.shadow_shape_opacity,
        ]
        .into_iter()
        .all(hv)
        || p.distance.abs() > 1024.
        || p.shadow_distance.abs() > 1024.
        || !unit(p.coverage)
        || p.shadow_shape_opacity != 1.
        || !u
            .displacement_matrix
            .into_iter()
            .chain([
                u.inner_amount,
                u.outer_amount,
                u.shadow_amount,
                u.blur_word,
                u.shadow_blur_word,
                u.shadow_coverage_scale,
                u.outer_start,
                u.outer_end,
                b.amount,
                b.blur_word,
            ])
            .all(fv)
        || u.displacement_matrix.iter().any(|v| v.abs() > 1.)
        || [u.inner_amount, u.outer_amount, u.shadow_amount, b.amount]
            .iter()
            .any(|v| v.abs() > 64.)
        || u.shadow_coverage_scale > 16.
        || !u
            .face_rows
            .into_iter()
            .flatten()
            .chain(u.shadow_rows.into_iter().flatten())
            .chain(b.rows.into_iter().flatten())
            .all(|v| hv(v) && v.abs() <= 4.)
        || !u
            .blur_weights
            .into_iter()
            .chain(u.blur_distances)
            .chain([
                u.face_opacity,
                u.shadow_opacity,
                u.shadow_face_opacity,
                u.shadow_base_alpha,
                u.outer_opacity,
                u.shadow_distance_offset,
                o.holding_opacity,
                o.holding_start,
                o.holding_end,
                o.holding_white,
                o.clamp_limit,
                o.edr,
                b.start,
                b.end,
                b.opacity,
                b.darken[0],
                b.darken[1],
            ])
            .all(hv)
        || o.edr > 4.
        || o.holding_white < 0.
        || o.holding_white > 4.
        || o.clamp_limit > 4.
        || u.blur_word > 64.
        || u.shadow_blur_word > 64.
        || b.blur_word > 64.
        || u.blur_distances.windows(2).any(|w| w[1] <= w[0])
        || u.complex && u.outer_opacity > 0. && f(u.outer_end - u.outer_start) == 0.
        || b.opacity > 0.
            && (b.start == b.end || !unit(b.darken[1]) || !unit(b.darken[0] + b.darken[1]))
    {
        return Err(Error("outside qualified finite background state"));
    }
    let d = p.distance;
    let cov = p.coverage;
    let n: Vec2 = std::array::from_fn(|i| {
        h(f(f(u.displacement_matrix[2 * i] * p.normal[0])
            + f(u.displacement_matrix[2 * i + 1] * p.normal[1])))
    });
    let ramp = |v: f64, a: f64, b: f64| {
        let span = (b - a) as f32;
        h(f64::from((v as f32).mul_add(1. / span, -(a as f32) / span)).clamp(0., 1.))
    };
    let shift = |v: f64, a: f64, i: f64| {
        let t = sat(h(-v * h(i)));
        h(h(a) - h(a) * h(h(h(2. - t) * t).sqrt()))
    };
    let displaced = |s: f64| std::array::from_fn(|i| f(p.uv[i] + s * n[i]));
    let lod = |v: f64| -> Result<f64> {
        let v = h(v);
        let q = if v < 2. { h(0.5 * v + 1.) } else { v };
        if !q.is_finite() || q <= 0. {
            return Err(Error("finite background LOD domain"));
        }
        Ok(h(q.log2()).max(0.))
    };
    let read = |uv: Vec2, z: f64| -> Result<Color> {
        let a = source.sample(uv, z)?;
        if !a.into_iter().all(hv)
            || !unit(a[3])
            || a[..3].iter().any(|v| v.abs() > 4. * a[3].max(EPSILON))
        {
            return Err(Error("finite background sample outside bounded range"));
        }
        Ok(a)
    };
    let straight = |a: Color, pre: bool| -> [f64; 3] {
        std::array::from_fn(|i| {
            if pre {
                h(snap(a[i]) / a[3].max(EPSILON))
            } else {
                snap(h(a[i] / a[3].max(EPSILON)))
            }
        })
    };
    let dot = |r: [f64; 3], v: [f64; 3]| h(h(h(r[0] * v[0]) + r[1] * v[1]) + r[2] * v[2]);
    let mat = |rows: [[f64; 4]; 3], v: [f64; 3], scale: f64| {
        rows.map(|r| h(dot([r[0], r[1], r[2]], v) * scale + r[3]))
    };
    let mix = |a: f64, b: f64, w: f64| {
        if wide {
            h(a + (b - a) * w)
        } else {
            h(h(a * (1. - w)) + b * w)
        }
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
    if cov < 1. {
        let t = h(h(4.
            * sat(h(h(
                0.25 * h(f(u.shadow_coverage_scale * p.shadow_distance))
            ) + 0.5)))
            - 2.);
        let z = h(t * t);
        let q = [0x1a0d, 0xa869, 0x3162, 0xb87c, 0x3800]
            .map(|w| decode_bgra_half(w & 0x7fff) * if w & 0x8000 != 0 { -1. } else { 1. });
        let poly = h(h(h(h(q[0] * z + q[1]) * z + q[2]) * z + q[3]) * t + q[4]);
        out.shadow_weight = h(poly * u.shadow_opacity);
        if out.shadow_weight < EPSILON && cov == 0. {
            out.discarded = true;
            return Ok(out);
        }
        let mut rgb = u.shadow_rows.map(|r| r[3]);
        let mut alpha = u.shadow_base_alpha;
        if u.shadow_face_opacity > EPSILON {
            let z = lod(u.shadow_blur_word)?;
            out.shadow_lod = Some(z);
            let a = read(
                displaced(shift(
                    h(d + u.shadow_distance_offset),
                    u.shadow_amount,
                    inverse[2],
                )),
                z,
            )?;
            rgb = mat(u.shadow_rows, straight(a, false), u.shadow_face_opacity);
            alpha = mix(alpha, 1., u.shadow_face_opacity);
        }
        shadow = [rgb[0], rgb[1], rgb[2], alpha].map(|v| h(v * out.shadow_weight));
    }
    if cov > 0. {
        let lens = |a: f64, i: f64| -> Result<(Color, f64)> {
            let s = shift(d, a, i);
            let q = h(d + s);
            let w = u.blur_weights;
            let ds = u.blur_distances;
            let r: [f64; 3] = std::array::from_fn(|i| h(w[i + 1] * ramp(q, ds[i], ds[i + 1])));
            let z = lod(f(u.blur_word * h(w[0] - h(r[0] + h(r[1] + r[2])))))?;
            let mut a = read(displaced(s), z)?;
            for v in &mut a[..3] {
                *v = snap(*v);
            }
            Ok((a, z))
        };
        let mut a;
        if u.complex {
            let (v, z) = lens(u.inner_amount, inverse[0])?;
            a = v;
            out.inner_lod = Some(z);
            if u.outer_opacity > 0. {
                let (b, z) = lens(u.outer_amount, inverse[1])?;
                out.outer_lod = Some(z);
                let w = h(u.outer_opacity * ramp(d, u.outer_start, u.outer_end));
                a = std::array::from_fn(|i| mix(a[i], b[i], w));
            }
        } else {
            let z = lod(u.blur_word)?;
            out.inner_lod = Some(z);
            a = read(p.uv, z)?;
        }
        let v = straight(a, true);
        let m = mat(u.face_rows, v, 1.);
        face = [
            mix(v[0], m[0], u.face_opacity),
            mix(v[1], m[1], u.face_opacity),
            mix(v[2], m[2], u.face_opacity),
            1.,
        ];
        if b.opacity > 0. {
            let a = read(displaced(shift(d, b.amount, inverse[3])), lod(b.blur_word)?)?;
            let m = mat(b.rows, straight(a, false), 1.);
            let luma = [0x32cd, 0x39b9, 0x2c9d].map(decode_bgra_half);
            let dark =
                h(h(b.darken[0] * sat(dot([face[0], face[1], face[2]], luma))) + b.darken[1]);
            let q = h(h(dark * dark) * ramp(d, b.start, b.end));
            let w = h(h(q * q) * b.opacity);
            for i in 0..3 {
                face[i] = mix(face[i], m[i], w);
            }
        }
    }
    let mut m: Color = std::array::from_fn(|i| mix(shadow[i], face[i], cov));
    if o.holding_opacity > 0. {
        let t = if d < o.holding_start {
            1.
        } else if d >= o.holding_end {
            0.
        } else {
            mix(
                1.,
                0.,
                h(h(d - o.holding_start) / h(o.holding_end - o.holding_start)),
            )
        };
        let a = h(sat(m[3]));
        let den = m[3].max(EPSILON);
        let candidate = [
            h(h(h(o.holding_white * a) * m[0]) / den),
            h(h(h(o.holding_white * a) * m[1]) / den),
            h(h(h(o.holding_white * a) * m[2]) / den),
            a,
        ];
        let w = h(t * o.holding_opacity);
        m = std::array::from_fn(|i| mix(m[i], candidate[i], w));
    }
    if o.clamp_limit > 0. {
        let a = m[3];
        let mut rgb = [0, 1, 2].map(|i| h(m[i] / a.max(EPSILON)));
        if o.preserve_hue {
            let peak = rgb[0].max(rgb[1]).max(rgb[2]);
            if peak > o.clamp_limit {
                let w = h(o.clamp_limit / peak);
                rgb = rgb.map(|v| h(v * w));
            }
        } else {
            rgb = rgb.map(|v| v.clamp(-0.75, o.clamp_limit));
        }
        m = [h(rgb[0] * a), h(rgb[1] * a), h(rgb[2] * a), a];
    }
    out.rgba = [h(m[0] * o.edr), h(m[1] * o.edr), h(m[2] * o.edr), m[3]];
    if !finite(&out.rgba) {
        return Err(Error("nonfinite finite background output"));
    }
    Ok(out)
}

#[cfg(test)]
mod shared_encoded_sampling_tests {
    use super::*;
    use std::hint::black_box;
    use std::time::Instant;

    #[test]
    fn shared_encoded_rgba_exact() {
        let mut seed = 0x71a4ef63u32;
        let mut random = || {
            seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
            seed
        };
        let points: Vec<_> = (0..32768)
            .map(|i| {
                let u = f64::from(random()) / f64::from(u32::MAX) * 1.6 - 0.3;
                let v = f64::from(random()) / f64::from(u32::MAX) * 1.6 - 0.3;
                let lod = if i % 4 == 0 {
                    (i % 6) as f64
                } else {
                    f64::from(random()) / f64::from(u32::MAX) * 7.0 - 1.0
                };
                ([u, v], lod)
            })
            .collect();
        for format in [
            EncodedFormat::Bgra8Unorm,
            EncodedFormat::Bgra8UnormSrgb,
            EncodedFormat::Bgra10Xr,
            EncodedFormat::Bgra10XrSrgb,
        ] {
            let xr = matches!(
                format,
                EncodedFormat::Bgra10Xr | EncodedFormat::Bgra10XrSrgb
            );
            let mut levels = Vec::new();
            for (w, h) in [(65, 35), (32, 17), (16, 8), (8, 4), (4, 2), (2, 1), (1, 1)] {
                let mut bytes = Vec::new();
                for i in 0..w * h * 4 {
                    let n = random();
                    if xr {
                        let v = if i % 11 == 0 {
                            [0, 384, 894, 1023][i % 4]
                        } else {
                            n & 1023
                        };
                        bytes.extend_from_slice(&((v as u16) << 6).to_le_bytes());
                    } else {
                        bytes.push(n as u8);
                    }
                }
                levels.push((w, h, bytes));
            }
            let source = EncodedMipTexture::new(format, levels).unwrap();
            for &(uv, lod) in &points {
                let old = source
                    .values_scalar_reference(uv, lod)
                    .unwrap()
                    .map(f64::to_bits);
                let new = source.values(uv, lod).unwrap().map(f64::to_bits);
                assert_eq!(old, new, "{format:?} {uv:?} {lod}");
            }
            assert!(source.values([f64::NAN, 0.], 0.).is_err());
            assert!(source.values([0., 0.], f64::INFINITY).is_err());
            if std::env::var_os("LP_BENCH").is_some() {
                let mut timings = [Vec::new(), Vec::new()];
                for round in 0..9 {
                    for k in if round % 2 == 0 { [0, 1] } else { [1, 0] } {
                        let t = Instant::now();
                        for &(uv, lod) in &points {
                            black_box(if k == 0 {
                                source.values_scalar_reference(uv, lod)
                            } else {
                                source.values(uv, lod)
                            })
                            .unwrap();
                        }
                        timings[k].push(t.elapsed().as_secs_f64() * 1e3);
                    }
                }
                println!("LP_RUST_ENCODED {format:?} {timings:?}");
            }
        }
        for (width, height) in [(65, 35), (1, 17), (18, 1), (2, 2)] {
            let bytes: Vec<u8> = (0..width * height * 4).map(|_| random() as u8).collect();
            let (w, h, got) = public_blit_bgra8_downsample(&bytes, width, height).unwrap();
            let levels = [(width, height, bytes)];
            for y in 0..h {
                for x in 0..w {
                    let uv = [
                        f64::from((x as f32 + 0.5) / w as f32),
                        f64::from((y as f32 + 0.5) / h as f32),
                    ];
                    let codes = bgra8_q4(&levels, uv, 0.).unwrap();
                    for c in 0..4 {
                        let expected = (f64::from((f64::from(codes[c]) / 4080.) as f32) * 255.)
                            .round_ties_even()
                            .clamp(0., 255.) as u8;
                        assert_eq!(got[(y * w + x) * 4 + c], expected);
                    }
                }
            }
        }
    }
}

#[cfg(test)]
mod shared_encoded_boundary_tests {
    use super::*;
    use std::{hint::black_box, time::Instant};

    #[test]
    fn all_encoded_formats_share_exact_footprints() {
        let mut state = 0x179b30adu32;
        let mut next = || {
            state = state.wrapping_mul(1664525).wrapping_add(1013904223);
            state
        };
        let points: Vec<_> = (0..32768)
            .map(|i| {
                let u = f64::from(next()) / f64::from(u32::MAX) * 1.5 - 0.25;
                let v = f64::from(next()) / f64::from(u32::MAX) * 1.5 - 0.25;
                let lod = if i % 4 == 0 {
                    (i % 7) as f64
                } else {
                    f64::from(next()) / f64::from(u32::MAX) * 8.0 - 1.0
                };
                ([u, v], lod)
            })
            .collect();
        for format in [
            EncodedFormat::Bgra8Unorm,
            EncodedFormat::Bgra8UnormSrgb,
            EncodedFormat::Bgra10Xr,
            EncodedFormat::Bgra10XrSrgb,
        ] {
            let xr = matches!(
                format,
                EncodedFormat::Bgra10Xr | EncodedFormat::Bgra10XrSrgb
            );
            let levels = [(65, 35), (32, 17), (16, 8), (8, 4), (4, 2), (2, 1), (1, 1)]
                .into_iter()
                .map(|(w, h)| {
                    let mut bytes = Vec::new();
                    for i in 0..w * h * 4 {
                        let r = next();
                        if xr {
                            let code = if i % 11 == 0 {
                                [0, 384, 894, 1023][i % 4]
                            } else {
                                (r >> 16) as u16 & 1023
                            };
                            bytes.extend_from_slice(&(code << 6).to_le_bytes());
                        } else {
                            bytes.push((r >> 24) as u8);
                        }
                    }
                    (w, h, bytes)
                })
                .collect();
            let source = EncodedMipTexture::new(format, levels).unwrap();
            for &(uv, lod) in &points {
                assert_eq!(
                    source.values(uv, lod).unwrap().map(f64::to_bits),
                    source
                        .values_scalar_reference(uv, lod)
                        .unwrap()
                        .map(f64::to_bits),
                    "{format:?} {uv:?} {lod}"
                );
            }
            for (uv, lod) in [
                ([f64::NAN, 0.], 0.),
                ([0., f64::INFINITY], 1.),
                ([0., 0.], f64::NAN),
            ] {
                assert_eq!(
                    format!("{:?}", source.values(uv, lod)),
                    format!("{:?}", source.values_scalar_reference(uv, lod))
                );
            }
            if std::env::var_os("LP_BENCH").is_some() {
                let mut timings = [Vec::new(), Vec::new()];
                for round in 0..9 {
                    for k in if round % 2 == 0 { [0, 1] } else { [1, 0] } {
                        let t = Instant::now();
                        for &(uv, lod) in &points {
                            black_box(if k == 0 {
                                source.values_scalar_reference(uv, lod)
                            } else {
                                source.values(uv, lod)
                            })
                            .unwrap();
                        }
                        timings[k].push(t.elapsed().as_secs_f64() * 1e3);
                    }
                }
                println!("LP_RUST_ENCODED {format:?} {timings:?}");
            }
        }
    }

    #[test]
    fn borrowed_bgra8_blit_matches_original_sampling() {
        let mut seed = 0x812314u32;
        for (w, h) in [(65, 35), (32, 17), (1, 7), (7, 1), (2, 2)] {
            let bytes: Vec<_> = (0..w * h * 4)
                .map(|_| {
                    seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
                    (seed >> 24) as u8
                })
                .collect();
            let (dw, dh, out) = public_blit_bgra8_downsample(&bytes, w, h).unwrap();
            let source = [(w, h, bytes)];
            for y in 0..dh {
                for x in 0..dw {
                    let uv = [
                        f64::from((x as f32 + 0.5) / dw as f32),
                        f64::from((y as f32 + 0.5) / dh as f32),
                    ];
                    let q = bgra8_q4(&source, uv, 0.).unwrap();
                    for c in 0..4 {
                        let v = (f64::from(q[c]) / 4080.) as f32;
                        let expected =
                            (f64::from(v) * 255.).round_ties_even().clamp(0., 255.) as u8;
                        assert_eq!(out[(y * dw + x) * 4 + c], expected);
                    }
                }
            }
        }
    }
}
