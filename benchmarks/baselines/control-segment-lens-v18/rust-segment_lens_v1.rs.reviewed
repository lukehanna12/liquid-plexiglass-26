//! Native UIKit free-sliding target geometry. C2 presentation and optical
//! rendering are separate, as-yet unqualified stages.
use crate::{Error, Result};
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct SegmentLensTargetV1 {
    pub center: [f64; 2],
    pub size: [f64; 2],
    pub radius: f64,
}
pub const SEGMENT_LENS_V1_EDGE_LIMIT: f64 = 12.;
pub const SEGMENT_LENS_V1_EDGE_COEFFICIENT: f64 = 0.55;
pub fn segment_lens_target_v1(
    centers: &[f64],
    widths: &[f64],
    initial: usize,
    target: usize,
    offset: f64,
    lifted: bool,
) -> Result<SegmentLensTargetV1> {
    if centers.len() < 2
        || centers.len() != widths.len()
        || initial >= centers.len()
        || target >= centers.len()
        || !offset.is_finite()
        || centers
            .iter()
            .enumerate()
            .any(|(i, x)| !x.is_finite() || centers[..i].contains(x))
        || widths.iter().any(|x| !x.is_finite() || *x <= 8.)
    {
        return Err(Error("invalid UIKit segment lens target"));
    }
    let raw = centers[initial] + offset;
    let c = centers[target];
    let mut x = c;
    if lifted {
        if c == centers.iter().copied().fold(f64::INFINITY, f64::min) {
            let b = raw.max(c);
            x = b - (1. - 1. / (1. + (raw - b) / 12. * -0.55)) * 12.;
        } else if c == centers.iter().copied().fold(f64::NEG_INFINITY, f64::max) {
            let b = raw.min(c);
            x = b + (1. - 1. / (1. + (raw - b) / 12. * 0.55)) * 12.;
        } else {
            x = raw;
        }
    }
    let width = widths[target] - 8. + if lifted { 24. } else { 0. };
    let height = 40. + if lifted { 16. } else { 0. };
    if !x.is_finite() || !width.is_finite() {
        return Err(Error("segment lens coordinate overflow"));
    }
    Ok(SegmentLensTargetV1 {
        center: [x, 24.],
        size: [width, height],
        radius: height / 2.,
    })
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn native_drag_words() {
        let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("evidence/qualification/control-segment-lens-v1/drag.tsv");
        // Standalone packaged source excludes research fixtures.
        if !path.exists() {
            return;
        }
        let text = std::fs::read_to_string(path).unwrap();
        let mut n = 0;
        for line in text.lines().skip(1) {
            let p: Vec<_> = line.split('\t').collect();
            let nums = |s: &str| {
                s.split(',')
                    .map(|s| s.parse::<f64>().unwrap())
                    .collect::<Vec<_>>()
            };
            let r = segment_lens_target_v1(
                &nums(p[1]),
                &nums(p[2]),
                p[3].parse().unwrap(),
                p[4].parse().unwrap(),
                p[5].parse().unwrap(),
                true,
            )
            .unwrap();
            assert_eq!(
                r.center[0].to_bits(),
                p[6].parse::<f64>().unwrap().to_bits(),
                "{}",
                line
            );
            assert_eq!(r.size, [p[7].parse().unwrap(), p[8].parse().unwrap()]);
            n += 1;
        }
        assert_eq!(n, 66);
    }
}

/// Native scalar spring flow at externally supplied elapsed time. Only
/// directly captured parameter pairs are admitted. Retarget with the current
/// presentation position and velocity; terminal snap and scheduling are separate.
pub fn segment_lens_spring_v1(
    position: f64,
    velocity: f64,
    target: f64,
    elapsed: f64,
    response: f64,
    damping_ratio: f64,
) -> Result<[f64; 2]> {
    if [position, velocity, target, elapsed, response, damping_ratio]
        .iter()
        .any(|x| !x.is_finite())
        || elapsed < 0.
        || !(((response == 0.2 || response == 0.4) && damping_ratio == 0.85)
            || (response == 0.25 && damping_ratio == 1.))
    {
        return Err(Error("unqualified UIKit lens spring parameters"));
    }
    if elapsed == 0. {
        return Ok([position, velocity]);
    }
    let w = 2. * std::f64::consts::PI / response;
    let d = position - target;
    let a = damping_ratio * w;
    let e = (-a * elapsed).exp();
    let (x, v) = if damping_ratio == 1. {
        let b = velocity + w * d;
        (
            target + e * (d + b * elapsed),
            e * (velocity - w * b * elapsed),
        )
    } else {
        let b = w * (1. - damping_ratio * damping_ratio).sqrt();
        let c = (b * elapsed).cos();
        let s = (b * elapsed).sin();
        (
            target + e * (d * c + (velocity + a * d) / b * s),
            e * (velocity * c - (w * w * d + a * velocity) / b * s),
        )
    };
    if !x.is_finite() || !v.is_finite() {
        return Err(Error("UIKit lens spring overflow"));
    }
    Ok([x, v])
}

#[cfg(test)]
mod spring_tests {
    use super::*;
    #[test]
    fn coherent_native_scalar_phases() {
        let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("evidence/qualification/control-segment-lens-v2/spring.tsv");
        if !path.exists() {
            let r = segment_lens_spring_v1(0., 0., 100., 0.022731131641194235, 0.2, 0.85).unwrap();
            assert!(r[0] > 0. && r[1] > 0.);
            return;
        }
        let text = std::fs::read_to_string(path).unwrap();
        let mut count = 0;
        for line in text.lines().skip(1) {
            let x: Vec<f64> = line.split('\t').map(|s| s.parse().unwrap()).collect();
            let r = segment_lens_spring_v1(x[0], x[1], x[2], x[3], x[4], x[5]).unwrap();
            assert!(
                (r[0] - x[6]).abs() < 1e-9 && (r[1] - x[7]).abs() < 1e-8,
                "{}",
                line
            );
            count += 1;
        }
        assert!(count > 60);
    }
}

/// Explicit-hit event routing. Hit index and mostly-inside are supplied by
/// the host; no native disabled-item or hit-testing claim is made.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SegmentLensEventV1 {
    Down,
    Move,
    Up,
    Cancel,
    Tick,
    Set,
}

#[derive(Clone, Copy, Debug)]
pub struct SegmentLensInputV1 {
    pub index: Option<usize>,
    pub position: Option<f64>,
    pub inside: bool,
}
impl Default for SegmentLensInputV1 {
    fn default() -> Self {
        Self {
            index: None,
            position: None,
            inside: true,
        }
    }
}

