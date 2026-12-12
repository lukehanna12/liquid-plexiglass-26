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
