//! Native 25F80/M2 material words, separate from portable shell behavior.
use crate::{
    air_optics::MipSource,
    native_filter::{decode, Binding, Layout},
    Color, Error, Result, Scene,
};
const CAPTURED: [&str;12] = [
    "00002c430000e44100000000000000000000803f00000000000000000000803f000000005ccb483e0000a041000000000000003b0000000000000000000000bb9a9919c2abaaaa3d000000000000807f000080bf000000bf0000803f00000000000000000000807f0000f0415555553d00000000000000c1000000000000807fd13a27b124a47b341faaea392aa47b3421aa26b1123b7b34bb3b4bba14ad333b7cb39d3616ad333b7cb34bba7b3c333bbd3d07b87eaa0000cab0523c83aa0000cbb007b8223e0000000000008fc2f53d003c0000000000000000000000000000003c00000000003c003c000000000000cd34000000000000003c0000003c0000003c000000000000",
    "00002c430000e44100000000000000000000803f00000000000000000000803f000000005ccb483e0000a041000000000000003b0000000000000000000000bb9a9919c2abaaaa3d000000000000807f000080bf000000bf0000803f00000000000000000000807f0000f0415555553d00000000000000c1000000000000807f323b70b15fa43d2e76aa3e3a65a43d2e78aa6fb1763b3d2e263bb9b59ca80000ceae2439a0a80000ceaeb9b5b63b0000263bb9b59ca80000ceae2439a0a80000ceaeb9b5b63b00000000000000000000003c0000000000000000000000000000003c00000000003c00bc003c00000000cd34000000000000003c0000003c0000003c000000000000",
    "00002c430000e44100000000000000000000803f00000000000000000000803f000000005ccb483e0000a041000000000000003b0000000000000000000000bb9a9919c2abaaaa3d000000000000807f000080bf000000bf0000004000000000000000000000807f0000f0415555553d00000000000000c1000000000000807fb63a98b24ea57b34d6ab8d3954a57b34d8ab97b2093b7b34bb3b4bba14ad333b7cb39d3616ad333b7cb34bba7b3c333bbd3d07b87eaa0000cab0523c83aa0000cbb007b8223e0000000000008fc2f53d003c0000000000000000000000000000003c00000000003c003c000000000000b832000000000000003c0000003c0000003c000000000000",
    "00002c430000e44100000000000000000000803f00000000000000000000803f000000005ccb483e0000a041000000000000003b0000000000000000000000bb9a9919c2abaaaa3d000000000000807f000080bf000000bf0000004000000000000000000000807f0000f0415555553d00000000000000c1000000000000807f473b5ab0fda2662a2ba9833a09a3662a2da959b07e3b662a263bb9b59ca80000ceae2439a0a80000ceaeb9b5b63b0000263bb9b59ca80000ceae2439a0a80000ceaeb9b5b63b00000000000000000000003c0000000000000000000000000000003c00000000003c00bc003c00000000b832000000000000003c0000003c0000003c000000000000",
    "00007a430000ec4100000000000000000000803f00000000000000000000803f0000000049d6283f0000c84100000000abaaaa3a0000000000000000000080bb000070c2cdcc4c3d000000000000807f000080bf000000bf0000804000000000000000000000807f000096423bbf763c00000000000000c1000000000000807fd13a27b124a47b341faaea392aa47b3421aa26b1123b7b34fc3b70b962ac003a76b22a3864ac003a77b26fb9873c003a2b3c1fb09da20000e6a89c3baba20000e8a81eb0453c000000000000cdcccc3d003c0000000000000000000000000000003c00000000003c003c0000000000006632000000000000003c0000003c0000003c000000000000",
    "00007a430000ec4100000000000000000000803f00000000000000000000803f0000000049d6283f0000c84100000000abaaaa3a0000000000000000000080bb000070c2cdcc4c3d000000000000807f000080bf000000bf0000804000000000000000000000807f000096423bbf763c00000000000000c1000000000000807f323b70b15fa43d2e76aa3e3a65a43d2e78aa6fb1763b3d2efc3b70b962ac003a76b22a3864ac003a77b26fb9873c003a2b3c1fb09da20000e6a89c3baba20000e8a81eb0453c000000000000cdcccc3d003c0000000000000000000000000000003c00000000003c003c0000000000006632000000000000003c0000003c0000003c000000000000",
    "0000d3430040904300000000000000000000803f00000000000000000000803f00000000000000000000c041000000000000803a0000000000000000abaaaaba000070c2cdcc4c3d000000000000807f000080bf000000bfcdcccc3f00000000f6e88c42ac8b683c00009642377a4b3c00000000000000c1000000000000807f983817b498a66639ddac4f369da66639deac17b4fe386639bb3b4bba14ad333b7cb39d3616ad333b7cb34bba7b3c333bbd3d07b87eaa0000cab0523c83aa0000cbb007b8223e0000000000008fc2f53d003c0000000000000000000000000000003c00000000003c003c0000000000000000000000000000003c0000003c0000003c000000000000",
    "0000d3430040904300000000000000000000803f00000000000000000000803f00000000000000000000c041000000000000803a0000000000000000abaaaaba000070c2cdcc4c3d000000000000807f000080bf000000bfcdcccc3f00000000f6e88c42ac8b683c00009642377a4b3c00000000000000c1000000000000807f893877b432a729304eadf03536a729304fad76b4fa382930263bb9b59ca80000ceae2439a0a80000ceaeb9b5b63b0000263bb9b59ca80000ceae2439a0a80000ceaeb9b5b63b00000000000000000000003c0000000000000000000000000000003c00000000003c00bc003c000000000000000000000000003c0000003c0000003c000000000000",
    "0000a4420000a44200000000000000000000803f00000000000000000000803f00000000000000000000c041000000000000003b0000000000000000000000bb000070c2cdcc4c3d000000000000807f000080bf000000bf0000004000000000000000000000807f0000964290c1793c00000000000000c1000000000000807fd13a27b124a47b341faaea392aa47b3421aa26b1123b7b34bb3b4bba14ad333b7cb39d3616ad333b7cb34bba7b3c333bbd3d07b87eaa0000cab0523c83aa0000cbb007b8223e0000000000008fc2f53d003c0000000000000000000000000000003c00000000003c003c0000000000000038000000000000003c0000003c0000003c000000000000",
    "0000a4420000a44200000000000000000000803f00000000000000000000803f00000000000000000000c041000000000000003b0000000000000000000000bb000070c2cdcc4c3d000000000000807f000080bf000000bf0000004000000000000000000000807f0000964290c1793c00000000000000c1000000000000807f323b70b15fa43d2e76aa3e3a65a43d2e78aa6fb1763b3d2e263bb9b59ca80000ceae2439a0a80000ceaeb9b5b63b0000263bb9b59ca80000ceae2439a0a80000ceaeb9b5b63b00000000000000000000003c0000000000000000000000000000003c00000000003c00bc003c000000000038000000000000003c0000003c0000003c000000000000",
    "0000a4420000a44200000000000000000000803f00000000000000000000803f00000000000000000000c041000000000000003b0000000000000000000000bb000070c2cdcc4c3d000000000000807f000080bf000000bf0000804000000000000000000000807f0000964290c1793c00000000000000c1000000000000807fb63a98b24ea57b34d6ab8d3954a57b34d8ab97b2093b7b34bb3b4bba14ad333b7cb39d3616ad333b7cb34bba7b3c333bbd3d07b87eaa0000cab0523c83aa0000cbb007b8223e0000000000008fc2f53d003c0000000000000000000000000000003c00000000003c003c0000000000009a35000000000000003c0000003c0000003c000000000000",
    "0000a4420000a44200000000000000000000803f00000000000000000000803f00000000000000000000c041000000000000003b0000000000000000000000bb000070c2cdcc4c3d000000000000807f000080bf000000bf0000804000000000000000000000807f0000964290c1793c00000000000000c1000000000000807f473b5ab0fda2662a2ba9833a09a3662a2da959b07e3b662a263bb9b59ca80000ceae2439a0a80000ceaeb9b5b63b0000263bb9b59ca80000ceae2439a0a80000ceaeb9b5b63b00000000000000000000003c0000000000000000000000000000003c00000000003c00bc003c000000009a35000000000000003c0000003c0000003c000000000000",
];
/// Native material choice. Widget focus-to-variant selection remains portable.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ShellMaterial {
    Notification,
    NotificationSubdued,
    Dock,
    Apps,
    Widget,
    WidgetSubdued,
}
impl ShellMaterial {
    pub fn bytes(self, scheme: crate::public::Scheme) -> Vec<u8> {
        use crate::public::Scheme;
        let i = match self {
            Self::Notification => 0,
            Self::NotificationSubdued => 2,
            Self::Dock => 4,
            Self::Apps => 6,
            Self::Widget => 8,
            Self::WidgetSubdued => 10,
        } + usize::from(scheme == Scheme::Dark);
        let s = CAPTURED[i];
        s.as_bytes()
            .chunks_exact(2)
            .map(|p| {
                let c = |x: u8| if x <= b'9' { x - b'0' } else { x - b'a' + 10 };
                c(p[0]) * 16 + c(p[1])
            })
            .collect()
    }
    /// Owned capture's measured bounds and CABackdropLayer scale; not a
    /// formula for the private producer's capture extent.
    pub fn capture_geometry(self, scheme: crate::public::Scheme) -> ([f64; 2], f64) {
        let b = self.bytes(scheme);
        let size = std::array::from_fn(|i| {
            2. * f64::from(f32::from_le_bytes(b[i * 4..i * 4 + 4].try_into().unwrap()))
        });
        (size, if self == Self::Dock { 0.5 } else { 0.25 })
    }
    /// Exact original displacement words for an explicitly matched source.
    /// Normalize only the two inactive singular lanes; no source remapping.
    pub fn captured_binding(self, scheme: crate::public::Scheme, edr: f64) -> Result<Binding> {
        let mut b = self.bytes(scheme);
        let half =
            |b: &[u8], i: usize| u16::from_le_bytes(b[48 + i..48 + i + 2].try_into().unwrap());
        let word =
            |b: &[u8], i: usize| f32::from_le_bytes(b[48 + i..48 + i + 4].try_into().unwrap());
        if half(&b, 180) == 0 && !word(&b, 52).is_finite() {
            b[100..104].copy_from_slice(&1f32.to_le_bytes());
        }
        if half(&b, 190) == 0 && !word(&b, 76).is_finite() {
            b[124..128].copy_from_slice(&0f32.to_le_bytes());
        }
        decode(&b, Layout::Sdf264, edr)
    }
    /// Host logical extent mapping, not an inferred native capture producer.
    pub fn binding(
        self,
        scheme: crate::public::Scheme,
        source_rect: [f64; 4],
        edr: f64,
    ) -> Result<Binding> {
        if !source_rect.iter().all(|x| x.is_finite())
            || source_rect[2] <= 0.
            || source_rect[3] <= 0.
        {
            return Err(Error("invalid native shell source rectangle"));
        }
        let mut binding = self.captured_binding(scheme, edr)?;
        binding.uniforms.displacement_matrix = [1. / source_rect[2], 0., 0., -1. / source_rect[3]];
        if !binding
            .uniforms
            .displacement_matrix
            .iter()
            .all(|x| x.is_finite())
        {
            return Err(Error("shell source precision exhausted"));
        }
        Ok(binding)
    }
}
/// Immutable input-image pyramid, with continuous box footprints; no rendered
/// glass map or dependence on display resolution.
pub fn source_from_scene(scene: &Scene) -> Result<(MipSource, [f64; 4])> {
    let (width, height) = (scene.width, scene.height);
    if width > 4096 || height > 4096 || width * height > 12_582_912 {
        return Err(Error("shell source budget exceeded"));
    }
    let r = [
        scene.origin[0] - scene.step[0] / 2.,
        scene.origin[1] - scene.step[1] / 2.,
        width as f64 * scene.step[0],
        height as f64 * scene.step[1],
    ];
    if !r.iter().all(|v| v.is_finite()) || r[2] <= 0. || r[3] <= 0. {
        return Err(Error("invalid source extent"));
    }
    let values: Vec<Color> = scene
        .rgba
        .iter()
        .map(|c| [c[0] * c[3], c[1] * c[3], c[2] * c[3], c[3]])
        .collect();
    if values.iter().any(|c| !(0. ..=1.).contains(&c[3])) {
        return Err(Error("invalid shell source alpha"));
    }
    let mut levels = vec![(width, height, values)];
    let (mut w, mut h) = (width, height);
    while (w > 1 || h > 1) && levels.len() < 12 {
        w = (w / 2).max(1);
        h = (h / 2).max(1);
        let dx = r[2] / w as f64;
        let dy = r[3] / h as f64;
        // Precompute sparse separable hat weights once per destination axis.
        // Same integral as Scene::integrate, without full-axis work per texel.
        let weights =
            |axis: usize, count: usize, n: usize, d: f64| -> Result<Vec<Vec<(usize, f64)>>> {
                (0..count)
                    .map(|i| {
                        let center = (r[axis] + (i as f64 + 0.5) * d - scene.origin[axis])
                            / scene.step[axis];
                        let radius = d / 2. / scene.step[axis];
                        Ok(crate::axis_weights(n, center - radius, center + radius)?
                            .into_iter()
                            .enumerate()
                            .filter(|(_, v)| *v != 0.)
                            .collect())
                    })
                    .collect()
            };
        let xs = weights(0, w, width, dx)?;
        let ys = weights(1, h, height, dy)?;
        let mut values = Vec::with_capacity(w * h);
        for wy in &ys {
            for wx in &xs {
                let mut c = [0.; 4];
                for &(j, b) in wy {
                    for &(i, a) in wx {
                        for (k, v) in c.iter_mut().enumerate() {
                            *v += levels[0].2[j * width + i][k] * a * b;
                        }
                    }
                }
                c[3] = c[3].clamp(0., 1.);
                values.push(c);
            }
        }
        levels.push((w, h, values));
    }
    Ok((MipSource::new(levels)?, r))
}