#[derive(Clone, Debug)]
pub struct SegmentLensModelV1 {
    centers: Vec<f64>,
    widths: Vec<f64>,
    pub selected: usize,
    pub time: f64,
    pub highlight: Option<usize>,
    pub drag_origin: Option<usize>,
    pub tracking: bool,
    last_x: Option<f64>,
    offset: f64,
    pub lifted: bool,
    pub lift_start: Option<f64>,
    pub unlift_at: Option<f64>,
    pub center: f64,
    pub width: f64,
    pub height: f64,
    pub changed: bool,
    pub activate: bool,
}
impl SegmentLensModelV1 {
    pub fn new(centers: &[f64], widths: &[f64], selected: usize, time: f64) -> Result<Self> {
        let p = segment_lens_target_v1(centers, widths, selected, selected, 0., false)?;
        if !time.is_finite() || time < 0. {
            return Err(Error("invalid lens clock"));
        }
        Ok(Self {
            centers: centers.to_vec(),
            widths: widths.to_vec(),
            selected,
            time,
            highlight: None,
            drag_origin: None,
            tracking: false,
            last_x: None,
            offset: 0.,
            lifted: false,
            lift_start: None,
            unlift_at: None,
            center: p.center[0],
            width: p.size[0],
            height: p.size[1],
            changed: false,
            activate: false,
        })
    }
    fn rest(&mut self) {
        self.lifted = false;
        self.lift_start = None;
        self.unlift_at = None;
        self.width = self.widths[self.selected] - 8.;
        self.height = 40.;
    }
    fn lift(&mut self, index: usize) {
        if !self.lifted {
            self.lifted = true;
            self.lift_start = Some(self.time);
            self.unlift_at = None;
            self.width = self.widths[index] + 16.;
            self.height = 56.;
        }
    }
    fn unlift(&mut self) -> Result<()> {
        if !self.lifted {
            return Ok(());
        }
        let deadline = self
            .lift_start
            .ok_or(Error("missing lens lift timestamp"))?
            + 0.22;
        if self.time >= deadline {
            self.rest();
        } else if self.unlift_at.is_none() {
            self.unlift_at = Some(deadline);
        }
        Ok(())
    }
    pub fn advance(
        &self,
        event: SegmentLensEventV1,
        time: f64,
        input: SegmentLensInputV1,
    ) -> Result<Self> {
        if !time.is_finite()
            || time < self.time
            || self.selected >= self.centers.len()
            || input.index.is_some_and(|i| i >= self.centers.len())
            || input.position.is_some_and(|x| !x.is_finite())
        {
            return Err(Error("invalid UIKit lens event"));
        }
        let mut s = self.clone();
        s.time = time;
        s.changed = false;
        s.activate = false;
        if s.unlift_at.is_some_and(|t| time >= t) {
            s.rest();
        }
        match event {
            SegmentLensEventV1::Tick => {}
            SegmentLensEventV1::Set => {
                let i = input.index.ok_or(Error("missing programmatic selection"))?;
                if s.tracking || s.lifted {
                    return Err(Error("unqualified programmatic lens selection"));
                }
                s.changed = s.selected != i;
                s.selected = i;
                s.center = s.centers[i];
                s.rest();
            }
            SegmentLensEventV1::Down => {
                if s.tracking {
                    return Err(Error("overlapping UIKit lens touch"));
                }
                if let Some(i) = input.index.filter(|_| input.inside) {
                    s.tracking = true;
                    s.highlight = Some(i);
                    if i == s.selected {
                        s.drag_origin = Some(i);
                        s.offset = 0.;
                        s.last_x = Some(input.position.ok_or(Error("missing lens grab position"))?);
                        s.lift(i);
                    }
                }
            }
            SegmentLensEventV1::Move if s.tracking => {
                let i = input
                    .index
                    .ok_or(Error("explicit native closest segment required"))?;
                if let Some(initial) = s.drag_origin {
                    let x = input
                        .position
                        .ok_or(Error("missing lens movement position"))?;
                    s.offset += x - s.last_x.ok_or(Error("missing prior lens position"))?;
                    s.last_x = Some(x);
                    s.highlight = Some(i);
                    s.lift(i);
                    let p =
                        segment_lens_target_v1(&s.centers, &s.widths, initial, i, s.offset, true)?;
                    s.center = p.center[0];
                    s.width = p.size[0];
                    s.height = p.size[1];
                } else if input.inside {
                    s.highlight = Some(i);
                }
            }
            SegmentLensEventV1::Up | SegmentLensEventV1::Cancel if s.tracking => {
                let drag = s.drag_origin.is_some();
                let chosen = if event == SegmentLensEventV1::Up && (drag || input.inside) {
                    s.highlight
                } else {
                    None
                };
                if let Some(i) = chosen.filter(|i| *i != s.selected) {
                    if i >= s.centers.len() {
                        return Err(Error("invalid lens highlighted segment"));
                    }
                    s.selected = i;
                    s.changed = true;
                    s.activate = true;
                    s.center = s.centers[i];
                    if !drag {
                        s.lift(i);
                    }
                    if !s.lifted {
                        s.rest();
                    }
                } else if drag {
                    s.center = s.centers[s.selected];
                }
                s.unlift()?;
                s.highlight = None;
                s.drag_origin = None;
                s.tracking = false;
                s.last_x = None;
            }
            _ => {}
        }
        Ok(s)
    }
}
#[cfg(test)]
mod lifecycle_tests {
    use super::*;
    #[test]
    fn native_lifecycle_routes() {
        let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("evidence/qualification/control-segment-lens-v3/lifecycle.tsv");
        let init =
            || SegmentLensModelV1::new(&[38., 142., 254.], &[76., 132., 92.], 0, 0.).unwrap();
        if !path.exists() {
            let s = init()
                .advance(
                    SegmentLensEventV1::Down,
                    0.1,
                    SegmentLensInputV1 {
                        index: Some(0),
                        position: Some(38.),
                        inside: true,
                    },
                )
                .unwrap();
            let s = s
                .advance(SegmentLensEventV1::Up, 0.15, SegmentLensInputV1::default())
                .unwrap();
            assert!(s.lifted);
            assert!(
                !s.advance(
                    SegmentLensEventV1::Tick,
                    0.35,
                    SegmentLensInputV1::default()
                )
                .unwrap()
                .lifted
            );
            return;
        }
        let data = std::fs::read_to_string(path).unwrap();
        let mut s = init();
        let mut case = "";
        let mut count = 0;
        let mut actions = 0;
        for line in data.lines().skip(1) {
            let p: Vec<_> = line.split('\t').collect();
            if case != p[0] {
                s = init();
                case = p[0];
            }
            let event = match p[2] {
                "down" => SegmentLensEventV1::Down,
                "move" => SegmentLensEventV1::Move,
                "up" => SegmentLensEventV1::Up,
                "cancel" => SegmentLensEventV1::Cancel,
                "set" => SegmentLensEventV1::Set,
                "tick" => SegmentLensEventV1::Tick,
                _ => panic!("unknown native event"),
            };
            let idx = |x: &str| {
                if x.is_empty() {
                    None
                } else {
                    Some(x.parse::<usize>().unwrap())
                }
            };
            let pos = |x: &str| {
                if x.is_empty() {
                    None
                } else {
                    Some(x.parse::<f64>().unwrap())
                }
            };
            s = s
                .advance(
                    event,
                    p[3].parse().unwrap(),
                    SegmentLensInputV1 {
                        index: idx(p[6]),
                        position: pos(p[5]),
                        inside: p[7] == "1",
                    },
                )
                .unwrap();
            if s.activate {
                actions += 1;
            }
            s = s
                .advance(
                    SegmentLensEventV1::Tick,
                    p[4].parse().unwrap(),
                    SegmentLensInputV1::default(),
                )
                .unwrap();
            assert_eq!(s.selected, p[8].parse::<usize>().unwrap(), "{}", line);
            if !p[11].is_empty() {
                assert_eq!(s.highlight, idx(p[9]), "{}", line);
                assert_eq!(s.drag_origin, idx(p[10]), "{}", line);
                assert_eq!(s.lifted, p[11] == "1", "{}", line);
                assert_eq!(
                    s.center.to_bits(),
                    p[12].parse::<f64>().unwrap().to_bits(),
                    "{}",
                    line
                );
                assert_eq!(s.width, p[13].parse::<f64>().unwrap());
                assert_eq!(s.height, p[14].parse::<f64>().unwrap());
            }
            count += 1;
        }
        assert_eq!(count, 64);
        assert_eq!(actions, 9);
    }
}

