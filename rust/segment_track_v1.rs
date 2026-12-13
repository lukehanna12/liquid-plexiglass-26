//! Explicit UIKit 48-point track binding and resting material, V19.
use crate::{
    native_filter::{self, Binding, Layout, Matrix},
    output_color::half_bits,
    Error, Result,
};
#[derive(Clone, Copy, Debug)]
pub struct SegmentTrackInputV1 {
    pub width: f64,
    pub source_size: [u32; 2],
    pub part: i8,
    pub active: bool,
    pub face: Matrix,
    pub bleed: Matrix,
    pub shadow: Matrix,
    pub bleed_darken: bool,
    pub clamp: f32,
    pub shadow_opacity: f32,
}
pub fn segment_track_binding_v1(q: SegmentTrackInputV1) -> Result<Binding> {
    if !q.width.is_finite()
        || q.width < 48.
        || ![-4, 0, 4].contains(&q.part)
        || q.source_size.iter().any(|&n| n == 0 || n > 16384)
        || !q.clamp.is_finite()
        || q.clamp < 0.
        || !(0. ..=1.).contains(&q.shadow_opacity)
        || (!q.active && q.shadow_opacity != 0.)
    {
        return Err(Error("invalid explicit UIKit track operands"));
    }
    let a = q.active;
    let mut b = vec![0u8; 264];
    let prefix = [
        q.width / 2.,
        24.,
        f64::from(q.part),
        0.,
        1.,
        0.,
        0.,
        1.,
        0.,
        1.,
        24.,
        0.,
    ];
    let f = [
        0.25 / f64::from(q.source_size[0]),
        0.,
        0.,
        0.25 / f64::from(q.source_size[1]),
        -38.4,
        1. / 12.,
        if a { 9.6 } else { 0. },
        if a { 1. / 6. } else { f64::INFINITY },
        -1.,
        -0.5,
        f64::from(crate::observed_blur_word(
            if a { 4. / 3. } else { 2. },
            1.,
            0.25,
        )?),
        0.,
        16.8,
        1. / 16.8,
        30.,
        1. / 19.2,
        0.,
        -8.,
        0.,
        if a { 1. / 24. } else { f64::INFINITY },
    ];
    for (i, v) in prefix.into_iter().chain(f).enumerate() {
        b[i * 4..i * 4 + 4].copy_from_slice(&(v as f32).to_le_bytes());
    }
    let mut h = |i: usize, v: f32| {
        b[48 + i..50 + i].copy_from_slice(&half_bits(f64::from(v)).to_le_bytes())
    };
    for (i, v) in [
        1.,
        if a { 0.5 } else { 0. },
        0.,
        if a { -0.5 } else { 0. },
        if a { -24. } else { 0. },
        if a { -1. } else { 0. },
        0.,
        0.,
        1.,
        0.,
        0.,
        1.,
    ]
    .into_iter()
    .enumerate()
    {
        h(160 + 2 * i, v);
    }
    h(190, q.shadow_opacity);
    h(192, if a { 0.3 } else { 0. });
    h(194, if a { 1. } else { 0. });
    h(196, if a { -1. } else { 0. });
    h(198, if a { -0.5 } else { 0. });
    h(204, if a { 0.97 } else { 1. });
    h(208, 1.);
    let bytes = native_filter::window_appearance_bytes(
        &b,
        Layout::Sdf264,
        q.face,
        q.bleed,
        q.shadow,
        q.bleed_darken,
        q.clamp,
        1.,
    )?;
    native_filter::decode(&bytes, Layout::Sdf264, 1.)
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct SegmentRestMaterialV1 {
    pub radius: f64,
    pub blur_radius: f64,
    pub matrix: [f32; 20],
    pub shadow_opacity: f64,
}
pub fn segment_rest_material_v1(dark: bool) -> SegmentRestMaterialV1 {
    let matrix = if dark {
        [
            1.082, -0.113, -0.011, 0., 0.135, -0.034, 1.003, -0.011, 0., 0.135, -0.034, -0.113,
            1.105, 0., 0.135, 0., 0., 0., 1., 0.,
        ]
    } else {
        [
            1.185, -0.05, -0.005, 0., -0.2, -0.015, 1.15, -0.005, 0., -0.2, -0.015, -0.05, 1.195,
            0., -0.2, 0., 0., 0., 1., 0.,
        ]
    };
    SegmentRestMaterialV1 {
        radius: 20.,
        blur_radius: 2.,
        matrix,
        shadow_opacity: 0.,
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn native_track_blocks() {
        let p = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("evidence/qualification/control-segment-lens-v19/track-bindings.tsv");
        let raw = std::fs::read_to_string(p).expect("V19 native binding fixture required");
        let mut n = 0;
        for line in raw.lines() {
            let t: Vec<_> = line.split('\t').collect();
            let matrix = |s: &str| {
                let x: Vec<f32> = s.split(',').map(|v| v.parse().unwrap()).collect();
                Matrix {
                    white: x[0],
                    black: x[1],
                    saturation: x[2],
                    premultiplied_fill: x[3..7].try_into().unwrap(),
                }
            };
            let q = SegmentTrackInputV1 {
                width: t[1].parse().unwrap(),
                source_size: [t[2].parse().unwrap(), t[3].parse().unwrap()],
                part: t[4].parse().unwrap(),
                active: t[5] == "1",
                face: matrix(t[6]),
                bleed: matrix(t[7]),
                shadow: matrix(t[8]),
                bleed_darken: t[9] == "1",
                clamp: t[10].parse().unwrap(),
                shadow_opacity: t[11].parse().unwrap(),
            };
            let a = segment_track_binding_v1(q).unwrap();
            let hex = a
                .bytes
                .iter()
                .map(|v| format!("{v:02x}"))
                .collect::<String>();
            assert_eq!(hex, t[12], "{} part {}", t[0], t[4]);
            n += 1;
        }
        assert_eq!(n, 15);
    }
}
