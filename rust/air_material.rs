//! Continuous no-bleed LPH AIR face and output algebra, not native GPU equivalence.
use super::*;
pub const EPSILON: f64 = 1678.0 / 16777216.0;
pub fn face(src: Color, rows: [[f64; 4]; 3], opacity: f64) -> Result<Color> {
    if !finite(&src) || rows.iter().any(|r| !finite(r)) || !(0. ..=1.).contains(&opacity) {
        return Err(Error("invalid AIR face"));
    }
    let a = src[3].max(EPSILON);
    let rgb = [0, 1, 2].map(|i| {
        if src[i].abs() < EPSILON {
            0.
        } else {
            src[i] / a
        }
    });
    let mut out = [0.; 4];
    out[3] = 1.;
    for i in 0..3 {
        out[i] = if opacity == 0. {
            rgb[i]
        } else {
            mix(
                rgb[i],
                rows[i][0] * rgb[0] + rows[i][1] * rgb[1] + rows[i][2] * rgb[2] + rows[i][3],
                opacity,
            )
        }
    }
    Ok(out)
}
pub fn background(src: Color, rows: [[f64; 4]; 3]) -> Result<Color> {
    let mut out = face(src, rows, 1.)?;
    for c in &mut out[..3] {
        *c = c.clamp(-0.75, 1.);
    }
    Ok(out)
}

/// Explicit no-bleed LPH composite operands, not inferred public state.
#[derive(Clone, Copy, Debug)]
pub struct Composite {
    pub distance: f64,
    pub holding_opacity: f64,
    pub holding_start: f64,
    pub holding_end: f64,
    pub holding_white: f64,
    pub clamp_limit: f64,
    pub preserve_hue: bool,
    pub edr: f64,
}
impl Default for Composite {
    fn default() -> Self {
        Self {
            distance: 0.,
            holding_opacity: 0.,
            holding_start: 0.,
            holding_end: 0.,
            holding_white: 1.,
            clamp_limit: 0.,
            preserve_hue: false,
            edr: 1.,
        }
    }
}
pub fn composite(shadow: Color, face: Color, coverage: f64, s: Composite) -> Result<Color> {
    if !finite(&shadow)
        || !finite(&face)
        || !finite(&[
            coverage,
            s.distance,
            s.holding_opacity,
            s.holding_start,
            s.holding_end,
            s.holding_white,
            s.clamp_limit,
            s.edr,
        ])
        || !(0. ..=1.).contains(&coverage)
        || !(0. ..=1.).contains(&s.holding_opacity)
        || s.holding_end < s.holding_start
        || s.edr < 0.
    {
        return Err(Error("invalid AIR composite"));
    }
    let mut m: Color = std::array::from_fn(|i| mix(shadow[i], face[i], coverage));
    if s.holding_opacity > 0. {
        let ramp = if s.distance < s.holding_start {
            1.
        } else if s.distance < s.holding_end {
            1. - (s.distance - s.holding_start) / (s.holding_end - s.holding_start)
        } else {
            0.
        };
        let a = m[3].clamp(0., 1.);
        let den = m[3].max(EPSILON);
        let candidate = [
            s.holding_white * m[0] * a / den,
            s.holding_white * m[1] * a / den,
            s.holding_white * m[2] * a / den,
            a,
        ];
        m = std::array::from_fn(|i| mix(m[i], candidate[i], ramp * s.holding_opacity));
    }
    if s.clamp_limit > 0. {
        let a = m[3];
        let mut rgb = [0, 1, 2].map(|i| m[i] / a.max(EPSILON));
        if s.preserve_hue {
            let peak = rgb.into_iter().fold(f64::NEG_INFINITY, f64::max);
            if peak > s.clamp_limit {
                for v in &mut rgb {
                    *v *= s.clamp_limit / peak;
                }
            }
        } else {
            for v in &mut rgb {
                *v = v.clamp(-0.75, s.clamp_limit);
            }
        }
        m = [rgb[0] * a, rgb[1] * a, rgb[2] * a, a];
    }
    for v in &mut m[..3] {
        *v *= s.edr;
    }
    if !finite(&m) {
        return Err(Error("nonfinite AIR composite"));
    }
    Ok(m)
}
