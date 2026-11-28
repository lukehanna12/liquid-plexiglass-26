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
