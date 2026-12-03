//! Portable destination-pixel planning. No native optical coefficients or source maps.
use crate::{Error, Vec2, Viewport};

#[derive(Clone, Copy, Debug)]
pub struct PresentationOptions {
    pub rect: [f64; 4],
    pub clip: [f64; 4],
    pub origin: Vec2,
    pub logical_width: f64,
    pub pixel_ratio: f64,
    pub samples: usize,
    pub tile_size: usize,
    pub max_pixels: usize,
}
#[derive(Clone, Copy, Debug)]
pub struct PresentationTile {
    pub pixel: [usize; 4],
    pub bounds: [f64; 4],
    pub viewport: Viewport,
}
#[derive(Clone, Debug)]
pub struct PresentationPlan {
    pub rate: f64,
    pub pixel_ratio: f64,
    pub pixels: usize,
    pub tiles: Vec<PresentationTile>,
}
pub fn plan_presentation(o: PresentationOptions) -> Result<PresentationPlan, Error> {
    let positive = |x: f64| x.is_finite() && x > 0.;
    let valid_rect = |r: [f64; 4]| {
        r.iter().all(|x| x.is_finite())
            && positive(r[2])
            && positive(r[3])
            && (r[0] + r[2]).is_finite()
            && (r[1] + r[3]).is_finite()
    };
    if !valid_rect(o.rect)
        || !valid_rect(o.clip)
        || !o.origin.iter().all(|x| x.is_finite())
        || !positive(o.logical_width)
        || !positive(o.pixel_ratio)
        || !(1..=16).contains(&o.samples)
        || !(1..=1024).contains(&o.tile_size)
        || !(1..=67_108_864).contains(&o.max_pixels)
    {
        return Err(Error("invalid presentation geometry"));
    }
    let [x, y, w, h] = o.rect;
    let [cx, cy, cw, ch] = o.clip;
    let logical_per_css = o.logical_width / w;
    let rate = o.pixel_ratio / logical_per_css;
    let left = x.max(cx);
    let top = y.max(cy);
    let right = (x + w).min(cx + cw);
    let bottom = (y + h).min(cy + ch);
    let edges = [
        ((left - cx) * o.pixel_ratio).floor(),
        ((top - cy) * o.pixel_ratio).floor(),
        ((right - cx) * o.pixel_ratio).ceil(),
        ((bottom - cy) * o.pixel_ratio).ceil(),
    ];
    if !positive(rate)
        || !edges
            .iter()
            .all(|v| v.is_finite() && v.abs() <= 9_007_199_254_740_991.)
    {
        return Err(Error("presentation precision exhausted"));
    }
    let mut plan = PresentationPlan {
        rate,
        pixel_ratio: o.pixel_ratio,
        pixels: 0,
        tiles: Vec::new(),
    };
    if right <= left || bottom <= top || edges[2] <= edges[0] || edges[3] <= edges[1] {
        return Ok(plan);
    }
    let [x0, y0, x1, y1] = edges.map(|v| v as usize);
    let (width, height) = (x1 - x0, y1 - y0);
    plan.pixels = width
        .checked_mul(height)
        .filter(|n| *n <= o.max_pixels)
        .ok_or(Error("visible presentation exceeds pixel budget"))?;
    let base = [
        o.origin[0] + (cx - x) * logical_per_css,
        o.origin[1] + (cy - y) * logical_per_css,
    ];
    let world = base
        .iter()
        .chain(o.origin.iter())
        .fold(1_f64, |a, b| a.max(b.abs()));
    if !base.iter().all(|v| v.is_finite()) || world * f64::EPSILON * 16. > 1. / rate / 16. {
        return Err(Error("presentation coordinate precision exhausted"));
    }
    let side = o.tile_size.min((4096. / o.samples as f64).floor() as usize);
    if width
        .div_ceil(side)
        .checked_mul(height.div_ceil(side))
        .map_or(true, |v| v > 4096)
    {
        return Err(Error("presentation tile budget exceeded"));
    }
    for py in (y0..y1).step_by(side) {
        for px in (x0..x1).step_by(side) {
            let (tw, th) = (side.min(x1 - px), side.min(y1 - py));
            let viewport = Viewport {
                width: tw,
                height: th,
                origin: [base[0] + px as f64 / rate, base[1] + py as f64 / rate],
                density: rate,
                magnification: 1.,
                samples: o.samples,
            };
            if !viewport.origin.iter().all(|v| v.is_finite())
                || ![tw as f64 / rate, th as f64 / rate]
                    .iter()
                    .all(|v| positive(*v))
                || !positive(1. / rate)
            {
                return Err(Error("invalid presentation viewport"));
            }
            plan.tiles.push(PresentationTile {
                pixel: [px, py, tw, th],
                bounds: [
                    (cx - x + px as f64 / o.pixel_ratio) / w,
                    (cy - y + py as f64 / o.pixel_ratio) / h,
                    tw as f64 / (o.pixel_ratio * w),
                    th as f64 / (o.pixel_ratio * h),
                ],
                viewport,
            });
        }
    }
    Ok(plan)
}
