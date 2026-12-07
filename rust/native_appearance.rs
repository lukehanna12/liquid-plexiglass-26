//! Continuous counterparts of retained QuartzCore fixed_frag_lph_cph AIR helpers.
//! Explicit operands; native selection, half packing and fast-math execution are unproved.
use crate::{air_material::EPSILON, Color, Error, Result};

fn finite(a: &[f64]) -> bool {
    a.iter().all(|x| x.is_finite() && x.abs() <= 65504.)
}

fn unit(x: f64) -> bool {
    (0. ..=1.).contains(&x)
}

fn sat(x: f64) -> f64 {
    x.clamp(0., 1.)
}

#[derive(Clone, Copy, Debug)]
pub struct Vibrant {
    pub source_alpha: f64,
    pub sampled: Color,
    pub destination: Color,
    pub matrix: [[f64; 5]; 4],
    pub clamp_limit: f64,
    pub preserve_hue: bool,
}

/// Explicit sampled and destination colors allow both ordinary and backdrop-aware AIR.
pub fn vibrant_color_matrix(q: Vibrant) -> Result<Color> {
    if !unit(q.source_alpha)
        || !finite(&q.sampled)
        || !unit(q.sampled[3])
        || !finite(&q.destination)
        || !unit(q.destination[3])
        || q.matrix.iter().any(|r| !finite(r))
        || !(0. ..=65504.).contains(&q.clamp_limit)
    {
        return Err(Error("invalid vibrant operands"));
    }
    let a = q.sampled[3];
    let v = [
        q.sampled[0] / a.max(EPSILON),
        q.sampled[1] / a.max(EPSILON),
        q.sampled[2] / a.max(EPSILON),
        a,
        1.,
    ];
    let m = q
        .matrix
        .map(|row| row.into_iter().zip(v).map(|(x, y)| x * y).sum::<f64>());
    let alpha = sat(m[3]) * q.source_alpha;
    let mut rgb = [m[0] * alpha, m[1] * alpha, m[2] * alpha];
    if q.clamp_limit > 0. {
        let mut straight = rgb.map(|x| x / alpha.max(EPSILON));
        if q.preserve_hue {
            let peak = straight.into_iter().fold(f64::NEG_INFINITY, f64::max);
            if peak > q.clamp_limit {
                straight = straight.map(|x| x * q.clamp_limit / peak);
            }
        } else {
            straight = straight.map(|x| x.clamp(-0.75, q.clamp_limit));
        }
        rgb = straight.map(|x| x * alpha);
    }
    let premul = [rgb[0], rgb[1], rgb[2], alpha];
    let out = std::array::from_fn(|i| premul[i] + (1. - alpha) * q.destination[i]);
    if !out.iter().all(|x| x.is_finite()) {
        return Err(Error("nonfinite appearance result"));
    }
    Ok(out)
}

/// Mathematical row-major interpretation of measured CAColorMatrix lanes;
/// no assertion of native half4 uniform packing or automatic layer selection.
pub fn matrix_rows(m: [f32; 20]) -> [[f64; 5]; 4] {
    std::array::from_fn(|i| std::array::from_fn(|j| f64::from(m[5 * i + j])))
}

pub fn button_vibrant_layer(
    scheme: crate::public::Scheme,
    pressed: bool,
    overlay: bool,
    mut q: Vibrant,
) -> Result<Option<Color>> {
    let a = crate::native_interaction::appearance(scheme, pressed);
    let m = if overlay {
        a.overlay_matrix
    } else {
        Some(a.text_matrix)
    };
    m.map(|m| {
        q.matrix = matrix_rows(m);
        vibrant_color_matrix(q)
    })
    .transpose()
}

pub fn tint_vibrant_layer(
    style: crate::public::Style,
    scheme: crate::public::Scheme,
    opacity: Option<f64>,
    tint: bool,
    mut q: Vibrant,
) -> Result<Option<Color>> {
    let a = crate::native_tint::static_tint_graph(style, scheme, opacity)?;
    let m = if tint {
        a.tint_matrix
    } else {
        Some(a.vibrancy)
    };
    m.map(|m| {
        q.matrix = matrix_rows(m);
        vibrant_color_matrix(q)
    })
    .transpose()
}

