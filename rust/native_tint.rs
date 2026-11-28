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