/// Explicit native displacement uniform operands. Only observed lens amounts.
#[derive(Clone, Copy, Debug)]
pub struct SegmentLensWarpUniformsV1 {
    pub matrix: [f32; 4],
    pub clamp: [f32; 2],
    pub offset: [f32; 2],
}
pub fn segment_lens_warp_uniforms_v1(
    source: [usize; 2],
    valid: [usize; 2],
    amount: f64,
) -> Result<SegmentLensWarpUniformsV1> {
    if source.iter().any(|&n| n == 0 || n > 4096)
        || valid.iter().zip(source).any(|(&n, s)| n == 0 || n > s)
        || ![9., -14., -17.5].contains(&amount)
    {
        return Err(Error("unqualified lens displacement uniform operands"));
    }
    Ok(SegmentLensWarpUniformsV1 {
        matrix: [
            (amount / source[0] as f64) as f32,
            0.,
            0.,
            (amount / source[1] as f64) as f32,
        ],
        clamp: [
            ((valid[0] as f64 - 0.5) / source[0] as f64) as f32,
            ((valid[1] as f64 - 0.5) / source[1] as f64) as f32,
        ],
        offset: [0.; 2],
    })
}
fn lens_half(w: u16) -> f64 {
    let s = if w & 0x8000 == 0 { 1. } else { -1. };
    let e = (w >> 10) & 31;
    let m = (w & 1023) as f64;
    if e == 0 {
        s * m * 2f64.powi(-24)
    } else {
        s * (1024. + m) * 2f64.powi(e as i32 - 25)
    }
}
/// Explicit finite half-texture consumer, axis aligned and EDR=1.
pub fn segment_lens_warp_sample_v1(
    source: &crate::half_sampler::Texture,
    field: &crate::half_sampler::Texture,
    source_uv: [f32; 2],
    field_uv: [f32; 2],
    u: SegmentLensWarpUniformsV1,
) -> Result<[u16; 4]> {
    if source_uv
        .iter()
        .chain(field_uv.iter())
        .chain(u.matrix.iter())
        .chain(u.clamp.iter())
        .chain(u.offset.iter())
        .any(|v| !v.is_finite())
        || u.matrix[1] != 0.
        || u.matrix[2] != 0.
    {
        return Err(Error("unqualified lens displacement sample operands"));
    }
    let mut a = [0.; 3];
    for (k, v) in a.iter_mut().enumerate() {
        *v = lens_half(field.sample_bits(field_uv[0] as f64, field_uv[1] as f64, k)?);
    }
    let z: [f32; 2] = std::array::from_fn(|i| {
        u.clamp[i].min(source_uv[i] + (a[i] as f32 - u.offset[i]) * u.matrix[i * 3])
    });
    let mut out = [0; 4];
    for (k, v) in out.iter_mut().enumerate() {
        *v = crate::output_color::half_bits(
            lens_half(source.sample_bits(z[0] as f64, z[1] as f64, k)?) * a[2],
        );
    }
    Ok(out)
}
#[cfg(test)]
mod warp_tests {
    use super::*;
    #[test]
    fn native_warp_passes() {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("evidence/qualification/control-segment-lens-v4");
        if !dir.exists() {
            return;
        }
        for line in std::fs::read_to_string(dir.join("uniforms.tsv"))
            .unwrap()
            .lines()
        {
            let a: Vec<_> = line.split('\t').collect();
            let nums: Vec<usize> = a[..4].iter().map(|n| n.parse().unwrap()).collect();
            let u = segment_lens_warp_uniforms_v1(
                [nums[0], nums[1]],
                [nums[2], nums[3]],
                a[4].parse().unwrap(),
            )
            .unwrap();
            let hex = u
                .matrix
                .iter()
                .chain(u.clamp.iter())
                .chain(u.offset.iter())
                .flat_map(|x| x.to_le_bytes())
                .map(|b| format!("{b:02x}"))
                .collect::<String>();
            assert_eq!(hex, a[5]);
        }
        let words = |p: &str| {
            std::fs::read(dir.join(p))
                .unwrap()
                .chunks_exact(2)
                .map(|v| u16::from_le_bytes([v[0], v[1]]))
                .collect::<Vec<_>>()
        };
        let u = segment_lens_warp_uniforms_v1([128, 64], [116, 56], 9.).unwrap();
        for enc in [45, 79] {
            let src =
                crate::half_sampler::Texture::new(128, 64, words(&format!("{enc}-source.bin")))
                    .unwrap();
            let field =
                crate::half_sampler::Texture::new(128, 64, words(&format!("{enc}-field.bin")))
                    .unwrap();
            let exp = words(&format!("{enc}-expected.bin"));
            for y in 0..56 {
                for x in 0..116 {
                    let uv = [(x as f32 + 0.5) / 128., (y as f32 + 0.5) / 64.];
                    let got = segment_lens_warp_sample_v1(&src, &field, uv, uv, u).unwrap();
                    assert_eq!(
                        &got,
                        &exp[(y * 128 + x) * 4..(y * 128 + x + 1) * 4],
                        "{enc}: {x},{y}"
                    );
                }
            }
        }
    }
}

/// Explicit selector-65 displacement profile: supplied native half geometry
/// and derivative width, not automatic geometry or field allocation.
pub fn segment_lens_displacement_profile_v1(
    geometry: [u16; 4],
    fwidth: f32,
    parameters: [u16; 8],
) -> Result<[u16; 4]> {
    if geometry
        .iter()
        .chain(parameters.iter())
        .any(|x| x & 0x7c00 == 0x7c00)
        || !fwidth.is_finite()
        || fwidth < 0.
    {
        return Err(Error("invalid explicit lens displacement profile"));
    }
    let [d, nx, ny, a] = geometry.map(lens_half);
    let [height, curvature, offset, edge_offset, cos, sin, _, _] = parameters.map(lens_half);
    if height <= 0. || !(0. ..=1.).contains(&curvature) {
        return Err(Error("invalid lens displacement height/curvature"));
    }
    let h = |x| lens_half(crate::output_color::half_bits(x));
    let depth = -h(d + offset) as f32;
    let edge = depth - edge_offset as f32;
    let fw = fwidth.max(0.0001);
    let t = (depth / height as f32).clamp(0., 1.);
    let base = 1. - if t < 1. { 0.292900002f32 } else { 0. };
    let circle = (1. - (1. - t) * (1. - t)).sqrt();
    let mag = h((1. - (base + (circle - base) * curvature as f32)) as f64);
    let coverage = h((((height as f32 - depth) / fw + 0.5).clamp(0., 1.)) as f64);
    let out = [
        h(mag * h(nx * cos - ny * sin)) * coverage,
        h(mag * h(nx * sin + ny * cos)) * coverage,
        if edge < -5. {
            0.
        } else {
            ((edge / fw + 0.5).clamp(0., 1.) * a as f32) as f64
        },
        1.,
    ];
    if out.iter().any(|x| !x.is_finite()) {
        return Err(Error("lens displacement profile overflow"));
    }
    Ok(out.map(crate::output_color::half_bits))
}
#[cfg(test)]
mod profile_tests {
    use super::*;
    #[test]
    fn explicit_backdrop_profile_words() {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("evidence/qualification/control-segment-lens-v5");
        if !dir.exists() {
            return;
        }
        let words = |p: &str| {
            std::fs::read(dir.join(p))
                .unwrap()
                .chunks_exact(2)
                .map(|v| u16::from_le_bytes([v[0], v[1]]))
                .collect::<Vec<_>>()
        };
        let g = words("42-geometry.bin");
        let exp = words("42-expected.bin");
        let p = [0x5080, 0x3c00, 0, 0, 0x3c00, 0, 0, 0];
        let d = |x: usize, y: usize| -lens_half(g[(y * 128 + x) * 4]) as f32;
        for y in 0..56 {
            for x in 0..116 {
                let i = (y * 128 + x) * 4;
                let fw = (d(x | 1, y) - d(x & !1, y)).abs() + (d(x, y | 1) - d(x, y & !1)).abs();
                assert_eq!(
                    segment_lens_displacement_profile_v1(g[i..i + 4].try_into().unwrap(), fw, p)
                        .unwrap(),
                    exp[i..i + 4],
                    "{x},{y}"
                );
            }
        }
    }
}

/// Native rectangular hit route for the enabled 48-point UIKit lens.
pub fn segment_lens_hit_test_v1(
    widths: &[f64],
    rtl: bool,
    point: [f64; 2],
) -> Result<SegmentLensInputV1> {
    if widths.len() < 2
        || widths.iter().any(|w| !w.is_finite() || *w <= 8.)
        || point.iter().any(|x| !x.is_finite())
    {
        return Err(Error("invalid UIKit lens hit operands"));
    }
    let total: f64 = widths.iter().sum();
    if !total.is_finite() {
        return Err(Error("lens hit size overflow"));
    }
    let [x, y] = point;
    let mut left = if rtl { total } else { 0. };
    let mut closest = None;
    let mut minimum = f32::INFINITY;
    for (i, &w) in widths.iter().enumerate() {
        let p = if rtl { left - w } else { left };
        left += if rtl { -w } else { w };
        if x >= p && x < p + w && y >= 0. && y < 48. {
            closest = Some(i);
            break;
        }
        let distance = (p - x)
            .max(0.)
            .max(x - p - w)
            .hypot((-y).max(0.).max(y - 48.)) as f32;
        if closest.is_none() || distance < minimum {
            minimum = distance;
            closest = Some(i);
        }
    }
    Ok(SegmentLensInputV1 {
        index: closest,
        inside: x >= -70. && x < total + 70. && y >= -70. && y < 118.,
        position: Some(x),
    })
}
#[cfg(test)]
mod hit_tests {
    use super::*;
    #[test]
    fn native_hit_grid() {
        let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("evidence/qualification/control-segment-lens-v6/hits.tsv");
        if !path.exists() {
            return;
        }
        let text = std::fs::read_to_string(path).unwrap();
        let mut n = 0;
        for line in text.lines() {
            let a: Vec<_> = line.split('\t').collect();
            let r = segment_lens_hit_test_v1(
                &[76., 132., 92.],
                a[0] == "1",
                [a[1].parse().unwrap(), a[2].parse().unwrap()],
            )
            .unwrap();
            assert_eq!(r.index, Some(a[3].parse().unwrap()), "{line}");
            assert_eq!(r.inside, a[4] == "1", "{line}");
            n += 1;
        }
        assert_eq!(n, 2098);
    }
}

