//! Resolved CAFilter to LPH ABI handoff. Explicit Context and source operands.
use crate::{
    air_material::Composite,
    air_optics::{Bleed, Point, Uniforms},
    output_color::half_bits,
    public::native_face_words,
    Color, Error, Result, Vec2,
};

#[derive(Clone, Copy, Debug)]
pub enum Layout {
    Base224,
    Sdf264,
    Sdf272,
}
impl Layout {
    fn size(self) -> usize {
        match self {
            Self::Base224 => 224,
            Self::Sdf264 => 264,
            Self::Sdf272 => 272,
        }
    }
    fn offset(self) -> usize {
        match self {
            Self::Base224 => 0,
            _ => 48,
        }
    }
}
#[derive(Clone, Copy, Debug)]
pub struct Matrix {
    pub white: f32,
    pub black: f32,
    pub saturation: f32,
    pub premultiplied_fill: [f32; 4],
}
#[derive(Clone, Copy, Debug)]
pub struct Inputs {
    pub source_dimensions: [u32; 2],
    pub transform_scale: f64,
    pub selected_surface_scale: f64,
    pub blur_radius: f64,
    pub bleed_opacity: f64,
    pub bleed_blur_radius: f64,
    pub shadow_opacity: f64,
    pub shadow_blur_radius: f64,
    pub shadow_offset: Vec2,
    pub face: Matrix,
    pub bleed: Matrix,
    pub shadow: Matrix,
    pub bleed_darken: bool,
    pub holding_tone_enabled: bool,
    pub clamp: f64,
    pub gamma: f64,
    pub debug_clamp_override: f64,
    pub resolved_auxiliary_blur_words: Option<Vec2>,
}
#[derive(Clone, Debug)]
pub struct Binding {
    pub bytes: Vec<u8>,
    pub uniforms: Uniforms,
    pub bleed: Bleed,
    pub shadow_offset: Vec2,
    pub source_dimensions: Option<[u32; 2]>,
}
fn half(w: u16) -> f64 {
    let sign = if w & 0x8000 != 0 { -1. } else { 1. };
    let e = (w >> 10) & 31;
    let m = w & 1023;
    match e {
        0 => sign * f64::from(m) * 2f64.powi(-24),
        31 if m == 0 => sign * f64::INFINITY,
        31 => f64::NAN,
        _ => sign * f64::from(m + 1024) * 2f64.powi(i32::from(e) - 25),
    }
}
/// Decode exact native byte offsets, without inferring the SDF prefix or EDR.
pub fn decode(bytes: &[u8], layout: Layout, edr: f64) -> Result<Binding> {
    if bytes.len() != layout.size() || !edr.is_finite() || edr < 0. {
        return Err(Error("invalid explicit LPH layout"));
    }
    let b = &bytes[layout.offset()..];
    let f = |i| f64::from(f32::from_le_bytes(b[i..i + 4].try_into().unwrap()));
    let h = |i| half(u16::from_le_bytes(b[i..i + 2].try_into().unwrap()));
    let rows = |i| std::array::from_fn(|r| std::array::from_fn(|c| h(i + r * 8 + c * 2)));
    let height = |amount: f64, inv: f64| -> Result<f64> {
        if amount == 0. && (!inv.is_finite() || inv <= 0.) {
            return Ok(1.);
        }
        if !inv.is_finite() || inv <= 0. {
            return Err(Error("invalid inverse height"));
        }
        Ok(1. / inv)
    };
    let boolean = |i| match h(i) {
        0. => Ok(false),
        1. => Ok(true),
        _ => Err(Error("invalid native Boolean")),
    };
    if h(206) != 0. {
        return Err(Error("unsupported native workaround"));
    }
    let opacity = h(180);
    let bleed = Bleed {
        rows: rows(104),
        darken: [h(184), h(186)],
        amount: f(48),
        height: if opacity == 0. && !(f(52) > 0.) {
            1.
        } else if f(52).is_finite() && f(52) > 0. {
            1. / f(52)
        } else {
            return Err(Error("invalid bleed inverse height"));
        },
        blur_word: f(44),
        start: h(176),
        end: h(178),
        opacity,
    };
    bleed.validate()?;
    let uniforms = Uniforms {
        displacement_matrix: std::array::from_fn(|i| f(i * 4)),
        face_rows: rows(80),
        shadow_rows: rows(128),
        blur_weights: std::array::from_fn(|i| h(160 + i * 2)),
        blur_distances: std::array::from_fn(|i| h(168 + i * 2)),
        inner_amount: f(16),
        inner_height: height(f(16), f(20))?,
        outer_amount: f(24),
        outer_height: height(f(24), f(28))?,
        outer_start: f(32),
        outer_end: f(36),
        blur_word: f(40),
        shadow_amount: f(56),
        shadow_height: height(f(56), f(60))?,
        shadow_distance_offset: h(188),
        // A disabled shadow has no contribution. The clock witness has +Inf here.
        shadow_coverage_scale: if h(190) == 0. && f(76) == f64::INFINITY {
            0.
        } else {
            f(76)
        },
        shadow_blur_word: f(72),
        face_opacity: h(182),
        shadow_opacity: h(190),
        shadow_face_opacity: f(152),
        shadow_base_alpha: f(156),
        outer_opacity: h(192),
        complex: boolean(208)?,
        composite: Composite {
            distance: 0.,
            holding_opacity: h(194),
            holding_start: h(196),
            holding_end: h(198),
            holding_white: h(204),
            clamp_limit: h(200),
            preserve_hue: boolean(202)?,
            edr,
        },
    };
    // Reuse runtime validation on a finite dummy point with a transparent sample.
    crate::air_optics::evaluate_background(
        Point {
            uv: [0.; 2],
            normal: [0.; 2],
            distance: 0.,
            shadow_distance: 0.,
            coverage: 0.,
            shadow_shape_opacity: 0.,
        },
        &uniforms,
        |_, _| Ok([0.; 4]),
        Some(&bleed),
    )?;
    let shadow_offset = [f(64), f(68)];
    if !shadow_offset.iter().all(|x| x.is_finite()) {
        return Err(Error("invalid shadow offset"));
    }
    Ok(Binding {
        bytes: bytes.to_vec(),
        uniforms,
        bleed,
        shadow_offset,
        source_dimensions: None,
    })
}
fn put(b: &mut [u8], i: usize, x: f64) -> Result<()> {
    let x = x as f32;
    if !x.is_finite() {
        return Err(Error("filter f32 exhausted"));
    }
    b[i..i + 4].copy_from_slice(&x.to_le_bytes());
    Ok(())
}
fn put_half(b: &mut [u8], i: usize, x: f64) -> Result<()> {
    let w = half_bits(f64::from(x as f32));
    if w & 0x7c00 == 0x7c00 {
        return Err(Error("filter half exhausted"));
    }
    b[i..i + 2].copy_from_slice(&w.to_le_bytes());
    Ok(())
}
fn rows(b: &mut [u8], i: usize, m: Matrix) -> Result<()> {
    let w = native_face_words(m.white, m.black, m.saturation, m.premultiplied_fill)?;
    for (r, row) in w.iter().enumerate() {
        for (c, w) in row.iter().enumerate() {
            b[i + r * 8 + c * 2..i + r * 8 + c * 2 + 2].copy_from_slice(&w.to_le_bytes());
        }
    }
    Ok(())
}
/// Selected-input model, including the held-out v5 scalar families. Does not
/// infer unobserved transforms, surface selection, or private adaptive state.
pub fn resolve(template: &[u8], layout: Layout, edr: f64, q: Inputs) -> Result<Binding> {
    if template.len() != layout.size()
        || q.source_dimensions.contains(&0)
        || q.transform_scale != 1.
        || !(q.selected_surface_scale > 0. && q.selected_surface_scale <= 1.)
        || !(q.gamma.is_finite() && q.gamma > 0.)
        || !q.shadow_offset.iter().all(|x| x.is_finite())
        || ![
            q.blur_radius,
            q.bleed_blur_radius,
            q.shadow_blur_radius,
            q.clamp,
            q.debug_clamp_override,
        ]
        .into_iter()
        .all(|x| x.is_finite() && x >= 0.)
        || ![q.bleed_opacity, q.shadow_opacity]
            .into_iter()
            .all(|x| (0. ..=1.).contains(&x))
    {
        return Err(Error("invalid resolved filter operands"));
    }
    if !(q.gamma as f32).is_finite()
        || q.gamma as f32 <= 0.
        || !(q.clamp as f32).is_finite()
        || !(q.debug_clamp_override as f32).is_finite()
    {
        return Err(Error("Context gamma or clamp outside f32 domain"));
    }
    let mut bytes = template.to_vec();
    let b = &mut bytes[layout.offset()..];
    put(b, 0, 1. / (4. * f64::from(q.source_dimensions[0])))?;
    put(b, 4, 0.)?;
    put(b, 8, 0.)?;
    put(b, 12, -1. / (4. * f64::from(q.source_dimensions[1])))?;
    let factor = (q.transform_scale * q.selected_surface_scale) as f32 * 1.6f32;
    put(b, 40, f64::from(q.blur_radius as f32 * factor))?;
    if let Some(a) = q.resolved_auxiliary_blur_words {
        if !a.into_iter().all(|x| x.is_finite() && x >= 0.) {
            return Err(Error("invalid auxiliary blur words"));
        }
    } else if q.selected_surface_scale != 0.25 {
        return Err(Error("explicit auxiliary blur words required"));
    }
    let aux = |r: f64, o: f64, i: usize| {
        if o <= 0. {
            0.
        } else if let Some(a) = q.resolved_auxiliary_blur_words {
            a[i]
        } else {
            f64::from(r as f32 * 0.5f32 * 0.4f32)
        }
    };
    put(b, 44, aux(q.bleed_blur_radius, q.bleed_opacity, 0))?;
    put(b, 72, aux(q.shadow_blur_radius, q.shadow_opacity, 1))?;
    for (i, x) in q.shadow_offset.into_iter().enumerate() {
        put(b, 64 + i * 4, if x == 0. { 0. } else { -x })?;
    }
    rows(b, 80, q.face)?;
    rows(b, 104, q.bleed)?;
    rows(b, 128, q.shadow)?;
    put_half(b, 180, q.bleed_opacity)?;
    put_half(b, 190, q.shadow_opacity)?;
    put_half(b, 184, if q.bleed_darken { 1. } else { -1. })?;
    put_half(b, 186, if q.bleed_darken { 0. } else { 1. })?;
    put_half(b, 194, if q.holding_tone_enabled { 1. } else { 0. })?;
    let base = if q.debug_clamp_override as f32 != 0. {
        q.debug_clamp_override
    } else {
        q.clamp
    };
    let clamp = (base as f32).powf(1. / q.gamma as f32);
    put_half(b, 200, f64::from(clamp))?;
    let mut binding = decode(&bytes, layout, edr)?;
    binding.source_dimensions = Some(q.source_dimensions);
    Ok(binding)
}
/// Resolve a single explicit indexed analytic pass; auxiliary modes and direct
/// mesh calls are not inferred to have a captured analytic binding.
pub fn resolve_prepared_sdf(
    template: &[u8],
    layout: Layout,
    edr: f64,
    q: Inputs,
    prepared: &crate::NativeSdfPrepared,
    pass_index: usize,
) -> Result<Binding> {
    let crate::NativeSdfPrepared::Ready(ready) = prepared else {
        return Err(Error("expected ready SDF"));
    };
    let pass = ready
        .passes
        .get(pass_index)
        .and_then(|p| *p)
        .ok_or(Error("missing selected SDF pass"))?;
    if !pass.indexed || !matches!(pass.local_mode, 4 | -4 | 5 | -5) {
        return Err(Error("selected pass has no supported analytic binding"));
    }
    if matches!(layout, Layout::Base224) {
        return Err(Error("expected analytic filter layout"));
    }
    let prefix = crate::native_sdf_pass_prefix(&ready.prefix, pass.local_mode)?;
    let bytes = crate::native_sdf_bind_prefix(template, &prefix)?;
    resolve(&bytes, layout, edr, q)
}

