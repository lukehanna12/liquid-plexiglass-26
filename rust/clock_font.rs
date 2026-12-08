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

/// Native 25F80 fvar/avar optical axis metadata. The host supplies the resolved
/// optical size rather than assuming CoreText's fractional size rounding.
pub fn clock_optical_master_weight(optical_size: f64) -> Result<f64> {
    if !(17. ..=96.).contains(&optical_size) {
        return Err(Error("invalid resolved clock optical size"));
    }
    let x = (optical_size - 28.) / if optical_size < 28. { 11. } else { 68. } * 16384.;
    let map = [
        (-16384., -16384.),
        (-13405., -14895.),
        (-5958., -2979.),
        (0., 0.),
        (16384., 16384.),
    ];
    for pair in map.windows(2) {
        let (a, b) = pair[0];
        let (c, d) = pair[1];
        if x <= c {
            return Ok((-(b + (x - a) / (c - a) * (d - b)) / 16384_f64).max(0.));
        }
    }
    Ok(0.)
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ClockGlassVariant {
    Settled,
    Alternate,
}
#[derive(Clone, Copy, Debug)]
pub struct ClockGlassProfile {
    pub variant: ClockGlassVariant,
    /// Exact graph numeric inputs. Boolean graph values are 0/1; contentsScale
    /// describes the observed Retina producer, not a portable rendering scale.
    pub scalars: &'static [(&'static str, f64)],
    pub matrices: [[f32; 20]; 2],
    pub gradient_interpolations: [&'static str; 2],
    pub gradient_control_points: [[[f64; 2]; 4]; 2],
    pub content_format: ClockContentFormat,
    pub element_mode: &'static str,
    pub element_operation: &'static str,
    pub source_sublayer_name: &'static str,
    pub gradient_backdrop_aware: bool,
    pub highlight_backdrop_aware: Option<bool>,
    pub gradient_clamp: Option<f64>,
    pub highlight_clamp: f64,
    pub preserve_hue: Option<bool>,
}
const CLOCK_SCALARS_0: &[(&str, f64)] = &[
    ("background.inputBleedAmount", 64.0),
    ("background.inputBleedBlurRadius", 40.0),
    ("background.inputBleedColorMatrixBlack", 0.0),
    ("background.inputBleedColorMatrixFillColor.0", 1.0),
    ("background.inputBleedColorMatrixFillColor.1", 1.0),
    ("background.inputBleedColorMatrixFillColor.2", 1.0),
    ("background.inputBleedColorMatrixFillColor.3", 0.0),
    ("background.inputBleedColorMatrixSaturation", 1.0),
    ("background.inputBleedColorMatrixWhite", 1.0),
    ("background.inputBleedDarkenBlend", 0.0),
    ("background.inputBleedDistance0", 1.0),
    ("background.inputBleedDistance1", 0.0),
    ("background.inputBleedHeight", 8.0),
    ("background.inputBleedOpacity", 1.0),
    ("background.inputBlurDistance0", -24.0),
    ("background.inputBlurDistance1", -1.0),
    ("background.inputBlurDistance2", 0.0),
    ("background.inputBlurDistance3", 0.0),
    ("background.inputBlurDistance4", 0.0),
    ("background.inputBlurOpacity0", 0.5),
    ("background.inputBlurOpacity1", 1.0),
    ("background.inputBlurOpacity2", 0.5),
    ("background.inputBlurOpacity3", 1.0),
    ("background.inputBlurOpacity4", 1.0),
    ("background.inputBlurRadius", 3.0),
    ("background.inputClamp", 1.0),
    ("background.inputClampPreserveHue", 0.0),
    ("background.inputFaceColorMatrixBlack", 0.5),
    ("background.inputFaceColorMatrixSaturation", 1.0),
    ("background.inputFaceColorMatrixWhite", 1.0),
    ("background.inputFaceOpacity", 0.0),
    ("background.inputInnerRefractionAmount", -60.0),
    ("background.inputInnerRefractionHeight", 6.0),
    ("background.inputMaxHeadroom", 1.2000000476837158),
    ("background.inputOuterRefractionAmount", 0.0),
    ("background.inputOuterRefractionHeight", 0.0),
    ("background.inputRefractionDistance0", -1.0),
    ("background.inputRefractionDistance1", 10.0),
    ("background.inputRefractionOpacity", 0.0),
    ("background.inputSDRGradientDistance0", -1.0),
    ("background.inputSDRGradientDistance1", -0.5),
    ("background.inputSDRHoldingToneEnabled", 1.0),
    ("background.inputSDRHoldingToneWhite", 0.9700000286102295),
    ("background.inputSDRShadowOpacity", 0.07999999821186066),
    ("background.inputShadowAmount", 0.0),
    ("background.inputShadowBlurRadius", 0.0),
    ("background.inputShadowColorMatrixBlack", 0.0),
    ("background.inputShadowColorMatrixSaturation", 1.0),
    ("background.inputShadowColorMatrixWhite", 1.0),
    ("background.inputShadowDistanceOffset", 0.0),
    ("background.inputShadowHeight", 0.0),
    ("background.inputShadowOpacity", 0.0),
    ("background.inputShadowRadius", 0.0),
    ("background.inputShadowVibrancyContribution", 0.0),
    ("capture.marginWidth", 64.0),
    ("capture.scale", 0.25),
    ("output.maximum", 1.0),
    ("output.minimum", -10000.0),
    ("element.contentsOneValueDistance", -24.0),
    ("element.contentsScale", 2.0),
    ("element.contentsZeroValueDistance", 1.0),
    ("gradient.colors.0.0", 1.0),
    ("gradient.colors.0.1", 1.0),
    ("gradient.colors.0.2", 1.0),
    ("gradient.colors.0.3", 1.0),
    ("gradient.colors.1.0", 1.0),
    ("gradient.colors.1.1", 1.0),
    ("gradient.colors.1.2", 1.0),
    ("gradient.colors.1.3", 1.0),
    ("gradient.colors.2.0", 1.0),
    ("gradient.colors.2.1", 1.0),
    ("gradient.colors.2.2", 1.0),
    ("gradient.colors.2.3", 0.0),
    ("gradient.distances.0", -1.0),
    ("gradient.distances.1", 0.0),
    ("gradient.distances.2", 0.0),
    ("gradient.premultiplied", 1.0),
    ("highlight.curvature", 0.7),
    ("highlight.fillAmount", 0.5),
    ("highlight.fillAngle", 2.356194490192345),
    ("highlight.fillColor.0", 1.0),
    ("highlight.fillColor.1", 1.0),
    ("highlight.fillColor.2", 1.0),
    ("highlight.fillColor.3", 1.0),
    ("highlight.fillHeight", 0.75),
    ("highlight.fillHeightOffset", 0.0),
    ("highlight.fillHeightScale", 1.0),
    ("highlight.fillSpread", 0.8726646259971648),
    ("highlight.fillSpreadOffset", 0.0),
    ("highlight.fillSpreadScale", 1.0),
    ("highlight.global", 0.0),
    ("highlight.keyAmount", 0.5),
    ("highlight.keyAngle", -0.7853981633974483),
    ("highlight.keyColor.0", 1.0),
    ("highlight.keyColor.1", 1.0),
    ("highlight.keyColor.2", 1.0),
    ("highlight.keyColor.3", 1.0),
    ("highlight.keyHeight", 0.75),
    ("highlight.keyHeightOffset", 0.0),
    ("highlight.keyHeightScale", 1.0),
    ("highlight.keySpread", 0.8726646259971648),
    ("highlight.keySpreadOffset", 0.0),
    ("highlight.keySpreadScale", 1.0),
    ("highlightFilter.inputClamp", 1.2000000476837158),
];
const CLOCK_MATRICES_0: [[f32; 20]; 2] = [
    [
        f32::from_bits(0x3f800000),
        f32::from_bits(0x00000000),
        f32::from_bits(0x00000000),
        f32::from_bits(0x00000000),
        f32::from_bits(0x3e800000),
        f32::from_bits(0x00000000),
        f32::from_bits(0x3f800000),
        f32::from_bits(0x00000000),
        f32::from_bits(0x00000000),
        f32::from_bits(0x3e800000),
        f32::from_bits(0x00000000),
        f32::from_bits(0x00000000),
        f32::from_bits(0x3f800000),
        f32::from_bits(0x00000000),
        f32::from_bits(0x3e800000),
        f32::from_bits(0x00000000),
        f32::from_bits(0x00000000),
        f32::from_bits(0x00000000),
        f32::from_bits(0x3f800000),
        f32::from_bits(0x00000000),
    ],
    [
        f32::from_bits(0x3fcd3261),
        f32::from_bits(0xbfaae7d5),
        f32::from_bits(0xbe09d495),
        f32::from_bits(0x00000000),
        f32::from_bits(0x3f999999),
        f32::from_bits(0xbecb295e),
        f32::from_bits(0x3f2a3d70),
        f32::from_bits(0xbe0a0903),
        f32::from_bits(0x00000000),
        f32::from_bits(0x3f999999),
        f32::from_bits(0xbecb4395),
        f32::from_bits(0xbfaade01),
        f32::from_bits(0x3feebedf),
        f32::from_bits(0x00000000),
        f32::from_bits(0x3f999999),
        f32::from_bits(0x00000000),
        f32::from_bits(0x00000000),
        f32::from_bits(0x00000000),
        f32::from_bits(0x3f800000),
        f32::from_bits(0x00000000),
    ],
];
const CLOCK_SCALARS_1: &[(&str, f64)] = &[
    ("background.inputBleedAmount", 64.0),
    ("background.inputBleedBlurRadius", 40.0),
    ("background.inputBleedColorMatrixBlack", 0.0),
    ("background.inputBleedColorMatrixFillColor.0", 1.0),
    ("background.inputBleedColorMatrixFillColor.1", 1.0),
    ("background.inputBleedColorMatrixFillColor.2", 1.0),
    ("background.inputBleedColorMatrixFillColor.3", 0.0),
    ("background.inputBleedColorMatrixSaturation", 1.0),
    ("background.inputBleedColorMatrixWhite", 1.0),
    ("background.inputBleedDarkenBlend", 0.0),
    ("background.inputBleedDistance0", 1.0),
    ("background.inputBleedDistance1", 0.0),
    ("background.inputBleedHeight", 8.0),
    ("background.inputBleedOpacity", 1.0),
    ("background.inputBlurDistance0", -24.0),
    ("background.inputBlurDistance1", -1.0),
    ("background.inputBlurDistance2", 0.0),
    ("background.inputBlurDistance3", 0.0),
    ("background.inputBlurDistance4", 0.0),
    ("background.inputBlurOpacity0", 0.5),
    ("background.inputBlurOpacity1", 1.0),
    ("background.inputBlurOpacity2", 0.5),
    ("background.inputBlurOpacity3", 1.0),
    ("background.inputBlurOpacity4", 1.0),
    ("background.inputBlurRadius", 3.0),
    ("background.inputClamp", 1.0),
    ("background.inputClampPreserveHue", 0.0),
    ("background.inputFaceColorMatrixBlack", 0.0),
    ("background.inputFaceColorMatrixSaturation", 1.0),
    ("background.inputFaceColorMatrixWhite", 0.800000011920929),
    ("background.inputFaceOpacity", 0.0),
    ("background.inputInnerRefractionAmount", -60.0),
    ("background.inputInnerRefractionHeight", 6.0),
    ("background.inputMaxHeadroom", 1.2000000476837158),
    ("background.inputOuterRefractionAmount", 0.0),
    ("background.inputOuterRefractionHeight", 0.0),
    ("background.inputRefractionDistance0", -1.0),
    ("background.inputRefractionDistance1", 10.0),
    ("background.inputRefractionOpacity", 0.0),
    ("background.inputSDRGradientDistance0", -1.0),
    ("background.inputSDRGradientDistance1", -0.5),
    ("background.inputSDRHoldingToneEnabled", 1.0),
    ("background.inputSDRHoldingToneWhite", 0.9700000286102295),
    ("background.inputSDRShadowOpacity", 0.07999999821186066),
    ("background.inputShadowAmount", 0.0),
    ("background.inputShadowBlurRadius", 0.0),
    ("background.inputShadowColorMatrixBlack", 0.0),
    ("background.inputShadowColorMatrixSaturation", 1.0),
    ("background.inputShadowColorMatrixWhite", 1.0),
    ("background.inputShadowDistanceOffset", 0.0),
    ("background.inputShadowHeight", 0.0),
    ("background.inputShadowOpacity", 0.0),
    ("background.inputShadowRadius", 0.0),
    ("background.inputShadowVibrancyContribution", 0.0),
    ("capture.marginWidth", 64.0),
    ("capture.scale", 0.25),
    ("output.maximum", 1.0),
    ("output.minimum", -10000.0),
    ("element.contentsOneValueDistance", -24.0),
    ("element.contentsScale", 2.0),
    ("element.contentsZeroValueDistance", 1.0),
    ("gradient.colors.0.0", 1.0),
    ("gradient.colors.0.1", 1.0),
    ("gradient.colors.0.2", 1.0),
    ("gradient.colors.0.3", 1.0),
    ("gradient.colors.1.0", 1.0),
    ("gradient.colors.1.1", 1.0),
    ("gradient.colors.1.2", 1.0),
    ("gradient.colors.1.3", 1.0),
    ("gradient.colors.2.0", 1.0),
    ("gradient.colors.2.1", 1.0),
    ("gradient.colors.2.2", 1.0),
    ("gradient.colors.2.3", 0.0),
    ("gradient.distances.0", -1.0),
    ("gradient.distances.1", 0.0),
    ("gradient.distances.2", 0.0),
    ("gradient.premultiplied", 1.0),
    ("highlight.curvature", 0.7),
    ("highlight.fillAmount", 0.5),
    ("highlight.fillAngle", 2.356194490192345),
    ("highlight.fillColor.0", 1.0),
    ("highlight.fillColor.1", 1.0),
    ("highlight.fillColor.2", 1.0),
    ("highlight.fillColor.3", 1.0),
    ("highlight.fillHeight", 0.75),
    ("highlight.fillHeightOffset", 0.0),
    ("highlight.fillHeightScale", 1.0),
    ("highlight.fillSpread", 0.8726646259971648),
    ("highlight.fillSpreadOffset", 0.0),
    ("highlight.fillSpreadScale", 1.0),
    ("highlight.global", 0.0),
    ("highlight.keyAmount", 0.5),
    ("highlight.keyAngle", -0.7853981633974483),
    ("highlight.keyColor.0", 1.0),
    ("highlight.keyColor.1", 1.0),
    ("highlight.keyColor.2", 1.0),
    ("highlight.keyColor.3", 1.0),
    ("highlight.keyHeight", 0.75),
    ("highlight.keyHeightOffset", 0.0),
    ("highlight.keyHeightScale", 1.0),
    ("highlight.keySpread", 0.8726646259971648),
    ("highlight.keySpreadOffset", 0.0),
    ("highlight.keySpreadScale", 1.0),
    ("highlightFilter.inputClamp", 1.2000000476837158),
];
const CLOCK_MATRICES_1: [[f32; 20]; 2] = [
    [
        f32::from_bits(0x3f800000),
        f32::from_bits(0x00000000),
        f32::from_bits(0x00000000),
        f32::from_bits(0x00000000),
        f32::from_bits(0xbe800000),
        f32::from_bits(0x00000000),
        f32::from_bits(0x3f800000),
        f32::from_bits(0x00000000),
        f32::from_bits(0x00000000),
        f32::from_bits(0xbe800000),
        f32::from_bits(0x00000000),
        f32::from_bits(0x00000000),
        f32::from_bits(0x3f800000),
        f32::from_bits(0x00000000),
        f32::from_bits(0xbe800000),
        f32::from_bits(0x00000000),
        f32::from_bits(0x00000000),
        f32::from_bits(0x00000000),
        f32::from_bits(0x3f800000),
        f32::from_bits(0x00000000),
    ],
    [
        f32::from_bits(0x4043c84b),
        f32::from_bits(0xc014c7e2),
        f32::from_bits(0xbe70068d),
        f32::from_bits(0x00000000),
        f32::from_bits(0x3f800000),
        f32::from_bits(0xbf30ded2),
        f32::from_bits(0x3fb67a0f),
        f32::from_bits(0xbe705532),
        f32::from_bits(0x00000000),
        f32::from_bits(0x3f800000),
        f32::from_bits(0xbf30ebee),
        f32::from_bits(0xc014bfb1),
        f32::from_bits(0x4060fc50),
        f32::from_bits(0x00000000),
        f32::from_bits(0x3f800000),
        f32::from_bits(0x00000000),
        f32::from_bits(0x00000000),
        f32::from_bits(0x00000000),
        f32::from_bits(0x3f800000),
        f32::from_bits(0x00000000),
    ],
];

