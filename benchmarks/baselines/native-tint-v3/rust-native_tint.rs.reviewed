//! Finite static SwiftUI tint graph, not executed native hue rendering.
use super::*;
use public::{Scheme, Style};
#[derive(Clone, Debug, PartialEq)]
pub struct StaticTintGraph {
    pub layer_count: u32,
    pub filter_count: u32,
    pub base_scale: f64,
    pub tint_matrix: Option<[f32; 20]>,
    pub vibrancy: [f32; 20],
}
const TINT_LIGHT: [u32; 20] = [
    0x3f438716, 0x3e5ba804, 0x3cb1dd2e, 0x00000000, 0xbdccccd0, 0x3d82a470, 0x3f6a2071, 0x3cb16024,
    0x00000000, 0xbdccccd0, 0x3d828c18, 0x3e5bbf20, 0x3f38beb6, 0x00000000, 0xbdccccd0, 0x00000000,
    0x00000000, 0x00000000, 0x3f800000, 0x00000000,
];
const VIBRANCY_LIGHT: [u32; 20] = [
    0x3f99e83e, 0xbf802de0, 0xbdced916, 0x00000000, 0x3f666666, 0xbe985f07, 0x3eff559b, 0xbdcf0d84,
    0x00000000, 0x3f666666, 0xbe986c22, 0xbf802752, 0x3fb30f27, 0x00000000, 0x3f666666, 0x00000000,
    0x00000000, 0x00000000, 0x3f800000, 0x00000000,
];
const TINT_DARK: [u32; 20] = [
    0x3f438716, 0x3e5ba804, 0x3cb1dd2e, 0x00000000, 0x3dccccd0, 0x3d82a470, 0x3f6a2071, 0x3cb16024,
    0x00000000, 0x3dccccc8, 0x3d828c18, 0x3e5bbf20, 0x3f38beb6, 0x00000000, 0x3dccccc8, 0x00000000,
    0x00000000, 0x00000000, 0x3f800000, 0x00000000,
];
const VIBRANCY_DARK: [u32; 20] = [
    0x40298c7e, 0xbf971412, 0xbdf381d7, 0x00000000, 0x3e199999, 0xbeb38ef3, 0x3fe8f27b, 0xbdf41f21,
    0x00000000, 0x3e199999, 0xbeb3a92a, 0xbf9706f6, 0x403860aa, 0x00000000, 0x3e199999, 0x00000000,
    0x00000000, 0x00000000, 0x3f800000, 0x00000000,
];

pub fn static_tint_graph(
    style: Style,
    scheme: Scheme,
    opacity: Option<f64>,
) -> Result<StaticTintGraph> {
    if style == Style::Identity || opacity.is_some_and(|a| !(0. ..=1.).contains(&a)) {
        return Err(Error("invalid static tint graph"));
    }
    let (t, v) = match scheme {
        Scheme::Light => (TINT_LIGHT, VIBRANCY_LIGHT),
        Scheme::Dark => (TINT_DARK, VIBRANCY_DARK),
    };
    let tint_matrix = opacity.map(|a| {
        let mut m = t.map(f32::from_bits);
        m[18] = a as f32;
        m
    });
    Ok(StaticTintGraph {
        layer_count: if tint_matrix.is_some() { 20 } else { 13 },
        filter_count: if tint_matrix.is_some() { 3 } else { 2 },
        base_scale: if style == Style::Regular { 0.25 } else { 0.5 },
        tint_matrix,
        vibrancy: v.map(f32::from_bits),
    })
}

const CONTAINER_DARK_RED: [u32; 20] = [
    0xbc029f0e, 0xbcdbb591, 0xbb317044, 0x00000000, 0x3f80b852, 0x3d31ca4f, 0x3e158644, 0x3c718388,
    0x00000000, 0xbcfae149, 0x3d31ca6d, 0x3e15865d, 0x3c7183b0, 0x00000000, 0xbcfae171, 0x00000000,
    0x00000000, 0x00000000, 0x3f800000, 0x00000000,
];

const CONTAINER_DARK_BLUE: [u32; 20] = [
    0x3d31ca4f, 0x3e158644, 0x3c718388, 0x00000000, 0xbcfae147, 0x3d31ca4f, 0x3e158644, 0x3c718388,
    0x00000000, 0xbcfae149, 0xbc029f0e, 0xbcdbb591, 0xbb317044, 0x00000000, 0x3f80b852, 0x00000000,
    0x00000000, 0x00000000, 0x3f800000, 0x00000000,
];