/// Independent backdrop-warp optical phase; not the host lift progress.
pub fn segment_lens_optical_phase_v1(phase: f64) -> Result<[f64; 13]> {
    if !phase.is_finite() || !(0. ..=1.).contains(&phase) {
        return Err(Error("invalid lens optical phase"));
    }
    Ok([
        0.0 + (9.0 - 0.0) * phase,
        0.0 + (-17.5 - 0.0) * phase,
        0.0 + (-10.0 - 0.0) * phase,
        0.0 + (-14.0 - 0.0) * phase,
        0.0 + (14.0 - 0.0) * phase,
        0.0 + (8.0 - 0.0) * phase,
        0.0 + (9.214245141273075 - 0.0) * phase,
        0.0 + (-14.0 - 0.0) * phase,
        0.0 + (11.200000000000001 - 0.0) * phase,
        -5.0 + (2.9473683834075928 - -5.0) * phase,
        0.0 + (31.11111068725586 - 0.0) * phase,
        0.0 + (-11.199999809265137 - 0.0) * phase,
        16.0 + (0.0 - 16.0) * phase,
    ])
}
pub enum SegmentLensHeldBindingV1 {
    Background(crate::native_filter::Binding),
    Foreground(crate::air_foreground::Uniforms),
}
pub fn segment_lens_held_binding_v1(bytes: &[u8]) -> Result<SegmentLensHeldBindingV1> {
    let mut b = bytes.to_vec();
    if ![264, 128].contains(&b.len()) {
        return Err(Error("invalid held lens binding"));
    }
    if b.len() == 264 {
        if f32::from_le_bytes(b[112..116].try_into().unwrap()) != 0. {
            return Err(Error("unqualified lens shadow offset"));
        }
        b[112..116].fill(0);
    }
    let hex = b.iter().map(|x| format!("{x:02x}")).collect::<String>();
    if !["000068420000e04100000000000000000000803f00000000000000000000803f000000000000803f0000e041000000000000003c00000000000000000000803c000060c16edb363e000000000000807f000080bf000000bf0000000000000000000000000000807f000060410000807f000000000000e0c0000000000000003e003cdc84dc0400005900003c7081000064836503003c0000003cdc84dc0400005900003c7081000064836503003c0000daad7200728000000880daad220000804f004f80daad000000000000eeb38b3f000000000000000000c9000000000000003c00000000003c00bc003c0000662e0000003c00bc00b800000000c33b0000003c000000000000","000068420000e04100000000000000000000803f00000000000000000000803f000000000000803f0000e04100000000cdcc4c3b00000000000000000000803b000000000000807f00000000afa13c400000807f8ee3f841ea46773fee8384be333333c1000000000000803f000000000000803f000000000000000000000000","000068420000e04100008040000000000000803f00000000000000000000803f000000000000803f0000e041000000000000003c00000000000000000000803c000060c16edb363e000000000000807f000080bf000000bf0000000000000000000000000000807f000060410000807f000000000000e0c0000000000000003e003cdc84dc0400005900003c7081000064836503003c0000003cdc84dc0400005900003c7081000064836503003c0000daad7200728000000880daad220000804f004f80daad000000000000eeb38b3f000000000000000000c9000000000000003c00000000003c00bc003c0000662e0000003c00bc00b800000000c33b0000003c000000000000","000068420000e04100008040000000000000803f00000000000000000000803f000000000000803f0000e04100000000cdcc4c3b00000000000000000000803b000000000000807f00000000afa13c400000807f8ee3f841ea46773fee8384be333333c1000000000000803f000000000000803f000000000000000000000000","000068420000e041000080c0000000000000803f00000000000000000000803f000000000000803f0000e041000000000000003c00000000000000000000803c000060c16edb363e000000000000807f000080bf000000bf0000000000000000000000000000807f000060410000807f000000000000e0c0000000000000003e003cdc84dc0400005900003c7081000064836503003c0000003cdc84dc0400005900003c7081000064836503003c0000daad7200728000000880daad220000804f004f80daad000000000000eeb38b3f000000000000000000c9000000000000003c00000000003c00bc003c0000662e0000003c00bc00b800000000c33b0000003c000000000000"].contains(&hex.as_str()){return Err(Error("unqualified held lens binding"));}
    if b.len() == 264 {
        b[100..104].copy_from_slice(&1f32.to_le_bytes());
        b[108..112].copy_from_slice(&1f32.to_le_bytes());
        Ok(SegmentLensHeldBindingV1::Background(
            crate::native_filter::decode(&b, crate::native_filter::Layout::Sdf264, 1.)?,
        ))
    } else {
        b[68..72].fill(0);
        b[80..84].fill(0);
        Ok(SegmentLensHeldBindingV1::Foreground(
            crate::native_filter::BindingWordsV1::unpack(
                &b,
                crate::native_filter::BindingLayoutV1::Sdf128,
            )?
            .decode_foreground(0x3c00)?,
        ))
    }
}

#[cfg(test)]
mod optical_v7_tests {
    use super::*;
    #[test]
    fn independent_phase() {
        let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("evidence/qualification/control-segment-lens-v7");
        if !root.exists() {
            assert_eq!(segment_lens_optical_phase_v1(1.).unwrap()[0], 9.);
            return;
        }
        for line in std::fs::read_to_string(root.join("phases.tsv"))
            .unwrap()
            .lines()
        {
            let row: Vec<_> = line.split('\t').collect();
            let actual = segment_lens_optical_phase_v1(row[2].parse().unwrap()).unwrap();
            for (a, b) in actual.iter().zip(&row[3..]) {
                let b: f64 = b.parse().unwrap();
                assert!((a - b).abs() < 1e-12, "{row:?}");
            }
        }
        assert!(segment_lens_optical_phase_v1(f64::NAN).is_err());
    }
    #[test]
    fn held_bindings() {
        let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("evidence/qualification/control-segment-lens-v7");
        if !root.exists() {
            assert!(segment_lens_held_binding_v1(&[0; 128]).is_err());
            return;
        }
        for line in std::fs::read_to_string(root.join("bindings.tsv"))
            .unwrap()
            .lines()
        {
            let (_, h) = line.split_once('\t').unwrap();
            let mut b: Vec<_> = (0..h.len())
                .step_by(2)
                .map(|i| u8::from_str_radix(&h[i..i + 2], 16).unwrap())
                .collect();
            assert!(segment_lens_held_binding_v1(&b).is_ok());
            b[0] ^= 1;
            assert!(segment_lens_held_binding_v1(&b).is_err());
        }
    }
}

/// Active selector-85 opacityPair fragment. Native half FMA denominator,
/// half division and half multiplication. Endpoint pruning belongs to host.
pub fn segment_lens_opacity_pair_v1(rgba: [u16; 4], amount: f64) -> Result<[u16; 4]> {
    if rgba.iter().any(|x| x & 0x7c00 == 0x7c00)
        || !amount.is_finite()
        || !(0. ..1.).contains(&amount)
    {
        return Err(Error("invalid explicit lens opacity pair"));
    }
    let v = rgba.map(lens_half);
    if !(0. ..=1.).contains(&v[3]) {
        return Err(Error("invalid opacity pair alpha"));
    }
    let h = |x| lens_half(crate::output_color::half_bits(x));
    let p = h(amount);
    if p >= 1. {
        return Err(Error("opacity pair endpoint requires host pruning"));
    }
    let scale = h(h(1. - p) / h(1. - p * v[3]));
    let out = v.map(|x| crate::output_color::half_bits(x * scale));
    if out.iter().any(|x| x & 0x7c00 == 0x7c00) {
        return Err(Error("opacity pair overflow"));
    }
    Ok(out)
}
#[cfg(test)]
mod opacity_pair_tests {
    use super::*;
    #[test]
    fn active_native_opacity_pair_words() {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("evidence/qualification/control-segment-lens-v8");
        if !dir.exists() {
            assert_eq!(
                segment_lens_opacity_pair_v1([0x3000, 0x3400, 0x3600, 0x3800], 0.5).unwrap(),
                [0x2d55, 0x3155, 0x3400, 0x3555]
            );
            return;
        }
        let mut n = 0;
        for f in [
            "pair-probe.tsv.replay.tsv",
            "pair-holdout.tsv.replay.tsv",
            "pair-threshold.tsv.replay.tsv",
        ] {
            for line in std::fs::read_to_string(dir.join(f)).unwrap().lines() {
                let a: Vec<u16> = line.split('\t').map(|x| x.parse().unwrap()).collect();
                let got =
                    segment_lens_opacity_pair_v1(a[1..5].try_into().unwrap(), lens_half(a[0]))
                        .unwrap();
                assert_eq!(got, a[5..9]);
                assert_eq!(got, a[9..13]);
                n += 4;
            }
        }
        assert_eq!(n, 1024);
        assert!(segment_lens_opacity_pair_v1([0x3c00; 4], 1.).is_err());
    }
}