/// Two observed graphs; selection of the alternate is host-resolved, never size-derived.
pub fn native_clock_glass_profile(variant: ClockGlassVariant) -> ClockGlassProfile {
    let (scalars, matrices) = match variant {
        ClockGlassVariant::Settled => (CLOCK_SCALARS_0, CLOCK_MATRICES_0),
        ClockGlassVariant::Alternate => (CLOCK_SCALARS_1, CLOCK_MATRICES_1),
    };
    ClockGlassProfile {
        variant,
        scalars,
        matrices,
        gradient_interpolations: ["linear", "(0.60938 0.00663; 0.47124 0.99115)"],
        gradient_control_points: CLOCK_GRADIENT_CONTROL_POINTS,
        content_format: native_clock_content_format(),
        element_mode: "contents",
        element_operation: "union",
        source_sublayer_name: "@0",
        gradient_backdrop_aware: true,
        highlight_backdrop_aware: None,
        gradient_clamp: None,
        highlight_clamp: f64::from(f32::from_bits(0x3f99999a)),
        preserve_hue: None,
    }
}
fn validate_clock_scale(size: f64, optical_size: f64) -> Result<f64> {
    if !size.is_finite() || size <= 0. || size > 1e6 {
        return Err(Error("invalid clock size"));
    }
    let w = clock_optical_master_weight(optical_size)?;
    if (size <= 17. && optical_size != 17.)
        || (size >= 96. && optical_size != 96.)
        || (size > 17. && size < 96. && (size - optical_size).abs() > 0.001)
    {
        return Err(Error("optical axis does not match requested size"));
    }
    Ok(w)
}
#[derive(Clone, Debug)]
pub struct ClockGlassPlan {
    pub size: f64,
    pub optical_size: f64,
    pub glyphs: Vec<Contours>,
    pub profile: ClockGlassProfile,
}
/// Strict size-specific original controls; no font rescaling or optical bitmap.
pub fn clock_glass_plan(
    run: &ClockRun,
    requested_size: f64,
    optical_size: f64,
    variant: ClockGlassVariant,
    origin: Vec2,
) -> Result<ClockGlassPlan> {
    if run.size != requested_size {
        return Err(Error("clock run must be resolved at requested size"));
    }
    validate_clock_scale(requested_size, optical_size)?;
    Ok(ClockGlassPlan {
        size: requested_size,
        optical_size,
        glyphs: clock_font_paths(run, origin)?,
        profile: native_clock_glass_profile(variant),
    })
}
#[derive(Clone, Debug)]
pub struct ClockOpticalMasters {
    base: Vec<Contours>,
    delta: Vec<Contours>,
}
impl ClockOpticalMasters {
    /// Bounded two-master model. Native glyph identities must be provided;
    /// positions are separately shaped at the current size.
    pub fn prepare(
        low: &ClockRun,
        high: &ClockRun,
        low_ids: &[u16],
        high_ids: &[u16],
    ) -> Result<Self> {
        if low.size != 17.
            || high.size != 28.
            || low.glyphs.len() != high.glyphs.len()
            || low_ids != high_ids
            || low_ids.len() != low.glyphs.len()
        {
            return Err(Error("native 17/28 optical master runs required"));
        }
        clock_font_paths(low, [0., 0.])?;
        clock_font_paths(high, [0., 0.])?;
        let mut base = Vec::new();
        let mut delta = Vec::new();
        for (a, b) in low.glyphs.iter().zip(&high.glyphs) {
            if a.font != NATIVE_CLOCK_FONT
                || b.font != a.font
                || a.contours.len() != b.contours.len()
            {
                return Err(Error("clock master glyph identity mismatch"));
            }
            let mut bc = Vec::new();
            let mut dc = Vec::new();
            for (c, d) in a.contours.iter().zip(&b.contours) {
                if c.len() != d.len() {
                    return Err(Error("clock master topology mismatch"));
                }
                let mut bs = Vec::new();
                let mut ds = Vec::new();
                for (s, t) in c.iter().zip(d) {
                    if s.len() != t.len() {
                        return Err(Error("clock master topology mismatch"));
                    }
                    let mut bp = Vec::new();
                    let mut dp = Vec::new();
                    for (p, q) in s.iter().zip(t) {
                        let v = [q[0] / 28., q[1] / 28.];
                        bp.push(v);
                        dp.push([p[0] / 17. - v[0], p[1] / 17. - v[1]]);
                    }
                    bs.push(bp);
                    ds.push(dp);
                }
                bc.push(bs);
                dc.push(ds);
            }
            base.push(bc);
            delta.push(dc);
        }
        Ok(Self { base, delta })
    }
    pub fn paths(
        &self,
        size: f64,
        optical_size: f64,
        positions: &[Vec2],
        origin: Vec2,
    ) -> Result<Vec<Contours>> {
        if !size.is_finite()
            || size <= 0.
            || size > 1e6
            || positions.len() != self.base.len()
            || !origin
                .iter()
                .chain(positions.iter().flatten())
                .all(|x| x.is_finite())
        {
            return Err(Error("invalid clock master projection"));
        }
        let w = validate_clock_scale(size, optical_size)?;
        let mut out = self.base.clone();
        for (i, (glyph, dg)) in out.iter_mut().zip(&self.delta).enumerate() {
            for (c, dc) in glyph.iter_mut().zip(dg) {
                for (s, ds) in c.iter_mut().zip(dc) {
                    for (p, dp) in s.iter_mut().zip(ds) {
                        for k in 0..2 {
                            p[k] = (p[k] + w * dp[k]) * size + positions[i][k] + origin[k];
                            if !p[k].is_finite() {
                                return Err(Error("clock coordinate overflow"));
                            }
                        }
                    }
                }
            }
        }
        Ok(out)
    }
}
/// Numerical consumer of the two captured matrix words. Hue policy and first
/// clamp are explicit host operands; no private uniform packing is inferred.
pub fn native_clock_glass_vibrant_layer(
    variant: ClockGlassVariant,
    highlight: bool,
    mut q: crate::native_appearance::Vibrant,
) -> Result<crate::Color> {
    let p = native_clock_glass_profile(variant);
    q.matrix = crate::native_appearance::matrix_rows(p.matrices[usize::from(highlight)]);
    if highlight {
        q.clamp_limit = p.highlight_clamp;
    }
    crate::native_appearance::vibrant_color_matrix(q)
}

