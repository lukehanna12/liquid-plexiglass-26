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
    decode_impl(bytes, layout, edr, false)
}
/// Explicit finite refraction selector; does not enable unrelated workaround paths.
pub fn decode_native_refraction(bytes: &[u8], layout: Layout, edr: f64) -> Result<Binding> {
    decode_impl(bytes, layout, edr, true)
}
fn decode_impl(bytes: &[u8], layout: Layout, edr: f64, native: bool) -> Result<Binding> {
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
    if h(206) != 0. && !(native && h(206) == 1.) {
        return Err(Error("unsupported native workaround"));
    }
    let opacity = h(180);
    let bleed = Bleed {
        rows: rows(104),
        darken: [h(184), h(186)],
        amount: f(48),
        height: if opacity == 0. && (!(f(52) > 0.) || f(48) == 0. && f(52) == f64::INFINITY) {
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
    rows_core(b, i, m, false)
}
fn rows_core(b: &mut [u8], i: usize, m: Matrix, window: bool) -> Result<()> {
    let w = if window {
        let fill = m.premultiplied_fill;
        if !fill.iter().all(|x| (0. ..=1.).contains(x)) || fill[..3].iter().any(|x| *x > fill[3]) {
            return Err(Error("invalid resolved window fill"));
        }
        let a = crate::public::native_window_affine_matrix(m.white, m.black, m.saturation)?;
        std::array::from_fn(|r| {
            std::array::from_fn(|c| {
                let v = a[r * 5 + [0, 1, 2, 4][c]] * (1. - fill[3]);
                half_bits(f64::from(if c == 3 { v + fill[r] } else { v }))
            })
        })
    } else {
        native_face_words(m.white, m.black, m.saturation, m.premultiplied_fill)?
    };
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
    resolve_core(template, layout, edr, q, None)
}
fn resolve_core(
    template: &[u8],
    layout: Layout,
    edr: f64,
    q: Inputs,
    analytic: Option<[f64; 4]>,
) -> Result<Binding> {
    resolve_core_window(template, layout, edr, q, analytic, false)
}
fn resolve_core_window(
    template: &[u8],
    layout: Layout,
    edr: f64,
    q: Inputs,
    analytic: Option<[f64; 4]>,
    window: bool,
) -> Result<Binding> {
    if template.len() != layout.size()
        || q.source_dimensions.contains(&0)
        || (analytic.is_none() && q.transform_scale != 1.)
        || !q.transform_scale.is_finite()
        || q.transform_scale <= 0.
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
    if let Some([a, b0, c, d]) = analytic {
        let [w, h] = q.source_dimensions.map(f64::from);
        let s = q.selected_surface_scale;
        for (i, x) in [a * s / w, -c * s / w, b0 * s / h, -d * s / h]
            .into_iter()
            .enumerate()
        {
            put(b, 4 * i, if x == 0. { 0. } else { x })?;
        }
        put(b, 156, f64::from(q.shadow.premultiplied_fill[3]))?;
    } else {
        put(b, 0, 1. / (4. * f64::from(q.source_dimensions[0])))?;
        put(b, 4, 0.)?;
        put(b, 8, 0.)?;
        put(b, 12, -1. / (4. * f64::from(q.source_dimensions[1])))?;
    }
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
    if window {
        put(b, 156, f64::from(q.shadow.premultiplied_fill[3]))?;
    }
    rows_core(b, 80, q.face, window)?;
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
    /// Compose a resolved background producer's original binding with explicitly
    /// supplied finite point state. The caller retains the pre-rounding bleed
    /// selector and source identity; do not synthesize finite geometry.
    pub fn evaluate_native_background(
        &self,
        bleed_positive: bool,
        point: Point,
        source: &crate::air_optics::MipSource,
    ) -> Result<crate::air_optics::Evaluation> {
        if self
            .source_dimensions
            .is_some_and(|d| source.dimensions() != d.map(|v| v as usize))
        {
            return Err(Error("resolved filter source dimensions mismatch"));
        }
        let layout = match self.bytes.len() {
            224 => BindingLayoutV1::Base224,
            264 => BindingLayoutV1::Sdf264,
            272 => BindingLayoutV1::Sdf272,
            _ => return Err(Error("invalid native binding")),
        };
        let edr = self.uniforms.composite.edr;
        let edr_word = crate::output_color::half_bits(edr);
        if half(edr_word) != edr {
            return Err(Error("finite background requires exact half EDR"));
        }
        BindingWordsV1::unpack(&self.bytes, layout)?.evaluate_native_background(
            bleed_positive,
            edr_word,
            point,
            source,
        )
    }
    /// Evaluate exact bound refraction operands using explicitly supplied finite geometry.
    pub fn evaluate_native_refraction(
        &self,
        point: Point,
        source: &crate::air_optics::MipSource,
    ) -> Result<crate::air_optics::Evaluation> {
        let layout = match self.bytes.len() {
            224 => Layout::Base224,
            264 => Layout::Sdf264,
            272 => Layout::Sdf272,
            _ => return Err(Error("invalid native binding")),
        };
        let b = &self.bytes[layout.offset()..];
        let f = |i| f64::from(f32::from_le_bytes(b[i..i + 4].try_into().unwrap()));
        let wide = match u16::from_le_bytes(b[206..208].try_into().unwrap()) {
            0 => false,
            0x3c00 => true,
            _ => return Err(Error("invalid refraction selector")),
        };
        let decoded = decode_native_refraction(&self.bytes, layout, self.uniforms.composite.edr)?;
        crate::air_optics::finite_refraction(
            point,
            &decoded.uniforms,
            source,
            &decoded.bleed,
            [f(20), f(28)],
            wide,
        )
    }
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

/// Explicit target-locked raw ABI, separate from semantic validation.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum BindingLayoutV1 {
    Base224,
    Sdf264,
    Sdf272,
    Base80,
    Sdf128,
}
impl BindingLayoutV1 {
    pub fn size(self) -> usize {
        match self {
            Self::Base224 => 224,
            Self::Sdf264 => 264,
            Self::Sdf272 => 272,
            Self::Base80 => 80,
            Self::Sdf128 => 128,
        }
    }
    pub fn analytic(self) -> bool {
        matches!(self, Self::Sdf264 | Self::Sdf272 | Self::Sdf128)
    }
    pub fn foreground(self) -> bool {
        matches!(self, Self::Base80 | Self::Sdf128)
    }
    fn background(self) -> Result<Layout> {
        match self {
            Self::Base224 => Ok(Layout::Base224),
            Self::Sdf264 => Ok(Layout::Sdf264),
            Self::Sdf272 => Ok(Layout::Sdf272),
            _ => Err(Error("background binding required")),
        }
    }
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct BindingFieldV1 {
    pub name: &'static str,
    pub offset: usize,
    pub width: usize,
    pub lanes: usize,
}
const BGF32: [(&str, usize); 16] = [
    ("displacement_mat", 4),
    ("inner_refraction_amount", 1),
    ("inner_refraction_inv_height", 1),
    ("outer_refraction_amount", 1),
    ("outer_refraction_inv_height", 1),
    ("refraction_threshold0", 1),
    ("refraction_threshold1", 1),
    ("blur_radius", 1),
    ("edge_bleed_blur_radius", 1),
    ("edge_bleed_amount", 1),
    ("edge_bleed_inv_height", 1),
    ("shadow_amount", 1),
    ("shadow_inv_height", 1),
    ("shadow_offset", 2),
    ("shadow_blur_radius", 1),
    ("shadow_inv_radius", 1),
];
const FGF32: [(&str, usize); 15] = [
    ("displacement_mat", 4),
    ("refraction_amount", 1),
    ("inv_refraction_height", 1),
    ("refraction_offset", 1),
    ("aberration_amount", 1),
    ("inv_aberration_height", 1),
    ("aberration_offset", 1),
    ("aberration_angle_x", 1),
    ("aberration_angle_y", 1),
    ("edge_start", 1),
    ("edge_end", 1),
    ("edge_opacity_start", 1),
    ("edge_opacity_end", 1),
    ("refraction_angle_x", 1),
    ("refraction_angle_y", 1),
];
const MATRIX_NAMES: [&str; 9] = [
    "face_cm0",
    "face_cm1",
    "face_cm2",
    "bleed_cm0",
    "bleed_cm1",
    "bleed_cm2",
    "shadow_cm0",
    "shadow_cm1",
    "shadow_cm2",
];
const BGH16: [&str; 24] = [
    "blur_alpha0",
    "blur_alpha1",
    "blur_alpha2",
    "blur_alpha3",
    "blur_dist0",
    "blur_dist1",
    "blur_dist2",
    "blur_dist3",
    "edge_bleed_dist0",
    "edge_bleed_dist1",
    "edge_bleed_opacity",
    "face_opacity",
    "bleed_darken",
    "shadow_dist_offset",
    "shadow_opacity",
    "refraction_opacity",
    "holding_tone_opacity",
    "sdr_shadow_dist0",
    "sdr_shadow_dist1",
    "clamp_limit",
    "preserve_hue",
    "sdr_white_value",
    "x86_workaround",
    "complex_refraction",
];
/// Exact field widths and offsets of retained LPH declarations; padding
/// follows the final consumed member, not a guessed extra Float32 lane.
pub fn binding_fields_v1(layout: BindingLayoutV1) -> Vec<BindingFieldV1> {
    let mut result = Vec::with_capacity(if layout.foreground() { 18 } else { 54 });
    let mut offset = 0;
    let mut add = |name, width, lanes| {
        result.push(BindingFieldV1 {
            name,
            offset,
            width,
            lanes,
        });
        offset += width * lanes;
    };
    if layout.analytic() {
        for n in ["sdf_arg", "sdf_tr", "sdf_arg2"] {
            add(n, 4, 4);
        }
    }
    if layout.foreground() {
        for (n, lanes) in FGF32 {
            add(n, 4, lanes);
        }
    } else {
        for (n, lanes) in BGF32 {
            add(n, 4, lanes);
        }
        for n in MATRIX_NAMES {
            add(n, 2, 4);
        }
        add("shadow_contribution", 4, 1);
        add("shadow_face_opacity", 4, 1);
        for n in BGH16 {
            add(n, 2, if n == "bleed_darken" { 2 } else { 1 });
        }
    }
    result
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct BindingWordsV1 {
    pub layout: BindingLayoutV1,
    /// Each entry contains the exact raw words of a field, in ABI order.
    pub fields: Vec<Vec<u32>>,
    pub padding: Vec<u8>,
}
impl BindingWordsV1 {
    pub fn unpack(bytes: &[u8], layout: BindingLayoutV1) -> Result<Self> {
        if bytes.len() != layout.size() {
            return Err(Error("invalid native binding size"));
        }
        let schema = binding_fields_v1(layout);
        let mut fields = Vec::with_capacity(schema.len());
        let mut end = 0;
        for f in schema {
            let mut words = Vec::with_capacity(f.lanes);
            for i in 0..f.lanes {
                let p = f.offset + i * f.width;
                words.push(if f.width == 4 {
                    u32::from_le_bytes(bytes[p..p + 4].try_into().unwrap())
                } else {
                    u32::from(u16::from_le_bytes(bytes[p..p + 2].try_into().unwrap()))
                });
            }
            end = f.offset + f.width * f.lanes;
            fields.push(words);
        }
        Ok(Self {
            layout,
            fields,
            padding: bytes[end..].to_vec(),
        })
    }
    pub fn pack(&self) -> Result<Vec<u8>> {
        let schema = binding_fields_v1(self.layout);
        if self.fields.len() != schema.len() {
            return Err(Error("missing or unrecognized binding fields"));
        }
        let mut b = Vec::with_capacity(self.layout.size());
        for (f, words) in schema.iter().zip(&self.fields) {
            if words.len() != f.lanes {
                return Err(Error("invalid binding field arity"));
            }
            for w in words {
                if f.width == 4 {
                    b.extend(w.to_le_bytes());
                } else {
                    b.extend(
                        u16::try_from(*w)
                            .map_err(|_| Error("invalid half word"))?
                            .to_le_bytes(),
                    );
                }
            }
        }
        if self.padding.len() != self.layout.size() - b.len() {
            return Err(Error("missing or unrecognized binding padding"));
        }
        b.extend(&self.padding);
        Ok(b)
    }
    pub fn decode_background(&self, bleed_positive: bool, edr_word: u16) -> Result<Binding> {
        let program = binding_program_v1(self.layout, Some(bleed_positive), edr_word)?;
        let b = decode(
            &self.pack()?,
            self.layout.background()?,
            half(program.edr_word),
        )?;
        if !bleed_positive && b.bleed.opacity != 0. {
            return Err(Error("producer branch contradicts bleed opacity"));
        }
        Ok(b)
    }
    /// Explicit finite background route. Keeps raw bound inverse heights and
    /// mix selector separate from the continuous optical consumer.
    pub fn evaluate_native_background(
        &self,
        bleed_positive: bool,
        edr_word: u16,
        point: Point,
        source: &crate::air_optics::MipSource,
    ) -> Result<crate::air_optics::Evaluation> {
        let program = binding_program_v1(self.layout, Some(bleed_positive), edr_word)?;
        let mut bytes = self.pack()?;
        let (layout, offset) = match self.layout {
            BindingLayoutV1::Base224 => (Layout::Base224, 0),
            BindingLayoutV1::Sdf264 => (Layout::Sdf264, 48),
            BindingLayoutV1::Sdf272 => (Layout::Sdf272, 48),
            _ => return Err(Error("finite background binding required")),
        };
        let inverse = [20, 28, 60, 52].map(|i| {
            f64::from(f32::from_le_bytes(
                bytes[offset + i..offset + i + 4].try_into().unwrap(),
            ))
        });
        let wide = match u16::from_le_bytes(bytes[offset + 206..offset + 208].try_into().unwrap()) {
            0 => false,
            0x3c00 => true,
            _ => return Err(Error("invalid native mix selector")),
        };
        // Negative holding opacity is an inactive raw branch (AIR >0).
        // Normalize only this temporary semantic view; raw bytes are untouched.
        let raw = half(u16::from_le_bytes(
            bytes[offset + 194..offset + 196].try_into().unwrap(),
        ));
        if raw.is_finite() && raw < 0. {
            bytes[offset + 194..offset + 196].copy_from_slice(&0u16.to_le_bytes());
        }
        let binding = decode_native_refraction(&bytes, layout, half(program.edr_word))?;
        if !bleed_positive && binding.bleed.opacity != 0. {
            return Err(Error("producer branch contradicts bound bleed opacity"));
        }
        crate::air_optics::finite_background(
            point,
            &binding.uniforms,
            source,
            &binding.bleed,
            inverse,
            wide,
        )
    }
    /// Explicit finite half/BGRA8-source foreground, using the original bound words.
    pub fn evaluate_native_foreground(
        &self,
        edr_word: u16,
        p: crate::air_foreground::Point,
        source: &crate::air_optics::MipSource,
    ) -> Result<Color> {
        if !source.is_native_half() && !source.is_native_bgra8() {
            return Err(Error(
                "finite foreground requires native-half or BGRA8 source",
            ));
        }
        let u = self.decode_foreground(edr_word)?;
        crate::air_foreground::evaluate_finite(p, &u, |uv, lod| source.sample(uv, lod))
    }
    pub fn decode_foreground(&self, edr_word: u16) -> Result<crate::air_foreground::Uniforms> {
        let p = binding_program_v1(self.layout, None, edr_word)?;
        let bytes = self.pack()?;
        let b = &bytes[if self.layout.analytic() { 48 } else { 0 }..];
        let f = |i| f64::from(f32::from_le_bytes(b[i..i + 4].try_into().unwrap()));
        let u = crate::air_foreground::Uniforms {
            displacement_matrix: [f(0), f(4), f(8), f(12)],
            refraction_amount: f(16),
            refraction_inv_height: f(20),
            refraction_offset: f(24),
            aberration_amount: f(28),
            aberration_inv_height: f(32),
            aberration_offset: f(36),
            aberration_angle: [f(40), f(44)],
            edge_start: f(48),
            edge_end: f(52),
            edge_opacity_start: f(56),
            edge_opacity_end: f(60),
            refraction_angle: [f(64), f(68)],
            edr: half(p.edr_word),
        };
        crate::air_foreground::validate(&u)?;
        Ok(u)
    }
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct BindingProgramV1 {
    pub version: u32,
    pub program_id: u32,
    pub shader: &'static str,
    pub type_info_index: u32,
    pub record_flags: u32,
    pub argument_index: u32,
    pub argument_bytes: usize,
    pub argument_alignment: u32,
    pub edr_index: u32,
    pub edr_word: u16,
    pub source_unit: u32,
    pub sampled_sdf_unit: Option<u32>,
    pub source_texture_index: u32,
    pub sampled_sdf_texture_index: Option<u32>,
}
pub fn binding_program_v1(
    layout: BindingLayoutV1,
    bleed_positive: Option<bool>,
    edr_word: u16,
) -> Result<BindingProgramV1> {
    let edr = half(edr_word);
    if !edr.is_finite() || edr < 0. {
        return Err(Error("invalid explicit EDR word"));
    }
    let index = if layout.foreground() {
        if bleed_positive.is_some() {
            return Err(Error("foreground has no bleed branch"));
        }
        4 + u32::from(layout.analytic())
    } else {
        2 * u32::from(!bleed_positive.ok_or(Error("explicit bleed branch required"))?)
            + u32::from(layout.analytic())
    };
    let shader = match index {
        0 => "glass_background_lph",
        1 => "glass_background_sdf_lph",
        2 => "glass_background_no_bleed_lph",
        3 => "glass_background_sdf_no_bleed_lph",
        4 => "glass_foreground_lph",
        _ => "glass_foreground_sdf_lph",
    };
    Ok(BindingProgramV1 {
        version: 1,
        program_id: 0x44 + index,
        shader,
        type_info_index: 25 + index,
        record_flags: if layout.analytic() { 7 } else { 6 },
        argument_index: 1,
        argument_bytes: layout.size(),
        argument_alignment: 16,
        edr_index: 6,
        edr_word,
        source_unit: 0,
        sampled_sdf_unit: if layout.analytic() { None } else { Some(1) },
        source_texture_index: 3,
        sampled_sdf_texture_index: if layout.analytic() { None } else { Some(4) },
    })
}
/// Resolved scalar input family. Every remaining field (notably distinct
/// shadow face opacity and SDF prefix) must be present in BindingWordsV1.
#[derive(Clone, Copy, Debug)]
pub struct BackgroundScalarsV1 {
    pub inner_amount: f64,
    pub inner_height: f64,
    pub outer_amount: f64,
    pub outer_height: f64,
    pub thresholds: [f64; 2],
    pub bleed_amount: f64,
    pub bleed_height: f64,
    pub shadow_amount: f64,
    pub shadow_height: f64,
    pub shadow_radius: f64,
    pub shadow_contribution: f64,
    pub blur_alphas: [f64; 4],
    pub blur_distances: [f64; 4],
    pub bleed_distances: [f64; 2],
    pub face_opacity: f64,
    pub shadow_distance_offset: f64,
    pub refraction_opacity: f64,
    pub holding_distances: [f64; 2],
    pub holding_white: f64,
    pub preserve_hue: bool,
}
pub fn resolve_background_binding_v1(
    words: &BindingWordsV1,
    edr: f64,
    q: Inputs,
    s: BackgroundScalarsV1,
) -> Result<Binding> {
    resolve_background(words, edr, q, s, None)
}
fn resolve_background(
    words: &BindingWordsV1,
    edr: f64,
    q: Inputs,
    s: BackgroundScalarsV1,
    analytic: Option<[f64; 4]>,
) -> Result<Binding> {
    resolve_background_core(words, edr, q, s, analytic, false)
}
fn resolve_background_core(
    words: &BindingWordsV1,
    edr: f64,
    q: Inputs,
    s: BackgroundScalarsV1,
    analytic: Option<[f64; 4]>,
    window: bool,
) -> Result<Binding> {
    let layout = words.layout.background()?;
    let mut bytes = words.pack()?;
    let b = &mut bytes[layout.offset()..];
    for (o, v) in [
        (16, s.inner_amount),
        (24, s.outer_amount),
        (32, s.thresholds[0]),
        (36, s.thresholds[1]),
        (48, s.bleed_amount),
        (56, s.shadow_amount),
        (152, s.shadow_contribution),
    ] {
        put(b, o, v)?;
    }
    for (o, h) in [
        (20, s.inner_height),
        (28, s.outer_height),
        (52, s.bleed_height),
        (60, s.shadow_height),
        (76, s.shadow_radius),
    ] {
        if !h.is_finite() || h < 0. {
            return Err(Error("invalid native height"));
        }
        let v = (1. / h) as f32;
        if !v.is_finite() && h != 0. {
            return Err(Error("inverse height exhausted"));
        }
        b[o..o + 4].copy_from_slice(&v.to_le_bytes());
    }
    if !s
        .blur_alphas
        .into_iter()
        .chain([s.face_opacity, s.refraction_opacity])
        .all(|x| (0. ..=1.).contains(&x))
    {
        return Err(Error("invalid native opacity"));
    }
    let a = s.blur_alphas.map(|v| v as f32);
    for i in 0..4 {
        put_half(
            b,
            160 + i * 2,
            f64::from(if i == 0 { a[0] } else { a[i - 1] - a[i] }),
        )?;
        put_half(b, 168 + i * 2, s.blur_distances[i])?;
    }
    for (o, v) in [
        (176, s.bleed_distances[0]),
        (178, s.bleed_distances[1]),
        (182, s.face_opacity),
        (188, s.shadow_distance_offset),
        (192, s.refraction_opacity),
        (196, s.holding_distances[0]),
        (198, s.holding_distances[1]),
        (204, s.holding_white),
        (202, if s.preserve_hue { 1. } else { 0. }),
        (206, 0.),
        (
            208,
            if s.inner_amount as f32 != 0.
                || s.outer_amount as f32 != 0.
                || a.windows(2).any(|v| v[0] != v[1])
            {
                1.
            } else {
                0.
            },
        ),
    ] {
        put_half(b, o, v)?;
    }
    resolve_core_window(&bytes, layout, edr, q, analytic, window)
}
/// Explicit resolved material extrema; no inferred activation or Context.
#[derive(Clone, Copy, Debug)]
pub struct MaterialBindingContextV1 {
    pub style: crate::public::Style,
    pub scheme: crate::public::Scheme,
    pub profile: crate::public::ContainerMaterialProfile,
    pub min_dimension: f64,
    pub max_dimension: f64,
    pub display_scale: f64,
}
fn material_background_scalars(m: crate::public::NativeMaterialScalars) -> BackgroundScalarsV1 {
    let p = m.filter;
    BackgroundScalarsV1 {
        inner_amount: p.inner_amount,
        inner_height: p.inner_height,
        outer_amount: p.outer_amount,
        outer_height: p.outer_height,
        thresholds: [m.refraction_distance0, m.refraction_distance1],
        bleed_amount: p.bleed_amount,
        bleed_height: p.bleed_height,
        shadow_amount: p.shadow_amount,
        shadow_height: p.shadow_height,
        shadow_radius: p.shadow_radius,
        shadow_contribution: p.shadow_vibrancy_contribution,
        blur_alphas: m.blur_opacities[..4].try_into().unwrap(),
        blur_distances: m.blur_distances[..4].try_into().unwrap(),
        bleed_distances: m.bleed_distances,
        face_opacity: m.face_opacity,
        shadow_distance_offset: m.shadow_distance_offset,
        refraction_opacity: m.refraction_opacity,
        holding_distances: m.sdr_gradient_distances,
        holding_white: m.sdr_holding_tone_white,
        preserve_hue: m.clamp_preserve_hue,
    }
}
/// Compose Pass 15 material operands with Pass 17 raw binding transport.
/// The caller still owns source dimensions, matrices, capture/Context and
/// analytic prefix or sampled field. The continuous renderer is unchanged.
pub fn resolve_material_background_binding_v1(
    words: &BindingWordsV1,
    edr: f64,
    q: Inputs,
    ctx: MaterialBindingContextV1,
) -> Result<Binding> {
    let m = crate::public::native_material_scalars(
        ctx.style,
        ctx.scheme,
        ctx.profile,
        ctx.min_dimension,
        ctx.max_dimension,
        ctx.display_scale,
    )?;
    let p = m.filter;
    let inputs = Inputs {
        blur_radius: p.blur_radius,
        bleed_opacity: p.bleed_opacity,
        bleed_blur_radius: p.bleed_blur_radius,
        shadow_opacity: p.shadow_opacity,
        shadow_blur_radius: p.shadow_blur_radius,
        holding_tone_enabled: m.sdr_holding_tone_enabled,
        ..q
    };
    resolve_background(words, edr, inputs, material_background_scalars(m), None)
}

/// Internal window route; actual source/Context and prefix remain explicit.
pub(crate) fn resolve_window_material_binding(
    words: &BindingWordsV1,
    edr: f64,
    q: Inputs,
    m: crate::public::NativeMaterialScalars,
) -> Result<Binding> {
    let p = m.filter;
    let inputs = Inputs {
        blur_radius: p.blur_radius,
        bleed_opacity: p.bleed_opacity,
        bleed_blur_radius: p.bleed_blur_radius,
        shadow_opacity: p.shadow_opacity,
        shadow_blur_radius: p.shadow_blur_radius,
        holding_tone_enabled: m.sdr_holding_tone_enabled,
        ..q
    };
    resolve_background_core(
        words,
        edr,
        inputs,
        material_background_scalars(m),
        None,
        true,
    )
}
/// Preserve all explicit nonappearance lanes in the supplied background binding.
pub(crate) fn window_appearance_bytes(
    template: &[u8],
    layout: Layout,
    face: Matrix,
    bleed: Matrix,
    shadow: Matrix,
    bleed_darken: bool,
    clamp: f32,
    gamma: f32,
) -> Result<Vec<u8>> {
    if template.len() != layout.size() || !gamma.is_finite() || gamma <= 0. {
        return Err(Error("explicit window appearance binding context required"));
    }
    let mut bytes = template.to_vec();
    let b = &mut bytes[layout.offset()..];
    rows_core(b, 80, face, true)?;
    rows(b, 104, bleed)?;
    rows(b, 128, shadow)?;
    put(b, 156, f64::from(shadow.premultiplied_fill[3]))?;
    put_half(b, 184, if bleed_darken { 1. } else { -1. })?;
    put_half(b, 186, if bleed_darken { 0. } else { 1. })?;
    put_half(b, 200, f64::from(clamp.powf(1. / gamma)))?;
    Ok(bytes)
}

/// Exact instruction-level noncontracted IEEE half reference; not a native
/// fast-math/denormal guarantee or a replacement for the continuous model.
pub fn envelope_half_v1(d: u16, a: u16, inv: u16) -> Result<[u16; 5]> {
    if [d, a, inv].into_iter().any(|w| w & 0x7c00 == 0x7c00) || half(inv) < 0. {
        return Err(Error("invalid envelope words"));
    }
    let h = |x| half(half_bits(x));
    let d = half(d);
    let a = half(a);
    let inv = half(inv);
    let t = h(-d * inv).max(0.).min(1.);
    let t = if t == 0. { 0. } else { t };
    let rad = h(h(2. - t) * t);
    let root = h(rad.sqrt()).clamp(0., 1.);
    let shift = h(a - h(root * a));
    Ok([t, rad, root, shift, h(shift + d)].map(half_bits))
}

/// Explicit resolved affine and actual source dimensions. Does not infer
/// the Context transform, capture scale, or texture resource.
pub fn binding_displacement_v1(affine: [f64; 4], dimensions: [u32; 2]) -> Result<[u8; 16]> {
    if dimensions.contains(&0) || !affine.iter().all(|x| x.is_finite()) {
        return Err(Error("explicit affine and source dimensions required"));
    }
    let [a, b, c, d] = affine;
    let [w, h] = dimensions.map(f64::from);
    let v = [a / (4. * w), c / (4. * w), -b / (4. * h), -d / (4. * h)];
    let mut out = [0u8; 16];
    for (i, x) in v.into_iter().enumerate() {
        let y = if x == 0. { 0. } else { x as f32 };
        if !y.is_finite() {
            return Err(Error("displacement transport exhausted"));
        }
        out[i * 4..i * 4 + 4].copy_from_slice(&y.to_le_bytes());
    }
    Ok(out)
}

/// Resolved, explicitly selected settled inactive AppKit capture context.
/// Not inferred from render density, logical dimensions or activation alone.
#[derive(Clone, Copy, Debug)]
pub struct AppKitBindingContextV2 {
    pub corner_radius: f64,
    pub readback_affine: [f64; 4],
    pub selected_surface_scale: f64,
    pub edr_word: u16,
    pub clamp_word: u16,
    pub settled_inactive: bool,
    /// Clear/light only: unresolved selection between observed 0.05/0.1.
    pub shadow_fill_alpha: Option<f32>,
}
/// Complete consumed analytic background lanes, composed from the existing
/// material and SDF producers and selected appearance. No template.
pub fn resolve_appkit_binding_v2(
    style: crate::public::Style,
    scheme: crate::public::Scheme,
    rect: [f64; 4],
    source_dimensions: [u32; 2],
    ctx: AppKitBindingContextV2,
) -> Result<Binding> {
    use crate::public::{
        native_appkit_inactive_material, native_readback_transform_scale, Scheme, Style,
    };
    if !ctx.settled_inactive
        || ctx.edr_word != 0x3c00
        || ctx.clamp_word != 0x3c00
        || !rect.iter().all(|x| x.is_finite())
        || rect[2] <= 0.
        || rect[3] <= 0.
        || ![0.125, 0.25].contains(&ctx.selected_surface_scale)
        || !ctx.corner_radius.is_finite()
        || ctx.corner_radius < 0.
        || ctx.corner_radius > rect[2].min(rect[3]) / 2.
    {
        return Err(Error("unqualified AppKit analytic binding context"));
    }
    let model = native_appkit_inactive_material(style, scheme, rect)?;
    let m = model.material;
    let p = m.filter;
    let d = p.min_dimension;
    let regular = style == Style::Regular;
    let dark = scheme == Scheme::Dark;
    if model.empty
        || rect[2].max(rect[3]) > 380.
        || (if regular {
            !(76. ..=111.).contains(&d)
        } else {
            !(16. ..=70.).contains(&d)
        })
    {
        return Err(Error("outside qualified settled appearance dimensions"));
    }
    let variable = !regular && !dark;
    if if variable {
        !matches!(ctx.shadow_fill_alpha, Some(0.05 | 0.1))
    } else {
        ctx.shadow_fill_alpha.is_some()
    } {
        return Err(Error("unresolved or extraneous shadow profile"));
    }
    let matrix = |white, black, saturation, alpha, white_fill| Matrix {
        white,
        black,
        saturation,
        premultiplied_fill: [
            if white_fill { alpha } else { 0. },
            if white_fill { alpha } else { 0. },
            if white_fill { alpha } else { 0. },
            alpha,
        ],
    };
    let face = if regular {
        if dark {
            matrix(0.6, 0.2, 1., 0.35, false)
        } else {
            matrix(0.95, 0.5, 1., 0.35, true)
        }
    } else if dark {
        matrix(0.8, 0.05, 1., 0.05, true)
    } else {
        matrix(0.95, 0.2, 1., 0.1, true)
    };
    let bleed = if regular {
        if dark {
            matrix(0.5, 0., 1., 0., false)
        } else {
            matrix(1., 0.9, 1.2, 0., false)
        }
    } else {
        matrix(1., 0.75, 1.2, 0., false)
    };
    let shadow = if regular {
        if dark {
            matrix(0.5, 0., 1., 0., false)
        } else {
            matrix(1., 0., 1.8, 0.12, false)
        }
    } else {
        matrix(
            1.,
            0.,
            1.2,
            if dark {
                0.3
            } else {
                ctx.shadow_fill_alpha.unwrap()
            },
            false,
        )
    };
    let prefix = crate::native_sdf_resolved_prefix(crate::NativeSdfResolvedGeometry {
        transform: None,
        size: [rect[2], rect[3]],
        inset: 0.,
        normal_blend: 0.,
        shape_flags: if ctx.corner_radius == 0. { 0 } else { 1 },
        face_enabled: true,
        materializer: crate::NativeSdfMaterializer::Mode4 {
            radius: f64::from(ctx.corner_radius.max(0.01) as f32),
        },
    })?;
    let mut bytes = vec![0; 264];
    bytes[..48].copy_from_slice(&prefix);
    let words = BindingWordsV1::unpack(&bytes, BindingLayoutV1::Sdf264)?;
    let inputs = Inputs {
        source_dimensions,
        transform_scale: native_readback_transform_scale(ctx.readback_affine)?,
        selected_surface_scale: ctx.selected_surface_scale,
        blur_radius: p.blur_radius,
        bleed_opacity: p.bleed_opacity,
        bleed_blur_radius: p.bleed_blur_radius,
        shadow_opacity: p.shadow_opacity,
        shadow_blur_radius: p.shadow_blur_radius,
        shadow_offset: [0., 8.],
        face,
        bleed,
        shadow,
        bleed_darken: !regular || !dark,
        holding_tone_enabled: m.sdr_holding_tone_enabled,
        clamp: 1.,
        gamma: 1.,
        debug_clamp_override: 0.,
        resolved_auxiliary_blur_words: Some([0., 0.]),
    };
    let scalars = material_background_scalars(m);
    // Explicit branch and EDR validation through V1 program contract.
    binding_program_v1(BindingLayoutV1::Sdf264, Some(false), ctx.edr_word)?;
    resolve_background(&words, 1., inputs, scalars, Some(ctx.readback_affine))
}