const VIBRANCY: [&str; 12] = [
    "3ee8993fe02d80bf16d9cebd000000006666663f075f98be9b55ff3e840dcfbd000000006666663f226c98be522780bf270fb33f000000006666663f0000000000000000000000000000803f00000000",
    "7e8c2940121497bfd781f3bd000000009999193ef38eb3be7bf2e83f211ff4bd000000009999193e2aa9b3bef60697bfaa603840000000009999193e0000000000000000000000000000803f00000000",
    "3ee8993fe02d80bf16d9cebd000000006666663f075f98be9b55ff3e840dcfbd000000006666663f226c98be522780bf270fb33f000000006666663f0000000000000000000000000000803f00000000",
    "7e8c2940121497bfd781f3bd000000009999193ef38eb3be7bf2e83f211ff4bd000000009999193e2aa9b3bef60697bfaa603840000000009999193e0000000000000000000000000000803f00000000",
    "6c78823fe3a51bbfb5157bbd000000006666263f6b0939bedd93173f917e7bbd000000006666263fa22339be559f1bbfa5bd913f000000006666263f0000000000000000000000000000803f00000000",
    "1e859b3fce8892befaedebbc000000009999993e7b14aebd79c7813fb1bfecbc000000009999993ee848aebd976e92be67b3a23f000000009999993e0000000000000000000000000000803f00000000",
    "3ee8993fe02d80bf16d9cebd000000006666663f075f98be9b55ff3e840dcfbd000000006666663f226c98be522780bf270fb33f000000006666663f0000000000000000000000000000803f00000000",
    "7e8c2940121497bfd781f3bd000000009999193ef38eb3be7bf2e83f211ff4bd000000009999193e2aa9b3bef60697bfaa603840000000009999193e0000000000000000000000000000803f00000000",
    "d781733fe02d00bf16d94ebd000000009999193f075f18be4772193ff2414fbd000000009999193f3e7918be522700bf0456863f000000009999193f0000000000000000000000000000803f00000000",
    "151d813f13d024bf4aea84bd000000003333333f25e443bead690e3fb81e85bd000000003333333f5cfe43bef8c224bfae47913f000000003333333f0000000000000000000000000000803f00000000",
    "d781733fe02d00bf16d94ebd000000009999193f075f18be4772193ff2414fbd000000009999193f3e7918be522700bf0456863f000000009999193f0000000000000000000000000000803f00000000",
    "151d813f13d024bf4aea84bd000000003333333f25e443bead690e3fb81e85bd000000003333333f5cfe43bef8c224bfae47913f000000003333333f0000000000000000000000000000803f00000000",
];

