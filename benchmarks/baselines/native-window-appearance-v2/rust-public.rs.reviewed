//! Public surface descriptors and finite material projection shared with the WebGPU frontend.
use super::*;
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Style {
    Regular,
    Clear,
    Identity,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Scheme {
    Dark,
    Light,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum PublicShape {
    Rectangle,
    Rounded([f64; 4]),
    Capsule,
    Circle,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Glass {
    pub style: Style,
    pub scheme: Scheme,
    pub rgba: Color,
    /// Distinguishes an explicitly supplied transparent color from no tint.
    pub has_tint: bool,
    pub interactive: bool,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct BlurContext {
    pub helper_width: u32,
    pub helper_height: u32,
    pub other_radius: f64,
    pub transform_scale: f64,
    /// Explicit renderer byte; zero is the observed public offscreen default.
    pub global_mip_gate: u8,
}
/// Explicit read-back layer affine and actual native pre-mipmap cache/flags.
/// Not a model of the unresolved upstream public producer.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ResolvedBlurContext {
    pub readback_affine: [f64; 4],
    pub pre_mipmap_scale: f64,
    pub surface_flags: u16,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ResolvedBlurResult {
    pub transform_scale: f64,
    pub capture_scale: f32,
    pub selected_surface_scale: f64,
    pub surface_flags: u16,
    pub blur_word: f32,
}
/// Finite target relation: larger axis-image norm, not largest singular value.
pub fn native_readback_transform_scale(affine: [f64; 4]) -> Result<f64> {
    if !finite(&affine) {
        return Err(Error("invalid read-back affine"));
    }
    let [a, b, c, d] = affine;
    let squared = (a * a + b * b).max(c * c + d * d);
    let scale = if squared.is_finite() && squared >= f64::MIN_POSITIVE {
        squared.sqrt()
    } else {
        a.hypot(b).max(c.hypot(d))
    };
    if !(scale.is_finite() && scale > 0.) {
        return Err(Error("invalid read-back transform scale"));
    }
    Ok(scale)
}
pub fn native_resolved_blur(radius: f64, c: ResolvedBlurContext) -> Result<ResolvedBlurResult> {
    if !radius.is_finite() || radius < 0. || !(c.pre_mipmap_scale > 0. && c.pre_mipmap_scale <= 1.)
    {
        return Err(Error("invalid resolved blur operands"));
    }
    let transform_scale = native_readback_transform_scale(c.readback_affine)?;
    let capture_scale = c.pre_mipmap_scale as f32;
    let selected = capture_scale * if c.surface_flags & 128 != 0 { 0.5 } else { 1. };
    if selected <= 0. {
        return Err(Error("native selected scale transport exhausted"));
    }
    let selected_surface_scale = f64::from(selected);
    let blur_word = radius as f32 * ((transform_scale * selected_surface_scale) as f32 * 1.6f32);
    if !blur_word.is_finite() {
        return Err(Error("invalid blur word"));
    }
    Ok(ResolvedBlurResult {
        transform_scale,
        capture_scale,
        selected_surface_scale,
        surface_flags: c.surface_flags,
        blur_word,
    })
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct MipSelection {
    pub available: u32,
    pub maximum: u32,
    pub level: u32,
    pub log_level: u32,
    pub alignment: u32,
    pub product: f32,
    pub other_product: f32,
    pub surface_flags: u32,
}
pub fn native_mip_selection(
    width: u32,
    height: u32,
    radius: f32,
    other: f32,
) -> Result<MipSelection> {
    if width == 0
        || height == 0
        || [radius, other]
            .iter()
            .any(|v| !v.is_finite() || *v < 0. || *v > 1e8)
    {
        return Err(Error("outside validated helper operand domain"));
    }
    let p = other * 1.6f32;
    let q = radius * 1.6f32;
    if !(p.is_finite() && q.is_finite() && p >= 0. && q >= 0.) {
        return Err(Error("invalid f32 helper products"));
    }
    let dimension = (f64::from(width.max(height) as f32).log2() as f32).floor() as u32 + 1;
    let scale = (p as f64).log2() as f32;
    let scale = scale.ceil().max(0.) as u32 + 1;
    let available = dimension.min(if scale == 1 && p != 0. { 2 } else { scale });
    let maximum = available.saturating_sub(1);
    let log_level = ((q as f64).log2() as f32).floor().max(0.) as u32;
    let level = maximum.min(log_level);
    let alignment = 1 << available.min(7);
    Ok(MipSelection {
        available,
        maximum,
        level,
        log_level,
        alignment,
        product: q,
        other_product: p,
        surface_flags: native_mip_surface_flags(level, 0),
    })
}
/// The low bit of the explicit global byte disables the Surface mip branch.
pub fn native_mip_surface_flags(level: u32, global_byte: u8) -> u32 {
    2 + if level != 0 && global_byte & 1 == 0 {
        128
    } else {
        0
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct MipCaptureBounds {
    pub mip: MipSelection,
    pub padded_bounds: [i32; 4],
}

/// Finite native helper capture expansion and power-of-two alignment.
pub fn native_mip_capture_bounds(
    width: u32,
    height: u32,
    radius: f32,
    other: f32,
    bounds: [i32; 4],
) -> Result<MipCaptureBounds> {
    if bounds.iter().any(|v| v.unsigned_abs() > 10_000_000) || bounds[2] < 0 || bounds[3] < 0 {
        return Err(Error("invalid finite capture bounds"));
    }
    let mip = native_mip_selection(width, height, radius, other)?;
    if bounds[2] == 0 || bounds[3] == 0 {
        return Ok(MipCaptureBounds {
            mip,
            padded_bounds: bounds,
        });
    }
    let [x, y, w, h] = bounds.map(f64::from);
    let other = other as f64;
    let a = mip.alignment as f64;
    let ox = x - other * 2.8;
    let oy = y - other * 2.8;
    let sw = other.mul_add(5.6, w);
    let sh = other.mul_add(5.6, h);
    let sx = (ox / a).floor();
    let sy = (oy / a).floor();
    let ex = (ox / a + sw / a).ceil();
    let ey = (oy / a + sh / a).ceil();
    Ok(MipCaptureBounds {
        mip,
        padded_bounds: [sx * a, sy * a, (ex - sx) * a, (ey - sy) * a].map(|v| v as i32),
    })
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct BlurCaller {
    pub helper_width: u32,
    pub helper_height: u32,
    pub radius: f64,
    pub other_radius: f64,
    pub capture_scale: f64,
    pub transform_scale: f64,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct BlurCallerResult {
    pub mip: MipSelection,
    pub factor: f32,
    pub radius_operand: f32,
    pub other_operand: f32,
    pub selected_surface_scale: f64,
    pub blur_word: f32,
}
pub fn native_blur_caller(c: BlurCaller) -> Result<BlurCallerResult> {
    native_blur_caller_with_gate(c, 0)
}

pub fn native_blur_caller_with_gate(
    c: BlurCaller,
    global_mip_gate: u8,
) -> Result<BlurCallerResult> {
    if !finite(&[c.radius, c.other_radius, c.capture_scale, c.transform_scale])
        || c.radius < 0.
        || c.other_radius < 0.
        || c.capture_scale <= 0.
        || c.transform_scale <= 0.
        || c.capture_scale > 1.
    {
        return Err(Error("invalid native caller operands"));
    }
    // Native cache +0x1c is Float32, widened before the Double product.
    let capture_scale = c.capture_scale as f32;
    if capture_scale <= 0. {
        return Err(Error("native cache scale transport exhausted"));
    }
    let factor = (c.transform_scale * f64::from(capture_scale)) as f32;
    let radius_operand = c.radius as f32 * factor;
    let other_operand = c.other_radius as f32 * factor;
    let mut mip = native_mip_selection(
        c.helper_width,
        c.helper_height,
        radius_operand,
        other_operand,
    )?;
    mip.surface_flags = native_mip_surface_flags(mip.level, global_mip_gate);
    let selected_surface_scale = capture_scale
        * if mip.surface_flags & 128 != 0 {
            0.5
        } else {
            1.
        };
    if selected_surface_scale <= 0. {
        return Err(Error("native selected scale transport exhausted"));
    }
    let selected_surface_scale = f64::from(selected_surface_scale);
    let blur_word =
        c.radius as f32 * (((c.transform_scale * selected_surface_scale) as f32) * 1.6f32);
    if !blur_word.is_finite() {
        return Err(Error("invalid blur word"));
    }
    Ok(BlurCallerResult {
        mip,
        factor,
        radius_operand,
        other_operand,
        selected_surface_scale,
        blur_word,
    })
}
pub fn native_blur_context(
    regular: bool,
    size: Vec2,
    c: BlurContext,
) -> Result<(MipSelection, f64, f32)> {
    let radius = native_public_blur_radius(regular, size)?;
    let out = native_blur_caller_with_gate(
        BlurCaller {
            helper_width: c.helper_width,
            helper_height: c.helper_height,
            radius,
            other_radius: c.other_radius,
            capture_scale: if regular { 0.25 } else { 0.5 },
            transform_scale: c.transform_scale,
        },
        c.global_mip_gate,
    )?;
    Ok((out.mip, out.selected_surface_scale, out.blur_word))
}
/// Sparse target-observed native YCC affine constructor for resolved inputs.
/// The adaptive parameter selection and fill state are not inferred.
pub fn native_affine_matrix(white: f32, black: f32, saturation: f32) -> Result<[f32; 20]> {
    if !(0. ..=1.).contains(&white)
        || !(0. ..=1.).contains(&black)
        || !(0. ..=2.).contains(&saturation)
    {
        return Err(Error("invalid resolved native face inputs"));
    }
    affine_matrix(white, black, saturation)
}
/// Separate resolved extended-white window domain; legacy unit guard unchanged.
pub(crate) fn native_window_affine_matrix(
    white: f32,
    black: f32,
    saturation: f32,
) -> Result<[f32; 20]> {
    if !(0. ..=1.15f32).contains(&white)
        || !(0. ..=1.).contains(&black)
        || !(0. ..=2.).contains(&saturation)
    {
        return Err(Error("invalid resolved window face operands"));
    }
    affine_matrix(white, black, saturation)
}
fn affine_matrix(white: f32, black: f32, saturation: f32) -> Result<[f32; 20]> {
    let [lr, lg, lb, cbr, cbg, crg, crb, rr, gb, gr, bb, rbias, gbias, bbias] = [
        0x3e59b3d0, 0x3f371759, 0x3d93dd98, 0xbdeab368, 0xbec55326, 0xbee88ce7, 0xbd3b98c8,
        0x3fc9930c, 0xbe3fd1dd, 0xbeefadf3, 0x3fed844d, 0xbf49930c, 0x3ea7cb71, 0xbf6d844d,
    ]
    .map(f32::from_bits);
    let t = white - black;
    let q = (0.5 - 0.5 * f64::from(saturation)) as f32;
    let h = saturation.mul_add(0.5, q);
    let [a, b, c] = [lr, lg, lb].map(|v| t.mul_add(v, 0.));
    let [u, v, w] = [cbr, cbg, 0.5].map(|v| saturation.mul_add(v, 0.));
    let [x, y, z] = [w, saturation.mul_add(crg, 0.), saturation.mul_add(crb, 0.)];
    let one = 1f32;
    Ok([
        one.mul_add(a, rr.mul_add(x, 0.)),
        one.mul_add(b, rr.mul_add(y, 0.)),
        one.mul_add(c, rr.mul_add(z, 0.)),
        0.,
        one.mul_add(black, rr.mul_add(h, rbias)),
        one.mul_add(a, gb.mul_add(u, gr.mul_add(x, 0.))),
        one.mul_add(b, gb.mul_add(v, gr.mul_add(y, 0.))),
        one.mul_add(c, gb.mul_add(w, gr.mul_add(z, 0.))),
        0.,
        one.mul_add(black, gb.mul_add(h, gr.mul_add(h, gbias))),
        one.mul_add(a, bb.mul_add(u, 0.)),
        one.mul_add(b, bb.mul_add(v, 0.)),
        one.mul_add(c, bb.mul_add(w, 0.)),
        0.,
        bb.mul_add(h, one.mul_add(black, bbias)),
        0.,
        0.,
        0.,
        1.,
        0.,
    ])
}
/// Target-observed native YCC affine matrix constructor for explicit resolved
/// inputs. The caller owns the adaptive parameter selection and fill state.
pub fn native_face_matrix(
    white: f32,
    black: f32,
    saturation: f32,
    fill: [f32; 4],
) -> Result<[f32; 20]> {
    if ![white, black].into_iter().all(|x| (0. ..=1.).contains(&x))
        || !(0. ..=2.).contains(&saturation)
        || !fill.into_iter().all(|x| (0. ..=1.).contains(&x))
        || fill[..3].iter().any(|x| *x > fill[3])
    {
        return Err(Error("invalid resolved native face inputs"));
    }
    let mut matrix = native_affine_matrix(white, black, saturation)?.map(|v| v * (1. - fill[3]));
    for i in 0..3 {
        matrix[i * 5 + 4] += fill[i];
    }
    matrix[18] += fill[3];
    Ok(matrix)
}
// Native encoded source byte operands for all qualified grayscale
// stimuli; two independent owned SwiftUI source-grid captures.
const GRAY_SOURCE_CODES: &[(f64, u8)] = &[
    (0.0, 0),
    (0.00390625, 1),
    (0.0078125, 2),
    (0.01171875, 3),
    (0.015625, 4),
    (0.03125, 8),
    (0.046875, 12),
    (0.0625, 16),
    (0.06640625, 17),
    (0.0703125, 18),
    (0.07421875, 19),
    (0.09375, 24),
    (0.1, 25),
    (0.109375, 28),
    (0.125, 32),
    (0.15625, 40),
    (0.171875, 44),
    (0.1875, 48),
    (0.19140625, 49),
    (0.1953125, 50),
    (0.19921875, 51),
    (0.2, 51),
    (0.203125, 52),
    (0.21875, 56),
    (0.234375, 60),
    (0.25, 64),
    (0.265625, 68),
    (0.28125, 72),
    (0.3, 77),
    (0.3125, 80),
    (0.31640625, 81),
    (0.3203125, 82),
    (0.32421875, 83),
    (0.34375, 88),
    (0.359375, 92),
    (0.375, 96),
    (0.4, 102),
    (0.40625, 104),
    (0.4375, 112),
    (0.46875, 120),
    (0.47265625, 121),
    (0.4765625, 122),
    (0.48046875, 123),
    (0.484375, 124),
    (0.5, 128),
    (0.515625, 131),
    (0.53125, 135),
    (0.5625, 143),
    (0.59375, 151),
    (0.6, 153),
    (0.625, 159),
    (0.640625, 163),
    (0.65625, 167),
    (0.6875, 175),
    (0.69140625, 176),
    (0.6953125, 177),
    (0.69921875, 178),
    (0.71875, 183),
    (0.734375, 187),
    (0.75, 191),
    (0.78125, 199),
    (0.8, 204),
    (0.8125, 207),
    (0.84375, 215),
    (0.859375, 219),
    (0.875, 223),
    (0.87890625, 224),
    (0.8828125, 225),
    (0.88671875, 226),
    (0.890625, 227),
    (0.9, 229),
    (0.90625, 231),
    (0.921875, 235),
    (0.9375, 239),
    (0.94140625, 240),
    (0.9453125, 241),
    (0.94921875, 242),
    (0.95, 242),
    (0.96875, 247),
    (0.97265625, 248),
    (0.9765625, 249),
    (0.98046875, 250),
    (0.984375, 251),
    (1.0, 255),
];
fn observed_gray_source_code(v: f64) -> Result<Option<u8>> {
    // Binary search is on the exact decoded values, including exact f32 transport.
    let mut lo = 0;
    let mut hi = GRAY_SOURCE_CODES.len();
    while lo < hi {
        let mid = (lo + hi) / 2;
        let (encoded, code) = GRAY_SOURCE_CODES[mid];
        let d = crate::output_color::decode_srgb(encoded)?;
        if v == d || v == f64::from(d as f32) || v.to_bits().abs_diff(d.to_bits()) <= 2 {
            return Ok(Some(code));
        }
        if v < d {
            hi = mid;
        } else {
            lo = mid + 1;
        }
    }
    Ok(None)
}

/// Native half-row binding from a resolved matrix; not the adaptive producer.
pub fn native_face_words(
    white: f32,
    black: f32,
    saturation: f32,
    fill: [f32; 4],
) -> Result<[[u16; 4]; 3]> {
    let matrix = native_face_matrix(white, black, saturation, fill)?;
    Ok(std::array::from_fn(|i| {
        std::array::from_fn(|j| {
            crate::output_color::half_bits(f64::from(matrix[i * 5 + [0, 1, 2, 4][j]]))
        })
    }))
}

/// Bounded settled 320x64 static untinted Regular capsule binding.
/// Explicit lattice brightness, not automatic native backdrop reduction.
pub fn native_regular_capsule_lattice_binding(level: u8, scheme: Scheme) -> Result<[[u16; 4]; 3]> {
    if level > 32 {
        return Err(Error("expected luminance lattice level 0..32"));
    }
    let q = f64::from(level) / 32.;
    let light = level >= if scheme == Scheme::Dark { 29 } else { 7 };
    let black = ((q - f64::from(if light { 0.2f32 } else { 0.1f32 })) as f32).clamp(0.1, 0.8);
    let white = ((q + f64::from(if light { 0.4f32 } else { 0.5f32 })) as f32)
        .clamp(0.5, if light { 0.97 } else { 0.9 });
    let alpha = if light {
        (0.75 - 0.5 * q).clamp(0.25, 0.6)
    } else {
        (0.25 + q * 5. / 14.).clamp(0.25, 0.5)
    } as f32;
    let rgb = if light { alpha } else { 0. };
    native_face_words(white, black, 1., [rgb, rgb, rgb, alpha])
}

/// Native notification quantizer: f32 multiply by 64, FRINTA, multiply by 1/64.
/// Explicit resolved unit luminance, not a source-pixel or backdrop reducer.
pub fn native_luma_notification(value: f32) -> Result<f32> {
    if !(0. ..=1.).contains(&value) {
        return Err(Error("expected resolved unit luminance"));
    }
    Ok((value * 64.).round() * (1. / 64.))
}

/// Bounded settled Regular capsule handoff from a supplied native 1/64 notification.
/// The 1/32 material mapping is independently observed, not an unrestricted producer law.
pub fn native_regular_capsule_notification_binding(
    notification: f32,
    scheme: Scheme,
) -> Result<[[u16; 4]; 3]> {
    if !(0. ..=1.).contains(&notification) || (notification * 64.).fract() != 0. {
        return Err(Error(
            "expected resolved native 1/64 luminance notification",
        ));
    }
    native_regular_capsule_lattice_binding((notification * 32.).round() as u8, scheme)
}

/// Realized capsule boundary from 25 retained controls. The caller supplies the
/// notification and realized geometry; the 32..65 point extension is bounded,
/// not a native layout snapping or backdrop reduction law.
pub fn native_regular_capsule_resolved_binding(
    size: Vec2,
    notification: f32,
    scheme: Scheme,
) -> Result<[[u16; 4]; 3]> {
    if !size.into_iter().all(|x| (32. ..=320.).contains(&x)) {
        return Err(Error("unqualified realized capsule geometry"));
    }
    let d = size[0].min(size[1]);
    if d > 65. || (d > 64. && d < 64.5) {
        return Err(Error("unqualified realized capsule boundary"));
    }
    let adaptive = native_regular_capsule_notification_binding(notification, scheme)?;
    if d <= 64. {
        return Ok(adaptive);
    }
    native_static_regular_face_binding(scheme)
}

fn native_static_regular_face_binding(scheme: Scheme) -> Result<[[u16; 4]; 3]> {
    let light = scheme == Scheme::Light;
    let a = 0.35f32;
    let rgb = if light { a } else { 0. };
    native_face_words(
        if light { 0.95 } else { 0.6 },
        if light { 0.5 } else { 0.2 },
        1.,
        [rgb, rgb, rgb, a],
    )
}

impl Glass {
    pub const REGULAR: Self = Self {
        style: Style::Regular,
        scheme: Scheme::Dark,
        rgba: [0.; 4],
        has_tint: false,
        interactive: false,
    };
    pub const CLEAR: Self = Self {
        style: Style::Clear,
        ..Self::REGULAR
    };
    pub const IDENTITY: Self = Self {
        style: Style::Identity,
        ..Self::REGULAR
    };
    pub fn tint(mut self, rgba: Color) -> Result<Self> {
        if !rgba.iter().all(|x| (0. ..=1.).contains(x)) {
            return Err(Error("invalid tint"));
        }
        self.rgba = rgba;
        self.has_tint = true;
        Ok(self)
    }
    /// Native finite value semantics: a nil tint is a no-op, not a reset.
    pub fn tint_optional(self, rgba: Option<Color>) -> Result<Self> {
        match rgba {
            Some(color) => self.tint(color),
            None => Ok(self),
        }
    }
    pub fn interactive(mut self, active: bool) -> Self {
        self.interactive = active;
        self
    }
    pub fn appearance(mut self, scheme: Scheme) -> Self {
        self.scheme = scheme;
        self
    }
    pub fn material(self, size: Vec2) -> Result<Material> {
        self.material_with_context(size, None)
    }
    pub fn material_with_context(
        self,
        size: Vec2,
        context: Option<BlurContext>,
    ) -> Result<Material> {
        if !finite(&size)
            || size.iter().any(|x| *x <= 0.)
            || !self.rgba.iter().all(|x| (0. ..=1.).contains(x))
            || (!self.has_tint && self.rgba != [0.; 4])
        {
            return Err(Error("invalid public material"));
        }
        let d = size[0].min(size[1]);
        let regular = self.style == Style::Regular;
        let radius = native_public_blur_radius(regular, size)?;
        // Finite selected offscreen Surface scale, not the initial backdrop scale.
        let word = if let Some(c) = context {
            if self.style != Style::Identity {
                native_blur_context(regular, size, c)?.2
            } else {
                observed_blur_word(radius as f32, 1., 0.25)?
            }
        } else {
            observed_blur_word(radius as f32, 1., 0.25)?
        };
        let pitch = (2f64.powf(blur_lod(word, 1.)?) / 4.).max(0.125);
        let face = match self.style {
            Style::Identity => Face::Identity,
            Style::Clear => Face::Regular {
                rows: match self.scheme {
                    Scheme::Dark => [
                        [
                            0.8994140625,
                            -0.169921875,
                            -0.0170745849609375,
                            0.09747314453125,
                        ],
                        [
                            -0.05047607421875,
                            0.7802734375,
                            -0.0171661376953125,
                            0.09747314453125,
                        ],
                        [
                            -0.050537109375,
                            -0.1697998046875,
                            0.9326171875,
                            0.09747314453125,
                        ],
                    ],
                    Scheme::Light => [
                        [
                            0.85205078125,
                            -0.1610107421875,
                            -0.01617431640625,
                            0.280029296875,
                        ],
                        [
                            -0.047821044921875,
                            0.7392578125,
                            -0.016265869140625,
                            0.280029296875,
                        ],
                        [
                            -0.047882080078125,
                            -0.160888671875,
                            0.8837890625,
                            0.280029296875,
                        ],
                    ],
                },
            },
            Style::Regular => {
                let (large, small) = match self.scheme {
                    Scheme::Dark => (
                        [
                            [
                                0.56689453125,
                                -0.279052734375,
                                -0.028106689453125,
                                0.1300048828125,
                            ],
                            [
                                -0.0828857421875,
                                0.37109375,
                                -0.028167724609375,
                                0.1300048828125,
                            ],
                            [
                                -0.08294677734375,
                                -0.27880859375,
                                0.6220703125,
                                0.1300048828125,
                            ],
                        ],
                        [
                            [
                                0.654296875,
                                -0.32177734375,
                                -0.032440185546875,
                                0.07501220703125,
                            ],
                            [
                                -0.09564208984375,
                                0.42822265625,
                                -0.032501220703125,
                                0.07501220703125,
                            ],
                            [
                                -0.095703125,
                                -0.32177734375,
                                0.71728515625,
                                0.07501220703125,
                            ],
                        ],
                    ),
                    Scheme::Light => (
                        [
                            [0.57421875, -0.255615234375, -0.0257568359375, 0.6748046875],
                            [
                                -0.07598876953125,
                                0.394287109375,
                                -0.0258331298828125,
                                0.6748046875,
                            ],
                            [
                                -0.0760498046875,
                                -0.255615234375,
                                0.6240234375,
                                0.6748046875,
                            ],
                        ],
                        [
                            [0.61767578125, -0.4453125, -0.044891357421875, 0.85009765625],
                            [-0.13232421875, 0.3046875, -0.044952392578125, 0.85009765625],
                            [-0.13232421875, -0.445068359375, 0.705078125, 0.85009765625],
                        ],
                    ),
                };
                let t = ((d - 60.) / 5.).clamp(0., 1.);
                let rows = std::array::from_fn(|i| {
                    std::array::from_fn(|j| mix(small[i][j], large[i][j], t))
                });
                Face::Regular { rows }
            }
        };
        Ok(Material {
            amount: if regular {
                (-0.8 * d).max(-60.)
            } else {
                (-d).max(-60.)
            },
            depth: if regular {
                (0.25 * d).min(20.)
            } else {
                (0.36 * d).min(20.)
            },
            face,
            kernel: Kernel::Diamond { pitch: [pitch; 2] },
            tint: self.rgba,
            film: 1.,
        })
    }
    pub fn air_background_surface(self, rect: [f64; 4], shape: PublicShape) -> Result<Surface> {
        if self.interactive || self.has_tint {
            return Err(Error("AIR background requires static untinted material"));
        }
        let mut s = self.surface(rect, shape, Interaction::default())?;
        if let Face::Regular { rows } = s.material.face {
            s.material.face = Face::AirBackground { rows };
        }
        Ok(s)
    }
    pub fn surface(
        self,
        rect: [f64; 4],
        shape: PublicShape,
        interaction: Interaction,
    ) -> Result<Surface> {
        self.surface_with_context(rect, shape, interaction, None)
    }
    /// Explicit host-resolved native half4 face rows for static untinted Regular.
    /// The caller owns selection, geometry validity and feedback timing.
    /// This does not infer native adaptation from backdrop pixels.
    pub fn surface_with_native_face_binding(
        self,
        rect: [f64; 4],
        shape: PublicShape,
        context: Option<BlurContext>,
        face_words: [[u16; 4]; 3],
        air_background: bool,
    ) -> Result<Surface> {
        if self.style != Style::Regular || self.interactive || self.has_tint {
            return Err(Error(
                "native face binding requires static untinted Regular",
            ));
        }
        let mut rows = [[0.; 4]; 3];
        for (i, row) in face_words.into_iter().enumerate() {
            for (j, word) in row.into_iter().enumerate() {
                let exponent = (word >> 10) & 31;
                let mantissa = f64::from(word & 1023);
                if exponent == 31 {
                    return Err(Error("nonfinite face coefficient"));
                }
                let magnitude = if exponent == 0 {
                    mantissa * 2f64.powi(-24)
                } else {
                    (1. + mantissa / 1024.) * 2f64.powi(i32::from(exponent) - 15)
                };
                rows[i][j] = if word & 0x8000 != 0 {
                    -magnitude
                } else {
                    magnitude
                };
            }
        }
        let mut surface =
            self.surface_with_context(rect, shape, Interaction::default(), context)?;
        surface.material.face = if air_background {
            Face::AirBackground { rows }
        } else {
            Face::Regular { rows }
        };
        Ok(surface)
    }
    pub fn surface_with_context(
        self,
        rect: [f64; 4],
        shape: PublicShape,
        interaction: Interaction,
        context: Option<BlurContext>,
    ) -> Result<Surface> {
        if !finite(&rect) || rect[2] <= 0. || rect[3] <= 0. {
            return Err(Error("invalid rect"));
        }
        let size = if shape == PublicShape::Circle {
            [rect[2].min(rect[3]); 2]
        } else {
            [rect[2], rect[3]]
        };
        let shape = shape.resolve(size)?;
        Ok(Surface {
            center: [rect[0] + rect[2] / 2., rect[1] + rect[3] / 2.],
            size,
            shape,
            material: self.material_with_context(size, context)?,
            interaction: if self.interactive {
                interaction
            } else {
                Interaction::default()
            },
        })
    }
}
impl PublicShape {
    pub fn resolve(self, size: Vec2) -> Result<Shape> {
        if !finite(&size) || size.iter().any(|x| *x <= 0.) {
            return Err(Error("invalid shape size"));
        }
        let [w, h] = size;
        let d = w.min(h);
        let r = match self {
            Self::Rectangle => return Ok(Shape::Rounded { radius: 0. }),
            Self::Capsule => return Ok(Shape::Rounded { radius: d / 2. }),
            Self::Circle => {
                if (w - h).abs() > 1e-5f64.max(d * 1e-5) {
                    return Err(Error("circle requires equal dimensions"));
                }
                return Ok(Shape::Rounded { radius: d / 2. });
            }
            Self::Rounded(r) => r,
        };
        if !finite(&r) || r.iter().any(|x| *x < 0.) {
            return Err(Error("invalid radius"));
        }
        let sums = [r[0] + r[1], r[2] + r[3], r[0] + r[3], r[1] + r[2]];
        let mut scale = 1f64;
        for (limit, sum) in [w, w, h, h].into_iter().zip(sums) {
            if sum > 0. {
                scale = scale.min(limit / sum)
            }
        }
        let r = r.map(|x| x * scale);
        if r.iter().all(|x| *x == r[0]) {
            return Ok(if r[0] == 0. {
                Shape::Rounded { radius: 0. }
            } else {
                Shape::Mode4 { radius: r[0] }
            });
        }
        Ok(Shape::Mode5 {
            radii: r.map(|x| -x.max(0.009999999776482582)),
        })
    }
}
pub fn glass_button_style(prominent: bool) -> Glass {
    let g = Glass::REGULAR.interactive(true);
    if prominent {
        g.tint([0.15, 0.4, 0.9, 0.75]).expect("constant tint")
    } else {
        g
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn public_profiles() {
        let g = Glass::CLEAR
            .surface(
                [0., 0., 120., 60.],
                PublicShape::Capsule,
                Interaction::default(),
            )
            .unwrap();
        assert_eq!(g.material.amount, -60.);
        assert_eq!(g.material.depth, 20.);
        assert_eq!(g.shape, Shape::Rounded { radius: 30. });
        let circle = Glass::REGULAR
            .surface(
                [0., 0., 120., 60.],
                PublicShape::Circle,
                Interaction::default(),
            )
            .unwrap();
        assert_eq!(circle.size, [60., 60.]);
        assert_eq!(circle.center, [60., 30.]);
        assert!(matches!(
            Glass::REGULAR.material([220., 95.]).unwrap().face,
            Face::Regular { .. }
        ));
    }
}

#[derive(Clone, Debug)]
pub struct NamedSurface {
    pub id: String,
    pub namespace: String,
    pub union: Option<String>,
    pub surface: Surface,
}
/// Continuous counterpart of QuartzCore SW SDFUnion on the retained target.
/// Native textured glass_background consumes the nonunit blended normal
/// directly; do not normalize it between pairs or at the final backdrop.
pub fn native_sdf_union_pair(a: Field, b: Field, spacing: f64) -> Result<Field> {
    if !spacing.is_finite()
        || spacing < 0.
        || !a.distance.is_finite()
        || !b.distance.is_finite()
        || !finite(&a.normal)
        || !finite(&b.normal)
    {
        return Err(Error("invalid SDF union operands"));
    }
    let k = spacing * sat(0.5 - 0.5 * (a.normal[0] * b.normal[0] + a.normal[1] * b.normal[1]));
    if k == 0. {
        return Ok(if b.distance < a.distance { b } else { a });
    }
    let h = sat(0.5 + 0.5 * (a.distance - b.distance) / k);
    if h == 0. {
        return Ok(a);
    }
    if h == 1. {
        return Ok(b);
    }
    Ok(Field {
        distance: a.distance + (b.distance - a.distance) * h - k * h * (1. - h),
        normal: [
            a.normal[0] + (b.normal[0] - a.normal[0]) * h,
            a.normal[1] + (b.normal[1] - a.normal[1]) * h,
        ],
    })
}
pub fn union_field(surfaces: &[Surface], p: Vec2, spacing: f64) -> Result<Field> {
    if surfaces.is_empty() || !spacing.is_finite() || spacing < 0. {
        return Err(Error("invalid union"));
    }
    let field = |s: &Surface| {
        s.shape
            .field([p[0] - s.center[0], p[1] - s.center[1]], s.size)
    };
    let mut a = field(&surfaces[0])?;
    for s in &surfaces[1..] {
        a = native_sdf_union_pair(a, field(s)?, spacing)?;
    }
    Ok(a)
}
pub fn sample_union(surfaces: &[Surface], scene: &Scene, p: Vec2, spacing: f64) -> Result<Color> {
    let f = union_field(surfaces, p, spacing)?;
    surfaces[0].evaluate_field(scene, p, f)
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Transition {
    Matched,
    Materialize,
    Identity,
}
pub fn transition(
    from: &NamedSurface,
    to: &NamedSurface,
    t: f64,
    kind: Transition,
) -> Result<(Surface, f64)> {
    if !(0. ..=1.).contains(&t) {
        return Err(Error("invalid transition"));
    }
    if kind == Transition::Identity {
        return Ok((if t < 1. { from.surface } else { to.surface }, 1.));
    }
    if kind == Transition::Materialize {
        return Ok((to.surface, t));
    }
    if from.id != to.id || from.namespace != to.namespace {
        return Err(Error("identity mismatch"));
    }
    let mut s = to.surface;
    s.center = std::array::from_fn(|i| mix(from.surface.center[i], to.surface.center[i], t));
    s.size = std::array::from_fn(|i| mix(from.surface.size[i], to.surface.size[i], t));
    s.shape = match (from.surface.shape, to.surface.shape) {
        (Shape::Mode4 { radius: a }, Shape::Mode4 { radius: b }) => Shape::Mode4 {
            radius: mix(a, b, t),
        },
        (Shape::Rounded { radius: a }, Shape::Rounded { radius: b }) => Shape::Rounded {
            radius: mix(a, b, t),
        },
        (Shape::Mode5 { radii: a }, Shape::Mode5 { radii: b }) => Shape::Mode5 {
            radii: std::array::from_fn(|i| mix(a[i], b[i], t)),
        },
        _ => return Err(Error("mixed shape transition requires host path morph")),
    };
    Ok((s, 1.))
}
pub fn interaction_step(
    value: f64,
    velocity: f64,
    target: f64,
    dt: f64,
    rate: f64,
) -> Result<Vec2> {
    if !finite(&[value, velocity, target, dt, rate]) || rate <= 0. {
        return Err(Error("invalid spring"));
    }
    let dt = dt.clamp(0., 0.05);
    let offset = value - target;
    let j = velocity + rate * offset;
    let decay = (-rate * dt).exp();
    Ok([
        target + (offset + j * dt) * decay,
        (velocity - rate * j * dt) * decay,
    ])
}
#[cfg(test)]
mod public_semantics {
    use super::*;
    #[test]
    fn continuous_union() {
        let a = Glass::CLEAR
            .surface(
                [0., 0., 30., 30.],
                PublicShape::Capsule,
                Interaction::default(),
            )
            .unwrap();
        let b = Glass::CLEAR
            .surface(
                [35., 0., 30., 30.],
                PublicShape::Capsule,
                Interaction::default(),
            )
            .unwrap();
        assert!(union_field(&[a, b], [15., 15.], 10.).unwrap().distance < 0.);
        assert!(union_field(&[a, b], [90., 90.], 10.).unwrap().distance > 0.);
    }
}

/// Immutable high-level descriptor. Transitions recompute the material at each
/// logical size, rather than interpolating already-resolved optical constants.
#[derive(Clone, Copy, Debug, PartialEq)]
struct InactiveInteriorBinding {
    source: [u8; 3],
    rgb: [f64; 3],
    shape: PublicShape,
    size: [f64; 2],
    glass: Glass,
}
#[derive(Clone, Debug)]
pub struct Effect {
    id: String,
    namespace: String,
    union: Option<String>,
    union_namespace: Option<String>,
    rect: [f64; 4],
    glass: Glass,
    shape: PublicShape,
    path: Option<std::sync::Arc<crate::vector::Path>>,
    context: Option<BlurContext>,
    resolved_blur: Option<ResolvedBlurContext>,
    air_background: bool,
    native_face_binding: Option<[[u16; 4]; 3]>,
    native_uniform_srgb: Option<[u8; 3]>,
    window_active: Option<bool>,
    inactive_interior: Option<InactiveInteriorBinding>,
}
impl Effect {
    pub fn new(
        id: impl Into<String>,
        rect: [f64; 4],
        glass: Glass,
        shape: PublicShape,
    ) -> Result<Self> {
        let effect = Self {
            id: id.into(),
            namespace: "default".into(),
            union: None,
            union_namespace: None,
            rect,
            glass,
            shape,
            path: None,
            context: None,
            resolved_blur: None,
            air_background: false,
            native_face_binding: None,
            native_uniform_srgb: None,
            window_active: None,
            inactive_interior: None,
        };
        if effect.id.is_empty() {
            return Err(Error("empty identity"));
        }
        effect.resolve(Interaction::default())?;
        Ok(effect)
    }
    /// Explicit counterpart to the public SwiftUI default shape on the measured domain.
    pub fn default_shape(id: impl Into<String>, rect: [f64; 4], glass: Glass) -> Result<Self> {
        Self::new(id, rect, glass, PublicShape::Capsule)
    }
    pub fn with_identity(
        mut self,
        id: impl Into<String>,
        namespace: impl Into<String>,
    ) -> Result<Self> {
        self.id = id.into();
        self.namespace = namespace.into();
        if self.id.is_empty() || self.namespace.is_empty() {
            return Err(Error("empty identity"));
        }
        Ok(self)
    }
    pub fn without_identity(mut self) -> Self {
        self.id.clear();
        self
    }
    pub fn anonymous(rect: [f64; 4], glass: Glass, shape: PublicShape) -> Result<Self> {
        Ok(Self::new("anonymous", rect, glass, shape)?.without_identity())
    }
    pub fn with_vector(mut self, path: crate::vector::Path) -> Result<Self> {
        self.inactive_interior = None;
        self.shape = PublicShape::Rectangle;
        self.path = Some(std::sync::Arc::new(path));
        self.resolve(Interaction::default())?;
        Ok(self)
    }
    pub fn with_union_namespace(
        mut self,
        union: Option<String>,
        namespace: impl Into<String>,
    ) -> Result<Self> {
        let ns = namespace.into();
        if ns.is_empty() {
            return Err(Error("empty namespace"));
        }
        self.union_namespace = Some(ns);
        self.with_union(union)
    }
    pub fn with_union(mut self, union: Option<String>) -> Result<Self> {
        if union.as_ref().is_some_and(|s| s.is_empty()) {
            return Err(Error("empty union"));
        }
        self.inactive_interior = None;
        self.union = union;
        Ok(self)
    }
    pub fn with_context(mut self, context: BlurContext) -> Result<Self> {
        self.inactive_interior = None;
        self.context = Some(context);
        self.resolved_blur = None;
        self.resolve(Interaction::default())?;
        Ok(self)
    }
    /// Use actual read-back affine and selected native mip branch.
    pub fn with_resolved_blur(mut self, context: ResolvedBlurContext) -> Result<Self> {
        native_resolved_blur(0., context)?;
        self.context = None;
        self.inactive_interior = None;
        self.resolved_blur = Some(context);
        self.resolve(Interaction::default())?;
        Ok(self)
    }
    /// Host-confirmed window activity. No private window-state inference.
    /// Clear the derived binding when the host changes this descriptor.
    pub fn with_window_activity(mut self, active: Option<bool>) -> Result<Self> {
        self.window_active = active;
        self.inactive_interior = None;
        self.resolve(Interaction::default())?;
        Ok(self)
    }
    pub fn with_air_background(mut self, enabled: bool) -> Result<Self> {
        self.inactive_interior = None;
        self.air_background = enabled;
        self.resolve(Interaction::default())?;
        Ok(self)
    }
    /// Host-resolved native half rows. Selection and timing are not inferred.
    pub fn with_native_face_binding(mut self, words: Option<[[u16; 4]; 3]>) -> Result<Self> {
        self.inactive_interior = None;
        self.native_face_binding = words;
        self.resolve(Interaction::default())?;
        Ok(self)
    }
    /// Direct strongest bounded material profile with no authored rim.
    /// Refresh the resolved notification after geometry or backdrop state changes.
    pub fn with_resolved_native_luma(self, notification: f32) -> Result<Self> {
        if self.shape != PublicShape::Capsule
            || self.path.is_some()
            || self.glass.style != Style::Regular
            || self.glass.interactive
            || self.glass.has_tint
        {
            return Err(Error("static untinted Regular capsule required"));
        }
        let words = native_regular_capsule_resolved_binding(
            [self.rect[2], self.rect[3]],
            notification,
            self.glass.scheme,
        )?;
        self.with_native_face_binding(Some(words))?
            .with_air_background(true)
    }
    /// Explicit resolved opaque uniform native BGRA8 sRGB source operands.
    /// Source validation occurs when the effect is evaluated against a Scene.
    pub fn with_native_uniform_srgb(mut self, codes: [u8; 3]) -> Result<Self> {
        if !self.air_background
            || self.glass.style == Style::Identity
            || self.glass.interactive
            || self.glass.has_tint
        {
            return Err(Error(
                "resolved native sRGB source requires static AIR background",
            ));
        }
        self.inactive_interior = None;
        self.native_uniform_srgb = Some(codes);
        self.resolve(Interaction::default())?;
        Ok(self)
    }
    pub fn native_face_binding(&self) -> Option<[[u16; 4]; 3]> {
        self.native_face_binding
    }
    pub fn rect(&self) -> [f64; 4] {
        self.rect
    }
    pub fn id(&self) -> &str {
        &self.id
    }
    pub fn resolve(&self, interaction: Interaction) -> Result<Surface> {
        let transparent = self.native_uniform_srgb.is_some() && self.observed_transparent_tint();
        let optical_glass = if transparent {
            Glass {
                has_tint: false,
                rgba: [0.; 4],
                ..self.glass
            }
        } else {
            self.glass
        };
        let mut s = if let Some(words) = self.native_face_binding {
            optical_glass.surface_with_native_face_binding(
                self.rect,
                self.shape,
                self.context,
                words,
                self.air_background,
            )?
        } else {
            optical_glass.surface_with_context(self.rect, self.shape, interaction, self.context)?
        };
        if let Some(c) = self.resolved_blur {
            if self.glass.style != Style::Identity {
                let radius = native_public_blur_radius(self.glass.style == Style::Regular, s.size)?;
                let word = native_resolved_blur(radius, c)?.blur_word;
                let pitch = (2f64.powf(blur_lod(word, 1.)?) / 4.).max(0.125);
                s.material.kernel = Kernel::Diamond { pitch: [pitch; 2] };
            }
        }
        if self.air_background {
            if self.glass.interactive || (self.glass.has_tint && !transparent) {
                return Err(Error("AIR background requires static untinted material"));
            }
            if let Face::Regular { rows } = s.material.face {
                s.material.face = Face::AirBackground { rows }
            }
        }
        if let Some(codes) = self.native_uniform_srgb {
            if let Face::AirBackground { rows } = s.material.face {
                let c = codes.map(|v| f64::from(v) / 255.);
                let mut render_rows = [[0.; 4]; 3];
                for i in 0..3 {
                    let half = |v: f64| {
                        if !v.is_finite() {
                            return v;
                        }
                        let bits = crate::output_color::half_bits(v);
                        let sign = if bits & 0x8000 != 0 { -1. } else { 1. };
                        let e = (bits >> 10) & 31;
                        let m = bits & 1023;
                        if e == 31 {
                            sign * f64::INFINITY
                        } else if e == 0 {
                            sign * f64::from(m) * 2f64.powi(-24)
                        } else {
                            sign * f64::from(1024 + m) * 2f64.powi(i32::from(e) - 25)
                        }
                    };
                    let hc = c.map(half);
                    let mut a = 0.;
                    for j in 0..3 {
                        a = half(a + rows[i][j] * hc[j]);
                    }
                    a = half(a + rows[i][3]);
                    if !a.is_finite() {
                        a = rows[i][0] * c[0] + rows[i][1] * c[1] + rows[i][2] * c[2] + rows[i][3];
                    }
                    let encoded = a.clamp(0., 1.);
                    render_rows[i][3] = crate::output_color::decode_srgb(encoded)?;
                }
                s.material.face = Face::AirBackground { rows: render_rows };
            } else {
                return Err(Error("resolved native sRGB source requires AIR background"));
            }
        }
        if let Some(b) = self.inactive_interior.filter(|b| {
            self.window_active == Some(false)
                && b.shape == self.shape
                && b.size == self.rect[2..]
                && b.glass == self.glass
                && self.path.is_none()
                && self.context.is_none()
                && self.resolved_blur.is_none()
                && !self.air_background
                && self.native_face_binding.is_none()
                && self.union.is_none()
        }) {
            let rgb = b.rgb;
            let radius = match self.shape {
                PublicShape::Capsule | PublicShape::Circle => s.size[0].min(s.size[1]) / 2.,
                PublicShape::Rectangle => 0.,
                PublicShape::Rounded(r) => r[0],
            };
            if let Face::Regular { rows } = s.material.face {
                s.material.face = Face::InactiveInterior { rows, rgb, radius };
            } else {
                return Err(Error("invalid inactive interior face"));
            }
        }
        Ok(s)
    }
    /// Derive the observed inactive mounted capsule foreground from this public
    /// descriptor, without requiring the host to supply a separate tint matrix.
    /// The host must establish inactivity and provide actual sample/coverage.
    pub fn inactive_window_foreground(&self) -> Result<crate::window_appearance::WindowForeground> {
        if self.glass.interactive
            || self.shape != PublicShape::Capsule
            || self.rect[2..] != [128., 84.]
            || self.path.is_some()
            || self.context.is_some()
            || self.resolved_blur.is_some()
            || self.union.is_some()
        {
            return Err(Error("unqualified inactive foreground descriptor"));
        }
        self.glass.material([128., 84.])?;
        crate::window_appearance::window_glass_foreground(
            self.glass.style,
            self.glass.scheme,
            false,
            self.glass.has_tint.then_some(self.glass.rgba[3]),
            None,
        )
    }
    // Exact offscreen zero-alpha optical identity; the descriptor is retained.
    fn observed_transparent_tint(&self) -> bool {
        self.glass.has_tint
            && self.glass.rgba.iter().all(|v| (0. ..=1.).contains(v))
            && self.glass.rgba[3] == 0.
            && !self.glass.interactive
            && self.shape == PublicShape::Capsule
            && self.rect[2..] == [128., 84.]
            && self.path.is_none()
            && self.context.is_none()
            && self.resolved_blur.is_none()
            && self.union.is_none()
    }
    // Exact realized static Regular controls, not an inferred size threshold.
    fn observed_static_regular_geometry(&self) -> bool {
        let [_, _, w, h] = self.rect;
        match self.shape {
            PublicShape::Capsule => {
                [
                    (128., 84.),
                    (128., 128.),
                    (180., 80.),
                    (240., 120.),
                    (80., 180.),
                ]
                .contains(&(w, h))
                    || [220., 320.].contains(&w) && h == 95.
            }
            PublicShape::Circle => w == h && [80., 96.].contains(&w),
            PublicShape::Rectangle => [(120., 96.), (180., 80.)].contains(&(w, h)),
            PublicShape::Rounded(r) => {
                [(240., 96.), (180., 80.)].contains(&(w, h)) && r == [12.; 4]
            }
        }
    }
    /// Bind the measured settled native grayscale lattice only on the exact
    /// observed source/geometry domain; no arbitrary source reduction.
    pub fn resolve_scene_material(&self, scene: &Scene) -> Result<Option<Self>> {
        if self.window_active == Some(false)
            && self.glass.has_tint
            && self.glass.rgba[3] > 0.
            && !self.glass.interactive
            && !self.air_background
            && self.native_face_binding.is_none()
            && self.path.is_none()
            && self.context.is_none()
            && self.resolved_blur.is_none()
            && self.union.is_none()
        {
            let size = [self.rect[2], self.rect[3]];
            if crate::native_tint::inactive_uniform_tint_geometry(
                self.glass.style,
                self.shape,
                size,
            ) {
                if let Some(rgb) = scene.uniform_rgb() {
                    let mut codes = [0; 3];
                    let mut exact = true;
                    for i in 0..3 {
                        codes[i] = (255. * crate::output_color::encode_srgb(rgb[i])?).round() as u8;
                        let d = crate::output_color::decode_srgb(f64::from(codes[i]) / 255.)?;
                        exact &= rgb[i] == d
                            || rgb[i] == f64::from(d as f32)
                            || rgb[i].to_bits().abs_diff(d.to_bits()) <= 2;
                    }
                    if exact {
                        let color = crate::backdrop_feedback::ResolvedMaterialHDRColor {
                            linear_rgba: self.glass.rgba.map(|x| x as f32),
                            headroom: None,
                        };
                        let result = crate::native_tint::inactive_uniform_tint_bytes(
                            self.glass.style,
                            self.glass.scheme,
                            false,
                            self.shape,
                            size,
                            Some(color),
                            [codes[0], codes[1], codes[2], 255],
                        )?;
                        let mut rgb = [0.; 3];
                        for i in 0..3 {
                            rgb[i] = crate::output_color::decode_srgb(f64::from(result[i]) / 255.)?;
                        }
                        let mut resolved = self.clone();
                        resolved.inactive_interior = Some(InactiveInteriorBinding {
                            source: codes,
                            rgb,
                            shape: self.shape,
                            size,
                            glass: self.glass,
                        });
                        return Ok(Some(resolved));
                    }
                }
            }
        }
        // A resolved descriptor must not retain a stale source-specific binding.
        if self.inactive_interior.is_some() {
            let mut cleared = self.clone();
            cleared.inactive_interior = None;
            return Ok(Some(cleared));
        }
        if let Some(codes) = self.native_uniform_srgb {
            let rgb = scene
                .uniform_rgb()
                .ok_or(Error("resolved native uniform source does not match scene"))?;
            for i in 0..3 {
                if (255. * crate::output_color::encode_srgb(rgb[i])? - f64::from(codes[i])).abs()
                    > 0.50001
                {
                    return Err(Error("resolved native uniform source does not match scene"));
                }
            }
            return Ok(None);
        }
        if self.native_face_binding.is_some()
            || self.air_background
            || self.glass.style == Style::Identity
            || (self.glass.has_tint && !self.observed_transparent_tint())
            || self.glass.interactive
            || (self.glass.style == Style::Regular
                && self.shape != PublicShape::Capsule
                && !self.observed_static_regular_geometry())
            || self.path.is_some()
            || self.context.is_some()
            || self.resolved_blur.is_some()
            || self.union.is_some()
        {
            return Ok(None);
        }
        let static_regular =
            self.glass.style == Style::Regular && self.observed_static_regular_geometry();
        if self.glass.style == Style::Clear || static_regular {
            let [_, _, w, h] = self.rect;
            let observed = static_regular
                || match self.shape {
                    PublicShape::Capsule => {
                        w == 220. && [32., 64., 95., 128.].contains(&h)
                            || (w, h) == (48., 20.)
                            || (w, h) == (80., 48.)
                            || (w, h) == (32., 32.)
                            || [
                                (49., 20.),
                                (320., 64.),
                                (320., 95.),
                                (64., 64.),
                                (160., 48.),
                                (48., 160.),
                                (240., 48.),
                                (24., 24.),
                                (100., 36.),
                                (180., 60.),
                                (300., 80.),
                                (128., 84.),
                            ]
                            .contains(&(w, h))
                    }
                    PublicShape::Rectangle => {
                        [(120., 64.), (64., 32.), (180., 60.)].contains(&(w, h))
                    }
                    PublicShape::Circle => w == h && [48., 64., 80.].contains(&w),
                    PublicShape::Rounded(r) => {
                        [(120., 64.), (240., 48.), (64., 32.), (180., 60.)].contains(&(w, h))
                            && r == [12.; 4]
                    }
                };
            if !observed {
                return Ok(None);
            }
            if let Some(rgb) = scene.uniform_rgb() {
                let matches = |v: f64, d: f64| {
                    v == d || v == f64::from(d as f32) || v.to_bits().abs_diff(d.to_bits()) <= 2
                };
                let mut codes = [0; 3];
                let mut exact = true;
                for i in 0..3 {
                    codes[i] = (255. * crate::output_color::encode_srgb(rgb[i])?).round() as u8;
                    exact &= matches(
                        rgb[i],
                        crate::output_color::decode_srgb(f64::from(codes[i]) / 255.)?,
                    );
                }
                if !exact && self.observed_transparent_tint() {
                    return Ok(None);
                }
                if !exact {
                    if let Some(v) = scene.uniform_gray() {
                        if let Some(code) = observed_gray_source_code(v)? {
                            codes = [code; 3];
                            exact = true;
                        }
                    }
                }
                if !exact {
                    // Prior independently observed colored-source operands.
                    const COLORS: [[f64; 3]; 2] = [[0.25, 0.5, 0.75], [0.75, 0.25, 0.5]];
                    for encoded in COLORS {
                        let mut matched = true;
                        for i in 0..3 {
                            matched &=
                                matches(rgb[i], crate::output_color::decode_srgb(encoded[i])?);
                        }
                        if matched {
                            codes = encoded.map(|v| (v * 255.).round() as u8);
                            exact = true;
                            break;
                        }
                    }
                }
                if exact {
                    if self.observed_transparent_tint() {
                        // Atomic internal selection: explicit unresolved bindings still
                        // reject tinted materials. Do not erase public tint identity.
                        let mut effect = self.clone();
                        effect.air_background = true;
                        effect.native_uniform_srgb = Some(codes);
                        if static_regular {
                            effect.native_face_binding =
                                Some(native_static_regular_face_binding(self.glass.scheme)?);
                        }
                        effect.resolve(Interaction::default())?;
                        return Ok(Some(effect));
                    }
                    let effect = self.clone().with_air_background(true)?;
                    let effect = if static_regular {
                        effect.with_native_face_binding(Some(
                            native_static_regular_face_binding(self.glass.scheme)?,
                        ))?
                    } else {
                        effect
                    };
                    return Ok(Some(effect.with_native_uniform_srgb(codes)?));
                }
            }
            return Ok(None);
        }
        let Some(v) = scene.uniform_gray() else {
            // Fresh-process settled color controls, both appearance schemes.
            // Only the exact observed uniform source and realized geometry.
            let [_, _, w, h] = self.rect;
            if w != 320. || h != 64. {
                return Ok(None);
            }
            let Some(rgb) = scene.uniform_rgb() else {
                return Ok(None);
            };
            const COLORS: [([f64; 3], u8); 8] = [
                ([1., 0., 0.], 11),
                ([0., 1., 0.], 27),
                ([0., 0., 1.], 2),
                ([1., 1., 0.], 31),
                ([0., 1., 1.], 28),
                ([1., 0., 1.], 13),
                ([0.25, 0.5, 0.75], 15),
                ([0.75, 0.25, 0.5], 13),
            ];
            for (encoded, level) in COLORS {
                let mut matched = true;
                for i in 0..3 {
                    let d = crate::output_color::decode_srgb(encoded[i])?;
                    let v = rgb[i];
                    matched &= v == d
                        || v == f64::from(d as f32)
                        || v.to_bits().abs_diff(d.to_bits()) <= 2;
                }
                if matched {
                    return Ok(Some(
                        self.clone()
                            .with_resolved_native_luma(f32::from(level) / 32.)?
                            .with_native_uniform_srgb(encoded.map(|v| (v * 255.).round() as u8))?,
                    ));
                }
            }
            return Ok(None);
        };
        let k = (32. * crate::output_color::encode_srgb(v)?).round() as u8;
        let d = crate::output_color::decode_srgb(f64::from(k) / 32.)?;
        // Allow two f64 ulps for cross-platform libm evaluation of the same
        // sRGB decode, or the exact f32 representation.
        let matches = |decoded: f64| {
            v == decoded
                || v == f64::from(decoded as f32)
                || v.to_bits().abs_diff(decoded.to_bits()) <= 2
        };
        let [_, _, w, h] = self.rect;
        let light = self.glass.scheme == Scheme::Light;
        // Finite native observations of source-state selection, not an optical
        // field table or an inferred brightness quantizer for arbitrary sources.
        const LIGHT: &[(f64, u8)] = &[
            (0.00390625, 0),
            (0.0078125, 1),
            (0.01171875, 1),
            (0.015625, 1),
            (0.046875, 2),
            (0.06640625, 2),
            (0.0703125, 3),
            (0.07421875, 3),
            (0.1, 3),
            (0.109375, 4),
            (0.171875, 6),
            (0.19140625, 6),
            (0.1953125, 7),
            (0.19921875, 7),
            (0.2, 7),
            (0.203125, 7),
            (0.234375, 8),
            (0.265625, 9),
            (0.3, 10),
            (0.31640625, 10),
            (0.3203125, 10),
            (0.32421875, 11),
            (0.359375, 12),
            (0.4, 13),
            (0.47265625, 15),
            (0.4765625, 16),
            (0.48046875, 16),
            (0.484375, 16),
            (0.515625, 17),
            (0.6, 19),
            (0.640625, 21),
            (0.69140625, 22),
            (0.6953125, 23),
            (0.69921875, 23),
            (0.734375, 24),
            (0.8, 26),
            (0.859375, 28),
            (0.87890625, 28),
            (0.8828125, 28),
            (0.88671875, 29),
            (0.890625, 29),
            (0.9, 29),
            (0.921875, 30),
            (0.94140625, 30),
            (0.9453125, 31),
            (0.94921875, 31),
            (0.95, 31),
            (0.97265625, 31),
            (0.9765625, 32),
            (0.98046875, 32),
            (0.984375, 32),
        ];
        const DARK: &[(f64, u8)] = &[
            (0.015625, 1),
            (0.046875, 2),
            (0.1, 3),
            (0.109375, 4),
            (0.171875, 6),
            (0.2, 7),
            (0.203125, 7),
            (0.234375, 8),
            (0.265625, 9),
            (0.3, 10),
            (0.359375, 12),
            (0.4, 13),
            (0.484375, 16),
            (0.515625, 17),
            (0.6, 19),
            (0.640625, 21),
            (0.734375, 24),
            (0.8, 26),
            (0.859375, 28),
            (0.890625, 29),
            (0.9, 29),
            (0.90625, 29),
            (0.921875, 30),
            (0.95, 31),
            (0.984375, 32),
        ];
        let k = if matches(d) {
            k
        } else if w == 320. && h == 64. {
            let rows = if light { LIGHT } else { DARK };
            let mut lo = 0;
            let mut hi = rows.len();
            let mut selected = None;
            while lo < hi {
                let mid = (lo + hi) / 2;
                let (encoded, level) = rows[mid];
                let decoded = crate::output_color::decode_srgb(encoded)?;
                if matches(decoded) {
                    selected = Some(level);
                    break;
                }
                if v < decoded {
                    hi = mid;
                } else {
                    lo = mid + 1;
                }
            }
            let Some(level) = selected else {
                return Ok(None);
            };
            level
        } else {
            return Ok(None);
        };
        let observed = w == 320. && h == 64.
            || k == (if light { 12 } else { 20 })
                && (w == 128. && (h == 64. || h == 32. && light)
                    || w == 32. && h == 128.
                    || w == 320. && (h == 64.5 || light && (h == 63.5 || h == 65.))
                    || h == 320. && (w == 64. || w == 64.5 || w == 65. && light)
                    || w == h && (w == 48. || w == 64. && light));
        if !observed {
            return Ok(None);
        }
        let mut resolved = self.clone().with_resolved_native_luma(f32::from(k) / 32.)?;
        if let Some(code) = observed_gray_source_code(v)? {
            resolved = resolved.with_native_uniform_srgb([code; 3])?;
        }
        Ok(Some(resolved))
    }
    fn resolve_for_scene(&self, scene: &Scene, interaction: Interaction) -> Result<Surface> {
        if let Some(e) = self.resolve_scene_material(scene)? {
            e.resolve(interaction)
        } else {
            self.resolve(interaction)
        }
    }
    pub fn sample(&self, scene: &Scene, p: Vec2, interaction: Interaction) -> Result<Color> {
        let s = self.resolve_for_scene(scene, interaction)?;
        if matches!(s.material.face, Face::Identity) {
            return Ok([0.; 4]);
        }
        if let Some(path) = &self.path {
            path.sample(&s, scene, p)
        } else {
            s.evaluate(scene, p)
        }
    }
    pub fn render(
        &self,
        scene: &Scene,
        viewport: &Viewport,
        interaction: Interaction,
    ) -> Result<Vec<Color>> {
        let s = self.resolve_for_scene(scene, interaction)?;
        if let Some(path) = &self.path {
            path.render(&s, scene, viewport)
        } else {
            viewport.render(&s, scene)
        }
    }
    /// Render the bounded, resolved inactive AppKit analytic background
    /// directly from this descriptor and the actual supplied mip source.
    /// Tint/feedback and all portable ordinary Scene paths are unchanged.
    pub fn render_native_analytic(
        &self,
        source: &crate::air_optics::MipSource,
        viewport: &Viewport,
        source_rect: [f64; 4],
        mapping: crate::native_filter::CapturedSdfMapping,
        context: crate::native_filter::AppKitBindingContextV2,
    ) -> Result<Vec<Color>> {
        if !source.is_native_bgra8()
            || self.window_active != Some(false)
            || self.glass.interactive
            || self.glass.has_tint
            || self.path.is_some()
            || self.union.is_some()
            || self.context.is_some()
            || self.resolved_blur.is_some()
            || self.native_face_binding.is_some()
        {
            return Err(Error(
                "native analytic capture requires settled untinted inactive surface",
            ));
        }
        let radius = match self.shape {
            PublicShape::Rectangle => 0.,
            PublicShape::Rounded(r) if r.iter().all(|v| *v == r[0]) => r[0],
            _ => return Err(Error("unsupported resolved AppKit analytic geometry")),
        };
        if context.corner_radius != radius {
            return Err(Error("resolved analytic radius does not match surface"));
        }
        let dims = source.dimensions();
        let dimensions = [
            u32::try_from(dims[0]).map_err(|_| Error("capture width overflow"))?,
            u32::try_from(dims[1]).map_err(|_| Error("capture height overflow"))?,
        ];
        crate::native_filter::resolve_appkit_binding_v2(
            self.glass.style,
            self.glass.scheme,
            self.rect,
            dimensions,
            context,
        )?
        .render_captured_sdf(self, source, viewport, source_rect, mapping)
    }
    /// Explicit no-bleed AIR frame counterpart to WebGPU renderAirFrame.
    /// Uniforms, capture rectangle and shadow offset are host-resolved.
    /// Binary coverage at final logical subsamples is portable quadrature,
    /// not native raster derivatives. Output is already premultiplied.
    pub fn render_air_frame(
        &self,
        source: &crate::air_optics::MipSource,
        uniforms: &crate::air_optics::Uniforms,
        viewport: &Viewport,
        source_rect: [f64; 4],
        shadow_offset: Vec2,
    ) -> Result<Vec<Color>> {
        self.render_air_background_frame(
            source,
            uniforms,
            viewport,
            source_rect,
            shadow_offset,
            None,
        )
    }
    /// Continuous explicit background AIR frame with optional recovered edge bleed.
    pub fn render_air_background_frame(
        &self,
        source: &crate::air_optics::MipSource,
        uniforms: &crate::air_optics::Uniforms,
        viewport: &Viewport,
        source_rect: [f64; 4],
        shadow_offset: Vec2,
        bleed: Option<&crate::air_optics::Bleed>,
    ) -> Result<Vec<Color>> {
        render_air_union_frame(
            std::slice::from_ref(self),
            0.,
            source,
            uniforms,
            viewport,
            source_rect,
            shadow_offset,
            bleed,
        )
    }
    /// Ordered owned native finite spatial path. Unlike the default
    /// continuous renderer, this requires the explicit qualified straight
    /// SDF mapping, original source generation and raw optical bindings.
    pub fn render_air_finite_spatial_frame(
        &self,
        sources: &[&[u16]],
        stages: &[crate::compositor::FiniteSpatialStage],
        viewport: &Viewport,
        source_rect: [f64; 4],
        initial: &[u16],
    ) -> Result<Vec<Color>> {
        if self.glass.style == Style::Identity
            || self.glass.interactive
            || self.path.is_some()
            || self.union.is_some()
        {
            return Err(Error("invalid finite spatial frame surface"));
        }
        let surface = self.resolve(Interaction::default())?;
        let extent = Scene::new(
            1,
            1,
            vec![[0.; 4]],
            [source_rect[0], source_rect[1]],
            [source_rect[2], source_rect[3]],
        )?;
        viewport.validate_precision(&surface, &extent)?;
        crate::compositor::render_finite_spatial_frame(
            sources,
            stages,
            viewport,
            source_rect,
            initial,
        )
    }
    fn compatible(&self, other: &Self) -> bool {
        self.glass == other.glass
            && self.context == other.context
            && self.resolved_blur == other.resolved_blur
            && self.air_background == other.air_background
            && self.native_face_binding == other.native_face_binding
            && self.native_uniform_srgb == other.native_uniform_srgb
            && self.window_active == other.window_active
            && self.inactive_interior == other.inactive_interior
    }
}
fn normalized_radii(r: [f64; 4], w: f64, h: f64) -> [f64; 4] {
    let sums = [r[0] + r[1], r[2] + r[3], r[0] + r[3], r[1] + r[2]];
    let mut scale = 1f64;
    for (limit, sum) in [w, w, h, h].into_iter().zip(sums) {
        if sum > 0. {
            scale = scale.min(limit / sum)
        }
    }
    r.map(|x| x * scale)
}
/// Authored host transition, not a recovered native animation law.
/// Native measured materialization, evaluated at host-resolved progress.
#[derive(Clone, Debug)]
pub struct MaterializationPose {
    pub effect: Effect,
    pub opacity: f64,
    pub scalars: ContainerFilterScalars,
    pub blur_opacities: [f64; 5],
    pub outer_opacity: f64,
    pub outer_start: f64,
    pub outer_end: f64,
    pub bleed_start: f64,
    pub holding_white: f64,
    pub content_blur_radius: f64,
    pub foreground: [f64; 5],
}
pub fn native_materialization_pose(e: &Effect, p: f64) -> Result<MaterializationPose> {
    native_materialization_phases(e, p, p)
}
/// Independent geometry and optical phases observed on a repeated insertion.
pub fn native_materialization_phases(
    e: &Effect,
    p: f64,
    geometry: f64,
) -> Result<MaterializationPose> {
    if !(0. ..=1.).contains(&p)
        || !(0. ..=1.).contains(&geometry)
        || !native_container_eligible(e)
        || e.glass.style == Style::Identity
        || e.glass.has_tint
        || e.glass.interactive
        || !matches!(e.shape, PublicShape::Rounded(_))
    {
        return Err(Error("unqualified materialization geometry"));
    }
    let mut effect = e.clone();
    let [x, y, w, h] = e.rect;
    let dx = (1. - geometry) * (0.1 * w).min(8.);
    let dy = (1. - geometry) * (0.1 * h).min(8.);
    effect.rect = [x - dx, y - dy, w + 2. * dx, h + 2. * dy];
    if geometry < 1. {
        if let PublicShape::Rounded(r) = e.shape {
            effect.shape = PublicShape::Rounded(normalized_radii(r, w, h));
        }
    }
    let d = effect.rect[2].min(effect.rect[3]);
    let mut q = native_container_filter_scalars(e.glass.style, e.glass.scheme, d, d)?;
    q.blur_radius *= p;
    q.inner_amount *= p;
    q.inner_height *= p;
    q.outer_amount *= p;
    q.outer_height *= p;
    q.bleed_amount *= p;
    q.bleed_height *= p;
    q.bleed_blur_radius *= p;
    q.bleed_opacity *= p;
    q.shadow_amount *= p;
    q.shadow_height *= p;
    q.shadow_radius *= p;
    q.shadow_blur_radius *= p;
    q.shadow_opacity *= p;
    q.shadow_vibrancy_contribution *= p;
    q.sdr_shadow_opacity *= p;
    q.blur_distance0 *= p;
    q.blur_distance4 *= p;
    let b = p * (0.2 + 0.3 * p);
    Ok(MaterializationPose {
        effect,
        opacity: p,
        scalars: q,
        blur_opacities: [p, b, b, 2. * b, 2. * b],
        outer_opacity: if e.glass.style == Style::Regular {
            0.3 * p
        } else {
            0.
        },
        outer_start: -p,
        outer_end: -0.5 * p,
        bleed_start: p,
        holding_white: 1. - 0.03 * p,
        content_blur_radius: 10. * (1. - geometry),
        foreground: [
            -5. * (1. - p),
            std::f64::consts::FRAC_PI_2 * (1. - p),
            16. * (1. - p),
            -3.3 * (1. - p),
            1. - p,
        ],
    })
}
pub fn transition_presence(
    e: &Effect,
    t: f64,
    kind: Transition,
    appearing: bool,
) -> Result<(Effect, f64)> {
    if !(0. ..=1.).contains(&t) {
        return Err(Error("invalid transition"));
    }
    let p = if appearing { t } else { 1. - t };
    if kind == Transition::Identity {
        return Ok((
            e.clone(),
            if t == 0. {
                if appearing {
                    0.
                } else {
                    1.
                }
            } else if appearing {
                1.
            } else {
                0.
            },
        ));
    }
    if native_container_eligible(e)
        && matches!(e.shape, PublicShape::Rounded(_))
        && e.glass.style != Style::Identity
        && !e.glass.has_tint
        && !e.glass.interactive
    {
        let q = native_materialization_pose(e, p)?;
        return Ok((q.effect, q.opacity));
    }
    Ok((e.clone(), p))
}
pub fn transition_effect(
    from: &Effect,
    to: &Effect,
    t: f64,
    kind: Transition,
) -> Result<(Effect, f64)> {
    if !(0. ..=1.).contains(&t) {
        return Err(Error("invalid transition"));
    }
    if kind == Transition::Identity {
        return Ok((if t == 0. { from.clone() } else { to.clone() }, 1.));
    }
    if kind == Transition::Materialize {
        if native_container_eligible(to)
            && matches!(to.shape, PublicShape::Rounded(_))
            && to.glass.style != Style::Identity
            && !to.glass.has_tint
            && !to.glass.interactive
        {
            let p = native_materialization_pose(to, t)?;
            return Ok((p.effect, p.opacity));
        }
        return Ok((to.clone(), t));
    }
    if from.id.is_empty() || from.id != to.id || from.namespace != to.namespace {
        return Err(Error("identity mismatch"));
    }
    if t == 0. {
        return Ok((from.clone(), 1.));
    }
    if t == 1. {
        return Ok((to.clone(), 1.));
    }
    if !from.compatible(to) || from.union != to.union || from.union_namespace != to.union_namespace
    {
        return Err(Error("matched transition requires matching material"));
    }
    let mut effect = to.clone();
    effect.rect = std::array::from_fn(|i| mix(from.rect[i], to.rect[i], t));
    effect.shape = match (from.shape, to.shape) {
        (PublicShape::Rounded(a), PublicShape::Rounded(b)) => {
            let a = normalized_radii(a, from.rect[2], from.rect[3]);
            let b = normalized_radii(b, to.rect[2], to.rect[3]);
            PublicShape::Rounded(std::array::from_fn(|i| mix(a[i], b[i], t)))
        }
        (a, b) if a == b => a,
        _ => return Err(Error("matched transition requires matching shape")),
    };
    if let (Some(a), Some(b)) = (&from.path, &to.path) {
        effect.path = Some(std::sync::Arc::new(a.interpolate(b, t)?));
    } else if from.path.is_some() || to.path.is_some() {
        return Err(Error(
            "matched transition requires corresponding vector paths",
        ));
    }
    effect.resolve(Interaction::default())?;
    Ok((effect, 1.))
}
/// Direct on-screen CAFilter geometry operands for the qualified static container.
/// The renderer's selected offscreen Surface scale is a separate unresolved input.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ContainerFilterScalars {
    pub min_dimension: f64,
    pub max_dimension: f64,
    pub blur_radius: f64,
    pub inner_amount: f64,
    pub inner_height: f64,
    pub outer_amount: f64,
    pub outer_height: f64,
    pub bleed_amount: f64,
    pub bleed_height: f64,
    pub bleed_blur_radius: f64,
    pub bleed_opacity: f64,
    pub shadow_amount: f64,
    pub shadow_height: f64,
    pub shadow_radius: f64,
    pub shadow_blur_radius: f64,
    pub shadow_opacity: f64,
    pub shadow_vibrancy_contribution: f64,
    pub sdr_shadow_opacity: f64,
    pub blur_distance0: f64,
    pub blur_distance4: f64,
}
pub fn native_container_filter_scalars(
    style: Style,
    scheme: Scheme,
    lo: f64,
    hi: f64,
) -> Result<ContainerFilterScalars> {
    if style == Style::Identity || !finite(&[lo, hi]) || lo <= 0. || hi < lo {
        return Err(Error("invalid container filter dimensions"));
    }
    let regular = style == Style::Regular;
    let t = ((hi - 48.) / 112.).clamp(0., 1.);
    let b = ((hi - 64.) / 96.).clamp(0., 1.);
    Ok(ContainerFilterScalars {
        min_dimension: lo,
        max_dimension: hi,
        blur_radius: if regular { 4. / 3. + (8. / 3.) * t } else { 1. },
        inner_amount: ((if regular { -0.8 } else { -1. }) * lo).max(-60.),
        inner_height: ((if regular { 0.25 } else { 0.36 }) * lo).min(20.),
        outer_amount: 0.2 * hi,
        outer_height: 0.125 * hi,
        bleed_amount: if regular { 0.35 * hi } else { 0. },
        bleed_height: if regular { 0.35 * hi } else { 0. },
        bleed_blur_radius: if regular && hi > 64. { 0.7 * hi } else { 0. },
        bleed_opacity: if regular {
            (if scheme == Scheme::Light { 0.5 } else { 0.8 }) * b
        } else {
            0.
        },
        shadow_amount: (0.625 * hi).min(75.),
        shadow_height: 0.4 * hi,
        shadow_radius: if regular { 24. } else { 0. },
        shadow_blur_radius: if regular && hi > 64. { 40. } else { 0. },
        shadow_opacity: if regular {
            if scheme == Scheme::Light {
                0.5 - 0.25 * t
            } else {
                0.4 - 0.15 * t
            }
        } else {
            0.
        },
        shadow_vibrancy_contribution: if regular { b } else { 0. },
        sdr_shadow_opacity: 0.08 + 0.16 * t,
        blur_distance0: -0.5 * lo,
        blur_distance4: if regular { 0.2 * hi } else { 0. },
    })
}
/// Bounded non-key mounted material profile. The activation producer is not inferred.
pub fn native_inactive_container_filter_scalars(
    style: Style,
    scheme: Scheme,
    lo: f64,
    hi: f64,
) -> Result<ContainerFilterScalars> {
    if lo < 1. || hi > 200. {
        return Err(Error("outside measured inactive container dimensions"));
    }
    let mut f = native_container_filter_scalars(style, scheme, lo, hi)?;
    f.blur_radius = if style == Style::Regular {
        2. + 2. * ((hi - 48.) / 112.).clamp(0., 1.)
    } else {
        5. + 5. * ((hi - 48.) / 72.).clamp(0., 1.)
    };
    f.outer_amount = 0.;
    f.outer_height = 0.;
    f.bleed_blur_radius = 0.;
    f.bleed_opacity = 0.;
    f.shadow_radius = 0.;
    f.shadow_blur_radius = 0.;
    f.shadow_opacity = 0.;
    f.shadow_vibrancy_contribution = 0.;
    f.sdr_shadow_opacity = 0.;
    f.blur_distance0 = 0.;
    f.blur_distance4 = 0.;
    Ok(f)
}

fn resolved_container_geometry(rects: &[[f64; 4]]) -> Result<([f64; 4], Option<[f64; 2]>)> {
    if rects.is_empty() {
        return Ok(([0.; 4], None));
    }
    let (mut x, mut y, mut lo, mut hi) = (f64::INFINITY, f64::INFINITY, f64::INFINITY, 0f64);
    for r in rects {
        if !finite(r) || r[2] <= 0. || r[3] <= 0. {
            return Err(Error("invalid realized container rect"));
        }
        x = x.min(r[0]);
        y = y.min(r[1]);
        let d = r[2].min(r[3]);
        lo = lo.min(d);
        hi = hi.max(d);
    }
    let (mut w, mut h) = (0f64, 0f64);
    for r in rects {
        w = w.max(r[0] - x + r[2]);
        h = h.max(r[1] - y + r[3]);
    }
    if !finite(&[w, h]) {
        return Err(Error("container bounds overflow"));
    }
    Ok(([x, y, w, h], Some([lo, hi])))
}

/// Host-resolved model-layer identities are separate from native GPU resources.
#[derive(Clone, Debug, PartialEq)]
pub struct ResolvedContainerElement {
    pub id: String,
    pub rect: [f64; 4],
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ContainerMaterialProfile {
    Active,
    Inactive,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ResolvedContainerMaterial {
    pub style: Style,
    pub scheme: Scheme,
    pub profile: ContainerMaterialProfile,
    pub min_dimension: f64,
    pub max_dimension: f64,
    pub progress: f64,
}
#[derive(Clone, Debug, PartialEq)]
pub struct ResolvedContainerGroup {
    pub group_id: String,
    pub source_id: String,
    pub spacing: f64,
    pub elements: Vec<ResolvedContainerElement>,
    pub bounds: [f64; 4],
    pub geometry_dimensions: Option<[f64; 2]>,
    pub material: Option<ResolvedContainerMaterial>,
    pub filter: Option<ContainerFilterScalars>,
}
/// Compute the envelope of realized elements. Material dimensions, if supplied,
/// are independent resolved operands; animated ownership and source selection
/// remain the caller's responsibility.
pub fn native_resolved_container_group(
    group_id: &str,
    source_id: &str,
    spacing: f64,
    elements: &[ResolvedContainerElement],
    material: Option<ResolvedContainerMaterial>,
) -> Result<ResolvedContainerGroup> {
    if group_id.is_empty() || source_id.is_empty() || !spacing.is_finite() || spacing < 0. {
        return Err(Error("invalid resolved container group"));
    }
    let mut ids = std::collections::HashSet::new();
    if elements
        .iter()
        .any(|e| e.id.is_empty() || !ids.insert(&e.id))
    {
        return Err(Error("invalid or duplicate resolved element identity"));
    }
    let rects: Vec<_> = elements.iter().map(|e| e.rect).collect();
    let (bounds, geometry_dimensions) = resolved_container_geometry(&rects)?;
    let filter = if let Some(m) = material {
        if elements.is_empty()
            || !m.progress.is_finite()
            || !(0.0..=1.0).contains(&m.progress)
            || (m.profile == ContainerMaterialProfile::Active && m.progress != 1.)
        {
            return Err(Error("invalid resolved container material"));
        }
        let mut f = match m.profile {
            ContainerMaterialProfile::Active => native_container_filter_scalars(
                m.style,
                m.scheme,
                m.min_dimension,
                m.max_dimension,
            )?,
            ContainerMaterialProfile::Inactive => native_inactive_container_filter_scalars(
                m.style,
                m.scheme,
                m.min_dimension,
                m.max_dimension,
            )?,
        };
        if m.progress != 1. {
            for field in [
                &mut f.blur_radius,
                &mut f.inner_amount,
                &mut f.inner_height,
                &mut f.outer_amount,
                &mut f.outer_height,
                &mut f.bleed_amount,
                &mut f.bleed_height,
                &mut f.bleed_blur_radius,
                &mut f.bleed_opacity,
                &mut f.shadow_amount,
                &mut f.shadow_height,
                &mut f.shadow_radius,
                &mut f.shadow_blur_radius,
                &mut f.shadow_opacity,
                &mut f.shadow_vibrancy_contribution,
                &mut f.sdr_shadow_opacity,
                &mut f.blur_distance0,
                &mut f.blur_distance4,
            ] {
                *field *= m.progress;
            }
        }
        Some(f)
    } else {
        None
    };
    Ok(ResolvedContainerGroup {
        group_id: group_id.to_owned(),
        source_id: source_id.to_owned(),
        spacing,
        elements: elements.to_vec(),
        bounds,
        geometry_dimensions,
        material,
        filter,
    })
}

/// Bounded inactive material dimensions: smallest short side and the
/// short side of the largest-area ordered rectangle. First wins equal area.
pub fn native_inactive_container_material_dimensions(rects: &[[f64; 4]]) -> Result<[f64; 2]> {
    if rects.is_empty() {
        return Err(Error("invalid inactive material rectangles"));
    }
    let (mut lo, mut hi, mut area) = (f64::INFINITY, 0., -1.);
    for r in rects {
        let a = r[2] * r[3];
        if !finite(r) || r[2] < 1. || r[3] < 1. || !a.is_finite() {
            return Err(Error("invalid inactive material rectangle"));
        }
        let d = r[2].min(r[3]);
        lo = lo.min(d);
        if a > area {
            area = a;
            hi = d;
        }
    }
    Ok([lo, hi])
}
/// Independent Float32 phase and complement narrowing.
pub fn native_inactive_container_blur_alphas(phase: f64) -> Result<[f64; 4]> {
    if !phase.is_finite() || !(0. ..=1.).contains(&phase) {
        return Err(Error("invalid inactive blur phase"));
    }
    let p = phase as f32;
    let c = (1. - phase) as f32;
    let alpha = |a: f32| f64::from(p * (p + a * c));
    Ok([f64::from(p), alpha(0.2), alpha(0.2), alpha(0.4)])
}
#[derive(Clone, Debug, PartialEq, Eq, Hash)]
pub struct ContainerRegistration {
    pub view_id: String,
    pub effect_id: String,
    pub namespace: String,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ContainerRegistrationKind {
    Retained,
    Replacement,
    New,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ContainerRegistrationMatch {
    pub current_index: usize,
    pub prior_index: Option<usize>,
    pub kind: ContainerRegistrationKind,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ResolvedContainerRegistrations {
    pub ordered: Vec<ContainerRegistrationMatch>,
    pub removed: Vec<usize>,
}
/// Logical registrations scoped to one parent/style, not native layer slots.
pub fn native_resolved_container_registrations(
    previous: &[ContainerRegistration],
    current: &[ContainerRegistration],
) -> Result<ResolvedContainerRegistrations> {
    use std::collections::{HashMap, HashSet};
    let validate = |xs: &[ContainerRegistration]| {
        let (mut vs, mut es) = (HashSet::new(), HashSet::new());
        for x in xs {
            if x.view_id.is_empty()
                || x.effect_id.is_empty()
                || x.namespace.is_empty()
                || !vs.insert(x.view_id.clone())
                || !es.insert((x.namespace.clone(), x.effect_id.clone()))
            {
                return Err(Error("invalid or ambiguous registration"));
            }
        }
        Ok(())
    };
    validate(previous)?;
    validate(current)?;
    let curr_by_view: HashMap<_, _> = current
        .iter()
        .enumerate()
        .map(|(i, x)| (&x.view_id, i))
        .collect();
    let prev_by_view: HashMap<_, _> = previous
        .iter()
        .enumerate()
        .map(|(i, x)| (&x.view_id, i))
        .collect();
    let prev_by_effect: HashMap<_, _> = previous
        .iter()
        .enumerate()
        .map(|(i, x)| ((&x.namespace, &x.effect_id), i))
        .collect();
    let (mut ordered, mut removed) = (Vec::new(), Vec::new());
    for (i, x) in previous.iter().enumerate() {
        if let Some(&j) = curr_by_view.get(&x.view_id).filter(|&&j| current[j] == *x) {
            ordered.push(ContainerRegistrationMatch {
                current_index: j,
                prior_index: Some(i),
                kind: ContainerRegistrationKind::Retained,
            });
        } else {
            removed.push(i);
        }
    }
    for (i, x) in current.iter().enumerate() {
        if prev_by_view
            .get(&x.view_id)
            .is_some_and(|&j| previous[j] == *x)
        {
            continue;
        }
        let prior_index = prev_by_effect.get(&(&x.namespace, &x.effect_id)).copied();
        ordered.push(ContainerRegistrationMatch {
            current_index: i,
            prior_index,
            kind: if prior_index.is_some() {
                ContainerRegistrationKind::Replacement
            } else {
                ContainerRegistrationKind::New
            },
        });
    }
    Ok(ResolvedContainerRegistrations { ordered, removed })
}
#[derive(Clone, Debug, PartialEq)]
pub struct ContainerMorphStart {
    pub registration: ContainerRegistration,
    pub rect: [f64; 4],
    pub corner_radius: f64,
}
#[derive(Clone, Debug, PartialEq)]
pub struct ContainerMorphTarget {
    pub registration: ContainerRegistration,
    pub element_id: String,
    pub rect: [f64; 4],
    pub corner_radius: f64,
    pub prior_target: [f64; 4],
    pub prior_phase: f64,
    pub phase: f64,
}
#[derive(Clone, Debug, PartialEq)]
pub struct ResolvedContainerMorph {
    pub owner: ContainerTransferOwner,
    pub group: ResolvedContainerGroup,
    pub members: Vec<ContainerTransferElement>,
}
/// Bounded Regular stable registered geometry on explicit native scale 2.
/// When interrupted, the prior unrounded solver position advances under
/// the actual prior phase and is the origin of the new interpolation.
pub fn native_resolved_container_morph(
    owner: &ContainerTransferOwner,
    previous: &[ContainerMorphStart],
    target: &[ContainerMorphTarget],
    scheme: Scheme,
    spacing: f64,
    edge_scale: f64,
) -> Result<ResolvedContainerMorph> {
    if owner.parent_id.is_empty()
        || owner.group_id.is_empty()
        || owner.source_id.is_empty()
        || !spacing.is_finite()
        || spacing < 0.
        || edge_scale != 2.
    {
        return Err(Error("invalid stable container morph"));
    }
    let pr: Vec<_> = previous.iter().map(|x| x.registration.clone()).collect();
    let tr: Vec<_> = target.iter().map(|x| x.registration.clone()).collect();
    let reg = native_resolved_container_registrations(&pr, &tr)?;
    if reg.ordered.is_empty()
        || !reg.removed.is_empty()
        || reg
            .ordered
            .iter()
            .any(|x| x.kind != ContainerRegistrationKind::Retained)
    {
        return Err(Error("unresolved changing morph registrations"));
    }
    let valid = |r: &[f64; 4]| finite(r) && r[0] >= 0. && r[1] >= 0. && r[2] >= 14. && r[3] >= 14.;
    let lerp = |a: [f64; 4], b: [f64; 4], p: f64| std::array::from_fn(|i| a[i] + (b[i] - a[i]) * p);
    let q = |x: f64| (2. * x + 0.5).floor() / 2.;
    let mut ids = std::collections::HashSet::new();
    let mut members = Vec::new();
    for x in reg.ordered {
        let a = &previous[x.prior_index.unwrap()];
        let b = &target[x.current_index];
        if !valid(&a.rect)
            || !valid(&b.rect)
            || !valid(&b.prior_target)
            || b.element_id.is_empty()
            || !ids.insert(b.element_id.clone())
            || !b.phase.is_finite()
            || !(0. ..=1.).contains(&b.phase)
            || !b.prior_phase.is_finite()
            || !(0. ..=1.).contains(&b.prior_phase)
            || a.corner_radius != 7.
            || b.corner_radius != 7.
        {
            return Err(Error("invalid stable morph member"));
        }
        let [l, t, w, h] = lerp(lerp(a.rect, b.prior_target, b.prior_phase), b.rect, b.phase);
        if !finite(&[l, t, w, h, l + w, t + h])
            || [l, t, l + w, t + h]
                .iter()
                .any(|x| (2. * x + 0.5).floor() > 9_007_199_254_740_991.)
        {
            return Err(Error("unqualified native edge grid extent"));
        }
        members.push(ContainerTransferElement {
            id: b.element_id.clone(),
            logical_id: b.registration.view_id.clone(),
            rect: [q(l), q(t), q(l + w) - q(l), q(t + h) - q(t)],
            corner_radius: 7.,
        });
    }
    let [lo, hi] = native_inactive_container_material_dimensions(
        &members.iter().map(|m| m.rect).collect::<Vec<_>>(),
    )?;
    let rs: Vec<_> = members
        .iter()
        .map(|m| ResolvedContainerElement {
            id: m.id.clone(),
            rect: m.rect,
        })
        .collect();
    let group = native_resolved_container_group(
        &owner.group_id,
        &owner.source_id,
        spacing,
        &rs,
        Some(ResolvedContainerMaterial {
            style: Style::Regular,
            scheme,
            profile: ContainerMaterialProfile::Inactive,
            min_dimension: lo,
            max_dimension: hi,
            progress: 1.,
        }),
    )?;
    Ok(ResolvedContainerMorph {
        owner: owner.clone(),
        group,
        members,
    })
}

/// Host-resolved owner identities and traversal order; not GPU resources.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ContainerTransferOwner {
    pub parent_id: String,
    pub group_id: String,
    pub source_id: String,
    pub index: usize,
}
#[derive(Clone, Debug, PartialEq)]
pub struct ContainerTransferMember {
    pub id: String,
    pub from_id: String,
    pub to_id: String,
    pub rect: [f64; 4],
    pub corner_radius: f64,
}
#[derive(Clone, Debug, PartialEq)]
pub struct ContainerTransferElement {
    pub id: String,
    pub logical_id: String,
    pub rect: [f64; 4],
    pub corner_radius: f64,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ContainerTransferRole {
    Outgoing,
    Incoming,
}
#[derive(Clone, Debug, PartialEq)]
pub struct ResolvedContainerTransferBranch {
    pub parent_id: String,
    pub index: usize,
    pub role: ContainerTransferRole,
    pub phase: f64,
    pub face_opacity: f32,
    pub refraction_distances: [f32; 2],
    pub bleed_distances: [f32; 2],
    pub group: ResolvedContainerGroup,
    pub members: Vec<ContainerTransferElement>,
}
/// Bounded unchanged rounded-rectangle group moving between separate
/// non-key containers. Full precision phase is a resolved animation value.
pub fn native_resolved_container_transfer(
    from: &ContainerTransferOwner,
    to: &ContainerTransferOwner,
    members: &[ContainerTransferMember],
    style: Style,
    scheme: Scheme,
    spacing: f64,
    phase: f64,
) -> Result<Vec<ResolvedContainerTransferBranch>> {
    native_resolved_container_transfer_impl(from, to, members, style, scheme, spacing, phase, None)
}
/// Explicit independent incoming member traversal, not inferred allocation.
pub fn native_resolved_container_transfer_ordered(
    from: &ContainerTransferOwner,
    to: &ContainerTransferOwner,
    members: &[ContainerTransferMember],
    style: Style,
    scheme: Scheme,
    spacing: f64,
    phase: f64,
    target_order: &[String],
) -> Result<Vec<ResolvedContainerTransferBranch>> {
    native_resolved_container_transfer_impl(
        from,
        to,
        members,
        style,
        scheme,
        spacing,
        phase,
        Some(target_order),
    )
}
fn native_resolved_container_transfer_impl(
    from: &ContainerTransferOwner,
    to: &ContainerTransferOwner,
    members: &[ContainerTransferMember],
    style: Style,
    scheme: Scheme,
    spacing: f64,
    phase: f64,
    target_order: Option<&[String]>,
) -> Result<Vec<ResolvedContainerTransferBranch>> {
    if [
        &from.parent_id,
        &from.group_id,
        &from.source_id,
        &to.parent_id,
        &to.group_id,
        &to.source_id,
    ]
    .into_iter()
    .any(|id| id.is_empty())
        || from.parent_id == to.parent_id
        || from.group_id == to.group_id
        || from.source_id == to.source_id
        || from.index == to.index
        || style == Style::Identity
        || !spacing.is_finite()
        || spacing < 0.
        || !phase.is_finite()
        || !(0. ..=1.).contains(&phase)
        || members.is_empty()
    {
        return Err(Error("invalid resolved container transfer"));
    }
    let (mut logical, mut generations) = (
        std::collections::HashSet::new(),
        std::collections::HashSet::new(),
    );
    for m in members {
        let d = m.rect[2].min(m.rect[3]);
        if m.id.is_empty()
            || m.from_id.is_empty()
            || m.to_id.is_empty()
            || !logical.insert(&m.id)
            || !generations.insert(&m.from_id)
            || !generations.insert(&m.to_id)
            || !finite(&m.rect)
            || d < 1.
            || !m.corner_radius.is_finite()
            || m.corner_radius < 0.
            || m.corner_radius > d / 2.
        {
            return Err(Error("invalid resolved transfer member"));
        }
    }
    let from_members: Vec<_> = members.iter().collect();
    let to_members = if let Some(order) = target_order {
        let by_id: std::collections::HashMap<_, _> = members.iter().map(|m| (&m.id, m)).collect();
        let mut seen = std::collections::HashSet::new();
        if order.len() != members.len()
            || order
                .iter()
                .any(|id| !seen.insert(id) || !by_id.contains_key(id))
        {
            return Err(Error("invalid target transfer order"));
        }
        order.iter().map(|id| by_id[id]).collect::<Vec<_>>()
    } else {
        from_members.clone()
    };
    let branch = |owner: &ContainerTransferOwner,
                  p: f64,
                  role: ContainerTransferRole|
     -> Result<ResolvedContainerTransferBranch> {
        let elements: Vec<_> = (if role == ContainerTransferRole::Incoming {
            &to_members
        } else {
            &from_members
        })
        .iter()
        .map(|m| {
            let [x, y, w, h] = m.rect;
            let (dx, dy) = ((1. - p) * 8f64.min(0.1 * w), (1. - p) * 8f64.min(0.1 * h));
            ContainerTransferElement {
                id: if role == ContainerTransferRole::Outgoing {
                    m.from_id.clone()
                } else {
                    m.to_id.clone()
                },
                logical_id: m.id.clone(),
                rect: [x - dx, y - dy, w + 2. * dx, h + 2. * dy],
                corner_radius: m.corner_radius,
            }
        })
        .collect();
        let [lo, hi] = native_inactive_container_material_dimensions(
            &elements.iter().map(|m| m.rect).collect::<Vec<_>>(),
        )?;
        let rects: Vec<_> = elements
            .iter()
            .map(|m| ResolvedContainerElement {
                id: m.id.clone(),
                rect: m.rect,
            })
            .collect();
        let group = native_resolved_container_group(
            &owner.group_id,
            &owner.source_id,
            spacing,
            &rects,
            Some(ResolvedContainerMaterial {
                style,
                scheme,
                profile: ContainerMaterialProfile::Inactive,
                min_dimension: lo,
                max_dimension: hi,
                progress: p,
            }),
        )?;
        Ok(ResolvedContainerTransferBranch {
            parent_id: owner.parent_id.clone(),
            index: owner.index,
            role,
            phase: p,
            face_opacity: p as f32,
            refraction_distances: [(-p) as f32, (-0.5 * p) as f32],
            bleed_distances: [p as f32, 0.],
            group,
            members: elements,
        })
    };
    let mut out = Vec::with_capacity(2);
    if phase < 1. {
        out.push(branch(from, 1. - phase, ContainerTransferRole::Outgoing)?);
    }
    if phase > 0. {
        out.push(branch(to, phase, ContainerTransferRole::Incoming)?);
    }
    out.sort_by_key(|b| b.index);
    Ok(out)
}

#[derive(Clone, Debug)]
pub struct ResolvedContainerTransferBinding {
    pub raw_bytes: Vec<u8>,
    pub normalized: crate::native_filter::Binding,
}
/// Project the admitted inactive transfer scalars through the qualified raw
/// background writer. Blur alphas, color matrices, Context and source state
/// remain explicit; no native raw draw is inferred from a mounted descriptor.
pub fn resolve_native_container_transfer_binding(
    branch: &ResolvedContainerTransferBranch,
    words: &crate::native_filter::BindingWordsV1,
    edr: f64,
    mut q: crate::native_filter::Inputs,
    blur_alphas: [f64; 4],
) -> Result<ResolvedContainerTransferBinding> {
    use crate::native_filter::{resolve_background_binding_v1, BackgroundScalarsV1};
    let p = branch
        .group
        .filter
        .ok_or(Error("missing transfer filter"))?;
    let m = branch
        .group
        .material
        .ok_or(Error("missing transfer material"))?;
    if m.profile != ContainerMaterialProfile::Inactive
        || branch.phase != m.progress
        || !(branch.phase > 0. && branch.phase <= 1.)
        || branch.phase as f32 != branch.face_opacity
        || blur_alphas[0] != f64::from(branch.face_opacity)
        || blur_alphas[1] != blur_alphas[2]
        || blur_alphas[1] > blur_alphas[3]
        || blur_alphas[3] > blur_alphas[0]
        || blur_alphas
            .iter()
            .any(|x| !x.is_finite() || !(0. ..=1.).contains(x))
    {
        return Err(Error("invalid inactive transfer binding operands"));
    }
    q.blur_radius = p.blur_radius;
    q.bleed_opacity = p.bleed_opacity;
    q.bleed_blur_radius = p.bleed_blur_radius;
    q.shadow_opacity = p.shadow_opacity;
    q.shadow_blur_radius = p.shadow_blur_radius;
    q.holding_tone_enabled = false;
    let normalized = resolve_background_binding_v1(
        words,
        edr,
        q,
        BackgroundScalarsV1 {
            inner_amount: p.inner_amount,
            inner_height: p.inner_height,
            outer_amount: p.outer_amount,
            outer_height: p.outer_height,
            thresholds: branch.refraction_distances.map(f64::from),
            bleed_amount: p.bleed_amount,
            bleed_height: p.bleed_height,
            shadow_amount: p.shadow_amount,
            shadow_height: p.shadow_height,
            shadow_radius: p.shadow_radius,
            shadow_contribution: p.shadow_vibrancy_contribution,
            blur_alphas: [blur_alphas[0]; 4],
            blur_distances: [-8., -4., -1., 2.],
            bleed_distances: branch.bleed_distances.map(f64::from),
            face_opacity: f64::from(branch.face_opacity),
            shadow_distance_offset: 0.,
            refraction_opacity: 0.,
            holding_distances: [0.; 2],
            holding_white: 1.,
            preserve_hue: false,
        },
    )?;
    let mut raw_bytes = normalized.bytes.clone();
    let off = if words.layout == crate::native_filter::BindingLayoutV1::Base224 {
        0
    } else {
        48
    };
    let a = blur_alphas.map(|x| x as f32);
    for i in 0..4 {
        let w = if i == 0 { a[0] } else { a[i - 1] - a[i] };
        raw_bytes[off + 160 + 2 * i..off + 162 + 2 * i]
            .copy_from_slice(&crate::output_color::half_bits(f64::from(w)).to_le_bytes());
        raw_bytes[off + 168 + 2 * i..off + 170 + 2 * i].copy_from_slice(&0u16.to_le_bytes());
    }
    Ok(ResolvedContainerTransferBinding {
        raw_bytes,
        normalized,
    })
}

/// Opt-in automatic resolved blur alpha producer; the explicit prior
/// binding entry point is preserved unchanged for observed overrides.
pub fn resolve_native_container_transfer_binding_auto(
    branch: &ResolvedContainerTransferBranch,
    words: &crate::native_filter::BindingWordsV1,
    edr: f64,
    q: crate::native_filter::Inputs,
) -> Result<ResolvedContainerTransferBinding> {
    resolve_native_container_transfer_binding(
        branch,
        words,
        edr,
        q,
        native_inactive_container_blur_alphas(branch.phase)?,
    )
}
/// Use the shared inactive transfer writer for the fully present morph.
pub fn resolve_native_container_morph_binding(
    morph: &ResolvedContainerMorph,
    words: &crate::native_filter::BindingWordsV1,
    edr: f64,
    q: crate::native_filter::Inputs,
) -> Result<ResolvedContainerTransferBinding> {
    let branch = ResolvedContainerTransferBranch {
        parent_id: morph.owner.parent_id.clone(),
        index: morph.owner.index,
        role: ContainerTransferRole::Incoming,
        phase: 1.,
        face_opacity: 1.,
        refraction_distances: [-1., -0.5],
        bleed_distances: [1., 0.],
        group: morph.group.clone(),
        members: morph.members.clone(),
    };
    resolve_native_container_transfer_binding_auto(&branch, words, edr, q)
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ContainerGroupOwner {
    pub source_id: String,
    pub index: usize,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ContainerElementOwner {
    pub group_id: String,
    pub source_id: String,
    pub index: usize,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ContainerOwnershipChange<T> {
    pub id: String,
    pub previous: Option<T>,
    pub current: Option<T>,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ResolvedContainerOwnership {
    pub groups: Vec<ContainerOwnershipChange<ContainerGroupOwner>>,
    pub elements: Vec<ContainerOwnershipChange<ContainerElementOwner>>,
}
/// Compare two host-resolved model-layer snapshots. Generation-stable
/// identities are inputs; no native lifetime or resource identity inference.
pub fn native_resolved_container_ownership(
    previous: &[ResolvedContainerGroup],
    current: &[ResolvedContainerGroup],
) -> Result<ResolvedContainerOwnership> {
    type Ordered<T> = Vec<(String, T)>;
    fn flatten(
        groups: &[ResolvedContainerGroup],
    ) -> Result<(Ordered<ContainerGroupOwner>, Ordered<ContainerElementOwner>)> {
        let (mut g, mut e) = (vec![], vec![]);
        let (mut gids, mut eids) = (
            std::collections::HashSet::new(),
            std::collections::HashSet::new(),
        );
        for (index, a) in groups.iter().enumerate() {
            if a.group_id.is_empty() || a.source_id.is_empty() || !gids.insert(&a.group_id) {
                return Err(Error("invalid or duplicate group identity"));
            }
            g.push((
                a.group_id.clone(),
                ContainerGroupOwner {
                    source_id: a.source_id.clone(),
                    index,
                },
            ));
            for (index, b) in a.elements.iter().enumerate() {
                if b.id.is_empty() || !eids.insert(&b.id) {
                    return Err(Error("invalid or duplicate element ownership"));
                }
                e.push((
                    b.id.clone(),
                    ContainerElementOwner {
                        group_id: a.group_id.clone(),
                        source_id: a.source_id.clone(),
                        index,
                    },
                ));
            }
        }
        Ok((g, e))
    }
    fn changes<T: Clone>(a: Ordered<T>, b: Ordered<T>) -> Vec<ContainerOwnershipChange<T>> {
        let previous: std::collections::HashMap<_, _> = a.iter().map(|(k, v)| (k, v)).collect();
        let current: std::collections::HashSet<_> = b.iter().map(|(k, _)| k).collect();
        b.iter()
            .map(|(id, value)| ContainerOwnershipChange {
                id: id.clone(),
                previous: previous.get(id).map(|v| (*v).clone()),
                current: Some(value.clone()),
            })
            .chain(
                a.iter()
                    .filter(|(id, _)| !current.contains(id))
                    .map(|(id, value)| ContainerOwnershipChange {
                        id: id.clone(),
                        previous: Some(value.clone()),
                        current: None,
                    }),
            )
            .collect()
    }
    let (pg, pe) = flatten(previous)?;
    let (cg, ce) = flatten(current)?;
    Ok(ResolvedContainerOwnership {
        groups: changes(pg, cg),
        elements: changes(pe, ce),
    })
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct ContainerMemberIdentity<'a> {
    pub index: usize,
    pub id: Option<&'a str>,
    pub namespace: &'a str,
}
#[derive(Clone, Debug)]
pub struct ContainerElementDescriptor<'a> {
    pub union_identity: Option<(&'a str, &'a str)>,
    pub members: Vec<ContainerMemberIdentity<'a>>,
    pub material_owner: ContainerMemberIdentity<'a>,
    pub surface: Effect,
}
#[derive(Clone, Debug)]
pub struct ContainerGroupDescriptor<'a> {
    pub style: Style,
    pub scheme: Scheme,
    pub spacing: f64,
    pub elements: Vec<ContainerElementDescriptor<'a>>,
    pub bounds: [f64; 4],
    pub geometry_dimensions: [f64; 2],
}
fn native_container_eligible(e: &Effect) -> bool {
    e.path.is_none()
        && e.context.is_none()
        && e.resolved_blur.is_none()
        && !e.air_background
        && e.native_face_binding.is_none()
}
pub fn container_batch_filter_scalars(group: &[Effect]) -> Result<ContainerFilterScalars> {
    if group.is_empty()
        || group.iter().any(|e| {
            !native_container_eligible(e)
                || e.glass.style == Style::Identity
                || e.glass.style != group[0].glass.style
                || e.glass.scheme != group[0].glass.scheme
        })
    {
        return Err(Error("expected compatible native backdrop batch"));
    }
    let dims = group.iter().map(|e| e.rect[2].min(e.rect[3]));
    let lo = dims.clone().fold(f64::INFINITY, f64::min);
    let hi = dims.fold(0., f64::max);
    if lo < 8. || hi > 200. {
        return Err(Error("outside measured container filter dimensions"));
    }
    native_container_filter_scalars(group[0].glass.style, group[0].glass.scheme, lo, hi)
}
fn container_rect(e: &Effect) -> [f64; 4] {
    let [x, y, w, h] = e.rect;
    if e.shape == PublicShape::Circle {
        let d = w.min(h);
        [x + (w - d) / 2., y + (h - d) / 2., d, d]
    } else {
        e.rect
    }
}
fn collapse_container_union(group: Vec<&Effect>) -> Effect {
    let mut e = group[0].clone();
    if group.len() == 1 {
        return e;
    }
    let (mut x, mut y) = (f64::INFINITY, f64::INFINITY);
    for a in &group {
        let r = container_rect(a);
        x = x.min(r[0]);
        y = y.min(r[1]);
    }
    let (mut w, mut h) = (0f64, 0f64);
    for a in &group {
        let r = container_rect(a);
        w = w.max(r[0] - x + r[2]);
        h = h.max(r[1] - y + r[3]);
    }
    e.rect = [x, y, w, h];
    e.rect = container_rect(&e);
    e
}
/// Deterministic transitive grouping of compatible effects.
/// Explicit resolved registration replacement order. Nonanimated remove/append
/// is observed; do not infer it for arbitrary animated identity replacement.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ContainerReplacementOrder {
    Reject,
    RemoveAppend,
}
#[derive(Clone, Debug)]
pub struct EffectContainer {
    spacing: f64,
    effects: Vec<Effect>,
}
impl Default for EffectContainer {
    fn default() -> Self {
        Self {
            spacing: 8.,
            effects: vec![],
        }
    }
}
impl EffectContainer {
    pub fn spacing(&self) -> f64 {
        self.spacing
    }
    pub fn new(spacing: f64) -> Result<Self> {
        if !spacing.is_finite() || spacing < 0. {
            return Err(Error("invalid spacing"));
        }
        Ok(Self {
            spacing,
            effects: vec![],
        })
    }
    pub fn add(&mut self, effect: Effect) -> Result<()> {
        if !effect.id.is_empty()
            && self
                .effects
                .iter()
                .any(|e| e.id == effect.id && e.namespace == effect.namespace)
        {
            return Err(Error("duplicate identity"));
        }
        self.effects.push(effect);
        Ok(())
    }
    pub fn groups(&self) -> Vec<Vec<&Effect>> {
        let mut groups: Vec<Vec<&Effect>> = vec![];
        for e in self
            .effects
            .iter()
            .filter(|e| e.glass.style != Style::Identity)
        {
            let connects = |a: &Effect| {
                if !a.compatible(e) {
                    return false;
                }
                match (&a.union, &e.union) {
                    (Some(x), Some(y)) => {
                        x == y
                            && a.union_namespace.as_ref().unwrap_or(&a.namespace)
                                == e.union_namespace.as_ref().unwrap_or(&e.namespace)
                    }
                    (None, None) if self.spacing > 0. => {
                        let a = a.rect;
                        let b = e.rect;
                        (a[0] - b[0] - b[2])
                            .max(b[0] - a[0] - a[2])
                            .max(0.)
                            .hypot((a[1] - b[1] - b[3]).max(b[1] - a[1] - a[3]).max(0.))
                            <= self.spacing
                    }
                    _ => false,
                }
            };
            let matched: Vec<_> = groups
                .iter()
                .enumerate()
                .filter(|(_, g)| g.iter().any(|a| connects(a)))
                .map(|(i, _)| i)
                .collect();
            if let Some(&i) = matched.first() {
                groups[i].push(e);
                for &j in &matched[1..] {
                    let members = std::mem::take(&mut groups[j]);
                    groups[i].extend(members);
                }
                for &j in matched[1..].iter().rev() {
                    groups.remove(j);
                }
            } else {
                groups.push(vec![e])
            }
        }
        groups
    }
    /// Static eligible backdrop membership. The style/scheme key is logical
    /// and local to the container; it is not the lifetime of a native layer.
    pub fn backdrop_descriptors(&self) -> Result<Vec<ContainerGroupDescriptor<'_>>> {
        self.backdrop_descriptors_after(&[])
    }

    /// Retain named elements' prior order and append new registrations on the
    /// admitted domain; ambiguous simultaneous replacement is unresolved.
    pub fn backdrop_descriptors_after(
        &self,
        previous: &[ContainerGroupDescriptor<'_>],
    ) -> Result<Vec<ContainerGroupDescriptor<'_>>> {
        self.backdrop_descriptors_after_with_replacement(
            previous,
            ContainerReplacementOrder::Reject,
        )
    }

    /// Explicitly resolved nonanimated registration replacement order.
    pub fn backdrop_descriptors_after_with_replacement(
        &self,
        previous: &[ContainerGroupDescriptor<'_>],
        replacement: ContainerReplacementOrder,
    ) -> Result<Vec<ContainerGroupDescriptor<'_>>> {
        if previous.iter().enumerate().any(|(i, p)| {
            previous[..i]
                .iter()
                .any(|q| p.style == q.style && p.scheme == q.scheme)
        }) {
            return Err(Error("duplicate prior container descriptors"));
        }
        let mut groups: Vec<Vec<(usize, &Effect)>> = Vec::new();
        for (index, e) in self.effects.iter().enumerate() {
            if e.glass.style == Style::Identity {
                continue;
            }
            if !native_container_eligible(e) {
                return Err(Error("outside measured container descriptor geometry"));
            }
            if let Some(g) = groups.iter_mut().find(|g| {
                g[0].1.glass.style == e.glass.style && g[0].1.glass.scheme == e.glass.scheme
            }) {
                g.push((index, e));
            } else {
                groups.push(vec![(index, e)]);
            }
        }
        let mut output = Vec::with_capacity(groups.len());
        for group in groups {
            let (style, scheme) = (group[0].1.glass.style, group[0].1.glass.scheme);
            let mut parts: Vec<Vec<(usize, &Effect)>> = Vec::new();
            for (index, e) in group {
                if let Some(p) = parts.iter_mut().find(|p| {
                    e.union.is_some()
                        && e.union == p[0].1.union
                        && e.union_namespace.as_ref().unwrap_or(&e.namespace)
                            == p[0].1.union_namespace.as_ref().unwrap_or(&p[0].1.namespace)
                }) {
                    p.push((index, e));
                } else {
                    parts.push(vec![(index, e)]);
                }
            }
            let mut elements = Vec::with_capacity(parts.len());
            for part in parts {
                let first = part[0].1;
                let union_identity = first.union.as_deref().map(|id| {
                    (
                        id,
                        first.union_namespace.as_deref().unwrap_or(&first.namespace),
                    )
                });
                let members: Vec<_> = part
                    .iter()
                    .map(|(index, e)| ContainerMemberIdentity {
                        index: *index,
                        id: (!e.id.is_empty()).then_some(e.id.as_str()),
                        namespace: &e.namespace,
                    })
                    .collect();
                let mut surface = collapse_container_union(part.iter().map(|(_, e)| *e).collect());
                surface.rect = container_rect(&surface);
                elements.push(ContainerElementDescriptor {
                    union_identity,
                    material_owner: members[0],
                    members,
                    surface,
                });
            }
            if let Some(prior) = previous
                .iter()
                .find(|p| p.style == style && p.scheme == scheme)
            {
                if !prior.elements.is_empty() {
                    if elements
                        .iter()
                        .chain(&prior.elements)
                        .any(|e| e.union_identity.is_none() && e.material_owner.id.is_none())
                    {
                        return Err(Error("stateful order requires named element identities"));
                    }
                    let same = |a: &ContainerElementDescriptor<'_>,
                                b: &ContainerElementDescriptor<'_>| {
                        match (a.union_identity, b.union_identity) {
                            (Some(a), Some(b)) => a == b,
                            (None, None) => {
                                a.material_owner.id.is_some()
                                    && a.material_owner.id == b.material_owner.id
                                    && a.material_owner.namespace == b.material_owner.namespace
                            }
                            _ => false,
                        }
                    };
                    if prior
                        .elements
                        .iter()
                        .enumerate()
                        .any(|(i, p)| prior.elements[..i].iter().any(|q| same(p, q)))
                    {
                        return Err(Error("duplicate prior container element identity"));
                    }
                    let mut ordered = Vec::with_capacity(elements.len());
                    for p in &prior.elements {
                        if let Some(i) = elements.iter().position(|e| same(p, e)) {
                            ordered.push(elements.remove(i));
                        }
                    }
                    if replacement == ContainerReplacementOrder::Reject
                        && !ordered.is_empty()
                        && !elements.is_empty()
                        && ordered.len() != prior.elements.len()
                    {
                        return Err(Error(
                            "unresolved simultaneous container identity replacement",
                        ));
                    }
                    ordered.append(&mut elements);
                    elements = ordered;
                }
            }
            let rects: Vec<_> = elements
                .iter()
                .map(|e| container_rect(&e.surface))
                .collect();
            let (bounds, geometry_dimensions) = resolved_container_geometry(&rects)?;
            output.push(ContainerGroupDescriptor {
                style,
                scheme,
                spacing: self.spacing,
                elements,
                bounds,
                geometry_dimensions: geometry_dimensions.ok_or(Error("empty descriptor"))?,
            });
        }
        Ok(output)
    }
    /// Static native-style render batches. Legacy groups() remains a proximity query.
    pub fn backdrop_batches(&self) -> Vec<Vec<Effect>> {
        let active: Vec<_> = self
            .effects
            .iter()
            .filter(|e| e.glass.style != Style::Identity)
            .collect();
        let fallback: Vec<_> = self
            .groups()
            .into_iter()
            .filter(|g| !g.iter().all(|e| native_container_eligible(e)))
            .collect();
        let mut groups: Vec<Vec<&Effect>> = vec![];
        for &e in &active {
            if fallback.iter().flatten().any(|&a| std::ptr::eq(a, e)) {
                continue;
            }
            if let Some(g) = groups
                .iter_mut()
                .find(|g| g[0].glass.style == e.glass.style && g[0].glass.scheme == e.glass.scheme)
            {
                g.push(e);
            } else {
                groups.push(vec![e]);
            }
        }
        let order = |e: &Effect| active.iter().position(|a| std::ptr::eq(*a, e)).unwrap();
        let mut planned: Vec<(usize, Vec<Effect>)> = vec![];
        for g in groups {
            let index = order(g[0]);
            let mut elements: Vec<Vec<&Effect>> = vec![];
            for e in g {
                if let Some(u) = elements.iter_mut().find(|u| {
                    e.union.is_some()
                        && e.union == u[0].union
                        && e.union_namespace.as_ref().unwrap_or(&e.namespace)
                            == u[0].union_namespace.as_ref().unwrap_or(&u[0].namespace)
                }) {
                    u.push(e);
                } else {
                    elements.push(vec![e]);
                }
            }
            planned.push((
                index,
                elements.into_iter().map(collapse_container_union).collect(),
            ));
        }
        for g in fallback {
            planned.push((order(g[0]), g.into_iter().cloned().collect()));
        }
        planned.sort_by_key(|r| r.0);
        planned.into_iter().map(|r| r.1).collect()
    }
    /// Presentation sub-batches retain the portable tint/interaction projection.
    pub fn batches(&self) -> Vec<Vec<Effect>> {
        self.backdrop_batches()
            .into_iter()
            .flat_map(|group| {
                if !group.iter().all(native_container_eligible) {
                    return vec![group];
                }
                let mut result: Vec<Vec<Effect>> = vec![];
                for e in group {
                    if let Some(g) = result.iter_mut().find(|g| g[0].compatible(&e)) {
                        g.push(e);
                    } else {
                        result.push(vec![e]);
                    }
                }
                result
            })
            .collect()
    }
}
pub fn sample_effect_group(
    effects: &[&Effect],
    scene: &Scene,
    p: Vec2,
    spacing: f64,
    interaction: Interaction,
) -> Result<Color> {
    let first = effects.first().ok_or(Error("empty union"))?;
    if effects
        .iter()
        .any(|e| e.glass.style == Style::Identity || !first.compatible(e))
    {
        return Err(Error("incompatible union"));
    }
    let surfaces: Vec<_> = effects
        .iter()
        .map(|e| {
            if effects.len() == 1 {
                e.resolve_for_scene(scene, interaction)
            } else {
                e.resolve(interaction)
            }
        })
        .collect::<Result<_>>()?;
    sample_resolved_group(effects, &surfaces, scene, p, spacing, None, 0)
}
fn sample_resolved_group<E: std::borrow::Borrow<Effect>>(
    effects: &[E],
    surfaces: &[Surface],
    scene: &Scene,
    p: Vec2,
    spacing: f64,
    tolerance: Option<f64>,
    carrier: usize,
) -> Result<Color> {
    let a = resolved_union_field(effects, surfaces, p, spacing, tolerance)?;
    surfaces[carrier].evaluate_field(scene, p, a)
}
fn resolved_union_field<E: std::borrow::Borrow<Effect>>(
    effects: &[E],
    surfaces: &[Surface],
    p: Vec2,
    spacing: f64,
    tolerance: Option<f64>,
) -> Result<Field> {
    let field = |i: usize| -> Result<Field> {
        let s = &surfaces[i];
        let local = [p[0] - s.center[0], p[1] - s.center[1]];
        if let Some(path) = &effects[i].borrow().path {
            if let Some(t) = tolerance {
                path.field_with_tolerance(local, t)
            } else {
                path.field(local)
            }
        } else {
            s.shape.field(local, s.size)
        }
    };
    let mut a = field(0)?;
    for i in 1..effects.len() {
        a = native_sdf_union_pair(a, field(i)?, spacing)?;
    }
    Ok(a)
}
/// Native static tint layer membership and the optional captured matrix.
#[derive(Clone, Debug, PartialEq)]
pub struct ContainerTintLayer {
    pub rgba: Color,
    pub visible: Vec<bool>,
    pub matrix: Option<[f32; 20]>,
}
pub fn container_appearance_plan(group: &[Effect]) -> Result<Vec<ContainerTintLayer>> {
    if group.is_empty()
        || group.iter().any(|e| {
            !native_container_eligible(e)
                || e.glass.style == Style::Identity
                || e.glass.style != group[0].glass.style
                || e.glass.scheme != group[0].glass.scheme
        })
    {
        return Err(Error("expected native backdrop batch"));
    }
    let mut out: Vec<ContainerTintLayer> = vec![];
    for (i, e) in group.iter().enumerate() {
        let g = e.glass;
        if !g.has_tint {
            continue;
        }
        if let Some(t) = out.iter_mut().find(|t| t.rgba == g.rgba) {
            t.visible[i] = true;
        } else {
            let mut visible = vec![false; group.len()];
            visible[i] = true;
            out.push(ContainerTintLayer {
                rgba: g.rgba,
                visible,
                matrix: crate::native_tint::container_tint_matrix(g.scheme, g.rgba)?,
            });
        }
    }
    Ok(out)
}
/// Explicit resolved AIR backdrop evaluation over continuous union geometry.
/// No native SDF-merger or tint/interaction compositor equivalence is implied.
pub fn render_air_union_frame(
    effects: &[Effect],
    spacing: f64,
    source: &crate::air_optics::MipSource,
    uniforms: &crate::air_optics::Uniforms,
    viewport: &Viewport,
    source_rect: [f64; 4],
    shadow_offset: Vec2,
    bleed: Option<&crate::air_optics::Bleed>,
) -> Result<Vec<Color>> {
    render_air_union_projected(
        effects,
        spacing,
        source,
        uniforms,
        viewport,
        source_rect,
        shadow_offset,
        bleed,
        false,
    )
}
/// Captured tint-mask/curve projection over the resolved backdrop.
/// Color composition is portable, not native vibrantColorMatrix execution.
pub fn render_air_union_with_tint(
    effects: &[Effect],
    spacing: f64,
    source: &crate::air_optics::MipSource,
    uniforms: &crate::air_optics::Uniforms,
    viewport: &Viewport,
    source_rect: [f64; 4],
    shadow_offset: Vec2,
    bleed: Option<&crate::air_optics::Bleed>,
) -> Result<Vec<Color>> {
    render_air_union_projected(
        effects,
        spacing,
        source,
        uniforms,
        viewport,
        source_rect,
        shadow_offset,
        bleed,
        true,
    )
}
fn render_air_union_projected(
    effects: &[Effect],
    spacing: f64,
    source: &crate::air_optics::MipSource,
    uniforms: &crate::air_optics::Uniforms,
    viewport: &Viewport,
    source_rect: [f64; 4],
    shadow_offset: Vec2,
    bleed: Option<&crate::air_optics::Bleed>,
    tint_projection: bool,
) -> Result<Vec<Color>> {
    if let Some(b) = bleed {
        b.validate()?;
    }
    if effects.is_empty()
        || effects.iter().any(|e| e.glass.style == Style::Identity)
        || !spacing.is_finite()
        || spacing < 0.
        || !finite(&source_rect)
        || !finite(&shadow_offset)
        || source_rect[2] <= 0.
        || source_rect[3] <= 0.
    {
        return Err(Error("invalid explicit AIR frame"));
    }
    let surfaces: Vec<_> = effects
        .iter()
        .map(|e| e.resolve(Interaction::default()))
        .collect::<Result<_>>()?;
    let mut layers = vec![];
    if tint_projection {
        for t in container_appearance_plan(effects)? {
            let matrix = t.matrix.ok_or(Error("unqualified container tint matrix"))?;
            let members: Vec<_> = effects
                .iter()
                .zip(&t.visible)
                .filter_map(|(e, v)| v.then_some(e))
                .collect();
            let geometry: Vec<_> = surfaces
                .iter()
                .zip(&t.visible)
                .filter_map(|(e, v)| v.then_some(e.clone()))
                .collect();
            layers.push((members, geometry, matrix));
        }
    }
    // Only the coordinate validation uses this one-texel logical extent.
    // The real optical source is the immutable supplied mip lattice.
    let extent = Scene::new(
        1,
        1,
        vec![[0.; 4]],
        [source_rect[0], source_rect[1]],
        [source_rect[2], source_rect[3]],
    )?;

    let shifted = Viewport {
        origin: [
            viewport.origin[0] + shadow_offset[0],
            viewport.origin[1] + shadow_offset[1],
        ],
        ..*viewport
    };
    for surface in &surfaces {
        viewport.validate_precision(surface, &extent)?;
        shifted.validate_precision(surface, &extent)?;
    }
    let rate = viewport.density * viewport.magnification;
    let budget = 1. / rate / 16.;
    let count = (viewport.samples * viewport.samples) as f64;
    let mut out = vec![[0.; 4]; viewport.width * viewport.height];
    let field = |p| resolved_union_field(effects, &surfaces, p, spacing, Some(budget));
    for y in 0..viewport.height {
        for x in 0..viewport.width {
            for sy in 0..viewport.samples {
                for sx in 0..viewport.samples {
                    let p = [
                        viewport.origin[0]
                            + (x as f64 + (sx as f64 + 0.5) / viewport.samples as f64) / rate,
                        viewport.origin[1]
                            + (y as f64 + (sy as f64 + 0.5) / viewport.samples as f64) / rate,
                    ];
                    let g = field(p)?;
                    let sd = if shadow_offset == [0.; 2] {
                        g.distance
                    } else {
                        field([p[0] + shadow_offset[0], p[1] + shadow_offset[1]])?.distance
                    };
                    let mut v = source
                        .evaluate_background(
                            crate::air_optics::Point {
                                uv: [
                                    (p[0] - source_rect[0]) / source_rect[2],
                                    (p[1] - source_rect[1]) / source_rect[3],
                                ],
                                normal: g.normal,
                                distance: g.distance,
                                shadow_distance: sd,
                                coverage: if g.distance <= 0. { 1. } else { 0. },
                                shadow_shape_opacity: 1.,
                            },
                            uniforms,
                            bleed,
                        )?
                        .rgba;
                    if g.distance <= 0. {
                        for (members, geometry, matrix) in &layers {
                            let d =
                                resolved_union_field(members, geometry, p, spacing, Some(budget))?
                                    .distance;
                            v = crate::native_tint::project_container_tint(v, d, matrix)?;
                        }
                    }
                    for k in 0..4 {
                        out[y * viewport.width + x][k] += v[k] / count;
                    }
                }
            }
        }
    }
    Ok(out)
}
type ResolvedGroup = (Vec<Effect>, Vec<Surface>, usize);

fn composite_resolved(
    groups: &[ResolvedGroup],
    scene: &Scene,
    p: Vec2,
    spacing: f64,
    tolerance: Option<f64>,
) -> Result<Color> {
    let mut out = [0.; 4];
    for (group, surfaces, carrier) in groups {
        let c = sample_resolved_group(group, surfaces, scene, p, spacing, tolerance, *carrier)?;
        for i in 0..3 {
            out[i] = c[i] * c[3] + out[i] * (1. - c[3]);
        }
        out[3] = c[3] + out[3] * (1. - c[3]);
    }
    if out[3] > 0. {
        let a = out[3];
        for v in &mut out[..3] {
            *v /= a;
        }
    }
    Ok(out)
}
impl EffectContainer {
    fn resolved_groups(
        &self,
        scene: &Scene,
        interaction: Interaction,
    ) -> Result<Vec<ResolvedGroup>> {
        self.batches()
            .into_iter()
            .map(|group| {
                let mut surfaces: Vec<Surface> = group
                    .iter()
                    .map(|e| {
                        if group.len() == 1 {
                            e.resolve_for_scene(scene, interaction)
                        } else {
                            let mut unbound = (*e).clone();
                            unbound.inactive_interior = None;
                            unbound.resolve(interaction)
                        }
                    })
                    .collect::<Result<_>>()?;
                let carrier = if group.iter().all(native_container_eligible) {
                    (0..surfaces.len())
                        .max_by(|&i, &j| {
                            surfaces[i].size[0]
                                .min(surfaces[i].size[1])
                                .total_cmp(&surfaces[j].size[0].min(surfaces[j].size[1]))
                                .then_with(|| j.cmp(&i))
                        })
                        .unwrap()
                } else {
                    0
                };
                if group.len() > 1 && group.iter().all(native_container_eligible) {
                    let lo = surfaces
                        .iter()
                        .map(|s| s.size[0].min(s.size[1]))
                        .fold(f64::INFINITY, f64::min);
                    let hi = surfaces[carrier].size[0].min(surfaces[carrier].size[1]);
                    let p = native_container_filter_scalars(
                        group[carrier].glass.style,
                        group[carrier].glass.scheme,
                        lo,
                        hi,
                    )?;
                    surfaces[carrier].material.amount = p.inner_amount;
                    surfaces[carrier].material.depth = p.inner_height;
                }
                Ok((group, surfaces, carrier))
            })
            .collect()
    }
    pub fn sample(&self, scene: &Scene, p: Vec2, interaction: Interaction) -> Result<Color> {
        composite_resolved(
            &self.resolved_groups(scene, interaction)?,
            scene,
            p,
            self.spacing,
            None,
        )
    }
    pub fn render(
        &self,
        scene: &Scene,
        viewport: &Viewport,
        interaction: Interaction,
    ) -> Result<Vec<Color>> {
        let groups = self.resolved_groups(scene, interaction)?;
        let first = if let Some((_, surfaces, _)) = groups.first() {
            surfaces[0]
        } else {
            Glass::IDENTITY.surface(
                [viewport.origin[0], viewport.origin[1], 1., 1.],
                PublicShape::Rectangle,
                Interaction::default(),
            )?
        };
        for (_, surfaces, _) in &groups {
            for s in surfaces {
                viewport.validate_precision(s, scene)?;
            }
        }
        viewport.render_with(&first, scene, |p, budget| {
            composite_resolved(&groups, scene, p, self.spacing, Some(budget))
        })
    }
    /// Localize every original descriptor and active pointer before evaluating.
    pub fn render_rebased(
        &self,
        scene: &Scene,
        viewport: &Viewport,
        mut interaction: Interaction,
        anchor: Vec2,
        offset: Vec2,
    ) -> Result<Vec<Color>> {
        if !finite(&anchor) || !finite(&offset) {
            return Err(Error("invalid frame anchor"));
        }
        let relative = |v: Vec2| [v[0] - anchor[0], v[1] - anchor[1]];
        let mut local = self.clone();
        for effect in &mut local.effects {
            let p = relative([effect.rect[0], effect.rect[1]]);
            effect.rect[..2].copy_from_slice(&p);
        }
        interaction.pointer = relative(interaction.pointer);
        let source = scene.with_origin(relative(scene.origin))?;
        let p = relative(viewport.origin);
        let view = Viewport {
            origin: [p[0] + offset[0], p[1] + offset[1]],
            ..*viewport
        };
        local.render(&source, &view, interaction)
    }
}
/// Default SwiftUI shape layout counterpart. No native view runtime is required.
pub fn default_glass_shape_size(proposal: [Option<f64>; 2]) -> Result<Vec2> {
    if proposal.iter().flatten().any(|v| !v.is_finite() || *v < 0.) {
        return Err(Error("invalid layout proposal"));
    }
    Ok(proposal.map(|v| v.unwrap_or(10.)))
}
/// AppKit-style portable descriptor. The host retains responsibility for its content view.
pub fn glass_effect_view(
    rect: [f64; 4],
    style: Style,
    corner_radius: f64,
    tint: Option<Color>,
) -> Result<Effect> {
    if style == Style::Identity {
        return Err(Error("AppKit glass supports regular and clear"));
    }
    let glass = if style == Style::Regular {
        Glass::REGULAR
    } else {
        Glass::CLEAR
    };
    Effect::anonymous(
        rect,
        glass.tint_optional(tint)?,
        PublicShape::Rounded([corner_radius; 4]),
    )
}
pub fn glass_prominent_button_style() -> Glass {
    glass_button_style(true)
}

#[cfg(test)]
mod effect_tests {
    use super::*;
    #[test]
    fn transition_recomputes_optics() {
        let a = Effect::new(
            "x",
            [0., 0., 40., 30.],
            Glass::CLEAR,
            PublicShape::Rounded([8.; 4]),
        )
        .unwrap();
        let b = Effect::new(
            "x",
            [10., 20., 200., 100.],
            Glass::CLEAR,
            PublicShape::Rounded([18.; 4]),
        )
        .unwrap();
        let (mid, _) = transition_effect(&a, &b, 0.5, Transition::Matched).unwrap();
        let s = mid.resolve(Interaction::default()).unwrap();
        assert_eq!(mid.rect(), [5., 10., 120., 65.]);
        assert_eq!(s.material.amount, -60.);
        assert_eq!(s.shape, Shape::Mode4 { radius: 13. });
    }
    #[test]
    fn groups_bridge_transitively() {
        let mut c = EffectContainer::new(10.).unwrap();
        for (id, x) in [("a", 0.), ("b", 60.), ("bridge", 30.)] {
            c.add(Effect::new(id, [x, 0., 25., 25.], Glass::CLEAR, PublicShape::Capsule).unwrap())
                .unwrap();
        }
        assert_eq!(c.groups().len(), 1);
        assert_eq!(c.groups()[0].len(), 3);
    }
}

/// Explicit material counterpart to SwiftUI's glass button style overload.
pub fn glass_button_style_for(glass: Glass) -> Glass {
    glass.interactive(true)
}
#[cfg(test)]
mod public_value_tests {
    use super::*;
    #[test]
    fn native_value_controls() {
        let r = Glass::REGULAR;
        let red = r.tint([1., 0., 0., 1.]).unwrap();
        let blue = r.tint([0., 0., 1., 1.]).unwrap();
        assert_eq!(r.tint_optional(None).unwrap(), r);
        assert_eq!(red.tint_optional(None).unwrap(), red);
        assert_ne!(red, r);
        let clear = r.tint([0.; 4]).unwrap();
        let red_zero = r.tint([1., 0., 0., 0.]).unwrap();
        let blue_zero = r.tint([0., 0., 1., 0.]).unwrap();
        assert_ne!(clear, r);
        assert_ne!(red_zero, r);
        assert_ne!(red_zero, blue_zero);
        assert_ne!(clear, red_zero);
        assert_eq!(clear.tint_optional(None).unwrap(), clear);
        assert_eq!(clear.interactive(false), clear);
        assert_ne!(Glass::IDENTITY.tint([0.; 4]).unwrap(), Glass::IDENTITY);
        assert!(clear.has_tint);
        assert!(!r.has_tint);
        assert!(clear
            .air_background_surface([0., 0., 120., 40.], PublicShape::Capsule)
            .is_err());
        assert_eq!(red.tint(blue.rgba).unwrap(), blue);
        assert_eq!(r.interactive(true).interactive(false), r);
        assert_eq!(
            Effect::default_shape("native-default", [0., 0., 120., 40.], r)
                .unwrap()
                .resolve(Interaction::default())
                .unwrap()
                .shape,
            Shape::Rounded { radius: 20. }
        );
        assert_eq!(
            glass_button_style_for(Glass::CLEAR),
            Glass::CLEAR.interactive(true)
        );
    }
}

#[cfg(test)]
mod extended_public_tests {
    use super::*;
    fn square(r: f64) -> crate::vector::Path {
        crate::vector::Path::new(
            vec![vec![
                vec![[-r, -r], [r, -r]],
                vec![[r, -r], [r, r]],
                vec![[r, r], [-r, r]],
                vec![[-r, r], [-r, -r]],
            ]],
            1e-5,
        )
        .unwrap()
    }
    #[test]
    fn public_vector_and_optional_identity() {
        let a = Effect::new(
            "a",
            [0., 0., 40., 40.],
            Glass::CLEAR,
            PublicShape::Rectangle,
        )
        .unwrap()
        .with_vector(square(6.))
        .unwrap();
        let b = a.clone().with_vector(square(10.)).unwrap();
        let (mid, _) = transition_effect(&a, &b, 0.5, Transition::Matched).unwrap();
        let scene = Scene::new(1, 1, vec![[0.2, 0.3, 0.4, 1.]], [0.; 2], [1.; 2]).unwrap();
        assert_eq!(
            mid.sample(&scene, [27., 20.], Interaction::default())
                .unwrap()[3],
            1.
        );
        assert_eq!(
            mid.sample(&scene, [29., 20.], Interaction::default())
                .unwrap()[3],
            0.
        );
        let mut c = EffectContainer::new(0.).unwrap();
        c.add(a.clone().without_identity()).unwrap();
        c.add(a.clone().without_identity()).unwrap();
        assert_eq!(c.groups().len(), 2);
        assert!(
            transition_effect(&a.clone().without_identity(), &a, 0.5, Transition::Matched).is_err()
        );
        assert_eq!(
            default_glass_shape_size([Some(100.), None]).unwrap(),
            [100., 10.]
        );
    }
    #[test]
    fn container_namespace_and_deep_rebase() {
        let a = glass_effect_view([0., 0., 40., 30.], Style::Clear, 8., None)
            .unwrap()
            .with_identity("a", "first")
            .unwrap()
            .with_union_namespace(Some("u".into()), "shared")
            .unwrap();
        let b = a.clone().with_identity("b", "second").unwrap();
        let mut c = EffectContainer::new(0.).unwrap();
        c.add(a).unwrap();
        c.add(b).unwrap();
        assert_eq!(c.groups().len(), 1);
        let scene = Scene::new(1, 1, vec![[0.2, 0.3, 0.4, 1.]], [0.; 2], [1.; 2]).unwrap();
        let view = Viewport {
            width: 1,
            height: 1,
            origin: [20., 15.],
            density: 1.,
            magnification: 1e6,
            samples: 2,
        };
        let expected = c.render(&scene, &view, Interaction::default()).unwrap();
        let anchor = [1e14; 2];
        for effect in &mut c.effects {
            effect.rect[0] += anchor[0];
            effect.rect[1] += anchor[1];
        }
        let shifted = Viewport {
            origin: [anchor[0] + 20., anchor[1] + 15.],
            ..view
        };
        let actual = c
            .render_rebased(
                &scene.with_origin(anchor).unwrap(),
                &shifted,
                Interaction::default(),
                anchor,
                [0.; 2],
            )
            .unwrap();
        assert_eq!(actual, expected);
    }
}

impl Effect {
    /// Original immutable glass descriptor for host appearance routing.
    pub fn glass(&self) -> Glass {
        self.glass
    }
}

/// Explicit capture scale operands; the nonzero reciprocal branch is
/// instruction-derived, not independently exercised in retained public cases.
pub fn native_capture_scale(raw_layer_scale: f32, renderer_reciprocal: u32) -> Result<f32> {
    if !raw_layer_scale.is_finite() {
        return Err(Error("invalid capture scale operands"));
    }
    Ok(if renderer_reciprocal == 0 {
        f64::from(raw_layer_scale).clamp(0.01, 1.0) as f32
    } else {
        1.0f32 / renderer_reciprocal as f32
    })
}

/// Explicit resolved helper inputs; no texture identity or allocation inferred.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct CaptureDescriptorInput {
    pub raw_layer_scale: f32,
    pub renderer_reciprocal: u32,
    pub helper_width: u32,
    pub helper_height: u32,
    pub bounds: [i32; 4],
    pub radius: f64,
    pub other_radius: f64,
    pub readback_affine: [f64; 4],
    pub global_mip_gate: u8,
    pub surface_flags: u16,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct CaptureDescriptor {
    pub caller: BlurCallerResult,
    pub padded_bounds: [i32; 4],
}

/// Compose only the resolved native CPU helper and scale path.
pub fn native_capture_descriptor(c: CaptureDescriptorInput) -> Result<CaptureDescriptor> {
    let capture_scale = native_capture_scale(c.raw_layer_scale, c.renderer_reciprocal)?;
    let transform_scale = native_readback_transform_scale(c.readback_affine)?;
    let caller = native_blur_caller_with_gate(
        BlurCaller {
            helper_width: c.helper_width,
            helper_height: c.helper_height,
            radius: c.radius,
            other_radius: c.other_radius,
            capture_scale: f64::from(capture_scale),
            transform_scale,
        },
        c.global_mip_gate,
    )?;
    if caller.mip.surface_flags != u32::from(c.surface_flags) {
        return Err(Error("unqualified capture Surface flags"));
    }
    let helper = native_mip_capture_bounds(
        c.helper_width,
        c.helper_height,
        caller.radius_operand,
        caller.other_operand,
        c.bounds,
    )?;
    Ok(CaptureDescriptor {
        caller,
        padded_bounds: helper.padded_bounds,
    })
}

/// Local retained capture rectangle snapping in explicitly resolved Double grid
/// coordinates. This is not an allocation, source density or resource selector.
pub fn native_capture_grid_rect(
    bounds: [f64; 4],
    grid_step: f64,
    bypass: bool,
) -> Result<[f64; 4]> {
    if !finite(&bounds)
        || bounds.iter().any(|v| v.abs() >= f64::MAX)
        || bounds[2] <= 0.
        || bounds[3] <= 0.
        || !grid_step.is_finite()
        || grid_step <= 0.
    {
        return Err(Error("invalid resolved capture grid"));
    }
    if bypass || grid_step == 1. {
        return Ok(bounds);
    }
    let inv = 1. / grid_step;
    if !inv.is_finite() {
        return Err(Error("exhausted capture grid reciprocal"));
    }
    let [x, y, w, h] = if inv == 1. {
        bounds
    } else {
        bounds.map(|v| v * inv)
    };
    if !finite(&[x, y, w, h])
        || [x, y, w, h].iter().any(|v| v.abs() >= f64::MAX)
        || w <= 0.
        || h <= 0.
    {
        return Err(Error("exhausted capture grid rectangle"));
    }
    let sx = x.floor();
    let sy = y.floor();
    let sw = (x + w).ceil() - sx;
    let sh = (y + h).ceil() - sy;
    let out = [
        sx * grid_step,
        sy * grid_step,
        sw * grid_step,
        sh * grid_step,
    ];
    if !finite(&out) {
        return Err(Error("exhausted capture grid output"));
    }
    Ok(out)
}

/// Resolved Surface fields read by prepare_blur_mipmap, not Metal allocation
/// dimensions. Height is an independent earlier uint32 read, not a guessed
/// equality to the subsequently copied rectangle's height lane.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct CaptureSurfaceWords {
    pub gate_words: [u32; 2],
    pub height_word: u32,
    pub bounds: [i32; 4],
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct CaptureSurfaceDescriptorInput {
    pub surface: Option<CaptureSurfaceWords>,
    pub raw_layer_scale: f32,
    /// Actual pre-mipmap cache +0x1c word, independent of capture +0x18.
    pub pre_mipmap_scale: f64,
    pub renderer_reciprocal: u32,
    pub radius: f64,
    pub other_radius: f64,
    pub readback_affine: [f64; 4],
    pub global_mip_gate: u8,
    pub surface_flags: u16,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct CaptureSurfaceDescriptor {
    pub caller: BlurCallerResult,
    pub padded_bounds: [i32; 4],
    pub pre_mipmap_scale: f32,
}

/// Resolve the retained caller's early bypass gates and same-rectangle
/// helper input. None means no helper invocation on this admitted branch.
pub fn native_capture_surface_descriptor(
    c: CaptureSurfaceDescriptorInput,
) -> Result<Option<CaptureSurfaceDescriptor>> {
    let Some(surface) = c.surface else {
        return Ok(None);
    };
    if surface.gate_words.contains(&0) {
        return Ok(None);
    }
    let other = c.other_radius as f32;
    if !other.is_finite() || c.other_radius < 0. {
        return Err(Error("invalid resolved backdrop group other word"));
    }
    if other == 0. {
        return Ok(None);
    }
    let width = u32::try_from(surface.bounds[2])
        .map_err(|_| Error("invalid resolved capture Surface width"))?;
    let mut descriptor = native_capture_descriptor(CaptureDescriptorInput {
        raw_layer_scale: c.raw_layer_scale,
        renderer_reciprocal: c.renderer_reciprocal,
        helper_width: width,
        helper_height: surface.height_word,
        bounds: surface.bounds,
        radius: c.radius,
        other_radius: c.other_radius,
        readback_affine: c.readback_affine,
        global_mip_gate: c.global_mip_gate,
        surface_flags: c.surface_flags,
    })?;
    let resolved = native_resolved_blur(
        c.radius,
        ResolvedBlurContext {
            readback_affine: c.readback_affine,
            pre_mipmap_scale: c.pre_mipmap_scale,
            surface_flags: c.surface_flags,
        },
    )?;
    descriptor.caller.selected_surface_scale = resolved.selected_surface_scale;
    descriptor.caller.blur_word = resolved.blur_word;
    Ok(Some(CaptureSurfaceDescriptor {
        caller: descriptor.caller,
        padded_bounds: descriptor.padded_bounds,
        pre_mipmap_scale: resolved.capture_scale,
    }))
}

// Pass 15: bounded scalar arithmetic on explicit material extrema. The
// profile and dimensions are not inferred from activation or presentation.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct NativeMaterialScalars {
    pub style: Style,
    pub scheme: Scheme,
    pub profile: ContainerMaterialProfile,
    pub filter: ContainerFilterScalars,
    pub refraction_distance0: f64,
    pub refraction_distance1: f64,
    pub blur_distances: [f64; 5],
    pub blur_opacities: [f64; 5],
    pub refraction_opacity: f64,
    pub sdr_gradient_distances: [f64; 2],
    pub sdr_holding_tone_enabled: bool,
    pub sdr_holding_tone_white: f64,
    pub shadow_distance_offset: f64,
    pub face_opacity: f64,
    pub bleed_distances: [f64; 2],
    pub clamp_preserve_hue: bool,
    pub max_headroom: f64,
}
pub fn native_material_scalars(
    style: Style,
    scheme: Scheme,
    profile: ContainerMaterialProfile,
    lo: f64,
    hi: f64,
    display_scale: f64,
) -> Result<NativeMaterialScalars> {
    let active = profile == ContainerMaterialProfile::Active;
    if style == Style::Identity
        || !finite(&[lo, hi, display_scale])
        || lo < 0.
        || hi < lo
        || hi > 380.
        || !(0.625..=6.25).contains(&display_scale)
        || active && (lo < 8. || hi > 200. || display_scale != 2.)
    {
        return Err(Error("outside qualified material operands"));
    }
    let regular = style == Style::Regular;
    let t = ((hi - 48.) / 112.).clamp(0., 1.);
    let b = ((hi - 64.) / 96.).clamp(0., 1.);
    let shadow = if scheme == Scheme::Light {
        0.5f32
    } else {
        0.4f32
    };
    let bleed = if scheme == Scheme::Light {
        0.5f32
    } else {
        0.8f32
    };
    let filter = ContainerFilterScalars {
        min_dimension: lo,
        max_dimension: hi,
        blur_radius: if active {
            if regular {
                4. / 3. + (4. - 4. / 3.) * t
            } else {
                1.
            }
        } else {
            native_public_blur_radius(regular, [hi, hi])?
        },
        inner_amount: if lo == 0. {
            0.
        } else {
            ((if regular { -0.8 } else { -1. }) * lo).max(-60.)
        },
        inner_height: ((if regular { 0.25 } else { 0.36 }) * lo).min(20.),
        outer_amount: if active { 0.2 * hi } else { 0. },
        outer_height: if active { 0.125 * hi } else { 0. },
        bleed_amount: if regular { 0.35 * hi } else { 0. },
        bleed_height: if regular { 0.35 * hi } else { 0. },
        bleed_blur_radius: if active && regular && hi > 64. {
            0.7 * hi
        } else {
            0.
        },
        bleed_opacity: if active && regular {
            f64::from(bleed * (b as f32))
        } else {
            0.
        },
        shadow_amount: (0.625 * hi).min(75.),
        shadow_height: 0.4 * hi,
        shadow_radius: if active && regular { 24. } else { 0. },
        shadow_blur_radius: if active && regular && hi > 64. {
            40.
        } else {
            0.
        },
        shadow_opacity: if active && regular {
            f64::from(0.25f32 + (shadow - 0.25f32) * ((1. - t) as f32))
        } else {
            0.
        },
        shadow_vibrancy_contribution: if active && regular { b } else { 0. },
        sdr_shadow_opacity: if active {
            f64::from(0.08f32 + 0.16f32 * (t as f32))
        } else {
            0.
        },
        blur_distance0: if active { -0.5 * lo } else { 0. },
        blur_distance4: if active && regular { 0.2 * hi } else { 0. },
    };
    Ok(NativeMaterialScalars {
        style,
        scheme,
        profile,
        filter,
        refraction_distance0: -1.,
        refraction_distance1: 1. / display_scale - 1.,
        blur_distances: [
            filter.blur_distance0,
            if active { -1. } else { 0. },
            0.,
            0.,
            filter.blur_distance4,
        ],
        blur_opacities: [
            1.,
            if active { 0.5 } else { 1. },
            if active { 0.5 } else { 1. },
            1.,
            1.,
        ],
        refraction_opacity: if active && regular {
            f64::from(0.3f32)
        } else {
            0.
        },
        sdr_gradient_distances: if active { [-1., -0.5] } else { [0., 0.] },
        sdr_holding_tone_enabled: active,
        sdr_holding_tone_white: if active { f64::from(0.97f32) } else { 1. },
        shadow_distance_offset: 0.,
        face_opacity: 1.,
        bleed_distances: [1., 0.],
        clamp_preserve_hue: false,
        max_headroom: 9999.,
    })
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct NativeAppKitInactiveMaterial {
    pub frame: [f64; 4],
    pub material: NativeMaterialScalars,
    pub raw_layer_scale: f32,
    pub empty: bool,
}
/// Fresh hidden/non-key AppKit single-element material. Empty standardized
/// model rectangles are allowed, without implying a drawable capture.
pub fn native_appkit_inactive_material(
    style: Style,
    scheme: Scheme,
    rect: [f64; 4],
) -> Result<NativeAppKitInactiveMaterial> {
    let frame = native_public_standard_rect(rect)?;
    let d = frame[2].min(frame[3]);
    Ok(NativeAppKitInactiveMaterial {
        frame,
        material: native_material_scalars(
            style,
            scheme,
            ContainerMaterialProfile::Inactive,
            d,
            d,
            2.,
        )?,
        raw_layer_scale: if style == Style::Regular { 0.25 } else { 0.5 },
        empty: frame[2] == 0. || frame[3] == 0.,
    })
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct NativeMaterialBlurChainInput {
    pub radius: f64,
    pub other_radius: f64,
    pub raw_layer_scale: f32,
    pub renderer_reciprocal: u32,
    pub helper_width: u32,
    pub helper_height: u32,
    pub readback_affine: [f64; 4],
    pub global_mip_gate: u8,
    pub pre_mipmap_scale: Option<f64>,
    pub render_affine: Option<[f64; 4]>,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct NativeMaterialBlurChainResult {
    pub mip: MipSelection,
    pub factor: f32,
    pub radius_operand: f32,
    pub other_operand: f32,
    pub physical_radius: f64,
    pub group_radius: f32,
    pub group_other_radius: f32,
    pub capture_scale: f32,
    pub pre_mipmap_scale: f32,
    pub transform_scale: f64,
    pub render_transform_scale: f64,
    pub selected_surface_scale: f64,
    pub uniform_factor: f32,
    pub blur_word: f32,
    pub blur_word_bits: u32,
}
/// Explicit ordinary copy path, or a separate supplied pre-mipmap scale
/// for alternate writers. Helper dimensions/global gate remain operands.
pub fn native_material_blur_chain(
    c: NativeMaterialBlurChainInput,
) -> Result<NativeMaterialBlurChainResult> {
    if !c.radius.is_finite()
        || c.radius.is_sign_negative()
        || !c.other_radius.is_finite()
        || !((c.other_radius as f32) > 0.)
        || !((c.radius as f32).is_finite() && (c.other_radius as f32).is_finite())
    {
        return Err(Error("invalid ordinary material chain radius operands"));
    }
    let capture_scale = native_capture_scale(c.raw_layer_scale, c.renderer_reciprocal)?;
    let transform_scale = native_readback_transform_scale(c.readback_affine)?;
    let helper = native_blur_caller_with_gate(
        BlurCaller {
            helper_width: c.helper_width,
            helper_height: c.helper_height,
            radius: c.radius,
            other_radius: c.other_radius,
            capture_scale: f64::from(capture_scale),
            transform_scale,
        },
        c.global_mip_gate,
    )?;
    let resolved = native_resolved_blur(
        c.radius,
        ResolvedBlurContext {
            readback_affine: c.render_affine.unwrap_or(c.readback_affine),
            pre_mipmap_scale: c.pre_mipmap_scale.unwrap_or(f64::from(capture_scale)),
            surface_flags: helper.mip.surface_flags as u16,
        },
    )?;
    let uniform_factor =
        (resolved.transform_scale * resolved.selected_surface_scale) as f32 * 1.6f32;
    Ok(NativeMaterialBlurChainResult {
        mip: helper.mip,
        factor: helper.factor,
        radius_operand: helper.radius_operand,
        other_operand: helper.other_operand,
        physical_radius: c.radius,
        group_radius: c.radius as f32,
        group_other_radius: c.other_radius as f32,
        capture_scale,
        pre_mipmap_scale: resolved.capture_scale,
        transform_scale,
        render_transform_scale: resolved.transform_scale,
        selected_surface_scale: resolved.selected_surface_scale,
        uniform_factor,
        blur_word: resolved.blur_word,
        blur_word_bits: resolved.blur_word.to_bits(),
    })
}

/// Transport exactly the blur word without modifying any other byte. The
/// template is an independently resolved binding, not an automatic encoder.
pub fn native_bind_material_blur_word(template: &[u8], blur_word_bits: u32) -> Result<Vec<u8>> {
    if !matches!(template.len(), 224 | 264 | 272) || blur_word_bits > 0x7f7fffff {
        return Err(Error("invalid resolved blur binding"));
    }
    let mut out = template.to_vec();
    let offset = if out.len() == 224 { 40 } else { 88 };
    out[offset..offset + 4].copy_from_slice(&blur_word_bits.to_le_bytes());
    Ok(out)
}

// Resolved temporal orchestration for the existing finite spatial renderer.
// The host supplies monotonic elapsed time and observed transaction visits;
// no private animation selection, physical clock or presentation inference.
use crate::backdrop_feedback as temporal;
#[derive(Clone, Debug, PartialEq)]
pub enum ResolvedTemporalFamily {
    Cubic {
        controls: [f64; 4],
        duration: f64,
    },
    Circular {
        curve: temporal::ResolvedCircularKind,
        duration: f64,
    },
    Spring(temporal::ResolvedSpringParameters),
    /// Explicit analytic interpolating spring with admitted nonnegative wrapper clocks.
    Interpolating(temporal::ResolvedInterpolatingSpringParameters),
}
#[derive(Clone, Debug, PartialEq)]
pub struct ResolvedTemporalAnimation {
    pub family: ResolvedTemporalFamily,
    pub wrappers: Vec<temporal::ResolvedAnimationStackWrapper>,
}
/// The named public presets observed on the pinned native target. This
/// does not infer private control/context-specific selection.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ResolvedNativeAnimationPreset {
    Default,
    Spring,
    Smooth,
    Snappy,
    Bouncy,
    InteractiveSpring,
    Linear,
    EaseIn,
    EaseOut,
    EaseInOut,
}
pub fn resolved_native_animation_preset(
    preset: ResolvedNativeAnimationPreset,
) -> ResolvedTemporalAnimation {
    use ResolvedNativeAnimationPreset::*;
    let spring = |response, damping_fraction, blend_duration| {
        ResolvedTemporalFamily::Spring(temporal::ResolvedSpringParameters {
            response,
            damping_fraction,
            blend_duration,
        })
    };
    let cubic = |controls| ResolvedTemporalFamily::Cubic {
        controls,
        duration: 0.35,
    };
    let family = match preset {
        Default | Spring | Smooth => spring(0.5, 1., 0.),
        Snappy => spring(0.5, 0.85, 0.),
        Bouncy => spring(0.5, 0.7, 0.),
        InteractiveSpring => spring(0.15, 0.85, 0.25),
        Linear => cubic([0., 0., 1., 1.]),
        EaseIn => cubic([0.42, 0., 1., 1.]),
        EaseOut => cubic([0., 0., 0.58, 1.]),
        EaseInOut => cubic([0.42, 0., 0.58, 1.]),
    };
    ResolvedTemporalAnimation {
        family,
        wrappers: vec![],
    }
}
/// Concrete family descriptor read from an observed public native animation.
/// Cubic coefficients must reconstruct exactly before the resolved evaluator
/// is used; opaque or private control identities are not guessed.
#[derive(Clone, Debug, PartialEq)]
pub enum ResolvedNativeAnimationFamily {
    Default,
    Fluid(temporal::ResolvedSpringParameters),
    Cubic {
        coefficients: [f64; 6],
        duration: f64,
    },
    Circular {
        curve: temporal::ResolvedCircularKind,
        duration: f64,
    },
    Interpolating(temporal::ResolvedInterpolatingSpringParameters),
}
fn observed_cubic_controls(c: [f64; 6]) -> Result<[f64; 4]> {
    fn near(x: f64) -> [f64; 5] {
        [
            x,
            x.next_down(),
            x.next_up(),
            x.next_down().next_down(),
            x.next_up().next_up(),
        ]
    }
    fn axis(a: f64, b: f64, c: f64, lo: f64, hi: f64) -> Result<[f64; 2]> {
        if ![a, b, c].into_iter().all(f64::is_finite) {
            return Err(Error("invalid native cubic coefficients"));
        }
        for p in near(c / 3.) {
            for q in near(p + (b + c) / 3.) {
                if !(lo..=hi).contains(&p) || !(lo..=hi).contains(&q) {
                    continue;
                }
                let cc = 3. * p;
                let bb = 3. * (q - p) - cc;
                let aa = 1. - cc - bb;
                if [aa.to_bits(), bb.to_bits(), cc.to_bits()]
                    == [a.to_bits(), b.to_bits(), c.to_bits()]
                {
                    return Ok([p, q]);
                }
            }
        }
        Err(Error("unqualified native cubic coefficient reconstruction"))
    }
    let x = axis(c[0], c[1], c[2], 0., 1.)?;
    let y = axis(c[3], c[4], c[5], -4., 4.)?;
    Ok([x[0], y[0], x[1], y[1]])
}
pub fn resolved_native_animation_descriptor(
    family: ResolvedNativeAnimationFamily,
    wrappers: Vec<temporal::ResolvedAnimationStackWrapper>,
) -> Result<ResolvedTemporalAnimation> {
    let family = match family {
        ResolvedNativeAnimationFamily::Default => {
            resolved_native_animation_preset(ResolvedNativeAnimationPreset::Default).family
        }
        ResolvedNativeAnimationFamily::Fluid(p) => ResolvedTemporalFamily::Spring(p),
        ResolvedNativeAnimationFamily::Cubic {
            coefficients,
            duration,
        } => ResolvedTemporalFamily::Cubic {
            controls: observed_cubic_controls(coefficients)?,
            duration,
        },
        ResolvedNativeAnimationFamily::Circular { curve, duration } => {
            ResolvedTemporalFamily::Circular { curve, duration }
        }
        ResolvedNativeAnimationFamily::Interpolating(p) => ResolvedTemporalFamily::Interpolating(p),
    };
    let a = ResolvedTemporalAnimation { family, wrappers };
    temporal_validate(&a)?;
    Ok(a)
}
#[derive(Clone, Debug, PartialEq)]
pub struct ResolvedTemporalState {
    pub time: f64,
    pub dispatch_time: f64,
    pub position: f64,
    pub target: f64,
    pub origin: f64,
    pub start: f64,
    pub logical_complete: bool,
    pub finished: bool,
    pub animation: Option<ResolvedTemporalAnimation>,
    pub animation_id: Option<String>,
    /// Identity and clock of the last actual solver evaluation, retained
    /// across later finished-frame reads. On merge it identifies the old solver.
    pub sample_animation_id: Option<String>,
    pub sample_time: Option<f64>,
    pub child_time: Option<f64>,
    pub sampled_position: Option<f64>,
    pub child_position: Option<f64>,
    pub velocity: Option<f64>,
    pub velocity_singular: bool,
    pub event_id: u64,
    pub source_generation: Option<u64>,
    pub pending: Option<temporal::ResolvedScheduledInput>,
    pub values: Vec<String>,
    pub stack: temporal::ResolvedAnimationStackState,
    pub spring: temporal::ResolvedSpringState<1>,
}
#[derive(Clone, Debug)]
pub struct ResolvedTemporalVisit {
    pub event_id: u64,
    pub root: temporal::ResolvedAnimationTransaction,
    pub operations: Vec<temporal::ResolvedTraversalOperation>,
    pub target: f64,
    pub animations: Vec<(String, ResolvedTemporalAnimation)>,
    pub merge: bool,
}
fn temporal_scalar(x: f64) -> bool {
    x.is_finite() && x.abs() <= 1e6
}
pub fn resolved_temporal_zero(value: f64) -> Result<ResolvedTemporalState> {
    if !temporal_scalar(value) {
        return Err(Error("invalid temporal scalar"));
    }
    Ok(ResolvedTemporalState {
        time: 0.,
        dispatch_time: 0.,
        position: value,
        target: value,
        origin: value,
        start: 0.,
        logical_complete: false,
        finished: true,
        animation: None,
        animation_id: None,
        sample_animation_id: None,
        sample_time: None,
        child_time: None,
        sampled_position: None,
        child_position: None,
        velocity: None,
        velocity_singular: false,
        event_id: 0,
        source_generation: None,
        pending: None,
        values: vec![],
        stack: temporal::resolved_animation_stack_zero(),
        spring: temporal::resolved_spring_zero(temporal::ResolvedSpringKind::Scalar64)?,
    })
}
fn temporal_validate(a: &ResolvedTemporalAnimation) -> Result<()> {
    let ok = match a.family {
        ResolvedTemporalFamily::Cubic { controls, duration } => {
            duration.is_finite() && duration > 0. && controls.into_iter().all(f64::is_finite)
        }
        ResolvedTemporalFamily::Circular { duration, .. } => duration.is_finite() && duration > 0.,
        ResolvedTemporalFamily::Spring(p) => [p.response, p.damping_fraction, p.blend_duration]
            .into_iter()
            .all(|v| v.is_finite() && v >= 0.),
        ResolvedTemporalFamily::Interpolating(p) => {
            a.wrappers.iter().all(|w| match w {
                temporal::ResolvedAnimationStackWrapper::Delay(x)
                | temporal::ResolvedAnimationStackWrapper::Logical(x) => x.is_finite() && *x >= 0.,
                temporal::ResolvedAnimationStackWrapper::Speed(x) => x.is_finite() && *x > 0.,
                temporal::ResolvedAnimationStackWrapper::Repeat { count, .. } => {
                    count.is_none_or(|x| x <= 9007199254740991)
                }
            }) && [p.mass, p.stiffness, p.damping, p.initial_velocity]
                .into_iter()
                .all(f64::is_finite)
                && (0.125..=4.).contains(&p.mass)
                && (1. ..=500.).contains(&p.stiffness)
                && p.damping >= 0.
                && p.initial_velocity.abs() <= 6.
        }
    };
    if !ok || a.wrappers.len() > 64 {
        return Err(Error("invalid temporal animation"));
    }
    Ok(())
}
fn temporal_sample(mut s: ResolvedTemporalState, t: f64) -> Result<ResolvedTemporalState> {
    s.time = t;
    if s.finished {
        return Ok(s);
    }
    let a = s
        .animation
        .as_ref()
        .ok_or(Error("missing temporal animation"))?;
    let elapsed = t - s.start;
    let wrapped = !a.wrappers.is_empty();
    let (ct, mut logical) = if wrapped {
        let c = temporal::resolved_animation_stack_clock(&a.wrappers, s.stack, elapsed)?;
        (c.time, c.logical_complete)
    } else {
        (elapsed, s.logical_complete)
    };
    let kind = temporal::ResolvedSpringKind::Scalar64;
    let absolute = matches!(a.family, ResolvedTemporalFamily::Spring(_)) && !wrapped;
    let goal = [if absolute {
        s.target
    } else {
        s.target - s.origin
    }];
    let mut velocity = None;
    let mut velocity_singular = false;
    let mut child = match a.family {
        ResolvedTemporalFamily::Spring(p) => {
            s.spring.logical_complete = logical;
            s.spring = temporal::resolved_spring_advance(s.spring, p, goal, ct)?;
            logical = s.spring.logical_complete;
            velocity = Some(s.spring.velocity[0]);
            (!s.spring.finished).then_some(s.spring.position)
        }
        ResolvedTemporalFamily::Interpolating(p) => {
            let r = temporal::resolved_interpolating_spring(kind, p, goal, ct, logical)?;
            logical = r.logical_complete;
            r.position
        }
        ResolvedTemporalFamily::Cubic { controls, duration } => {
            temporal::resolved_cubic_animation(kind, controls, duration, goal, ct)?.position
        }
        ResolvedTemporalFamily::Circular { curve, duration } => {
            let r = temporal::resolved_circular_animation(kind, curve, duration, goal, ct)?;
            velocity = r.velocity.map(|v| v[0]);
            velocity_singular = r.velocity_singular;
            r.position
        }
    };
    let child_position = child.map(|p| p[0]);
    if wrapped {
        let r = temporal::resolved_animation_stack_advance(
            kind,
            &a.wrappers,
            s.stack,
            goal,
            elapsed,
            child,
            logical,
        )?;
        s.stack = r.state;
        child = r.position;
        logical = r.state.logical_complete;
        if r.reset_child {
            s.spring = temporal::resolved_spring_zero(kind)?;
        }
        velocity = None;
        velocity_singular = false;
    }
    s.finished = child.is_none();
    s.logical_complete = logical;
    s.sample_animation_id = s.animation_id.clone();
    s.sample_time = Some(t);
    s.child_time = Some(ct);
    s.child_position = child_position;
    s.sampled_position = child.map(|p| p[0]);
    s.velocity = velocity;
    s.velocity_singular = velocity_singular;
    s.position = child.map_or(s.target, |p| if absolute { p[0] } else { s.origin + p[0] });
    if !temporal_scalar(s.position) {
        return Err(Error("temporal position overflow"));
    }
    Ok(s)
}
pub fn resolved_temporal_step(
    state: &ResolvedTemporalState,
    time: f64,
    visit: Option<&ResolvedTemporalVisit>,
) -> Result<ResolvedTemporalState> {
    if ![time, state.time, state.dispatch_time, state.start]
        .into_iter()
        .all(f64::is_finite)
        || state.start < 0.
        || state.start > state.time
        || state.dispatch_time < 0.
        || !temporal_scalar(state.origin)
        || time < state.time.max(state.dispatch_time)
        || time > 1e6
        || !temporal_scalar(state.position)
        || !temporal_scalar(state.target)
    {
        return Err(Error("invalid resolved temporal clock/state"));
    }
    let Some(v) = visit else {
        return temporal_sample(state.clone(), time);
    };
    if !temporal_scalar(v.target)
        || !matches!(
            v.operations.last(),
            Some(temporal::ResolvedTraversalOperation::Checkpoint)
        )
    {
        return Err(Error("temporal visit requires terminal checkpoint"));
    }
    let path = temporal::resolved_animation_traversal(
        &state.values,
        v.root.clone(),
        v.event_id,
        &v.operations,
    )?;
    let selected = &path
        .checkpoints
        .last()
        .ok_or(Error("missing temporal checkpoint"))?
        .animation;
    if v.target == state.target {
        let mut next = if time == state.time {
            state.clone()
        } else {
            temporal_sample(state.clone(), time)?
        };
        next.values = path.values;
        next.event_id = v.event_id;
        return Ok(next);
    }
    let a = if let Some(id) = selected {
        let mut matches = v.animations.iter().filter(|x| &x.0 == id);
        let a = matches
            .next()
            .ok_or(Error("unresolved animation identity"))?
            .1
            .clone();
        if matches.next().is_some() {
            return Err(Error("duplicate animation identity"));
        }
        temporal_validate(&a)?;
        Some(a)
    } else {
        None
    };
    if v.merge {
        if state.finished {
            return Err(Error("merge requires active spring"));
        }
        let (Some(old), Some(new)) = (&state.animation, &a) else {
            return Err(Error("merge requires two springs"));
        };
        let (ResolvedTemporalFamily::Spring(p), ResolvedTemporalFamily::Spring(q)) =
            (&old.family, &new.family)
        else {
            return Err(Error("merge requires two springs"));
        };
        if !old.wrappers.is_empty() || !new.wrappers.is_empty() {
            return Err(Error("wrapped spring merge unqualified"));
        }
        let spring = temporal::resolved_spring_retarget(
            state.spring,
            *p,
            [state.target],
            *q,
            time - state.start,
        )?;
        let mut s = state.clone();
        s.time = time;
        s.position = spring.position[0];
        s.target = v.target;
        s.animation = a;
        s.sample_animation_id = state.animation_id.clone();
        s.animation_id = selected.clone();
        s.sample_time = Some(time);
        s.child_time = Some(time - state.start);
        s.child_position = Some(spring.position[0]);
        s.sampled_position = Some(spring.position[0]);
        s.velocity = Some(spring.velocity[0]);
        s.velocity_singular = false;
        s.spring = spring;
        s.logical_complete = spring.logical_complete;
        s.finished = false;
        s.values = path.values;
        s.event_id = v.event_id;
        return Ok(s);
    }
    let old = if time == state.time {
        state.clone()
    } else {
        temporal_sample(state.clone(), time)?
    };
    let Some(a) = a else {
        let mut s = resolved_temporal_zero(v.target)?;
        s.time = time;
        s.start = time;
        s.source_generation = state.source_generation;
        s.pending = state.pending.clone();
        s.dispatch_time = state.dispatch_time;
        s.values = path.values;
        s.event_id = v.event_id;
        return Ok(s);
    };
    let kind = temporal::ResolvedSpringKind::Scalar64;
    let spring = if matches!(a.family, ResolvedTemporalFamily::Spring(_)) && a.wrappers.is_empty() {
        temporal::resolved_spring_from_sample(kind, [old.position], 0., false)?
    } else {
        temporal::resolved_spring_zero(kind)?
    };
    let mut s = old;
    s.time = time;
    s.start = time;
    s.target = v.target;
    s.origin = s.position;
    s.animation = Some(a);
    s.animation_id = selected.clone();
    s.finished = false;
    s.logical_complete = false;
    s.stack = temporal::resolved_animation_stack_zero();
    s.spring = spring;
    s.values = path.values;
    s.event_id = v.event_id;
    temporal_sample(s, time)
}
#[derive(Clone, Debug)]
pub enum ResolvedTemporalDispatchAction {
    Write {
        event_id: u64,
        root: temporal::ResolvedAnimationTransaction,
        target: f64,
        values: Vec<String>,
    },
    Drain,
}
#[derive(Clone, Debug)]
pub struct ResolvedTemporalDispatchPlan {
    pub operations: Vec<temporal::ResolvedTraversalOperation>,
    pub animations: Vec<(String, ResolvedTemporalAnimation)>,
}
/// Explicit marked protocol and flush clock, not inferred unmarked identity.
pub fn resolved_temporal_dispatch(
    state: &ResolvedTemporalState,
    time: f64,
    action: ResolvedTemporalDispatchAction,
    plan: &ResolvedTemporalDispatchPlan,
) -> Result<ResolvedTemporalState> {
    use temporal::ResolvedTraversalOperation as Op;
    if ![time, state.time, state.dispatch_time]
        .into_iter()
        .all(f64::is_finite)
        || state.time < 0.
        || state.dispatch_time < 0.
        || time < state.time.max(state.dispatch_time)
        || time > 1e6
        || !matches!(plan.operations.last(), Some(Op::Checkpoint))
    {
        return Err(Error("invalid temporal dispatch"));
    }
    let count = plan
        .operations
        .iter()
        .filter(|x| matches!(x, Op::Implicit { .. }))
        .count();
    let action = match action {
        ResolvedTemporalDispatchAction::Write {
            event_id,
            root,
            target,
            values,
        } => {
            if !temporal_scalar(target) || values.len() != count {
                return Err(Error("invalid temporal scheduled target"));
            }
            temporal::ResolvedScheduleAction::Write(temporal::ResolvedScheduledInput {
                event_id,
                root,
                values,
                payload: format!("{:016x}", target.to_bits()),
            })
        }
        ResolvedTemporalDispatchAction::Drain => temporal::ResolvedScheduleAction::Drain,
    };
    let r = temporal::resolved_animation_schedule(state.pending.clone(), action)?;
    let mut next = state.clone();
    for v in r.visits {
        if v.values.len() != count
            || v.payload.len() != 16
            || !v
                .payload
                .bytes()
                .all(|c| c.is_ascii_hexdigit() && !c.is_ascii_uppercase())
        {
            return Err(Error("invalid scheduled temporal visit"));
        }
        let target = f64::from_bits(
            u64::from_str_radix(&v.payload, 16).map_err(|_| Error("invalid scheduled target"))?,
        );
        let mut values = v.values.iter();
        let operations = plan
            .operations
            .iter()
            .map(|o| match o {
                Op::Implicit { animation, .. } => Op::Implicit {
                    animation: animation.clone(),
                    value: values.next().unwrap().clone(),
                },
                _ => o.clone(),
            })
            .collect();
        next = resolved_temporal_step(
            &next,
            time,
            Some(&ResolvedTemporalVisit {
                event_id: v.event_id,
                root: v.root,
                operations,
                target,
                animations: plan.animations.clone(),
                merge: false,
            }),
        )?;
    }
    next.pending = r.pending;
    next.dispatch_time = time;
    Ok(next)
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ResolvedTemporalTrackKind {
    Coverage,
    Edr,
    SdfX,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ResolvedTemporalTrack {
    pub stage: usize,
    pub kind: ResolvedTemporalTrackKind,
    pub from: f64,
    pub to: f64,
}
pub fn resolved_temporal_spatial_stages(
    stages: &[crate::compositor::FiniteSpatialStage],
    tracks: &[ResolvedTemporalTrack],
    position: f64,
) -> Result<Vec<crate::compositor::FiniteSpatialStage>> {
    use crate::compositor::FiniteSpatialOperator::*;
    if stages.is_empty() || stages.len() > 32 || tracks.len() > 96 || !position.is_finite() {
        return Err(Error("invalid temporal spatial plan"));
    }
    let mut out = stages.to_vec();
    let p = position.clamp(0., 1.);
    let mut used = Vec::new();
    for t in tracks {
        if !t.from.is_finite() || !t.to.is_finite() || used.contains(&(t.stage, t.kind)) {
            return Err(Error("invalid or duplicate temporal track"));
        }
        let s = out
            .get_mut(t.stage)
            .ok_or(Error("invalid temporal stage"))?;
        used.push((t.stage, t.kind));
        let v = t.from + (t.to - t.from) * p;
        match t.kind {
            ResolvedTemporalTrackKind::Coverage => {
                if ![t.from, t.to].into_iter().all(|v| (0. ..=1.).contains(&v)) {
                    return Err(Error("invalid temporal coverage"));
                }
                let w = crate::output_color::half_bits(v);
                let e = (w >> 10) & 31;
                let m = (w & 1023) as f64;
                let c = if e == 0 {
                    m * 2f64.powi(-24)
                } else {
                    (1024. + m) * 2f64.powi(e as i32 - 25)
                };
                match &mut s.operator {
                    Mask { coverage } | Vibrancy { coverage, .. } => *coverage = c,
                    _ => return Err(Error("invalid temporal coverage stage")),
                }
            }
            ResolvedTemporalTrackKind::Edr => {
                if ![t.from, t.to].into_iter().all(|v| (1. ..=4.).contains(&v)) {
                    return Err(Error("invalid temporal EDR"));
                }
                match &mut s.operator {
                    Optical { edr_word, .. } => *edr_word = crate::output_color::half_bits(v),
                    _ => return Err(Error("invalid temporal EDR stage")),
                }
            }
            ResolvedTemporalTrackKind::SdfX => {
                if t.from.abs().max(t.to.abs()) > 8. || matches!(s.operator, Vibrancy { .. }) {
                    return Err(Error("invalid temporal geometry"));
                }
                s.sdf_rect[0] += v;
                s.sdf_rect[2] += v;
            }
        }
    }
    Ok(out)
}
#[derive(Clone, Debug)]
pub struct ResolvedTemporalFrame {
    pub rgba: Vec<Color>,
    pub state: ResolvedTemporalState,
    pub source_generation: u64,
    pub source_changed: bool,
    pub position_changed: bool,
    pub current_captures: usize,
    pub reused_prior_frame: bool,
}
impl Effect {
    /// Explicit resolved time -> transaction -> animation -> spatial operands.
    /// Conservative invalidation: no native cross-frame cache identity is assumed.
    #[allow(clippy::too_many_arguments)]
    pub fn render_resolved_temporal_frame(
        &self,
        sources: &[&[u16]],
        stages: &[crate::compositor::FiniteSpatialStage],
        tracks: &[ResolvedTemporalTrack],
        viewport: &Viewport,
        source_rect: [f64; 4],
        initial: &[u16],
        state: &ResolvedTemporalState,
        time: f64,
        visit: Option<&ResolvedTemporalVisit>,
        source_generation: u64,
    ) -> Result<ResolvedTemporalFrame> {
        if state.pending.is_some()
            || source_generation > 9_007_199_254_740_991
            || state
                .source_generation
                .is_some_and(|v| v > source_generation)
        {
            return Err(Error("invalid temporal source generation"));
        }
        let mut next = resolved_temporal_step(state, time, visit)?;
        next.source_generation = Some(source_generation);
        let stages = resolved_temporal_spatial_stages(stages, tracks, next.position)?;
        let current_captures = stages
            .iter()
            .filter(|s| {
                matches!(
                    s.operator,
                    crate::compositor::FiniteSpatialOperator::Optical {
                        source: crate::compositor::FiniteSpatialSource::Current(_),
                        ..
                    }
                )
            })
            .count();
        let rgba =
            self.render_air_finite_spatial_frame(sources, &stages, viewport, source_rect, initial)?;
        Ok(ResolvedTemporalFrame {
            rgba,
            source_generation,
            source_changed: state.source_generation != Some(source_generation),
            position_changed: next.position != state.position,
            state: next,
            current_captures,
            reused_prior_frame: false,
        })
    }
}