/// Captured held-lens key/fill composition, explicit half coverage and destination.
pub fn segment_lens_held_highlight_v1(
    source_alpha: u16,
    destination: [u16; 4],
) -> Result<[u16; 4]> {
    if source_alpha & 0x7c00 == 0x7c00 || destination.iter().any(|v| v & 0x7c00 == 0x7c00) {
        return Err(Error("invalid held highlight operands"));
    }
    let columns: [u16; 20] = [
        15654, 45774, 45774, 0, 47545, 14919, 47545, 0, 44189, 44191, 15798, 0, 0, 0, 0, 15360,
        14848, 14848, 14848, 0,
    ];
    let color = destination.map(lens_half);
    let matrix = std::array::from_fn(|r| std::array::from_fn(|c| lens_half(columns[c * 4 + r])));
    Ok(crate::native_appearance::Vibrant {
        source_alpha: lens_half(source_alpha),
        sampled: color,
        destination: color,
        matrix,
        clamp_limit: 1.,
        preserve_hue: false,
    }
    .evaluate_finite()?
    .map(crate::output_color::half_bits))
}
#[cfg(test)]
mod held_highlight_tests {
    use super::*;
    #[test]
    fn explicit_held_highlight_words() {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("evidence/qualification/control-segment-lens-v9/active.tsv");
        if !dir.exists() {
            assert_eq!(
                segment_lens_held_highlight_v1(0, [0x3800, 0x3800, 0x3800, 0x3c00]).unwrap(),
                [0x3800, 0x3800, 0x3800, 0x3c00]
            );
            return;
        }
        let text = std::fs::read_to_string(dir).unwrap();
        let mut n = 0;
        for row in text.lines() {
            let p: Vec<u16> = row.split('\t').map(|x| x.parse().unwrap()).collect();
            let out = segment_lens_held_highlight_v1(p[4], p[5..9].try_into().unwrap()).unwrap();
            assert_eq!(out, p[9..13], "{row}");
            n += 4;
        }
        assert_eq!(n, 2288);
    }
}

