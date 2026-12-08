//! Target 25F80/M2 owned-window evidence; see docs/INACTIVE_WINDOW.md.
//! Native endpoint observations, explicit host bindings and portable timing policy.
use crate::{
    air_material::Composite,
    air_optics::{Bleed, MipSource, Uniforms},
    native_filter::Matrix,
    native_tint::static_tint_graph,
    public::{native_face_words, Effect, Scheme, Style},
    Color, Error, Result, Vec2, Viewport,
};

#[derive(Clone, Copy, Debug)]
pub struct InactiveProfile {
    pub blur_radius: f64,
    pub face: Matrix,
    pub face_words: [[u16; 4]; 3],
    pub vibrancy_opacity: f64,
}
/// Exact observed scalar profiles. Geometry/backdrop selection beyond the
/// measured cases is a portable fallback, not the native feedback producer.
pub fn inactive_window_profile(
    style: Style,
    scheme: Scheme,
    size: Vec2,
    face: Option<Matrix>,
) -> Result<InactiveProfile> {
    if style == Style::Identity || !size.iter().all(|x| x.is_finite() && *x > 0.) {
        return Err(Error("invalid window glass material"));
    }
    let dark = scheme == Scheme::Dark;
    let regular = style == Style::Regular;
    let compact = size[0].min(size[1]) < 64.5;
    let (black, white, alpha, fill) = match (regular, dark, compact) {
        (false, true, _) => (0.05, 0.8, 0.05, 0.05),
        (false, false, _) => (0.2, 0.95, 0.1, 0.1),
        (true, true, true) => (
            0.3999999761581421_f64 as f32,
            0.9,
            0.4285714328289032_f64 as f32,
            0.,
        ),
        (true, false, true) => (0.3, 0.9, 0.5, 0.5),
        (true, true, false) => (0.2, 0.6, 0.35, 0.),
        (true, false, false) => (0.5, 0.95, 0.35, 0.35),
    };
    let face = face.unwrap_or(Matrix {
        white,
        black,
        saturation: 1.,
        premultiplied_fill: [fill, fill, fill, alpha],
    });
    let face_words = native_face_words(
        face.white,
        face.black,
        face.saturation,
        face.premultiplied_fill,
    )?;
    Ok(InactiveProfile {
        blur_radius: crate::native_public_blur_radius(regular, size)?,
        face,
        face_words,
        vibrancy_opacity: 0.,
    })
}
fn half(w: u16) -> f64 {
    let sign = if w & 0x8000 != 0 { -1. } else { 1. };
    let e = (w >> 10) & 31;
    let m = w & 1023;
    if e == 0 {
        sign * f64::from(m) * 2f64.powi(-24)
    } else {
        sign * f64::from(m + 1024) * 2f64.powi(i32::from(e) - 25)
    }
}
fn extent(r: [f64; 4]) -> Result<()> {
    if !r.iter().all(|v| v.is_finite())
        || r[2..]
            .iter()
            .any(|v| *v <= 0. || !(1. / v).is_finite() || 1. / v <= 0.)
    {
        return Err(Error("invalid logical source extent"));
    }
    Ok(())
}
#[derive(Clone, Copy, Debug)]
pub struct InactiveOptions {
    pub source_rect: [f64; 4],
    pub face: Option<Matrix>,
    pub selected_surface_scale: f64,
    pub transform_scale: f64,
    pub edr: Option<f64>,
    pub complex: Option<bool>,
}
impl InactiveOptions {
    pub fn new(source_rect: [f64; 4]) -> Self {
        Self {
            source_rect,
            face: None,
            selected_surface_scale: 0.25,
            transform_scale: 1.,
            edr: None,
            complex: None,
        }
    }
}
fn validate(u: &Uniforms, bleed: Option<&Bleed>) -> Result<()> {
    crate::air_optics::evaluate_background(
        crate::air_optics::Point {
            uv: [0.; 2],
            normal: [0.; 2],
            distance: 0.,
            shadow_distance: 0.,
            coverage: 0.,
            shadow_shape_opacity: 0.,
        },
        u,
        |_, _| Ok([0.; 4]),
        bleed,
    )?;
    Ok(())
}
/// Existing inner geometry and retained native inactive optical switches.
/// Standalone source map, complex flag, neutral disabled lanes and default
/// selected scale are portable assumptions. Host can supply actual bindings.
pub fn inactive_window_uniforms(
    effect: &Effect,
    active: Option<&Uniforms>,
    q: InactiveOptions,
) -> Result<Uniforms> {
    extent(q.source_rect)?;
    let glass = effect.glass();
    let rect = effect.rect();
    let size = [rect[2], rect[3]];
    let p = inactive_window_profile(glass.style, glass.scheme, size, q.face)?;
    if !(0. < q.selected_surface_scale && q.selected_surface_scale <= 1.)
        || !q.transform_scale.is_finite()
        || q.transform_scale <= 0.
    {
        return Err(Error("invalid resolved window optical context"));
    }
    if let Some(a) = active {
        validate(a, None)?;
    }
    let edr = q
        .edr
        .unwrap_or_else(|| active.map_or(1., |a| a.composite.edr));
    let d = size[0].min(size[1]);
    let regular = glass.style == Style::Regular;
    let u = Uniforms {
        displacement_matrix: active.map_or(
            [1. / q.source_rect[2], 0., 0., -1. / q.source_rect[3]],
            |a| a.displacement_matrix,
        ),
        inner_amount: active.map_or(
            f64::from((-60_f64).max(if regular { -0.8 * d } else { -d }) as f32),
            |a| a.inner_amount,
        ),
        inner_height: active.map_or(
            1. / f64::from((1. / 20_f64.min(if regular { 0.25 * d } else { 0.36 * d })) as f32),
            |a| a.inner_height,
        ),
        outer_amount: 0.,
        outer_height: 1.,
        outer_start: 0.,
        outer_end: 0.,
        // Resolved native Double operands multiply before Float32 transport.
        // The explicit host operands are not inferred from output density.
        blur_word: f64::from(
            p.blur_radius as f32 * ((q.transform_scale * q.selected_surface_scale) as f32 * 1.6f32),
        ),
        shadow_amount: 0.,
        shadow_height: 1.,
        shadow_blur_word: 0.,
        shadow_coverage_scale: 0.,
        face_rows: p.face_words.map(|row| row.map(half)),
        shadow_rows: [[0.; 4]; 3],
        shadow_face_opacity: 0.,
        shadow_base_alpha: 0.,
        blur_weights: [1., 0., 0., 0.],
        blur_distances: [0.; 4],
        face_opacity: 1.,
        shadow_distance_offset: 0.,
        shadow_opacity: 0.,
        outer_opacity: 0.,
        complex: q.complex.unwrap_or(true),
        composite: Composite {
            distance: 0.,
            holding_opacity: 0.,
            holding_start: 0.,
            holding_end: 0.,
            holding_white: 1.,
            clamp_limit: 1.,
            preserve_hue: false,
            edr,
        },
    };
    validate(&u, None)?;
    Ok(u)
}
/// Host commit boundary, not a native duration or animation law.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct WindowActivation {
    pub requested_active: bool,
    pub committed_active: bool,
    pub revision: u64,
}
impl WindowActivation {
    pub fn new(active: bool) -> Self {
        Self {
            requested_active: active,
            committed_active: active,
            revision: 0,
        }
    }
    pub fn request(mut self, active: bool) -> Result<Self> {
        if self.revision > 9_007_199_254_740_991 {
            return Err(Error("invalid window revision"));
        }
        if active != self.requested_active {
            if self.revision == 9_007_199_254_740_991 {
                return Err(Error("window revision exhausted"));
            }
            self.requested_active = active;
            self.revision += 1;
        }
        Ok(self)
    }
    pub fn commit(mut self, revision: u64) -> Result<Self> {
        if revision > self.revision || self.revision > 9_007_199_254_740_991 {
            return Err(Error("invalid window commit revision"));
        }
        if revision == self.revision {
            self.committed_active = self.requested_active;
        }
        Ok(self)
    }
}
/// Optional authored premultiplied mixture; host progress, not native timing.
pub fn window_appearance_weight(from_active: bool, to_active: bool, progress: f64) -> Result<f64> {
    if !(0. ..=1.).contains(&progress) {
        return Err(Error("invalid window appearance progress"));
    }
    let a = f64::from(u8::from(!from_active));
    let b = f64::from(u8::from(!to_active));
    Ok(a + (b - a) * progress)
}
#[derive(Clone, Copy, Debug)]
pub struct WindowForeground {
    pub vibrancy: [f32; 20],
    pub vibrancy_opacity: f64,
    pub tint_matrix: Option<[f32; 20]>,
}
/// Exact observed base vibrancy visibility; static tint fallback and explicit
/// host-resolved active/adaptive tint. Masks and layer order are host-owned.
pub fn window_glass_foreground(
    style: Style,
    scheme: Scheme,
    active: bool,
    tint_opacity: Option<f64>,
    tint_matrix: Option<[f32; 20]>,
) -> Result<WindowForeground> {
    let graph = static_tint_graph(style, scheme, tint_opacity)?;
    if tint_matrix.is_some_and(|m| tint_opacity.is_none() || m.iter().any(|v| !v.is_finite())) {
        return Err(Error("invalid resolved tint matrix"));
    }
    Ok(WindowForeground {
        vibrancy: graph.vibrancy,
        vibrancy_opacity: f64::from(u8::from(active)),
        tint_matrix: tint_matrix.or(graph.tint_matrix),
    })
}
/// Explicit resolved inactive endpoint overrides the portable derivation.
pub fn render_inactive_window_frame(
    effect: &Effect,
    source: &MipSource,
    viewport: &Viewport,
    q: InactiveOptions,
    inactive: Option<&Uniforms>,
    bleed: Option<&Bleed>,
    shadow_offset: Vec2,
) -> Result<Vec<Color>> {
    extent(q.source_rect)?;
    let u = match inactive {
        Some(v) => *v,
        None => inactive_window_uniforms(effect, None, q)?,
    };
    validate(&u, bleed)?;
    effect.render_air_background_frame(source, &u, viewport, q.source_rect, shadow_offset, bleed)
}
#[derive(Clone, Copy, Debug)]
pub struct WindowTransition<'a> {
    pub options: InactiveOptions,
    pub active: &'a Uniforms,
    pub inactive: Option<&'a Uniforms>,
    pub active_bleed: Option<&'a Bleed>,
    pub inactive_bleed: Option<&'a Bleed>,
    pub active_shadow_offset: Vec2,
    pub inactive_shadow_offset: Vec2,
    pub inactive_weight: f64,
}
/// Two fresh endpoint evaluations at final logical samples. Linear
/// premultiplied mixing commutes with integration; no optical raster cache.
pub fn render_window_glass_frame(
    effect: &Effect,
    source: &MipSource,
    viewport: &Viewport,
    q: WindowTransition<'_>,
) -> Result<Vec<Color>> {
    extent(q.options.source_rect)?;
    let t = q.inactive_weight;
    if !(0. ..=1.).contains(&t) {
        return Err(Error("invalid inactive weight"));
    }
    validate(q.active, q.active_bleed)?;
    let inactive = match q.inactive {
        Some(v) => *v,
        None => inactive_window_uniforms(effect, Some(q.active), q.options)?,
    };
    validate(&inactive, q.inactive_bleed)?;
    let render = |u: &Uniforms, b: Option<&Bleed>, offset: Vec2| {
        effect.render_air_background_frame(source, u, viewport, q.options.source_rect, offset, b)
    };
    if t == 0. {
        return render(q.active, q.active_bleed, q.active_shadow_offset);
    }
    if t == 1. {
        return render(&inactive, q.inactive_bleed, q.inactive_shadow_offset);
    }
    let samples = viewport
        .width
        .checked_mul(viewport.height)
        .and_then(|n| n.checked_mul(viewport.samples))
        .and_then(|n| n.checked_mul(viewport.samples))
        .and_then(|n| n.checked_mul(2));
    if samples.is_none_or(|n| n > 67_108_864)
        || viewport
            .width
            .checked_mul(viewport.height)
            .and_then(|n| n.checked_mul(2))
            .is_none_or(|n| n > 16_777_216)
    {
        return Err(Error("window transition sample budget exceeded"));
    }
    let mut a = render(q.active, q.active_bleed, q.active_shadow_offset)?;
    let b = render(&inactive, q.inactive_bleed, q.inactive_shadow_offset)?;
    for (x, y) in a.iter_mut().zip(b) {
        for k in 0..4 {
            x[k] = x[k] * (1. - t) + y[k] * t;
        }
    }
    Ok(a)
}

