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