/// Retained sdf_key_fill_highlight operands. No private operand producer inferred.
/// fwidth is an explicit final-sample derivative, not an optical scaling law.
#[derive(Clone, Copy, Debug)]
pub struct Highlight {
    pub field: [f64; 4],
    pub key: [f64; 4],
    pub fill: [f64; 4],
    pub shaping: [f64; 4],
    pub key_color: Color,
    pub fill_color: Color,
    pub fwidth: f64,
}

#[derive(Clone, Copy, Debug)]
pub struct HighlightResult {
    pub rgba: Color,
    pub discarded: bool,
}

pub fn key_fill_highlight(q: Highlight) -> Result<HighlightResult> {
    if [q.field, q.key, q.fill, q.shaping, q.key_color, q.fill_color]
        .iter()
        .any(|a| !finite(a))
        || !(0. ..=65504.).contains(&q.fwidth)
        || q.key[0] <= 0.
        || q.fill[1] <= 0.
    {
        return Err(Error("invalid key/fill operands"));
    }
    let n = q.field[1].hypot(q.field[2]);
    if n == 0. {
        return Err(Error("unresolved highlight normal"));
    }
    let d = -(q.field[0] + q.shaping[3]) / n;
    let nx = q.field[1] / n;
    let ny = q.field[2] / n;
    let w = q.fwidth.max(f64::from(0.0001f32));
    let weight = |width: f64, threshold: f64, x: f64, y: f64| {
        let t = sat(d / width);
        let gate = if t < 1. { 1. } else { 0. } * (1. - q.shaping[2]) + (1. - t) * q.shaping[2];
        if d < -5. {
            0.
        } else {
            sat(d / w + 0.5)
                * gate
                * sat((width - d) / w + 0.5)
                * sat((x * nx + y * ny - threshold) / (1. - threshold).max(EPSILON))
        }
    };
    let a = weight(q.key[0], q.key[1], q.key[3], q.fill[0]);
    let b = weight(q.fill[1], q.fill[2], q.shaping[0], q.shaping[1]);
    if a + b < EPSILON {
        return Ok(HighlightResult {
            rgba: [0.; 4],
            discarded: true,
        });
    }
    let u = a / (1. + (1. - a) * q.key[2]).max(EPSILON);
    let v = b / (1. + (1. - b) * q.fill[3]).max(EPSILON);
    let rgba = std::array::from_fn(|i| q.key_color[i] * u + q.fill_color[i] * v);
    if !rgba.iter().all(|x| x.is_finite()) {
        return Err(Error("nonfinite appearance result"));
    }
    Ok(HighlightResult {
        rgba,
        discarded: false,
    })
}

// Explicit resolved native half appearance contract. The ordinary continuous
// entry points remain unchanged; no implicit quantization of logical inputs.
fn exact_half(a: &[f64]) -> bool {
    finite(a) && a.iter().all(|&v| crate::air_optics::nrh(v) == v)
}
impl Vibrant {
    /// Owned fixed-fragment selector 42/43, explicitly supplied half operands.
    pub fn evaluate_finite(self) -> Result<Color> {
        let q = self;
        let h = crate::air_optics::nrh;
        if !exact_half(&[q.source_alpha, q.clamp_limit])
            || !unit(q.source_alpha)
            || !unit(q.sampled[3])
            || !unit(q.destination[3])
            || !exact_half(&q.sampled)
            || !exact_half(&q.destination)
            || q.matrix
                .iter()
                .any(|r| !exact_half(r) || r.iter().any(|v| v.abs() > 4.))
            || q.clamp_limit.abs() > 4.
            || [q.sampled, q.destination]
                .iter()
                .any(|c| c[..3].iter().any(|v| v.abs() > 4. * c[3].max(EPSILON)))
        {
            return Err(Error("invalid finite vibrant operands"));
        }
        let a = q.sampled[3];
        let v = [
            h(q.sampled[0] / a.max(EPSILON)),
            h(q.sampled[1] / a.max(EPSILON)),
            h(q.sampled[2] / a.max(EPSILON)),
            a,
        ];
        let m = q.matrix.map(|r| {
            let mut s = r[4];
            for i in [1, 0, 2, 3] {
                s = h(v[i] * r[i] + s);
            }
            s
        });
        let alpha = h(sat(m[3]) * q.source_alpha);
        let mut rgb = [h(m[0] * alpha), h(m[1] * alpha), h(m[2] * alpha)];
        if q.clamp_limit > 0. {
            let mut straight = rgb.map(|x| h(x / alpha.max(EPSILON)));
            if q.preserve_hue {
                let peak = straight.into_iter().fold(f64::NEG_INFINITY, f64::max);
                if peak > q.clamp_limit {
                    let scale = h(q.clamp_limit / peak);
                    straight = straight.map(|x| h(x * scale));
                }
            } else {
                straight = straight.map(|x| x.clamp(-0.75, q.clamp_limit));
            }
            rgb = straight.map(|x| h(x * alpha));
        }
        let color = [rgb[0], rgb[1], rgb[2], alpha];
        let mut out = std::array::from_fn(|i| h(color[i] + h(1. - alpha) * q.destination[i]));
        out[3] = sat(out[3]);
        if !finite(&out) {
            return Err(Error("nonfinite finite vibrant result"));
        }
        Ok(out)
    }
}
impl Highlight {
    /// Explicit selector 66 with resolved Float32 derivative and normal constant
    /// across the derivative quad. Caller must establish that quad state.
    pub fn evaluate_finite(self, quad_normal_constant: bool) -> Result<HighlightResult> {
        if !quad_normal_constant {
            return Err(Error("unresolved highlight derivative"));
        }
        self.evaluate_finite_resolved_derivative()
    }