/// Original central 264-byte capture, not a generalized native producer.
pub fn native_window_capture_bytes(style: Style, scheme: Scheme, active: bool) -> Result<Vec<u8>> {
    let hex=match (style,scheme,active) {
 (Style::Clear, Scheme::Dark, false) => "0000f0420000c04100000000000000000000803f00000000000000000000803f000000000000803f0000c041000000000000003b0000000000000000000080bb000040c27b096d3d000000000000807f000080bf000000bf0000004000000000000000000000807f0000f0415555553d00000000000000c1000000000000807f323b70b15fa43d2e76aa3e3a65a43d2e78aa6fb1763b3d2efc3b70b962ac003a76b22a3864ac003a77b26fb9873c003a2b3c1fb09da20000e6a89c3baba20000e8a81eb0453c000000000000cdcccc3d003c0000000000000000000000000000003c00000000003c003c0000000000000000000000000000003c0000003c0000003c000000000000",
 (Style::Clear, Scheme::Dark, true) => "0000f0420000c04100000000000000000000803f00000000000000000000803f000000000000803f0000c041000000000000803b0000000000000000000000bc000040c27b096d3d9a991941abaa2a3e000080bf000000bfcdcc4c3f00000000000000000000807f0000f0415555553d00000000000000c1000000000000807f413c7421c214cd2c8b1a483c5714cd2c6b1a85213f3ccd2cfc3b70b962ac003a76b22a3864ac003a77b26fb9873c003a983b83af06a2000076a8ef3a13a2000078a881afc73b000000000000ec51383e003c0038000000b800ce00bc00000000003c00000000003c003c0000000000000000003c00bc00b8a03c0000c33b0000003c000000000000",
 (Style::Clear, Scheme::Light, false) => "0000f0420000c04100000000000000000000803f00000000000000000000803f000000000000803f0000c041000000000000003b0000000000000000000080bb000040c27b096d3d000000000000807f000080bf000000bf0000004000000000000000000000807f0000f0415555553d00000000000000c1000000000000807fd13a27b124a47b341faaea392aa47b3421aa26b1123b7b34fc3b70b962ac003a76b22a3864ac003a77b26fb9873c003a2b3c1fb09da20000e6a89c3baba20000e8a81eb0453c000000000000cdcccc3d003c0000000000000000000000000000003c00000000003c003c0000000000000000000000000000003c0000003c0000003c000000000000",
 (Style::Clear, Scheme::Light, true) => "0000f0420000c04100000000000000000000803f00000000000000000000803f000000000000803f0000c041000000000000803b0000000000000000000000bc000040c27b096d3d9a991941abaa2a3e000080bf000000bfcdcc4c3f00000000000000000000807f0000f0415555553d00000000000000c1000000000000807f413c7421c214cd2c8b1a483c5714cd2c6b1a85213f3ccd2cfc3b70b962ac003a76b22a3864ac003a77b26fb9873c003a983b83af06a2000076a8ef3a13a2000078a881afc73b000000000000ec51383e003c0038000000b800ce00bc00000000003c00000000003c003c0000000000000000003c00bc00b8a03c0000c33b0000003c000000000000",
 (Style::Regular, Scheme::Dark, false) => "0000f0420000c04100000000000000000000803f00000000000000000000803f000000000000803f0000c041000000000000003b0000000000000000000080bb9a9919c2abaaaa3d000000000000807f000080bf000000bfcdcc4c3f00000000666686413dcf733d0000f0415555553d00000000000000c1000000000000807f3c3926b527a8cd2c1faeda3629a8cd2c20ae26b5bd39cd2c263bb9b59ca80000ceae2439a0a80000ceaeb9b5b63b0000263bb9b59ca80000ceae2439a0a80000ceaeb9b5b63b00000000000000000000003c0000000000000000000000000000003c00000000003c00bc003c000000000000000000000000003c0000003c0000003c000000000000",
 (Style::Regular, Scheme::Dark, true) => "0000f0420000c04100000000000000000000803f00000000000000000000803f000000000000803f0000c041000000000000003b0000000000000000000080bb9a9919c2abaaaa3d9a991941abaa2a3e000080bf000000bf8988083f00000000666686413dcf733d0000f0415555553d00000000000000c100000000abaa2a3d2c3994b580a8cd2ca2ae6c3682a8cd2ca3ae94b5b839cd2c263bb9b59ca80000ceae2439a0a80000ceaeb9b5b63b0000943a44b53ea8000042aeba3841a8000043ae43b5183b0000000000000ad7a33d003c0038000000b800ce00bc00000000003c00000000003c00bc003c00006636cd34003c00bc00b8003c0000c33b0000003c000000000000",
 (Style::Regular, Scheme::Light, false) => "0000f0420000c04100000000000000000000803f00000000000000000000803f000000000000803f0000c041000000000000003b0000000000000000000080bb9a9919c2abaaaa3d000000000000807f000080bf000000bfcdcc4c3f00000000666686413dcf733d0000f0415555553d00000000000000c1000000000000807f523794b060a3333971a9b63566a3333972a994b0c5373339bb3b4bba14ad333b7cb39d3616ad333b7cb34bba7b3c333bb53c9cb653a90000dbaf173b57a90000ddaf9bb6083d000000000000d96d8e3e003c0000000000000000000000000000003c00000000003c003c0000000000000000000000000000003c0000003c0000003c000000000000",
 (Style::Regular, Scheme::Light, true) => "0000f0420000c04100000000000000000000803f00000000000000000000803f000000000000803f0000c041000000000000003b0000000000000000000080bb9a9919c2abaaaa3d9a991941abaa2a3e000080bf000000bf8988083f00000000666686413dcf733d0000f0415555553d00000000000000c100000000abaa2a3d523794b060a3663971a9b63566a3663972a994b0c5376639bb3b4bba14ad333b7cb39d3616ad333b7cb34bba7b3c333b2f3ce0b5bca80000fcae4e3ac0a80000fdaee0b5793c0000000000009c63b73e003c0038000000b800ce00bc00000000003c00000000003c003c000000000038cd34003c00bc00b8003c0000c33b0000003c000000000000",
 _=>return Err(Error("identity has no native window binding")),
 };
    let nibble = |x: u8| if x <= b'9' { x - b'0' } else { x - b'a' + 10 };
    Ok(hex
        .as_bytes()
        .chunks_exact(2)
        .map(|p| nibble(p[0]) * 16 + nibble(p[1]))
        .collect())
}
/// Decode the original binding, normalizing only disabled singular lanes.
/// Optional host logical source remap is portable, not a native capture law.
pub fn native_window_captured_binding(
    style: Style,
    scheme: Scheme,
    active: bool,
    source_rect: Option<[f64; 4]>,
    edr: f64,
) -> Result<crate::native_filter::Binding> {
    let mut b = native_window_capture_bytes(style, scheme, active)?;
    let h = |b: &[u8], i: usize| u16::from_le_bytes(b[48 + i..50 + i].try_into().unwrap());
    let f = |b: &[u8], i: usize| f32::from_le_bytes(b[48 + i..52 + i].try_into().unwrap());
    if h(&b, 180) == 0 && !f(&b, 52).is_finite() {
        b[100..104].copy_from_slice(&1f32.to_le_bytes());
    }
    if h(&b, 190) == 0 && !f(&b, 76).is_finite() {
        b[124..128].copy_from_slice(&0f32.to_le_bytes());
    }
    let mut binding = crate::native_filter::decode(&b, crate::native_filter::Layout::Sdf264, edr)?;
    if let Some(r) = source_rect {
        extent(r)?;
        binding.uniforms.displacement_matrix = [1. / r[2], 0., 0., -1. / r[3]];
    }
    Ok(binding)
}