/// Explicit native aligned texture capture. Only the defined subrectangle
/// is returned; the allocation's uninitialized padding is not admitted.
#[derive(Clone, Copy)]
pub struct SegmentLensCaptureDrawV1<'a> {
    pub source_size: [usize; 2],
    pub source_origin: [i32; 2],
    pub target_rect: [i32; 4],
    pub over: bool,
    pub words: &'a [u16],
}
pub fn segment_lens_source_capture_v1(
    size: [usize; 2],
    defined_rect: [usize; 4],
    draws: &[SegmentLensCaptureDrawV1<'_>],
) -> Result<Vec<u16>> {
    let valid_size = |s: [usize; 2]| s.iter().all(|&x| x > 0 && x <= 4096);
    let [sx, sy, sw, sh] = defined_rect;
    if !valid_size(size)
        || sw == 0
        || sh == 0
        || sx.checked_add(sw).is_none_or(|x| x > size[0])
        || sy.checked_add(sh).is_none_or(|y| y > size[1])
        || draws.is_empty()
        || draws.len() > 16
        || draws[0].over
        || sw * sh * draws.len() > 16777216
    {
        return Err(Error("invalid lens capture domain"));
    }
    let mut out = vec![0u16; sw * sh * 4];
    let finite = |w: u16| w & 0x7c00 != 0x7c00;
    let alpha = |w: u16| w <= 0x3c00 || w == 0x8000;
    let bits = crate::output_color::half_bits;
    let [sx, sy, sw, sh] = [sx, sy, sw, sh].map(|x| x as i64);
    for d in draws {
        let [tw, th] = d.source_size;
        let [x, y, w, h] = d.target_rect.map(i64::from);
        let [u, v] = d.source_origin.map(i64::from);
        if !valid_size(d.source_size)
            || w <= 0
            || h <= 0
            || [x, y, w, h, u, v].iter().any(|x| x.abs() > 1 << 24)
            || d.words.len() != tw * th * 4
        {
            return Err(Error("invalid lens capture draw"));
        }
        let (x0, y0, x1, y1) = (
            sx.max(x),
            sy.max(y),
            (sx + sw).min(x + w),
            (sy + sh).min(y + h),
        );
        if x0 >= x1 || y0 >= y1 {
            continue;
        }
        if u + x0 - x < 0 || v + y0 - y < 0 || u + x1 - x > tw as i64 || v + y1 - y > th as i64 {
            return Err(Error("lens capture outside source bounds"));
        }
        for j in y0..y1 {
            for i in x0..x1 {
                let from = ((v + j - y) as usize * tw + (u + i - x) as usize) * 4;
                let to = (((j - sy) * sw + i - sx) as usize) * 4;
                let p = &d.words[from..from + 4];
                if !alpha(p[3]) || !p.iter().copied().all(finite) {
                    return Err(Error("invalid reachable capture words"));
                }
                if !d.over {
                    out[to..to + 4].copy_from_slice(p);
                    continue;
                }
                let keep = lens_half(bits(1. - lens_half(p[3])));
                for c in 0..4 {
                    let w = bits(lens_half(p[c]) + keep * lens_half(out[to + c]));
                    if !finite(w) || (c == 3 && !alpha(w)) {
                        return Err(Error("lens capture arithmetic overflow"));
                    }
                    out[to + c] = w;
                }
            }
        }
    }
    Ok(out)
}

#[cfg(test)]
mod source_capture_tests {
    use super::*;
    #[test]
    fn exact_native_capture() {
        let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("evidence/qualification/control-segment-lens-v10");
        let read_words = |p: &str| {
            std::fs::read(root.join(p))
                .unwrap()
                .chunks_exact(2)
                .map(|x| u16::from_le_bytes([x[0], x[1]]))
                .collect::<Vec<_>>()
        };
        if !root.exists() {
            let words = [0x8000, 0x3800, 0, 0x3c00];
            assert_eq!(
                segment_lens_source_capture_v1(
                    [1, 1],
                    [0, 0, 1, 1],
                    &[SegmentLensCaptureDrawV1 {
                        source_size: [1, 1],
                        source_origin: [0, 0],
                        target_rect: [0, 0, 1, 1],
                        over: false,
                        words: &words
                    }]
                )
                .unwrap(),
                words
            );
            return;
        }
        let manifest = std::fs::read_to_string(root.join("cases.tsv")).unwrap();
        let mut lines = manifest.lines();
        let mut count = 0;
        while let Some(l) = lines.next() {
            let p: Vec<_> = l.split('\t').collect();
            let n: Vec<usize> = p[1..].iter().map(|x| x.parse().unwrap()).collect();
            let rows: Vec<Vec<&str>> = (0..n[6])
                .map(|_| lines.next().unwrap().split('\t').collect())
                .collect();
            let sources: Vec<_> = rows.iter().map(|p| read_words(p[0])).collect();
            let draws: Vec<_> = rows
                .iter()
                .zip(&sources)
                .map(|(p, words)| {
                    let v: Vec<i32> = p[1..].iter().map(|x| x.parse().unwrap()).collect();
                    SegmentLensCaptureDrawV1 {
                        source_size: [v[0] as usize, v[1] as usize],
                        source_origin: [v[2], v[3]],
                        target_rect: [v[4], v[5], v[6], v[7]],
                        over: v[8] != 0,
                        words,
                    }
                })
                .collect();
            let got =
                segment_lens_source_capture_v1([n[0], n[1]], [n[2], n[3], n[4], n[5]], &draws)
                    .unwrap();
            assert_eq!(got, read_words(p[0]), "{}", p[0]);
            count += got.len();
        }
        assert_eq!(count, 1489192);
    }
}

#[cfg(test)]
mod negative_warp_tests {
    use super::*;
    #[test]
    fn native_coordinates_for_positive_and_negative_warps() {
        let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("evidence/qualification/control-segment-lens-v11");
        if !root.exists() {
            return;
        }
        let read_words = |p: &str| {
            std::fs::read(root.join(p))
                .unwrap()
                .chunks_exact(2)
                .map(|x| u16::from_le_bytes([x[0], x[1]]))
                .collect::<Vec<_>>()
        };
        let manifest = std::fs::read_to_string(root.join("cases.tsv")).unwrap();
        let mut count = 0;
        for line in manifest.lines() {
            let a: Vec<_> = line.split('\t').collect();
            let size = |i: usize| a[i].parse::<usize>().unwrap();
            let source =
                crate::half_sampler::Texture::new(size(2), size(3), read_words(a[1])).unwrap();
            let field =
                crate::half_sampler::Texture::new(size(5), size(6), read_words(a[4])).unwrap();
            let u: Vec<f32> = a[9..].iter().map(|x| x.parse().unwrap()).collect();
            let uniform = SegmentLensWarpUniformsV1 {
                matrix: u[..4].try_into().unwrap(),
                clamp: u[4..6].try_into().unwrap(),
                offset: u[6..8].try_into().unwrap(),
            };
            let data = std::fs::read(root.join(a[7])).unwrap();
            assert_eq!(data.len(), size(8) * 24);
            for (i, p) in data.chunks_exact(24).enumerate() {
                let v: [f32; 4] = std::array::from_fn(|k| {
                    f32::from_le_bytes(p[k * 4..k * 4 + 4].try_into().unwrap())
                });
                let expected: [u16; 4] = std::array::from_fn(|k| {
                    u16::from_le_bytes(p[16 + k * 2..18 + k * 2].try_into().unwrap())
                });
                let got = segment_lens_warp_sample_v1(
                    &source,
                    &field,
                    [v[0], v[1]],
                    [v[2], v[3]],
                    uniform,
                )
                .unwrap();
                assert_eq!(got, expected, "{} {}", a[0], i);
                count += 4;
            }
        }
        assert_eq!(count, 290536);
    }
}

/// Held 56-point capsule material; explicit allocation and native bleed flag.
pub fn segment_lens_held_material_v1(
    background: bool,
    width: f64,
    source_size: [usize; 2],
    part: i32,
    bleed_darken: bool,
    negative_shadow_zero: bool,
) -> Result<(Vec<u8>, SegmentLensHeldBindingV1)> {
    let payload = if background {
        "000060c16edb363e000000000000807f000080bf000000bf0000000000000000000000000000807f000060410000807f000000800000e0c0000000000000003e003cdc84dc0400005900003c7081000064836503003c0000003cdc84dc0400005900003c7081000064836503003c0000daad7200728000000880daad220000804f004f80daad000000000000eeb38b3f000000000000000000c9000000000000003c00000000003c00bc003c0000662e0000003c00bc00b800000000c33b0000003c000000000000"
    } else {
        "000000000000807f00000000afa13c400000807f8ee3f841ea46773fee8384be333333c1000000000000803f000000000000803f000000000000000000000000"
    };
    if !width.is_finite()
        || !(56. ..=4096.).contains(&width)
        || f64::from((width / 2.) as f32) != width / 2.
        || source_size.iter().any(|&x| x == 0 || x > 4096)
        || ![-4, 0, 4].contains(&part)
        || !background && part == -4
    {
        return Err(Error("invalid held material operands"));
    }
    let mut b = vec![0u8; if background { 264 } else { 128 }];
    for i in (0..payload.len()).step_by(2) {
        b[64 + i / 2] = u8::from_str_radix(&payload[i..i + 2], 16).unwrap();
    }
    for (i, v) in [
        width / 2.,
        28.,
        part as f64,
        0.,
        1.,
        0.,
        0.,
        1.,
        0.,
        1.,
        28.,
        0.,
        1. / source_size[0] as f64,
        0.,
        0.,
        1. / source_size[1] as f64,
    ]
    .iter()
    .enumerate()
    {
        b[i * 4..i * 4 + 4].copy_from_slice(&(*v as f32).to_le_bytes());
    }
    let mut n;
    let binding = if background {
        b[112..116].copy_from_slice(
            &(if negative_shadow_zero {
                0x80000000u32
            } else {
                0
            })
            .to_le_bytes(),
        );
        b[232..234].copy_from_slice(&(if bleed_darken { 0x3c00u16 } else { 0xbc00 }).to_le_bytes());
        b[234..236].copy_from_slice(&(if bleed_darken { 0u16 } else { 0x3c00 }).to_le_bytes());
        n = b.clone();
        n[100..104].copy_from_slice(&1f32.to_le_bytes());
        n[108..112].copy_from_slice(&1f32.to_le_bytes());
        SegmentLensHeldBindingV1::Background(crate::native_filter::decode(
            &n,
            crate::native_filter::Layout::Sdf264,
            1.,
        )?)
    } else {
        n = b.clone();
        n[68..72].fill(0);
        n[80..84].fill(0);
        SegmentLensHeldBindingV1::Foreground(
            crate::native_filter::BindingWordsV1::unpack(
                &n,
                crate::native_filter::BindingLayoutV1::Sdf128,
            )?
            .decode_foreground(0x3c00)?,
        )
    };
    Ok((b, binding))
}
#[cfg(test)]
mod material_producer_tests {
    use super::*;
    #[test]
    fn generated_native_held_bytes() {
        let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("evidence/qualification/control-segment-lens-v12/bindings.tsv");
        if !path.exists() {
            assert!(segment_lens_held_material_v1(true, 116., [128, 64], 0, false, false).is_ok());
            return;
        }
        let mut count = 0;
        for line in std::fs::read_to_string(path).unwrap().lines() {
            let p: Vec<_> = line.split('\t').collect();
            let (bytes, _) = segment_lens_held_material_v1(
                p[0] == "background",
                p[1].parse().unwrap(),
                [p[2].parse().unwrap(), p[3].parse().unwrap()],
                p[4].parse::<f64>().unwrap() as i32,
                p[5] == "1",
                p[6] == "1",
            )
            .unwrap();
            assert_eq!(
                bytes.iter().map(|v| format!("{v:02x}")).collect::<String>(),
                p[7]
            );
            count += bytes.len();
        }
        assert_eq!(count, 6288);
    }
}

/// Held lens field atlas: the observed storage and shader selection remain
/// explicit outside this plan. Positions use native Float32 transport.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SegmentLensFieldStageV1 {
    Backdrop,
    InnerCold,
    Content,
    InnerWarm,
}
#[derive(Clone, Debug, PartialEq)]
pub struct SegmentLensFieldPartV1 {
    pub op: u8,
    pub indices: Vec<u16>,
    pub prefix: [f32; 12],
}
#[derive(Clone, Debug, PartialEq)]
pub struct SegmentLensHeldFieldPlanV1 {
    pub size: [usize; 2],
    pub origin: [i32; 2],
    pub defined_rect: [usize; 4],
    pub vertices: [[f32; 6]; 16],
    pub matrix: [f32; 16],
    pub parts: [SegmentLensFieldPartV1; 2],
    pub profile: [f32; 8],
}
pub fn segment_lens_held_field_plan_v1(
    rect: [f64; 4],
    stage: SegmentLensFieldStageV1,
) -> Result<SegmentLensHeldFieldPlanV1> {
    let [x, y, w, h] = rect;
    if !rect.iter().all(|x| x.is_finite())
        || (x * 2.).fract() != 0.
        || y.fract() != 0.
        || x.abs() > 32768.
        || y.abs() > 32768.
        || w.fract() != 0.
        || !(86. ..=3968.).contains(&w)
        || h != 56.
    {
        return Err(Error("unqualified held lens field geometry"));
    }
    let l = x.floor() as i32;
    let y0 = y as i32;
    let span = ((x + w).ceil() as i32 - l) as usize;
    let width = w as usize;
    let a = |n: usize| n.div_ceil(64) * 64;
    use SegmentLensFieldStageV1::*;
    let (origin, defined_rect, size, blend, height) = match stage {
        Backdrop => ([l, y0], [0, 0, span, 56], [a(span), 64], 0.5, 36.),
        InnerCold => (
            [l - 14, y0 + 4],
            [14, 0, width, 52],
            [a(span + 28), 64],
            0.,
            11.203125,
        ),
        Content => (
            [l - 18, y0 - 18],
            [18, 18, span, 56],
            [a(span + 35), 128],
            0.5,
            11.203125,
        ),
        InnerWarm => (
            [l - 32, y0 - 32],
            [32, 32, width, 56],
            [a(span + 63), 128],
            0.,
            11.203125,
        ),
    };
    let half = [(w / 2.) as f32, 28.];
    let (lanes, extent) = crate::native_sdf_materialize(
        crate::NativeSdfMaterializer::Mode4 { radius: 28. },
        1,
        1.,
        half,
    )?;
    let bounds = crate::NativeSdfBounds {
        face_bounds: rect,
        shifted_bounds: rect,
        union_bounds: rect,
    };
    let g = crate::native_sdf_resolved_grid_v1(
        bounds,
        1.,
        half,
        extent,
        crate::NativeSdfDrawRoute::SplitFace,
    )?
    .ok_or(Error("missing split grid"))?;
    let vertices = std::array::from_fn(|n| {
        let i = n % 4;
        let j = n / 4;
        [
            g.x[i] as f32,
            g.y[j] as f32,
            if stage == Backdrop { 0. } else { -1. },
            1.,
            g.sdf_x[i],
            g.sdf_y[j],
        ]
    });
    let sx = 2. / size[0] as f32;
    let sy = 2. / size[1] as f32;
    let matrix = [
        sx,
        0.,
        0.,
        0.,
        0.,
        -sy,
        0.,
        0.,
        0.,
        0.,
        0.,
        0.,
        -1. - sx * origin[0] as f32,
        1. + sy * origin[1] as f32,
        0.,
        1.,
    ];
    let part = |op, indices, shape: [f32; 4]| {
        let mut prefix = [half[0], 28., 4., blend, 1., 0., 0., 1., 0., 0., 0., 0.];
        prefix[8..].copy_from_slice(&shape);
        SegmentLensFieldPartV1 {
            op,
            indices,
            prefix,
        }
    };
    let parts = [
        part(
            21,
            vec![
                0, 1, 5, 5, 4, 0, 3, 7, 6, 6, 2, 3, 10, 11, 15, 15, 14, 10, 9, 13, 12, 12, 8, 9,
            ],
            lanes,
        ),
        part(
            20,
            vec![
                1, 2, 6, 6, 5, 1, 4, 5, 9, 9, 8, 4, 6, 7, 11, 11, 10, 6, 9, 10, 14, 14, 13, 9, 5,
                6, 10, 10, 9, 5,
            ],
            [0.; 4],
        ),
    ];
    Ok(SegmentLensHeldFieldPlanV1 {
        size,
        origin,
        defined_rect,
        vertices,
        matrix,
        parts,
        profile: [height, 1., 0., 0., 1., 0., 0., 0.],
    })
}