/// Diagnostic interpretation of the owned 25F80 native RGB101010 clock
/// content producer. Zero means unpopulated; no distance is inferred there.
/// This is not a native compositor texture sampler or a raster geometry path.
pub fn interpret_native_clock_content_word(word: u32) -> Result<Option<crate::Field>> {
    if word == 0 {
        return Ok(None);
    }
    if word >> 30 != 3 {
        return Err(Error("unqualified clock content word"));
    }
    Ok(Some(crate::Field {
        distance: 1. - 25. * ((word >> 20) & 1023) as f64 / 1023.,
        normal: [
            2. * ((word >> 10) & 1023) as f64 / 1023. - 1.,
            2. * (word & 1023) as f64 / 1023. - 1.,
        ],
    }))
}

/// Consume a current-size host-normalized filled union (Swift --union).
/// The host must resolve overlap before transport, rather than concatenate
/// individual contours. This produces an ordinary continuous vector path,
/// not a texture or a claim of the private native SDF algorithm.
pub fn clock_glass_union_path(
    run: &ClockRun,
    requested_size: f64,
    optical_size: f64,
    union_contours: &Contours,
    origin: Vec2,
    tolerance: f64,
) -> Result<Option<crate::vector::Path>> {
    if run.size != requested_size
        || !origin.iter().all(|v| v.is_finite())
        || !tolerance.is_finite()
        || tolerance <= 0.
    {
        return Err(Error("current-size normalized native clock union required"));
    }
    validate_clock_scale(requested_size, optical_size)?;
    let glyphs = clock_font_paths(run, [0., 0.])?;
    let has_ink = glyphs.iter().any(|g| !g.is_empty());
    if union_contours.is_empty() {
        return if has_ink {
            Err(Error("missing filled clock union"))
        } else {
            Ok(None)
        };
    }
    if !has_ink {
        return Err(Error("unexpected filled clock union"));
    }
    let union_run = ClockRun {
        schema: run.schema,
        font: run.font.clone(),
        size: run.size,
        metrics: run.metrics,
        glyphs: vec![ClockGlyph {
            font: run.font.clone(),
            position: [0., 0.],
            contours: union_contours.clone(),
        }],
    };
    let contours = clock_font_paths(&union_run, origin)?
        .pop()
        .ok_or(Error("missing clock union"))?;
    Ok(Some(crate::vector::Path::new_with_fill_rule(
        contours,
        tolerance,
        crate::vector::FillRule::NonZero,
    )?))
}

