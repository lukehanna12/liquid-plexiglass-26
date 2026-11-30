//! Native font outline host handoff. No font asset or glyph cache is included.
use crate::{Error, Result, Vec2};
pub const NATIVE_CLOCK_FONT: &str = ".SFNS-Regular";
pub type Contours = Vec<Vec<Vec<Vec2>>>;
#[derive(Clone, Debug)]
pub struct ClockGlyph {
    pub font: String,
    pub position: Vec2,
    pub contours: Contours,
}
#[derive(Clone, Debug)]
pub struct ClockRun {
    pub schema: u32,
    pub font: String,
    pub size: f64,
    pub metrics: [f64; 3],
    pub glyphs: Vec<ClockGlyph>,
}
pub fn validate_clock_request(text: &str, size: f64) -> Result<()> {
    if text.encode_utf16().count() > 4096 || !size.is_finite() || size <= 0. || size > 1e6 {
        return Err(Error("invalid clock text request"));
    }
    Ok(())
}
/// Translate each original native outline independently. Font size and optical
/// axis selection belong to the CoreText host, never an interpolated atlas.
pub fn clock_font_paths(run: &ClockRun, origin: Vec2) -> Result<Vec<Contours>> {
    if run.schema != 1
        || run.font != NATIVE_CLOCK_FONT
        || !run.size.is_finite()
        || run.size <= 0.
        || run.size > 1e6
        || !run
            .metrics
            .iter()
            .chain(origin.iter())
            .all(|x| x.is_finite())
        || run.glyphs.len() > 8192
    {
        return Err(Error("invalid native clock run"));
    }
    let mut total = 0usize;
    run.glyphs
        .iter()
        .map(|g| {
            if !g.position.iter().all(|x| x.is_finite()) {
                return Err(Error("invalid clock glyph position"));
            }
            g.contours
                .iter()
                .map(|c| {
                    if c.is_empty() {
                        return Err(Error("invalid glyph contour"));
                    }
                    for (i, segment) in c.iter().enumerate() {
                        if segment.last().is_none()
                            || segment.last() != c[(i + 1) % c.len()].first()
                        {
                            return Err(Error("open or discontinuous native contour"));
                        }
                    }

                    c.iter()
                        .map(|s| {
                            total += 1;
                            if !(2..=4).contains(&s.len()) || total > 1_000_000 {
                                return Err(Error("invalid glyph segment"));
                            }
                            s.iter()
                                .map(|p| {
                                    let q = [
                                        p[0] + g.position[0] + origin[0],
                                        p[1] + g.position[1] + origin[1],
                                    ];
                                    if !q.iter().all(|x| x.is_finite()) {
                                        return Err(Error("clock coordinate overflow"));
                                    }
                                    Ok(q)
                                })
                                .collect::<Result<Vec<_>>>()
                        })
                        .collect::<Result<Vec<_>>>()
                })
                .collect::<Result<Vec<_>>>()
        })
        .collect()
}
