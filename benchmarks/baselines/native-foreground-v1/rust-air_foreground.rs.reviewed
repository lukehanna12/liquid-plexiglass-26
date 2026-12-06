//! Continuous counterpart of the retained glass_foreground_lph base AIR.
//! Private operand producer, half execution and SDF coverage inputs remain explicit.
use crate::{air_material::EPSILON, Color, Error, Result, Vec2};

#[derive(Clone, Copy, Debug)]
pub struct Uniforms {
    pub displacement_matrix: [f64; 4],
    pub refraction_amount: f64,
    pub refraction_inv_height: f64,
    pub refraction_offset: f64,
    pub aberration_amount: f64,
    pub aberration_inv_height: f64,
    pub aberration_offset: f64,
    pub refraction_angle: Vec2,
    pub aberration_angle: Vec2,
    pub edge_start: f64,
    pub edge_end: f64,
    pub edge_opacity_start: f64,
    pub edge_opacity_end: f64,
    pub edr: f64,
}
#[derive(Clone, Copy, Debug)]
pub struct Point {
    pub uv: Vec2,
    pub normal: Vec2,
    pub distance: f64,
    pub fwidth: f64,
    pub field_opacity: f64,
}
fn finite(a: &[f64]) -> bool {
    a.iter().all(|x| x.is_finite())
}
fn unit(x: f64) -> bool {
    (0. ..=1.).contains(&x)
}
fn sat(x: f64) -> f64 {
    x.clamp(0., 1.)
}
pub fn validate(u: &Uniforms) -> Result<()> {
    if !finite(&u.displacement_matrix)
        || !finite(&u.refraction_angle)
        || !finite(&u.aberration_angle)
        || !finite(&[
            u.refraction_amount,
            u.refraction_inv_height,
            u.refraction_offset,
            u.aberration_amount,
            u.aberration_inv_height,
            u.aberration_offset,
            u.edge_start,
            u.edge_end,
            u.edr,
        ])
        || u.refraction_inv_height < 0.
        || u.aberration_inv_height < 0.
        || u.edge_start == u.edge_end
        || u.edr < 0.
        || !unit(u.edge_opacity_start)
        || !unit(u.edge_opacity_end)
    {
        return Err(Error("invalid foreground operands"));
    }
    Ok(())
}
/// Exact field and uniform layout, continuous algebra (not native half rounding).
pub fn evaluate(
    p: Point,
    u: &Uniforms,
    mut sample: impl FnMut(Vec2, f64) -> Result<Color>,
) -> Result<Color> {
    validate(u)?;
    if !finite(&p.uv)
        || !finite(&p.normal)
        || !finite(&[p.distance, p.fwidth])
        || p.fwidth < 0.
        || !unit(p.field_opacity)
    {
        return Err(Error("invalid foreground point"));
    }
    if p.field_opacity < f64::from(0.001f32) {
        return Ok([0.; 4]);
    }
    let coverage = sat(0.5 - p.distance / p.fwidth.max(f64::from(0.0001f32)));
    let shift = |amount: f64, inv: f64, offset: f64| {
        let t = sat((-p.distance - offset) * inv);
        amount * (1. - t) * (1. - t) / (1. + (t * (2. - t)).sqrt())
    };
    let transform = |angle: Vec2| {
        let r = [
            p.normal[0] * angle[0] - p.normal[1] * angle[1],
            p.normal[0] * angle[1] + p.normal[1] * angle[0],
        ];
        let m = u.displacement_matrix;
        [m[0] * r[0] + m[1] * r[1], m[2] * r[0] + m[3] * r[1]]
    };
    let r = transform(u.refraction_angle);
    let a = transform(u.aberration_angle);
    let s = shift(
        u.refraction_amount,
        u.refraction_inv_height,
        u.refraction_offset,
    );
    let t = shift(
        u.aberration_amount,
        u.aberration_inv_height,
        u.aberration_offset,
    );
    let center = [p.uv[0] + s * r[0], p.uv[1] + s * r[1]];
    let delta = [t * a[1], t * a[0]];
    let mut read = |k: f64| -> Result<Color> {
        let c = sample([center[0] + k * delta[0], center[1] + k * delta[1]], 0.)?;
        if !finite(&c) || !unit(c[3]) {
            return Err(Error("invalid foreground sample"));
        }
        Ok(c)
    };
    let mut accum = [0.; 4];
    let mut k = 1f32;
    for _ in 0..3 {
        let c = read(f64::from(k))?;
        let a = c[3].max(EPSILON);
        accum[0] += f64::from(k) * c[0] / a;
        accum[1] += (1. - f64::from(k)) * c[1] / a;
        accum[3] += c[3];
        k -= 1f32 / 3.;
    }
    k = 0.;
    for _ in 0..4 {
        let c = read(-f64::from(k))?;
        let a = c[3].max(EPSILON);
        accum[1] += (1. - f64::from(k)) * c[1] / a;
        accum[2] += f64::from(k) * c[2] / a;
        accum[3] += c[3];
        k += 1f32 / 3.;
    }
    let alpha = p.field_opacity * f64::from(1f32 / 7.) * coverage * accum[3];
    let t = sat((p.distance - u.edge_start) / (u.edge_end - u.edge_start));
    let attenuation = 1. - (u.edge_opacity_start + (u.edge_opacity_end - u.edge_opacity_start) * t);
    let rgb = [0.5, 0.333251953125, 0.5];
    let out = [
        accum[0] * rgb[0] * u.edr * alpha * attenuation,
        accum[1] * rgb[1] * u.edr * alpha * attenuation,
        accum[2] * rgb[2] * u.edr * alpha * attenuation,
        alpha * attenuation,
    ];
    if !finite(&out) {
        return Err(Error("nonfinite foreground output"));
    }
    Ok(out)
}

/// Explicit finite foreground optical consumer, with caller-supplied half
/// field state and Float32 source coordinates/footprint. The default real
/// arithmetic path is unchanged; this is not automatic capture or SDF proof.
pub fn evaluate_finite(
    p: Point,
    u: &Uniforms,
    mut sample: impl FnMut(Vec2, f64) -> Result<Color>,
) -> Result<Color> {
    validate(u)?;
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
        || !unit(p.field_opacity)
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
    let cov = (0.5f32 - d / (p.fwidth as f32).max(0.0001)).clamp(0., 1.);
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
