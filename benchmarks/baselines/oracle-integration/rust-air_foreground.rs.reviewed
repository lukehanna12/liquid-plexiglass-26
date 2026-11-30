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