/// Observed 25F80 producer format. The portable renderer uses continuous geometry.
#[derive(Clone, Copy, Debug)]
pub struct ClockContentFormat {
    pub bitmap_info: u32,
    pub bits_per_component: u8,
    pub bits_per_pixel: u8,
    pub alpha_info: u8,
    pub producer_scale: f64,
    pub color_mode: u32,
    pub opaque: bool,
    pub background_gpu_mode: u32,
    pub target_headroom_unbounded: bool,
    pub zero_value_distance: f64,
    pub one_value_distance: f64,
}
pub fn native_clock_content_format() -> ClockContentFormat {
    ClockContentFormat {
        bitmap_info: 0x32006,
        bits_per_component: 10,
        bits_per_pixel: 32,
        alpha_info: 6,
        producer_scale: 2.,
        color_mode: 16,
        opaque: true,
        background_gpu_mode: 0,
        target_headroom_unbounded: true,
        zero_value_distance: 1.,
        one_value_distance: -24.,
    }
}
pub fn clock_content_lanes(distance: f64, normal: Vec2) -> Result<[f64; 3]> {
    if !distance.is_finite()
        || !normal
            .iter()
            .all(|v| v.is_finite() && *v >= -1. && *v <= 1.)
    {
        return Err(Error("invalid clock content lanes"));
    }
    Ok([
        ((1. - distance) / 25.).clamp(0., 1.),
        (normal[0] + 1.) / 2.,
        (normal[1] + 1.) / 2.,
    ])
}
pub const CLOCK_GRADIENT_CONTROL_POINTS: [[[f64; 2]; 4]; 2] = [
    [[0., 0.], [0., 0.], [1., 1.], [1., 1.]],
    [
        [0., 0.],
        [0.6093800067901611, 0.006630000192672014],
        [0.47124001383781433, 0.9911500215530396],
        [1., 1.],
    ],
];
pub fn native_clock_gradient_control_points() -> [[[f64; 2]; 4]; 2] {
    CLOCK_GRADIENT_CONTROL_POINTS
}
pub fn clock_gradient_progress(index: usize, x: f64) -> Result<f64> {
    if index > 1 || !x.is_finite() || !(0. ..=1.).contains(&x) {
        return Err(Error("invalid clock gradient input"));
    }
    if index == 0 || x == 0. || x == 1. {
        return Ok(x);
    }
    let [_, a, b, _] = CLOCK_GRADIENT_CONTROL_POINTS[index];
    let cubic = |t: f64, p: f64, q: f64| {
        let u = 1. - t;
        3. * u * u * t * p + 3. * u * t * t * q + t * t * t
    };
    let (mut t, mut lo, mut hi) = (x, 0., 1.);
    for _ in 0..48 {
        let e = cubic(t, a[0], b[0]) - x;
        if e.abs() < 1e-14 {
            break;
        }
        if e < 0. {
            lo = t;
        } else {
            hi = t;
        }
        let u = 1. - t;
        let d = 3. * (u * u * a[0] + 2. * u * t * (b[0] - a[0]) + t * t * (1. - b[0]));
        let next = t - e / d;
        t = if next > lo && next < hi {
            next
        } else {
            (lo + hi) / 2.
        };
    }
    Ok(cubic(t, a[1], b[1]))
}