/// Bind observed container geometry and opacity inputs to an explicit host
/// template. Unrecovered Context and capture operands remain host-supplied.
pub fn resolve_container_batch(
    group: &[crate::public::Effect],
    template: &[u8],
    layout: Layout,
    edr: f64,
    mut q: Inputs,
) -> Result<Binding> {
    let p = crate::public::container_batch_filter_scalars(group)?;
    if template.len() != layout.size() {
        return Err(Error("invalid container filter template"));
    }
    let mut bytes = template.to_vec();
    let b = &mut bytes[layout.offset()..];
    for (off, v) in [
        (16, p.inner_amount),
        (20, 1. / p.inner_height),
        (24, p.outer_amount),
        (28, 1. / p.outer_height),
        (32, -1.),
        (36, -0.5),
        (48, p.bleed_amount),
        (
            52,
            if p.bleed_height == 0. {
                0.
            } else {
                1. / p.bleed_height
            },
        ),
        (56, p.shadow_amount),
        (60, 1. / p.shadow_height),
    ] {
        put(b, off, v)?;
    }
    for (i, v) in [1., 0.5, 0., -0.5, p.blur_distance0, -1., 0., 0.]
        .into_iter()
        .enumerate()
    {
        put_half(b, 160 + 2 * i, v)?;
    }
    let glass = group[0].glass();
    for (off, v) in [
        (176, 1.),
        (178, 0.),
        (182, 1.),
        (188, 0.),
        (
            192,
            if glass.style == crate::public::Style::Regular {
                0.3
            } else {
                0.
            },
        ),
        (196, -1.),
        (198, -0.5),
        (202, 0.),
        (204, 0.97),
        (208, 1.),
    ] {
        put_half(b, off, v)?;
    }
    q.holding_tone_enabled = true;
    q.bleed_darken =
        glass.style == crate::public::Style::Clear || glass.scheme == crate::public::Scheme::Light;
    q.blur_radius = p.blur_radius;
    q.bleed_opacity = p.bleed_opacity;
    q.bleed_blur_radius = p.bleed_blur_radius;
    q.shadow_opacity = p.shadow_opacity;
    q.shadow_blur_radius = p.shadow_blur_radius;
    resolve(&bytes, layout, edr, q)
}
/// Native measured materialization geometry/optical scalars projected onto
/// host-resolved current color and Context inputs. Zero progress has no binding.
pub fn resolve_materialization_filter(
    e: &crate::public::Effect,
    progress: f64,
    template: &[u8],
    layout: Layout,
    edr: f64,
    q: Inputs,
) -> Result<(crate::public::MaterializationPose, Binding)> {
    resolve_materialization_phases(e, progress, progress, template, layout, edr, q)
}
pub fn resolve_materialization_phases(
    e: &crate::public::Effect,
    progress: f64,
    geometry: f64,
    template: &[u8],
    layout: Layout,
    edr: f64,
    mut q: Inputs,
) -> Result<(crate::public::MaterializationPose, Binding)> {
    let pose = crate::public::native_materialization_phases(e, progress, geometry)?;
    let p = pose.scalars;
    if progress == 0. || template.len() != layout.size() {
        return Err(Error("invalid materialization binding"));
    }
    let mut bytes = template.to_vec();
    let b = &mut bytes[layout.offset()..];
    for (off, v) in [
        (16, p.inner_amount),
        (20, 1. / p.inner_height),
        (24, p.outer_amount),
        (28, 1. / p.outer_height),
        (32, pose.outer_start),
        (36, pose.outer_end),
        (48, p.bleed_amount),
        (
            52,
            if p.bleed_height == 0. {
                0.
            } else {
                1. / p.bleed_height
            },
        ),
        (56, p.shadow_amount),
        (60, 1. / p.shadow_height),
    ] {
        put(b, off, v)?;
    }
    let a = pose.blur_opacities[1];
    for (i, v) in [
        progress,
        progress - a,
        0.,
        -a,
        p.blur_distance0,
        -progress,
        0.,
        0.,
    ]
    .into_iter()
    .enumerate()
    {
        put_half(b, 160 + 2 * i, v)?;
    }
    for (off, v) in [
        (176, pose.bleed_start),
        (178, 0.),
        (182, pose.opacity),
        (188, 0.),
        (192, pose.outer_opacity),
        (196, pose.outer_start),
        (198, pose.outer_end),
        (202, 0.),
        (204, pose.holding_white),
        (208, 1.),
    ] {
        put_half(b, off, v)?;
    }
    q.blur_radius = p.blur_radius;
    q.bleed_opacity = p.bleed_opacity;
    q.bleed_blur_radius = p.bleed_blur_radius;
    q.shadow_opacity = p.shadow_opacity;
    q.shadow_blur_radius = p.shadow_blur_radius;
    q.holding_tone_enabled = true;
    q.bleed_darken = e.glass().scheme == crate::public::Scheme::Light;
    Ok((pose, resolve(&bytes, layout, edr, q)?))
}
impl Binding {
    pub fn render_container_batch_with_tint(
        &self,
        group: &[crate::public::Effect],
        spacing: f64,
        source: &crate::air_optics::MipSource,
        view: &crate::Viewport,
        source_rect: [f64; 4],
    ) -> Result<Vec<Color>> {
        if self
            .source_dimensions
            .is_some_and(|d| source.dimensions() != d.map(|v| v as usize))
        {
            return Err(Error("resolved filter source dimensions mismatch"));
        }
        crate::public::render_air_union_with_tint(
            group,
            spacing,
            source,
            &self.uniforms,
            view,
            source_rect,
            self.shadow_offset,
            Some(&self.bleed),
        )
    }
    pub fn render_container_batch(
        &self,
        group: &[crate::public::Effect],
        spacing: f64,
        source: &crate::air_optics::MipSource,
        view: &crate::Viewport,
        source_rect: [f64; 4],
    ) -> Result<Vec<Color>> {
        if self
            .source_dimensions
            .is_some_and(|d| source.dimensions() != d.map(|v| v as usize))
        {
            return Err(Error("resolved filter source dimensions mismatch"));
        }
        crate::public::render_air_union_frame(
            group,
            spacing,
            source,
            &self.uniforms,
            view,
            source_rect,
            self.shadow_offset,
            Some(&self.bleed),
        )
    }

