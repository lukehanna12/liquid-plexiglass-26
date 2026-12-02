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