#[cfg(test)]
mod held_field_plan_tests {
    use super::*;
    #[test]
    fn generated_held_fields_match_native_inputs() {
        let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("evidence/qualification/control-segment-lens-v16/plans.tsv");
        if !path.exists() {
            return;
        }
        let hex = |v: &[u8]| v.iter().map(|x| format!("{x:02x}")).collect::<String>();
        let floats = |v: &[f32]| hex(&v.iter().flat_map(|v| v.to_le_bytes()).collect::<Vec<_>>());
        let words = |v: &[u16]| hex(&v.iter().flat_map(|v| v.to_le_bytes()).collect::<Vec<_>>());
        let mut count = 0;
        for line in std::fs::read_to_string(path).unwrap().lines() {
            let p: Vec<_> = line.split('\t').collect();
            let rect: Vec<f64> = p[2].split(',').map(|x| x.parse().unwrap()).collect();
            let stage = match p[1] {
                "backdrop" => SegmentLensFieldStageV1::Backdrop,
                "innerCold" => SegmentLensFieldStageV1::InnerCold,
                "content" => SegmentLensFieldStageV1::Content,
                "innerWarm" => SegmentLensFieldStageV1::InnerWarm,
                _ => panic!("unknown stage"),
            };
            let out = segment_lens_held_field_plan_v1(rect.try_into().unwrap(), stage).unwrap();
            assert_eq!(
                out.size.to_vec(),
                p[3].split(',')
                    .map(|x| x.parse().unwrap())
                    .collect::<Vec<usize>>(),
                "{}",
                p[0]
            );
            assert_eq!(
                out.defined_rect.to_vec(),
                p[4].split(',')
                    .map(|x| x.parse().unwrap())
                    .collect::<Vec<usize>>()
            );
            assert_eq!(floats(&out.vertices.concat()), p[5], "{}", p[0]);
            assert_eq!(floats(&out.matrix), p[6], "{}", p[0]);
            assert_eq!(floats(&out.parts[0].prefix), p[7]);
            assert_eq!(floats(&out.parts[1].prefix), p[8]);
            assert_eq!(
                words(
                    &out.profile
                        .map(|v| crate::output_color::half_bits(f64::from(v)))
                ),
                p[9]
            );
            assert_eq!(words(&out.parts[0].indices), p[10]);
            assert_eq!(words(&out.parts[1].indices), p[11]);
            count += 1;
        }
        assert_eq!(count, 40);
    }
}