/// Host-resolved mask and destination semantics, shared with native_appearance.
pub fn window_glass_foreground_query(
    appearance: &WindowForeground,
    tint: bool,
    mut q: crate::native_appearance::Vibrant,
) -> Result<Option<crate::native_appearance::Vibrant>> {
    let opacity = if tint {
        1.
    } else {
        appearance.vibrancy_opacity
    };
    if !(0. ..=1.).contains(&opacity) || !(0. ..=1.).contains(&q.source_alpha) {
        return Err(Error("invalid window foreground opacity"));
    }
    let matrix = if tint {
        appearance.tint_matrix
    } else {
        Some(appearance.vibrancy)
    };
    if opacity == 0. || matrix.is_none() {
        return Ok(None);
    }
    q.source_alpha *= opacity;
    q.matrix = crate::native_appearance::matrix_rows(matrix.unwrap());
    crate::native_appearance::vibrant_color_matrix(q)?;
    Ok(Some(q))
}
pub fn window_glass_foreground_layer(
    appearance: &WindowForeground,
    tint: bool,
    q: crate::native_appearance::Vibrant,
) -> Result<Option<Color>> {
    window_glass_foreground_query(appearance, tint, q)?
        .map(crate::native_appearance::vibrant_color_matrix)
        .transpose()
}