const CONTAINER_LIGHT_RED: [u32; 20] = [
    0x3dae2972, 0x3e927913, 0x3cec95be, 0x00000000, 0x3f19999a, 0x00000000, 0x00000000, 0x00000000,
    0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000,
    0x00000000, 0x00000000, 0x3f800000, 0x00000000,
];

const CONTAINER_LIGHT_BLUE: [u32; 20] = [
    0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000,
    0x00000000, 0x00000000, 0x3dae2972, 0x3e927913, 0x3cec95be, 0x00000000, 0x3f19999a, 0x00000000,
    0x00000000, 0x00000000, 0x3f800000, 0x00000000,
];

// Native explicit RGB hue witnesses, not system dynamic colors.
pub fn container_tint_matrix(scheme: Scheme, rgba: Color) -> Result<Option<[f32; 20]>> {
    if !rgba.iter().all(|v| (0. ..=1.).contains(v)) {
        return Err(Error("invalid container tint"));
    }
    let r = rgba[..3] == [1., 0., 0.];
    let b = rgba[..3] == [0., 0., 1.];
    let mut m = match (scheme, r, b) {
        (Scheme::Dark, true, _) => CONTAINER_DARK_RED,
        (Scheme::Dark, _, true) => CONTAINER_DARK_BLUE,
        (Scheme::Light, true, _) => CONTAINER_LIGHT_RED,
        (Scheme::Light, _, true) => CONTAINER_LIGHT_BLUE,
        _ => return Ok(None),
    }
    .map(f32::from_bits);
    m[18] = rgba[3] as f32;
    Ok(Some(m))
}
pub const CONTAINER_TINT_CURVE: [f64; 4] = [
    0.60938f32 as f64,
    0.00663f32 as f64,
    0.47124f32 as f64,
    0.99115f32 as f64,
];
pub fn container_tint_weight(d: f64) -> Result<f64> {
    if !d.is_finite() {
        return Err(Error("finite tint distance required"));
    }
    if d <= 0. {
        return Ok(1.);
    }
    if d >= 10. {
        return Ok(0.);
    }
    let [x1, y1, x2, y2] = CONTAINER_TINT_CURVE;
    let cubic =
        |t: f64, a, b| 3. * (1. - t) * (1. - t) * t * a + 3. * (1. - t) * t * t * b + t * t * t;
    let (mut lo, mut hi) = (0., 1.);
    for _ in 0..48 {
        let t = (lo + hi) / 2.;
        if cubic(t, x1, x2) < d / 10. {
            lo = t;
        } else {
            hi = t;
        }
    }
    Ok((1. - cubic((lo + hi) / 2., y1, y2)).clamp(0., 1.))
}
pub(crate) fn project_container_tint(base: Color, d: f64, m: &[f32; 20]) -> Result<Color> {
    let w = container_tint_weight(d)? * f64::from(m[18]);
    let a = base[3];
    if w == 0. || a == 0. {
        return Ok(base);
    }
    let rgb = [base[0] / a, base[1] / a, base[2] / a];
    let mut out = base;
    for i in 0..3 {
        let q = &m[5 * i..5 * i + 5];
        let v = f64::from(q[0]) * rgb[0]
            + f64::from(q[1]) * rgb[1]
            + f64::from(q[2]) * rgb[2]
            + f64::from(q[3])
            + f64::from(q[4]);
        out[i] = a * (rgb[i] + (v - rgb[i]) * w);
    }
    Ok(out)
}