/// Graph-level vibrancy operands, not an automatic native mask or layer selection.
#[derive(Clone, Debug, PartialEq)]
pub struct ShellVibrancy {
    pub bytes: [u8; 80],
    pub matrix: [[f64; 5]; 4],
    pub clamp_limit: f64,
    pub backdrop_aware: Option<bool>,
    pub preserve_hue: Option<bool>,
}
impl ShellMaterial {
    pub fn vibrancy(self, scheme: crate::public::Scheme) -> ShellVibrancy {
        use crate::public::Scheme;
        let i = match self {
            Self::Notification => 0,
            Self::NotificationSubdued => 2,
            Self::Dock => 4,
            Self::Apps => 6,
            Self::Widget => 8,
            Self::WidgetSubdued => 10,
        } + usize::from(scheme == Scheme::Dark);
        let hex = VIBRANCY[i].as_bytes();
        let c = |x: u8| if x <= b'9' { x - b'0' } else { x - b'a' + 10 };
        let bytes = std::array::from_fn(|i| c(hex[i * 2]) * 16 + c(hex[i * 2 + 1]));
        let matrix = std::array::from_fn(|i| {
            std::array::from_fn(|j| {
                let at = (i * 5 + j) * 4;
                f64::from(f32::from_le_bytes(bytes[at..at + 4].try_into().unwrap()))
            })
        });
        ShellVibrancy {
            bytes,
            matrix,
            clamp_limit: 1.,
            backdrop_aware: None,
            preserve_hue: None,
        }
    }
    /// Explicit coverage, sampled premultiplied color, destination and hue policy.
    pub fn vibrant_layer(
        self,
        scheme: crate::public::Scheme,
        source_alpha: f64,
        sampled: Color,
        destination: Color,
        preserve_hue: bool,
    ) -> Result<Color> {
        let c = self.vibrancy(scheme);
        crate::native_appearance::vibrant_color_matrix(crate::native_appearance::Vibrant {
            source_alpha,
            sampled,
            destination,
            matrix: c.matrix,
            clamp_limit: c.clamp_limit,
            preserve_hue,
        })
    }
}