    pub fn render(
        &self,
        effect: &crate::public::Effect,
        source: &crate::air_optics::MipSource,
        view: &crate::Viewport,
        source_rect: [f64; 4],
    ) -> Result<Vec<Color>> {
        if let Some(dim) = self.source_dimensions {
            if source.dimensions() != dim.map(|v| v as usize) {
                return Err(Error("resolved filter source dimensions mismatch"));
            }
        }
        effect.render_air_background_frame(
            source,
            &self.uniforms,
            view,
            source_rect,
            self.shadow_offset,
            Some(&self.bleed),
        )
    }
}

/// Explicit native-centered coordinate mapping. No inferred native capture transform.
#[derive(Clone, Copy, Debug)]
pub struct CapturedSdfMapping {
    pub center: Vec2,
    pub units_per_point: f64,
    pub y_sign: f64,
    pub fwidth: f64,
}

impl Binding {
    /// Render the captured analytic geometry rather than reconstruct a public shape.
    pub fn render_captured_sdf(
        &self,
        effect: &crate::public::Effect,
        source: &crate::air_optics::MipSource,
        view: &crate::Viewport,
        source_rect: [f64; 4],
        mapping: CapturedSdfMapping,
    ) -> Result<Vec<Color>> {
        let prefix = crate::NativeSdfPrefix::decode(&self.bytes)?;
        if self
            .source_dimensions
            .is_some_and(|d| source.dimensions() != d.map(|v| v as usize))
            || !mapping.center.iter().all(|x| x.is_finite())
            || !mapping.units_per_point.is_finite()
            || mapping.units_per_point <= 0.
            || ![1., -1.].contains(&mapping.y_sign)
            || !mapping.fwidth.is_finite()
            || mapping.fwidth < 0.
        {
            return Err(Error("invalid captured SDF frame mapping"));
        }
        let mut surface = effect.resolve(crate::Interaction::default())?;
        surface.center = mapping.center;
        surface.size = prefix
            .half_extents()
            .map(|v| 2. * (v / mapping.units_per_point));
        if !surface.size.iter().all(|v| v.is_finite() && *v > 0.) {
            return Err(Error("invalid captured SDF extents"));
        }
        let extent = crate::Scene::new(
            1,
            1,
            vec![[0.; 4]],
            [source_rect[0], source_rect[1]],
            [source_rect[2], source_rect[3]],
        )?;
        view.validate_precision(&surface, &extent)?;
        let shift = [
            self.shadow_offset[0] / mapping.units_per_point,
            self.shadow_offset[1] / (mapping.units_per_point * mapping.y_sign),
        ];
        let shifted = crate::Viewport {
            origin: [view.origin[0] + shift[0], view.origin[1] + shift[1]],
            ..*view
        };
        shifted.validate_precision(&surface, &extent)?;
        self.bleed.validate()?;
        let rate = view.density * view.magnification;
        let count = (view.samples * view.samples) as f64;
        let mut out = vec![[0.; 4]; view.width * view.height];
        for y in 0..view.height {
            for x in 0..view.width {
                for sy in 0..view.samples {
                    for sx in 0..view.samples {
                        let p = [
                            view.origin[0]
                                + (x as f64 + (sx as f64 + 0.5) / view.samples as f64) / rate,
                            view.origin[1]
                                + (y as f64 + (sy as f64 + 0.5) / view.samples as f64) / rate,
                        ];
                        let point = prefix.air_point(
                            [
                                (p[0] - mapping.center[0]) * mapping.units_per_point,
                                (p[1] - mapping.center[1])
                                    * mapping.units_per_point
                                    * mapping.y_sign,
                            ],
                            [
                                (p[0] - source_rect[0]) / source_rect[2],
                                (p[1] - source_rect[1]) / source_rect[3],
                            ],
                            mapping.fwidth,
                            self.shadow_offset,
                        )?;
                        let rgba = source
                            .evaluate_background(point, &self.uniforms, Some(&self.bleed))?
                            .rgba;
                        for k in 0..4 {
                            out[y * view.width + x][k] += rgba[k] / count;
                        }
                    }
                }
            }
        }
        Ok(out)
    }
}