/// 25F80 tab-free single-line CoreText pen offset. Physical flush is supplied
/// by the host, not an inferred semantic Lock Screen alignment policy.
pub fn resolved_clock_flush_offset(
    advance: f64,
    trailing_whitespace: f64,
    width: f64,
    flush: f64,
) -> Result<f64> {
    if ![advance, trailing_whitespace, width, flush]
        .iter()
        .all(|x| x.is_finite())
        || advance < 0.
        || trailing_whitespace < 0.
        || trailing_whitespace > advance
        || width < 0.
        || !(0. ..=1.).contains(&flush)
    {
        return Err(Error("invalid resolved clock alignment"));
    }
    let x = if width == 0. {
        0.
    } else {
        flush * (width - (advance - trailing_whitespace))
    };
    if !x.is_finite() {
        return Err(Error("clock alignment overflow"));
    }
    Ok(if x == 0. { 0. } else { x })
}
#[derive(Clone, Copy, Debug)]
pub struct ClockTextAlignment {
    /// True only for a host-resolved single-line run without tabs/newlines.
    pub tab_free: bool,
    pub trailing_whitespace: f64,
    pub width: f64,
    pub flush: f64,
    pub baseline_origin: Vec2,
}
#[derive(Clone, Debug)]
pub struct ClockAlignedPlan {
    pub plan: ClockGlassPlan,
    pub baseline_origin: Vec2,
    pub flush_offset: f64,
}
pub fn clock_glass_aligned_plan(
    run: &ClockRun,
    requested_size: f64,
    optical_size: f64,
    variant: ClockGlassVariant,
    alignment: ClockTextAlignment,
) -> Result<ClockAlignedPlan> {
    if !alignment.tab_free || !alignment.baseline_origin.iter().all(|x| x.is_finite()) {
        return Err(Error("tab-free native clock alignment metrics required"));
    }
    let flush_offset = resolved_clock_flush_offset(
        run.metrics[0],
        alignment.trailing_whitespace,
        alignment.width,
        alignment.flush,
    )?;
    let baseline_origin = [
        alignment.baseline_origin[0] + flush_offset,
        alignment.baseline_origin[1],
    ];
    let plan = clock_glass_plan(run, requested_size, optical_size, variant, baseline_origin)?;
    Ok(ClockAlignedPlan {
        plan,
        baseline_origin,
        flush_offset,
    })
}