    /// Explicit fine-quad derivative, including qualified varying-normal controls.
    /// The caller supplies the derivative of the normalized, offset distance.
    pub fn evaluate_finite_resolved_derivative(self) -> Result<HighlightResult> {
        let q = self;
        let h = crate::air_optics::nrh;
        let f = |x: f64| x as f32 as f64;
        if ![q.field, q.key, q.fill, q.shaping, q.key_color, q.fill_color]
            .iter()
            .all(|v| exact_half(v))
            || !q.fwidth.is_finite()
            || q.fwidth < 0.
            || f(q.fwidth) != q.fwidth
            || q.key[0] <= 0.
            || q.fill[1] <= 0.
            || !unit(q.shaping[2])
            || q.field.iter().any(|v| v.abs() > 1024.)
            || q.field[1..3].iter().any(|v| v.abs() > 4.)
            || [q.key, q.fill, q.shaping]
                .iter()
                .flatten()
                .any(|v| v.abs() > 64.)
            || !(0. ..=16.).contains(&q.key[2])
            || !(0. ..=16.).contains(&q.fill[3])
            || [q.key_color, q.fill_color]
                .iter()
                .flatten()
                .any(|v| v.abs() > 4.)
            || q.fwidth > 65504.
        {
            return Err(Error("invalid finite key/fill operands"));
        }
        let [_, nx, ny, _] = q.field;
        let dot = h(h(nx * nx) + h(ny * ny));
        if dot <= 0. || !dot.is_finite() {
            return Err(Error("unresolved finite highlight normal"));
        }
        let inv = h(1. / dot.sqrt());
        let d = f(-h(q.field[0] + q.shaping[3]) * inv);
        let n = [h(nx * inv), h(ny * inv)];
        let w = q.fwidth.max(f(0.0001));
        let weight = |width: f64, threshold: f64, x: f64, y: f64| {
            let t = sat(f(d / width));
            let gate =
                f((if t < 1. { 1. } else { 0. }) * (1. - q.shaping[2]) + f(1. - t) * q.shaping[2]);
            let recip = 1.0f32 / w as f32;
            let lo = sat((d as f32).mul_add(recip, 0.5) as f64);
            let hi = sat(((width - d) as f32).mul_add(recip, 0.5) as f64);
            let dir = sat(f(
                f(h(h(x * n[0]) + y * n[1]) - threshold) / h(1. - threshold).max(EPSILON)
            ));
            if d < -5. {
                0.
            } else {
                h(f(f(f(lo * gate) * hi) * dir))
            }
        };
        let a = weight(q.key[0], q.key[1], q.key[3], q.fill[0]);
        let b = weight(q.fill[1], q.fill[2], q.shaping[0], q.shaping[1]);
        if h(a + b) < EPSILON {
            return Ok(HighlightResult {
                rgba: [0.; 4],
                discarded: true,
            });
        }
        let u = h(a / h(f(1. + f(f(1. - a) * q.key[2]))).max(EPSILON));
        let v = h(b / h(f(1. + f(f(1. - b) * q.fill[3]))).max(EPSILON));
        let rgba = std::array::from_fn(|i| h(h(q.key_color[i] * u) + q.fill_color[i] * v));
        if !finite(&rgba) {
            return Err(Error("nonfinite finite highlight result"));
        }
        Ok(HighlightResult {
            rgba,
            discarded: false,
        })
    }
}