/// Explicit host-confirmed inactive qualified capsule tint on a composed
/// opaque RGBA16Float face. The original resolved HDR color is retained.
#[derive(Clone, Debug, PartialEq)]
pub struct InactiveTintPlan {
    pub graph: StaticTintGraph,
    pub matrix_half: Option<[u16; 20]>,
    pub color: Option<crate::backdrop_feedback::ResolvedMaterialHDRColor>,
}
pub fn inactive_tint_plan(
    style: Style,
    scheme: Scheme,
    active: bool,
    size: [f64; 2],
    color: Option<crate::backdrop_feedback::ResolvedMaterialHDRColor>,
) -> Result<InactiveTintPlan> {
    if active || ![[128., 84.], [128., 48.], [320., 64.]].contains(&size) {
        return Err(Error("inactive tint context outside qualification"));
    }
    if let Some(c) = color {
        if !c.linear_rgba.iter().all(|x| x.is_finite())
            || c.linear_rgba[..3].iter().any(|x| x.abs() > 4.)
            || !(0. ..=1.).contains(&c.linear_rgba[3])
            || c.headroom.is_some_and(|h| !(0. ..=4.).contains(&h))
        {
            return Err(Error("resolved HDR color outside qualification"));
        }
    }
    let graph = static_tint_graph(style, scheme, color.map(|c| f64::from(c.linear_rgba[3])))?;
    let matrix_half = graph
        .tint_matrix
        .map(|m| m.map(|x| crate::output_color::half_bits(f64::from(x))));
    Ok(InactiveTintPlan {
        graph,
        matrix_half,
        color,
    })
}
fn inactive_half_decode(w: u16) -> f64 {
    let sign = if w & 0x8000 == 0 { 1. } else { -1. };
    let e = (w >> 10) & 31;
    let m = w & 1023;
    if e == 0 {
        sign * f64::from(m) * 2f64.powi(-24)
    } else {
        sign * f64::from(m + 1024) * 2f64.powi(i32::from(e) - 25)
    }
}
/// Exact bounded dyadic half arithmetic; not a native edge or active hue law.
pub fn inactive_tint_half(
    style: Style,
    scheme: Scheme,
    active: bool,
    size: [f64; 2],
    color: Option<crate::backdrop_feedback::ResolvedMaterialHDRColor>,
    background: [u16; 4],
) -> Result<[u16; 4]> {
    let plan = inactive_tint_plan(style, scheme, active, size, color)?;
    if background[3] != 0x3c00
        || background[..3]
            .iter()
            .any(|&w| w & 0x7c00 == 0x7c00 || !(-0.75..=1.).contains(&inactive_half_decode(w)))
    {
        return Err(Error("opaque finite half face required"));
    }
    let Some(m) = plan.matrix_half else {
        return Ok(background);
    };
    if m[18] & 0x7fff == 0 {
        return Ok(background);
    }
    let h = |x| inactive_half_decode(crate::output_color::half_bits(x));
    let d = background.map(inactive_half_decode);
    let a = inactive_half_decode(m[18]);
    let inv = h(1. - a);
    let mut out = background;
    for i in 0..3 {
        let row = &m[i * 5..i * 5 + 5];
        let mut v = inactive_half_decode(row[4]);
        for j in [1, 0, 2] {
            v = h(inactive_half_decode(row[j]).mul_add(d[j], v));
        }
        let src = h(v * a);
        out[i] = crate::output_color::half_bits(inv.mul_add(d[i], src));
    }
    Ok(out)
}

/// Confirmed inactive 128x84 capsule with opaque encoded sRGB 1/32 lattice source.
pub fn inactive_uniform_tint_half(
    style: Style,
    scheme: Scheme,
    active: bool,
    size: [f64; 2],
    color: Option<crate::backdrop_feedback::ResolvedMaterialHDRColor>,
    source: [u16; 4],
) -> Result<[u16; 4]> {
    inactive_tint_plan(style, scheme, active, size, color)?;
    if size != [128., 84.]
        || source[3] != 0x3c00
        || source[..3]
            .iter()
            .any(|&w| w > 0x3c00 || (inactive_half_decode(w) * 32.).fract() != 0.)
    {
        return Err(Error(
            "expected qualified opaque encoded sRGB lattice source",
        ));
    }
    let (white, black, alpha, fill) = match (style, scheme) {
        (Style::Regular, Scheme::Light) => (0.95, 0.5, 0.35, 0.35),
        (Style::Regular, Scheme::Dark) => (0.6, 0.2, 0.35, 0.),
        (Style::Clear, Scheme::Light) => (0.95, 0.2, 0.1, 0.1),
        (Style::Clear, Scheme::Dark) => (0.8, 0.05, 0.05, 0.05),
        _ => return Err(Error("invalid inactive style")),
    };
    let rows = public::native_face_words(white, black, 1., [fill, fill, fill, alpha])?;
    let h = |x| inactive_half_decode(crate::output_color::half_bits(x));
    let mut face = [0x3c00; 4];
    for i in 0..3 {
        let mut v = 0.;
        for j in 0..3 {
            v = h(inactive_half_decode(rows[i][j]).mul_add(inactive_half_decode(source[j]), v));
        }
        face[i] = crate::output_color::half_bits(
            h(v + inactive_half_decode(rows[i][3])).clamp(-0.75, 1.),
        );
    }
    inactive_tint_half(style, scheme, active, size, color, face)
}