/// Held source capture geometry in the observed 200pt root regime.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SegmentLensCaptureStageV1 {
    Backdrop,
    Background,
    Foreground,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct SegmentLensLabelCaptureV1 {
    pub rect: [i32; 4],
    pub size: [usize; 2],
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SegmentLensCapturePlanDrawV1 {
    pub source_size: [usize; 2],
    pub source_origin: [i32; 2],
    pub target_rect: [i32; 4],
    pub over: bool,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SegmentLensHeldCapturePlanV1 {
    pub size: [usize; 2],
    pub origin: [i32; 2],
    pub defined_rect: [usize; 4],
    pub draws: Vec<SegmentLensCapturePlanDrawV1>,
}
pub fn segment_lens_held_capture_plan_v1(
    rect: [f64; 4],
    stage: SegmentLensCaptureStageV1,
    root_size: [usize; 2],
    label: Option<SegmentLensLabelCaptureV1>,
) -> Result<SegmentLensHeldCapturePlanV1> {
    let [x, y, w, h] = rect;
    let [rw, rh] = root_size;
    if !rect.iter().all(|v| v.is_finite())
        || (x * 2.).fract() != 0.
        || y.fract() != 0.
        || w.fract() != 0.
        || !(86. ..=3840.).contains(&w)
        || h != 56.
        || rw > 4096
        || rh != 200
        || x < 103.
        || x + w + 103. > rw as f64
        || !(41. ..=103.).contains(&y)
    {
        return Err(Error("unqualified held capture geometry"));
    }
    use SegmentLensCaptureStageV1::*;
    let y = y as i32;
    let wi = w as usize;
    let small = stage != Foreground;
    let ceil64 = |n: usize| n.div_ceil(64) * 64;
    let origin = if small {
        [x.ceil() as i32, y]
    } else {
        [x.floor() as i32 - 100, 0]
    };
    let size = if small {
        [ceil64(wi), 64]
    } else {
        [ceil64(wi + 200), ceil64(rh + 17)]
    };
    let defined_rect = [
        0,
        0,
        if small {
            size[0].min(((x + w + 17.).floor() - x.ceil()) as usize)
        } else {
            size[0].min(wi + 217)
        },
        if small { 64 } else { rh + 17 },
    ];
    let b = match stage {
        Backdrop => [
            (x - 9.).floor() as i32,
            y - 9,
            (x + w + 9.).ceil() as i32,
            y + 65,
        ],
        Background => [
            (x - 10.).ceil() as i32,
            y - 3,
            (x + w + 10.).floor() as i32,
            y + 73,
        ],
        Foreground => [
            (x - 103.).floor() as i32,
            0,
            (x + w + 103.).ceil() as i32,
            rh as i32,
        ],
    };
    let draw = |r: [i32; 4], source_size, source_origin, over| SegmentLensCapturePlanDrawV1 {
        source_size,
        source_origin,
        target_rect: [r[0] - origin[0], r[1] - origin[1], r[2] - r[0], r[3] - r[1]],
        over,
    };
    let mut draws = vec![draw(b, root_size, [b[0], b[1]], false)];
    if let Some(label) = label {
        let [lx, ly, lw, lh] = label.rect;
        if stage == Backdrop
            || label.size.iter().any(|&v| v == 0 || v > 4096)
            || lx < 0
            || ly < 0
            || lw <= 0
            || lh != 48
            || lw as usize > label.size[0]
            || lh as usize > label.size[1]
            || lx as i64 + lw as i64 > rw as i64
            || ly as i64 + lh as i64 > rh as i64
            || ly != y + 4
        {
            return Err(Error("unqualified held label capture"));
        }
        let r = [
            b[0].max(lx),
            b[1].max(ly),
            b[2].min(lx + lw),
            b[3].min(ly + lh),
        ];
        if r[2] > r[0] && r[3] > r[1] {
            draws.push(draw(r, label.size, [r[0] - lx, r[1] - ly], true));
        }
    }
    Ok(SegmentLensHeldCapturePlanV1 {
        size,
        origin,
        defined_rect,
        draws,
    })
}

#[cfg(test)]
mod held_capture_plan_tests {
    use super::*;
    #[test]
    fn generated_capture_geometry_matches_native_draws() {
        let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("evidence/qualification/control-segment-lens-v17/plans.tsv");
        if !path.exists() {
            return;
        }
        let parse = |s: &str| {
            s.split(',')
                .map(|x| x.parse::<i32>().unwrap())
                .collect::<Vec<_>>()
        };
        let mut count = 0;
        for line in std::fs::read_to_string(path).unwrap().lines() {
            let p: Vec<_> = line.split('\t').collect();
            let rect: Vec<f64> = p[2].split(',').map(|x| x.parse().unwrap()).collect();
            let root: Vec<usize> = parse(p[3]).into_iter().map(|v| v as usize).collect();
            let stage = match p[1] {
                "backdrop" => SegmentLensCaptureStageV1::Backdrop,
                "background" => SegmentLensCaptureStageV1::Background,
                "foreground" => SegmentLensCaptureStageV1::Foreground,
                _ => panic!("bad stage"),
            };
            let label = if p[6] == "-" {
                None
            } else {
                Some(SegmentLensLabelCaptureV1 {
                    rect: parse(p[6]).try_into().unwrap(),
                    size: parse(p[7])
                        .into_iter()
                        .map(|v| v as usize)
                        .collect::<Vec<_>>()
                        .try_into()
                        .unwrap(),
                })
            };
            let out = segment_lens_held_capture_plan_v1(
                rect.try_into().unwrap(),
                stage,
                root.try_into().unwrap(),
                label,
            )
            .unwrap();
            assert_eq!(out.size.map(|v| v as i32).to_vec(), parse(p[4]), "{}", p[0]);
            assert_eq!(
                out.defined_rect.map(|v| v as i32).to_vec(),
                parse(p[5]),
                "{}",
                p[0]
            );
            assert_eq!(out.draws.len(), p[8].parse::<usize>().unwrap(), "{}", p[0]);
            for (i, d) in out.draws.iter().enumerate() {
                let j = 9 + i * 4;
                assert_eq!(
                    d.source_size.map(|v| v as i32).to_vec(),
                    parse(p[j]),
                    "{}",
                    p[0]
                );
                assert_eq!(d.source_origin.to_vec(), parse(p[j + 1]), "{}", p[0]);
                assert_eq!(d.target_rect.to_vec(), parse(p[j + 2]), "{}", p[0]);
                assert_eq!(d.over, p[j + 3] == "1", "{}", p[0]);
            }
            count += 1;
        }
        assert_eq!(count, 48);
    }
}

/// Generated held content-corner mesh, with its independent clip scissor.
#[derive(Clone, Debug, PartialEq)]
pub struct SegmentLensHeldCornerPlanV1 {
    pub size: [usize; 2],
    pub scissor: [usize; 4],
    pub vertices: [[f32; 8]; 16],
    pub matrix: [f32; 16],
    pub tex: [f32; 8],
    pub indices: [u16; 24],
}
pub fn segment_lens_held_corner_plan_v1(rect: [f64; 4]) -> Result<SegmentLensHeldCornerPlanV1> {
    let f = segment_lens_held_field_plan_v1(rect, SegmentLensFieldStageV1::Content)?;
    let [x, y, w, h] = rect.map(|v| v as f32);
    let r = x + w;
    let b = y + h;
    let phase = x - x.floor();
    let p = |x, y, u, v, s: f32, t| [x, y, 0., 1., u, v, s + phase, t];
    let a = p(x, y, -1., -1., 1., 1.);
    let c = p(x + 28., y, 0., -1., 29., 1.);
    let d = p(x, y + 28., -1., 0., 1., 29.);
    let e = p(r - 28., y, 0., -1., 31., 1.);
    let g = p(r, y, -1., -1., 59., 1.);
    let j = p(r, y + 28., -1., 0., 59., 29.);
    let k = p(x, y + 28., -1., 0., 1., 31.);
    let l = p(x + 28., b, 0., -1., 29., 59.);
    let m = p(x, b, -1., -1., 1., 59.);
    let n = p(r, y + 28., -1., 0., 59., 31.);
    let o = p(r, b, -1., -1., 59., 59.);
    let q = p(r - 28., b, 0., -1., 31., 59.);
    Ok(SegmentLensHeldCornerPlanV1 {
        size: f.size,
        scissor: [18, 18, w as usize, h as usize],
        vertices: [a, c, d, d, e, g, j, e, k, l, l, m, n, n, o, q],
        matrix: f.matrix,
        tex: [
            1.,
            1.,
            0.,
            0.,
            1. / f.size[0] as f32,
            1. / f.size[1] as f32,
            0.,
            0.,
        ],
        indices: std::array::from_fn(|i| [0, 1, 2, 2, 3, 0][i % 6] + 4 * (i / 6) as u16),
    })
}
/// Two half FMA operations with explicit per-pixel half coverage.
pub fn segment_lens_corner_mix_v1(
    before: &[u16],
    after: &[u16],
    coverage: &[u16],
) -> Result<Vec<u16>> {
    if before.len() != after.len()
        || coverage.len().checked_mul(4) != Some(before.len())
        || before.is_empty()
        || before.len() > 16777216
    {
        return Err(Error("invalid corner mix surfaces"));
    }
    let finite = |w: u16| w & 0x7c00 != 0x7c00;
    let mut out = Vec::with_capacity(before.len());
    for (i, &t) in coverage.iter().enumerate() {
        let t = lens_half(t);
        if !t.is_finite() || !(0. ..=1.).contains(&t) {
            return Err(Error("invalid corner coverage"));
        }
        for c in 0..4 {
            let a = before[i * 4 + c];
            let b = after[i * 4 + c];
            if !finite(a) || !finite(b) {
                return Err(Error("invalid corner mix word"));
            }
            if t == 1. {
                out.push(b);
                continue;
            }
            let x = lens_half(a);
            let y = lens_half(b);
            let bits = crate::output_color::half_bits;
            let word = bits(lens_half(bits(x - x * t)) + y * t);
            if !finite(word) {
                return Err(Error("corner mix overflow"));
            }
            out.push(word);
        }
    }
    Ok(out)
}

#[cfg(test)]
mod held_corner_tests {
    use super::*;
    #[test]
    fn generated_corner_mesh_matches_native() {
        let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("evidence/qualification/control-segment-lens-v18");
        if !root.exists() {
            return;
        }
        let hex = |v: &[u8]| v.iter().map(|x| format!("{x:02x}")).collect::<String>();
        let floats = |v: &[f32]| v.iter().flat_map(|v| v.to_le_bytes()).collect::<Vec<_>>();
        let words = |v: &[u16]| v.iter().flat_map(|v| v.to_le_bytes()).collect::<Vec<_>>();
        let mut count = 0;
        for line in std::fs::read_to_string(root.join("mesh.tsv"))
            .unwrap()
            .lines()
        {
            let p: Vec<_> = line.split('\t').collect();
            let r: Vec<f64> = p[1].split(',').map(|x| x.parse().unwrap()).collect();
            let a = segment_lens_held_corner_plan_v1(r.try_into().unwrap()).unwrap();
            let parse = |s: &str| {
                s.split(',')
                    .map(|x| x.parse::<usize>().unwrap())
                    .collect::<Vec<_>>()
            };
            assert_eq!(a.size.to_vec(), parse(p[2]));
            assert_eq!(a.scissor.to_vec(), parse(p[3]));
            let v = a
                .vertices
                .iter()
                .flat_map(|v| {
                    let mut b = floats(v);
                    b.extend(words(&[15360; 4]));
                    b
                })
                .collect::<Vec<_>>();
            assert_eq!(hex(&v), p[4]);
            assert_eq!(hex(&floats(&a.matrix)), p[5]);
            assert_eq!(hex(&floats(&a.tex)), p[6]);
            assert_eq!(hex(&words(&a.indices)), p[7]);
            count += 1;
        }
        assert_eq!(count, 8);
    }
    #[test]
    fn two_half_fma_mix_matches_active_native_pixels() {
        let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("evidence/qualification/control-segment-lens-v18/active.bin");
        if !path.exists() {
            return;
        }
        let data = std::fs::read(path).unwrap();
        assert_eq!(data.len(), 2376 * 26);
        for p in data.chunks_exact(26) {
            let w = |i| u16::from_le_bytes([p[i], p[i + 1]]);
            let a = [w(0), w(2), w(4), w(6)];
            let b = [w(8), w(10), w(12), w(14)];
            assert_eq!(
                segment_lens_corner_mix_v1(&a, &b, &[w(16)]).unwrap(),
                [w(18), w(20), w(22), w(24)]
            );
        }
    }
}