/// Publicly observed owned 2x window facts. Key and responder focus are not
/// interchangeable with main-window material activity.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct NativeWindowObservation {
    pub app_active: bool,
    pub frontmost: bool,
    pub key: bool,
    pub main: bool,
    pub visible: bool,
    pub scheme: Scheme,
    pub display_scale: f64,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct NativeWindowSelection {
    pub active: bool,
    pub scheme: Scheme,
}

impl NativeWindowObservation {
    /// Admit only state combinations observed in the owned-window controls.
    /// App/frontmost disagreement is a transient, not an inactivity inference.
    pub fn selection(self) -> Result<NativeWindowSelection> {
        if self.display_scale != 2.
            || self.app_active != self.frontmost
            || self.key && !self.main
            || self.main && (!self.app_active || !self.visible)
        {
            return Err(Error("outside qualified owned window state"));
        }
        Ok(NativeWindowSelection {
            active: self.app_active && self.main && self.visible,
            scheme: self.scheme,
        })
    }
}

/// Host-observed request/commit boundary including appearance scheme. This
/// revision protocol does not infer a fixed native delay or animation curve.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct NativeWindowMaterialState {
    pub requested: NativeWindowSelection,
    pub committed: NativeWindowSelection,
    pub revision: u64,
}

impl NativeWindowMaterialState {
    pub fn new(observation: NativeWindowObservation) -> Result<Self> {
        let selection = observation.selection()?;
        Ok(Self {
            requested: selection,
            committed: selection,
            revision: 0,
        })
    }
    fn valid(&self) -> Result<()> {
        if self.revision > 9_007_199_254_740_991
            || self.revision == 0 && self.requested != self.committed
        {
            return Err(Error("invalid native window material revision"));
        }
        Ok(())
    }
    pub fn request(mut self, observation: NativeWindowObservation) -> Result<Self> {
        self.valid()?;
        let selection = observation.selection()?;
        if selection != self.requested {
            if self.revision == 9_007_199_254_740_991 {
                return Err(Error("window material revision exhausted"));
            }
            self.revision += 1;
            self.requested = selection;
        }
        Ok(self)
    }
    pub fn commit(mut self, revision: u64) -> Result<Self> {
        self.valid()?;
        if revision > self.revision {
            return Err(Error("invalid native window material commit"));
        }
        if revision == self.revision {
            self.committed = self.requested;
        }
        Ok(self)
    }
    /// Existing native scalar arithmetic, with explicit resolved extrema.
    /// Adaptive clamp, face, resource scale and animation producer stay open.
    pub fn scalars(
        self,
        style: Style,
        min_dimension: f64,
        max_dimension: f64,
    ) -> Result<crate::public::NativeMaterialScalars> {
        self.valid()?;
        crate::public::native_material_scalars(
            style,
            self.committed.scheme,
            if self.committed.active {
                crate::public::ContainerMaterialProfile::Active
            } else {
                crate::public::ContainerMaterialProfile::Inactive
            },
            min_dimension,
            max_dimension,
            2.,
        )
    }
    /// Select only the retained central 240x48 optical binding. This is an
    /// explicit template, not a general active appearance or source producer.
    pub fn captured_binding(
        self,
        style: Style,
        size: Vec2,
        source_rect: Option<[f64; 4]>,
        edr: f64,
    ) -> Result<crate::native_filter::Binding> {
        self.valid()?;
        if size != [240., 48.] {
            return Err(Error("outside retained window binding geometry"));
        }
        native_window_captured_binding(
            style,
            self.committed.scheme,
            self.committed.active,
            source_rect,
            edr,
        )
    }
    /// Untinted measured base vibrancy matrix and visibility.
    pub fn foreground(self, style: Style) -> Result<WindowForeground> {
        self.valid()?;
        window_glass_foreground(
            style,
            self.committed.scheme,
            self.committed.active,
            None,
            None,
        )
    }
}

