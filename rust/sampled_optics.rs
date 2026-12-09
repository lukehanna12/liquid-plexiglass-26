//! Explicit sampled-distance optical counterparts, requiring resolved half field
//! and source coordinates/derivatives. Historical analytic routes are unchanged.
use crate::air_foreground::{Point as ForegroundPoint, Uniforms as ForegroundUniforms};
use crate::air_material::EPSILON;
use crate::air_optics::{
    nrh, sampled_sdf_coverage_word_v1, Bleed, Evaluation, MipSource, Point, Uniforms,
};
use crate::{Color, Error, Result, Vec2};
fn finite(v: &[f64]) -> bool {
    v.iter().all(|x| x.is_finite())
}
fn unit(x: f64) -> bool {
    (0. ..=1.).contains(&x)
}
fn sat(x: f64) -> f64 {
    x.clamp(0., 1.)
}
fn snap(x: f64) -> f64 {
    if x.abs() < EPSILON {
        0.
    } else {
        x
    }
}
fn word(w: u16) -> Result<f64> {
    if w & 0x7c00 == 0x7c00 {
        return Err(Error("finite geometry word required"));
    }
    Ok(decode_bgra_half(w & 0x7fff) * if w & 0x8000 != 0 { -1. } else { 1. })
}
/// Resolved sampled SDF geometry, source UV and background half derivative width.
pub fn evaluate_sampled_background_v1(
    uv: Vec2,
    field: [u16; 4],
    shadow: [u16; 2],
    width: u16,
    u: &Uniforms,
    source: &MipSource,
    b: &Bleed,
    inverse: [f64; 4],
    wide: bool,
) -> Result<Evaluation> {
    let p = Point {
        uv,
        normal: [word(field[1])?, word(field[2])?],
        distance: word(field[0])?,
        shadow_distance: word(shadow[0])?,
        coverage: word(sampled_sdf_coverage_word_v1(field[0], width, field[3])?)?,
        shadow_shape_opacity: word(shadow[1])?,
    };
    sampled_background(p, u, source, b, inverse, wide)
}
/// Resolved sampled SDF geometry, source UV and promoted f32 derivative width.
pub fn evaluate_sampled_foreground_v1(
    uv: Vec2,
    field: [u16; 4],
    width: f32,
    u: &ForegroundUniforms,
    source: &MipSource,
) -> Result<Color> {
    if !source.is_native_half() && !source.is_native_bgra8() {
        return Err(Error("native half/BGRA8 source required"));
    }
    let p = ForegroundPoint {
        uv,
        normal: [word(field[1])?, word(field[2])?],
        distance: word(field[0])?,
        field_opacity: word(field[3])?,
        fwidth: f64::from(width),
    };
    sampled_foreground(p, u, |uv, lod| source.sample(uv, lod))
}
fn decode_bgra_half(word: u16) -> f64 {
    let e = (word >> 10) & 31;
    let m = word & 1023;
    if e == 0 {
        f64::from(m) * 2f64.powi(-24)
    } else {
        f64::from(m + 1024) * 2f64.powi(i32::from(e) - 25)
    }
}
fn sampled_background(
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
        || !p.normal.into_iter().all(|v| hv(v) && v.abs() <= 1.0625)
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
        || !(0. ..=1.0625).contains(&p.shadow_shape_opacity)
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
        out.shadow_weight = h(h(poly * p.shadow_shape_opacity) * u.shadow_opacity);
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

fn sampled_foreground(
    p: ForegroundPoint,
    u: &ForegroundUniforms,
    mut sample: impl FnMut(Vec2, f64) -> Result<Color>,
) -> Result<Color> {
    crate::air_foreground::validate(u)?;
    fn h(x: f64) -> f64 {
        let w = crate::output_color::half_bits(x);
        let e = (w >> 10) & 31;
        let m = w & 1023;
        let v = match e {
            0 => f64::from(m) * 2f64.powi(-24),
            31 if m == 0 => f64::INFINITY,
            31 => f64::NAN,
            _ => f64::from(1024 + m) * 2f64.powi(i32::from(e) - 25),
        };
        if w & 0x8000 != 0 {
            -v
        } else {
            v
        }
    }
    let fp = |x: f64| f64::from(x as f32);
    let hf = |x: f32| h(f64::from(x));
    let finite_half = |v: f64| v.is_finite() && h(v) == v;
    let finite_float = |v: f64| v.is_finite() && fp(v) == v;
    if ![p.distance, p.normal[0], p.normal[1], p.field_opacity, u.edr]
        .into_iter()
        .all(finite_half)
        || !(0. ..=1.0625).contains(&p.field_opacity)
        || p.normal.iter().any(|v| v.abs() > 1.0625)
        || p.fwidth < 0.
        || !p
            .uv
            .into_iter()
            .chain([p.fwidth])
            .chain(u.displacement_matrix)
            .chain(u.refraction_angle)
            .chain(u.aberration_angle)
            .chain([
                u.refraction_amount,
                u.refraction_inv_height,
                u.refraction_offset,
                u.aberration_amount,
                u.aberration_inv_height,
                u.aberration_offset,
                u.edge_start,
                u.edge_end,
                u.edge_opacity_start,
                u.edge_opacity_end,
            ])
            .all(finite_float)
        || ![
            u.refraction_amount,
            u.refraction_inv_height,
            u.aberration_amount,
            u.aberration_inv_height,
            -p.distance - u.refraction_offset,
            -p.distance - u.aberration_offset,
        ]
        .into_iter()
        .all(|v| h(v).is_finite())
        || !fp(u.edge_end - u.edge_start).is_finite()
        || fp(u.edge_end - u.edge_start) == 0.
    {
        return Err(Error("outside qualified finite foreground state"));
    }
    if p.field_opacity < f64::from(0.001f32) {
        return Ok([0.; 4]);
    }
    let d = p.distance as f32;
    let cov = (-d)
        .mul_add(1. / (p.fwidth as f32).max(0.0001), 0.5)
        .clamp(0., 1.);
    if cov == 0. {
        return Ok([0.; 4]);
    }
    let shift = |a: f64, i: f64, o: f64| {
        let t = h(h(f64::from(-d - o as f32)) * h(i)).clamp(0., 1.);
        let root = h(h(h(2. - t) * t).sqrt());
        h(h(a) - h(a) * root) as f32
    };
    let transform = |a: Vec2| {
        let [nx, ny] = p.normal.map(|v| v as f32);
        let [ax, ay] = a.map(|v| v as f32);
        let x = nx.mul_add(ax, -(ny * ay));
        let y = nx.mul_add(ay, ny * ax);
        let m = u.displacement_matrix.map(|v| v as f32);
        [x.mul_add(m[0], y * m[1]), x.mul_add(m[2], y * m[3])]
    };
    let r = shift(
        u.refraction_amount,
        u.refraction_inv_height,
        u.refraction_offset,
    );
    let a = shift(
        u.aberration_amount,
        u.aberration_inv_height,
        u.aberration_offset,
    );
    let re = transform(u.refraction_angle);
    let ab = transform(u.aberration_angle);
    let center = [
        r.mul_add(re[0], p.uv[0] as f32),
        r.mul_add(re[1], p.uv[1] as f32),
    ];
    let delta = [a * ab[1], a * ab[0]];
    let mut read = |k: f32| -> Result<Color> {
        let v = sample(
            [
                f64::from(k.mul_add(delta[0], center[0])),
                f64::from(k.mul_add(delta[1], center[1])),
            ],
            0.,
        )?;
        if !v.into_iter().all(finite_half) || !unit(v[3]) {
            return Err(Error("finite half foreground sample required"));
        }
        Ok(v)
    };
    let mut acc = [0.; 4];
    let mut add = |i: usize, k: f32, c: Color| {
        let v = if i == 3 {
            c[3]
        } else {
            h(c[i] / c[3].max(EPSILON))
        };
        acc[i] = hf(k.mul_add(v as f32, acc[i] as f32));
    };
    let mut k = 1f32;
    for _ in 0..3 {
        let c = read(k)?;
        add(0, k, c);
        add(1, 1. - k, c);
        add(3, 1., c);
        k -= 1f32 / 3.;
    }
    k = 0.;
    for _ in 0..4 {
        let c = read(-k)?;
        add(1, 1. - k, c);
        add(2, k, c);
        add(3, 1., c);
        k += 1f32 / 3.;
    }
    let alpha = hf(p.field_opacity as f32 * (1f32 / 7.) * cov * acc[3] as f32);
    let z = u.edge_end as f32 - u.edge_start as f32;
    let t = d.mul_add(1. / z, -(u.edge_start as f32) / z).clamp(0., 1.);
    let attenuation = hf(1.
        - (u.edge_opacity_end as f32 - u.edge_opacity_start as f32)
            .mul_add(t, u.edge_opacity_start as f32));
    let a = h(alpha * attenuation);
    let w = [0.5, 0.333251953125, 0.5];
    let out = [
        h(acc[0] * h(h(w[0] * u.edr) * a)),
        h(acc[1] * h(h(w[1] * u.edr) * a)),
        h(acc[2] * h(h(w[2] * u.edr) * a)),
        a,
    ];
    if !finite(&out) {
        return Err(Error("nonfinite finite foreground output"));
    }
    Ok(out)
}