/// Resolved compact feedback target and material branch. The host must supply
/// the light-branch raw shadow alpha; no private selector or clock is inferred.
#[derive(Clone, Copy, Debug)]
pub struct WindowFeedbackV2 {
    pub luminance: f32,
    pub branch: Option<Scheme>,
    pub fresh_mount: bool,
    pub shadow_fill_alpha: Option<f32>,
    pub inactive_face_black: Option<f32>,
}
#[derive(Clone, Copy, Debug)]
pub struct WindowAppearanceOptionsV2 {
    pub style: Style,
    pub dimension: f64,
    pub feedback: Option<WindowFeedbackV2>,
}
#[derive(Clone, Copy, Debug)]
pub struct WindowResolvedAppearanceV2 {
    pub style: Style,
    pub scheme: Scheme,
    pub branch: Scheme,
    pub active: bool,
    pub dimension: f64,
    pub face: Matrix,
    pub shadow: Matrix,
    pub bleed: Matrix,
    pub raw_shadow_alpha: f32,
    pub bleed_darken: bool,
    pub clamp: f32,
    pub scalars: crate::public::NativeMaterialScalars,
    pub foreground: WindowForeground,
}
/// Resolved face-white -> graph clamp, using the retained extended sRGB
/// transfer arithmetic; not the private adaptive input selector.
pub fn native_window_face_clamp(white: f32) -> Result<f32> {
    if !(0. ..=1.15f32).contains(&white) {
        return Err(Error("outside resolved window white domain"));
    }
    if white <= 1. {
        return Ok(1.);
    }
    Ok(crate::backdrop_feedback::resolved_material_color(
        crate::backdrop_feedback::ResolvedMaterialColorSpace::Srgb,
        [white, white, white, 1.],
        &[],
        None,
    )?
    .linear_rgba[0]
        .max(1.))
}
// Observed settled inactive dark Regular domain; no dynamic/source inference.
fn settled_inactive_dark_face_v3(dimension: f64, q: f32) -> bool {
    let lattice = q * 32.;
    (dimension == 48. && [2., 6., 7., 12., 16., 20., 28.].contains(&lattice))
        || (dimension == 52. && [2., 10., 12., 15., 16., 17., 23.].contains(&lattice))
}
impl NativeWindowMaterialState {
    pub fn resolved_appearance(
        self,
        o: WindowAppearanceOptionsV2,
    ) -> Result<WindowResolvedAppearanceV2> {
        self.valid()?;
        let NativeWindowSelection { active, scheme } = self.committed;
        let WindowAppearanceOptionsV2 {
            style,
            dimension,
            feedback,
        } = o;
        if style == Style::Identity
            || !(24. ..=112.).contains(&dimension)
            || (dimension > 64. && dimension < 64.5)
        {
            return Err(Error("outside observed window appearance geometry"));
        }
        let reg = style == Style::Regular;
        let compact = reg && dimension <= 64.;
        let (branch, q, alpha, black_override) = if compact {
            let z = feedback.ok_or(Error("explicit settled compact feedback target required"))?;
            if !(0. ..=1.).contains(&z.luminance) || (z.luminance * 32.).fract() != 0. {
                return Err(Error("explicit settled feedback target required"));
            }
            let branch = match (z.branch, z.fresh_mount) {
                (None, true) => {
                    if z.luminance
                        >= if scheme == Scheme::Dark {
                            29. / 32.
                        } else {
                            7. / 32.
                        }
                    {
                        Scheme::Light
                    } else {
                        Scheme::Dark
                    }
                }
                (Some(v), false) => v,
                _ => return Err(Error("explicit branch or settled fresh mount required")),
            };
            let residual = !active && branch == Scheme::Dark && z.luminance == 0.5;
            let qualified = residual && settled_inactive_dark_face_v3(dimension, z.luminance);
            if (if residual {
                match z.inactive_face_black {
                    Some(v) => !(0. ..=1.).contains(&v),
                    None => !qualified,
                }
            } else {
                z.inactive_face_black.is_some()
            }) || match branch {
                Scheme::Light => !z.shadow_fill_alpha.is_some_and(|v| (0. ..=1.).contains(&v)),
                Scheme::Dark => z.shadow_fill_alpha.is_some(),
            } {
                return Err(Error("explicit unresolved appearance operand required"));
            }
            (
                branch,
                z.luminance,
                z.shadow_fill_alpha.unwrap_or(0.),
                z.inactive_face_black,
            )
        } else {
            if feedback.is_some() {
                return Err(Error(
                    "static window appearance does not consume adaptive feedback",
                ));
            }
            (scheme, 0., 0., None)
        };
        let light = branch == Scheme::Light;
        let matrix = |white: f32, black: f32, saturation: f32, a: f32, white_fill: bool| {
            let c = if white_fill { a } else { 0. };
            Matrix {
                white,
                black,
                saturation,
                premultiplied_fill: [c, c, c, a],
            }
        };
        let face = if !reg {
            if active {
                matrix(1.15, 0.075, 1.06, 0., false)
            } else {
                matrix(
                    if light { 0.95 } else { 0.8 },
                    if light { 0.2 } else { 0.05 },
                    1.,
                    if light { 0.1 } else { 0.05 },
                    true,
                )
            }
        } else if !compact {
            matrix(
                if light {
                    if active {
                        1.03
                    } else {
                        0.95
                    }
                } else {
                    0.6
                },
                if light { 0.5 } else { 0.2 },
                1.,
                if active { 0.4 } else { 0.35 },
                light,
            )
        } else if active {
            let black = (q - 0.15f32).clamp(0.1, 0.85);
            let white = ((f64::from(q) + 0.45) as f32).clamp(0.45, if light { 1.03 } else { 0.9 });
            let a = if light {
                0.75 - 0.5 * q
            } else {
                0.25 + (f64::from(q) * 5. / 14.) as f32
            }
            .clamp(0.25, if light { 0.6 } else { 0.5 });
            matrix(white, black, 1., a, light)
        } else {
            let m = crate::backdrop_feedback::native_backdrop_face(q, branch)?;
            let recovered = !light && settled_inactive_dark_face_v3(dimension, q);
            let black = if recovered {
                (q - (0.15f32 - 0.05f32)).clamp(0.1, 0.8)
            } else {
                m.black
            };
            let alpha = if recovered {
                (0.25 + (f64::from(q) * 5. / 14.) as f32).clamp(0.25, 0.5)
            } else {
                m.premultiplied_fill[3]
            };
            matrix(
                m.white,
                black_override.unwrap_or(black),
                m.saturation,
                alpha,
                light,
            )
        };
        let scalars = crate::public::native_material_scalars(
            style,
            branch,
            if active {
                crate::public::ContainerMaterialProfile::Active
            } else {
                crate::public::ContainerMaterialProfile::Inactive
            },
            dimension,
            dimension,
            2.,
        )?;
        let raw_shadow_alpha = if !reg {
            0.1
        } else if light {
            if compact {
                alpha
            } else {
                0.12
            }
        } else {
            0.
        };
        let shadow_alpha = raw_shadow_alpha + scalars.filter.sdr_shadow_opacity as f32;
        if !(0. ..=1.).contains(&shadow_alpha) {
            return Err(Error("combined shadow alpha outside unit domain"));
        }
        let shadow = matrix(
            if reg && !light { 0.5 } else { 1. },
            0.,
            if reg {
                if light {
                    1.8
                } else {
                    1.
                }
            } else {
                1.2
            },
            shadow_alpha,
            false,
        );
        let bleed = matrix(
            if reg && !light { 0.5 } else { 1. },
            if reg {
                if light {
                    0.9
                } else {
                    0.
                }
            } else {
                0.75
            },
            if reg && !light { 1. } else { 1.2 },
            0.,
            false,
        );
        Ok(WindowResolvedAppearanceV2 {
            style,
            scheme,
            branch,
            active,
            dimension,
            face,
            shadow,
            bleed,
            raw_shadow_alpha,
            bleed_darken: !reg || light,
            clamp: native_window_face_clamp(face.white)?,
            scalars,
            foreground: window_glass_foreground(style, branch, active, None, None)?,
        })
    }
    pub fn appearance_bytes(
        self,
        template: &[u8],
        layout: crate::native_filter::Layout,
        o: WindowAppearanceOptionsV2,
        gamma: f32,
    ) -> Result<Vec<u8>> {
        let a = self.resolved_appearance(o)?;
        crate::native_filter::window_appearance_bytes(
            template,
            layout,
            a.face,
            a.bleed,
            a.shadow,
            a.bleed_darken,
            a.clamp,
            gamma,
        )
    }
    /// Reuse the explicit scalar/geometry writer and recovered appearance
    /// lanes. Actual source, Context, texture and prefix remain host-owned.
    pub fn resolve_material_binding(
        self,
        words: &crate::native_filter::BindingWordsV1,
        edr: f64,
        context: WindowBindingContextV2,
        o: WindowAppearanceOptionsV2,
    ) -> Result<crate::native_filter::Binding> {
        let a = self.resolved_appearance(o)?;
        let p = a.scalars.filter;
        let inputs = crate::native_filter::Inputs {
            source_dimensions: context.source_dimensions,
            transform_scale: context.transform_scale,
            selected_surface_scale: context.selected_surface_scale,
            shadow_offset: context.shadow_offset,
            gamma: context.gamma,
            debug_clamp_override: context.debug_clamp_override,
            resolved_auxiliary_blur_words: context.resolved_auxiliary_blur_words,
            blur_radius: p.blur_radius,
            bleed_opacity: p.bleed_opacity,
            bleed_blur_radius: p.bleed_blur_radius,
            shadow_opacity: p.shadow_opacity,
            shadow_blur_radius: p.shadow_blur_radius,
            face: a.face,
            bleed: a.bleed,
            shadow: a.shadow,
            bleed_darken: a.bleed_darken,
            holding_tone_enabled: a.scalars.sdr_holding_tone_enabled,
            clamp: f64::from(a.clamp),
        };
        crate::native_filter::resolve_window_material_binding(words, edr, inputs, a.scalars)
    }
}
/// Explicit unresolved capture and Context inputs, never guessed from a window.
#[derive(Clone, Copy, Debug)]
pub struct WindowBindingContextV2 {
    pub source_dimensions: [u32; 2],
    pub transform_scale: f64,
    pub selected_surface_scale: f64,
    pub shadow_offset: Vec2,
    pub gamma: f64,
    pub debug_clamp_override: f64,
    pub resolved_auxiliary_blur_words: Option<Vec2>,
}
