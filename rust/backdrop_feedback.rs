//! Native 25F80 resolved callback arithmetic and default FluidSpring recurrence.
//! Upstream source footprint, vector transport and termination remain separate.
use crate::{native_filter::Matrix, public::Scheme, Error, Result};

#[derive(Clone, Copy, Debug)]
pub enum BackdropLumaInput<'a> {
    Bgra8([u8; 4]),
    RgbaSums { rgba: [f32; 4], scale: f32 },
    LumaAlphaTiles { tiles: &'a [[f32; 2]], scale: f32 },
}
fn word(v: f32) -> bool {
    v.is_finite() && v >= 0.
}
pub fn native_backdrop_luma(input: BackdropLumaInput<'_>) -> Result<f32> {
    let out = match input {
        BackdropLumaInput::Bgra8([b, g, r, a]) => {
            if a == 0 {
                return Ok(-1.);
            }
            let r = f32::from(r) * 0.2126_f32;
            let rg = f32::from(g).mul_add(0.7152_f32, r);
            (f32::from(b).mul_add(0.0722_f32, rg) / f32::from(a)).min(1.)
        }
        BackdropLumaInput::RgbaSums { rgba, scale } => {
            if !rgba.into_iter().all(word) || !word(scale) {
                return Err(Error("invalid native backdrop sum"));
            }
            let [r, g, b, a] = rgba.map(f64::from);
            if a == 0. {
                return Ok(-1.);
            }
            (((g.mul_add(0.7152, r * 0.2126) + b * 0.0722) * f64::from(scale)) / a) as f32
        }
        BackdropLumaInput::LumaAlphaTiles { tiles, scale } => {
            if tiles.len() % 8 != 0
                || tiles.len() > 65536
                || !word(scale)
                || !tiles.iter().flatten().copied().all(word)
            {
                return Err(Error("invalid native backdrop tile groups"));
            }
            let mut sums = [[0_f32; 2]; 8];
            for (i, v) in tiles.iter().enumerate() {
                sums[i % 8][0] += v[0];
                sums[i % 8][1] += v[1];
            }
            let reduce = |j: usize| {
                ((sums[0][j] + sums[5][j]) + (sums[1][j] + sums[4][j]))
                    + ((sums[3][j] + sums[7][j]) + (sums[2][j] + sums[6][j]))
            };
            let (l, a) = (reduce(0), reduce(1));
            if !l.is_finite() || !a.is_finite() {
                return Err(Error("native backdrop tile overflow"));
            }
            if a == 0. {
                return Ok(-1.);
            }
            (scale * l) / a
        }
    };
    if out.is_finite() {
        Ok(out)
    } else {
        Err(Error("native backdrop overflow"))
    }
}

pub fn native_backdrop_scheme(context: Scheme, current: Scheme, luminance: f32) -> Result<Scheme> {
    if !(0. ..=1.).contains(&luminance) {
        return Err(Error("invalid native backdrop luminance"));
    }
    let (lo, hi) = if context == Scheme::Light {
        (0.2_f32, 0.5_f32)
    } else {
        (0.6_f32, 0.9_f32)
    };
    Ok(if luminance < lo {
        Scheme::Dark
    } else if luminance > hi {
        Scheme::Light
    } else {
        current
    })
}

// Resolved coefficient arithmetic, independent of animation selection and vector merging.
fn resolved_spring_coefficients(
    response: f64,
    damping_fraction: f64,
    blend_duration: f64,
    blend_delta: f64,
    blend_start: f64,
    time: f64,
) -> Result<(f64, f64, f64)> {
    if ![
        response,
        damping_fraction,
        blend_duration,
        blend_delta,
        blend_start,
        time,
    ]
    .into_iter()
    .all(f64::is_finite)
        || response < 0.
        || damping_fraction < 0.
        || blend_duration < 0.
    {
        return Err(Error("invalid resolved spring coefficients"));
    }
    let effective = if blend_duration > 0. && blend_delta != 0. {
        let t = ((time - blend_start) / blend_duration).clamp(0., 1.);
        response + blend_delta * (1. - t * t * (3. - (t + t)))
    } else {
        response
    };
    let w = if effective > 0. {
        2. * std::f64::consts::PI / effective
    } else {
        f64::INFINITY
    };
    let k = (w * w).min(f64::from_bits(0x40e5_f8ff_ffff_ffff));
    let c = -damping_fraction * (2. * k.sqrt());
    if !effective.is_finite() || !c.is_finite() {
        return Err(Error("resolved spring coefficient overflow"));
    }
    Ok((effective, k, c))
}

// Native explicit completion gate for the concrete active Float32 scalar lane.
// Other vector components and AnimationContext.shouldFinishEarly are not inferred.
fn resolved_scalar_spring_finished(
    delta: f32,
    position: f32,
    velocity: f32,
    acceleration: f32,
) -> bool {
    let norm = |x: f32| f64::from(x * x);
    if norm(velocity).max(norm(acceleration)) > 0.0036 {
        return false;
    }
    let tolerance = norm(delta * 0.01_f32);
    tolerance <= 0. || norm(delta - position) <= tolerance
}

/// Supported resolved native vector domains. These are not private
/// DesignLibrary material payloads or an automatic animation producer.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ResolvedSpringKind {
    Scalar32,
    Scalar64,
    Pair64,
}
impl ResolvedSpringKind {
    fn width(self) -> usize {
        if self == Self::Pair64 {
            4
        } else {
            1
        }
    }
    fn round(self, x: f64) -> f64 {
        if self == Self::Scalar32 {
            f64::from(x as f32)
        } else {
            x
        }
    }
    fn norm<const N: usize>(self, x: [f64; N]) -> f64 {
        if self == Self::Pair64 {
            (x[0] * x[0] + x[1] * x[1]) + (x[2] * x[2] + x[3] * x[3])
        } else {
            self.round(x[0] * x[0])
        }
    }
}
/// Caller-resolved opaque sparse equality labels. The output is sorted
/// by interchange label, not the native hash table's slot order.
fn material_sparse(entries: &[(u64, f64)]) -> Result<std::collections::BTreeMap<u64, f64>> {
    if entries.len() > 4096 {
        return Err(Error("invalid resolved material sparse vector"));
    }
    let mut m = std::collections::BTreeMap::new();
    for &(key, value) in entries {
        if key > 9_007_199_254_740_991
            || !value.is_finite()
            || value == 0.
            || m.insert(key, value).is_some()
        {
            return Err(Error("invalid resolved sparse entry"));
        }
    }
    Ok(m)
}
pub fn resolved_material_sparse_combine(
    lhs: &[(u64, f64)],
    rhs: &[(u64, f64)],
    subtract: bool,
) -> Result<Vec<(u64, f64)>> {
    let mut a = material_sparse(lhs)?;
    let b = material_sparse(rhs)?;
    for (key, value) in b {
        let old = a.get(&key).copied().unwrap_or(0.);
        let v = if subtract { old - value } else { old + value };
        if !v.is_finite() {
            return Err(Error("material sparse overflow"));
        }
        if v == 0. {
            a.remove(&key);
        } else {
            a.insert(key, v);
        }
    }
    if a.len() > 4096 {
        return Err(Error("resolved sparse extent overflow"));
    }
    Ok(a.into_iter().collect())
}
pub fn resolved_material_sparse_scale(
    entries: &[(u64, f64)],
    factor: f64,
) -> Result<Vec<(u64, f64)>> {
    let mut a = material_sparse(entries)?;
    if !factor.is_finite() || factor == 0. {
        return Err(Error("unqualified material sparse scale"));
    }
    for v in a.values_mut() {
        *v *= factor;
        if !v.is_finite() || *v == 0. {
            return Err(Error("unqualified material sparse scale result"));
        }
    }
    Ok(a.into_iter().collect())
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ResolvedMaterialNorm {
    pub partial: f64,
    pub total: f64,
}
/// Native mixed norm join, explicit extra norm and native sparse slot order.
/// Nonzero private pair and extra-payload arithmetic remain unqualified.
pub fn resolved_material_norm(
    scalar: f32,
    pair: [f64; 2],
    ordered_sparse: &[f64],
    extra_norm: f64,
) -> Result<ResolvedMaterialNorm> {
    if !scalar.is_finite()
        || !pair.into_iter().all(f64::is_finite)
        || ordered_sparse.len() > 4096
        || !ordered_sparse.iter().all(|x| x.is_finite() && *x != 0.)
        || !extra_norm.is_finite()
        || extra_norm < 0.
    {
        return Err(Error("invalid resolved material norm"));
    }
    let mut partial = f64::from(scalar * scalar);
    for &v in ordered_sparse {
        partial += v * v;
    }
    partial += pair[0] * pair[0] + pair[1] * pair[1];
    let total = partial + extra_norm;
    if !total.is_finite() {
        return Err(Error("material norm overflow"));
    }
    Ok(ResolvedMaterialNorm { partial, total })
}

/// Concrete resolved native HDR color vector. Four Float32 arithmetic
/// lanes and one metadata lane; metadata max is instruction-derived.
pub fn resolved_material_hdr_combine(
    lhs: [f32; 5],
    rhs: [f32; 5],
    subtract: bool,
) -> Result<[f32; 5]> {
    if !lhs.into_iter().chain(rhs).all(f32::is_finite) {
        return Err(Error("invalid resolved HDR payload"));
    }
    let result = std::array::from_fn(|i| {
        if i == 4 {
            if lhs[i] > rhs[i] {
                lhs[i]
            } else {
                rhs[i]
            }
        } else if subtract {
            lhs[i] - rhs[i]
        } else {
            lhs[i] + rhs[i]
        }
    });
    if !result.into_iter().all(f32::is_finite) {
        return Err(Error("HDR arithmetic overflow"));
    }
    Ok(result)
}
pub fn resolved_material_hdr_scale(color: [f32; 5], factor: f64) -> Result<[f32; 5]> {
    let k = factor as f32;
    if !color.into_iter().all(f32::is_finite) || !factor.is_finite() || !k.is_finite() {
        return Err(Error("invalid HDR scale"));
    }
    let result = std::array::from_fn(|i| if i == 4 { color[i] } else { color[i] * k });
    if !result.into_iter().all(f32::is_finite) {
        return Err(Error("HDR scale overflow"));
    }
    Ok(result)
}
/// Ordered extra HDR color norm reduction; native slot order supplied
/// by caller. Fourth and third squares group before the other two.
pub fn resolved_material_hdr_norm(ordered_colors: &[[f32; 5]]) -> Result<f64> {
    if ordered_colors.len() > 4096 {
        return Err(Error("invalid resolved HDR norm"));
    }
    let mut total = 0.;
    for color in ordered_colors {
        if !color.iter().all(|x| x.is_finite()) {
            return Err(Error("invalid resolved HDR payload"));
        }
        let a: [f64; 4] = std::array::from_fn(|i| f64::from(color[i] * color[i]));
        total += ((a[2] + a[3]) + a[1]) + a[0];
    }
    if !total.is_finite() {
        return Err(Error("HDR norm overflow"));
    }
    Ok(total)
}

// Default observed signed cube-root LMS color-animation branch.
// Exact native Float32 constants; the platform powf result is bounded.
const HDR_LMS: [f32; 14] = [
    f32::from_bits(0x3ed30eb1),
    f32::from_bits(0x3e58fd3b),
    f32::from_bits(0x3f094d17),
    f32::from_bits(0x3f2e4253),
    f32::from_bits(0x3d52b909),
    f32::from_bits(0x3ddbf2f0),
    f32::from_bits(0x3fa25c2d),
    f32::from_bits(0x4053b18c),
    f32::from_bits(0x408274ab),
    f32::from_bits(0x40270644),
    f32::from_bits(0x3e6c8362),
    f32::from_bits(0x3eaec16a),
    f32::from_bits(0xbb897f53),
    f32::from_bits(0x3f34133e),
];
pub fn resolved_material_hdr_encode(
    linear_rgba: [f32; 4],
    headroom: Option<f32>,
) -> Result<[f32; 5]> {
    if !linear_rgba.into_iter().all(f32::is_finite) || headroom.is_some_and(|h| !h.is_finite()) {
        return Err(Error("invalid resolved HDR color"));
    }
    let [r, g, b, a] = linear_rgba;
    let c = HDR_LMS;
    let x = (r * c[0] + g * c[2]) + b * c[4];
    let y = (r * c[1] + g * c[3]) + b * c[5];
    let z = (r * f32::from_bits(0x3db4d7ec) + g * f32::from_bits(0x3e903d74))
        + b * f32::from_bits(0x3f214649);
    let root = |t: f32| (t.abs().powf(f32::from_bits(0x3eaaaaab)).copysign(t) * a) * 128.;
    let result = [root(x), root(y), root(z), a * 128., headroom.unwrap_or(0.)];
    if !result.into_iter().all(f32::is_finite) {
        return Err(Error("HDR encoding overflow"));
    }
    Ok(result)
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ResolvedMaterialHDRColor {
    pub linear_rgba: [f32; 4],
    pub headroom: Option<f32>,
}
pub fn resolved_material_hdr_decode(payload: [f32; 5]) -> Result<ResolvedMaterialHDRColor> {
    if !payload.into_iter().all(f32::is_finite) {
        return Err(Error("invalid resolved HDR payload"));
    }
    let a = payload[3] / 128.;
    let mut v = [payload[0] / 128., payload[1] / 128., payload[2] / 128.];
    if a != 0. {
        let reciprocal = 1. / a;
        if !reciprocal.is_finite() {
            return Err(Error("HDR reciprocal overflow"));
        }
        v = v.map(|x| x * reciprocal);
    }
    let [x, y, z] = v.map(|t| t * (t * t));
    let c = HDR_LMS;
    let r = (x * c[8] - y * c[7]) + z * c[10];
    let g = (y * c[9] - x * c[6]) - z * c[11];
    let b = z * f32::from_bits(0x3fda931e) + (x * c[12] - y * c[13]);
    let linear_rgba = [r, g, b, a];
    if !linear_rgba.into_iter().all(f32::is_finite) {
        return Err(Error("HDR decoding overflow"));
    }
    Ok(ResolvedMaterialHDRColor {
        linear_rgba,
        headroom: (payload[4] > 0.).then_some(payload[4]),
    })
}

/// Canonical style-key field words, not a native hash or table slot.
pub type ResolvedMaterialStyleKey = [u8; 31];
fn material_style_key_valid(key: &ResolvedMaterialStyleKey) -> bool {
    matches!(key[0], 1 | 3)
        && key[1] == 0
        && key[2] <= 2
        && key[19] <= 4
        && key[20] <= 2
        && key[21] <= 2
        && key[30] <= 1
}
/// Project the 49-byte resolved style descriptor, ignoring native padding.
pub fn resolved_material_style_key(descriptor: &[u8; 49]) -> Result<ResolvedMaterialStyleKey> {
    if descriptor[1..12].iter().any(|&x| x != 0) || descriptor[12] != 192 {
        return Err(Error("unsupported native Base payload"));
    }
    let mut key = [0; 31];
    key[0] = descriptor[0];
    key[1..3].copy_from_slice(&descriptor[13..15]);
    key[3..22].copy_from_slice(&descriptor[16..35]);
    key[22..31].copy_from_slice(&descriptor[40..49]);
    if !material_style_key_valid(&key) {
        return Err(Error("unsupported resolved style key fields"));
    }
    Ok(key)
}
pub fn resolved_material_style_combine(
    lhs: &[(ResolvedMaterialStyleKey, f64)],
    rhs: &[(ResolvedMaterialStyleKey, f64)],
    subtract: bool,
) -> Result<Vec<(ResolvedMaterialStyleKey, f64)>> {
    fn map(
        entries: &[(ResolvedMaterialStyleKey, f64)],
    ) -> Result<std::collections::BTreeMap<ResolvedMaterialStyleKey, f64>> {
        if entries.len() > 4096 {
            return Err(Error("invalid style mix"));
        }
        let mut m = std::collections::BTreeMap::new();
        for &(key, value) in entries {
            if !material_style_key_valid(&key)
                || !value.is_finite()
                || value == 0.
                || m.insert(key, value).is_some()
            {
                return Err(Error("invalid resolved style entry"));
            }
        }
        Ok(m)
    }
    let mut a = map(lhs)?;
    let b = map(rhs)?;
    for (key, value) in b {
        let old = a.get(&key).copied().unwrap_or(0.);
        let v = if subtract { old - value } else { old + value };
        if !v.is_finite() {
            return Err(Error("style coefficient overflow"));
        }
        if v == 0. {
            a.remove(&key);
        } else {
            a.insert(key, v);
        }
    }
    if a.len() > 4096 {
        return Err(Error("style mix extent overflow"));
    }
    Ok(a.into_iter().collect())
}

/// Exact observed linear P3 matrix, with separate Float32 operations.
pub fn resolved_material_linear_p3(rgb: [f32; 3]) -> Result<[f32; 3]> {
    if !rgb.into_iter().all(f32::is_finite) {
        return Err(Error("invalid linear P3 input"));
    }
    let m = [
        0x3f9cc986, 0xbe6617c2, 0, 0xbd2c0831, 0x3f855cfb, 0, 0xbca161e5, 0xbda0f909, 0x3f8c87fd,
    ]
    .map(f32::from_bits);
    let out = std::array::from_fn(|i| {
        let j = i * 3;
        let rg = (m[j] * rgb[0]) + (m[j + 1] * rgb[1]);
        if i == 2 {
            rg + (m[j + 2] * rgb[2])
        } else {
            rg
        }
    });
    if !out.into_iter().all(f32::is_finite) {
        return Err(Error("P3 conversion overflow"));
    }
    Ok(out)
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ResolvedMaterialColorSpace {
    Srgb,
    Linear,
    P3,
}
/// Explicit public color resolution, not automatic environment selection.
pub fn resolved_material_color(
    space: ResolvedMaterialColorSpace,
    rgba: [f32; 4],
    opacity_factors: &[f32],
    headroom: Option<f32>,
) -> Result<ResolvedMaterialHDRColor> {
    if !rgba.into_iter().all(f32::is_finite)
        || opacity_factors.len() > 4096
        || !opacity_factors.iter().all(|x| x.is_finite())
        || headroom.is_some_and(|x| !x.is_finite())
    {
        return Err(Error("invalid resolved material color"));
    }
    let transfer = |x: f32| {
        let a = x.abs();
        // The observed target uses a rounded reciprocal and separate
        // Float32 affine steps. Use the recovered 25F80 positive-normal
        // powf branch rather than the host power function.
        let v = if a <= f32::from_bits(0x3d25aee6) {
            a * f32::from_bits(0x3d9e8391)
        } else {
            native_positive_normal_powf(
                a * f32::from_bits(0x3f72a76f) + f32::from_bits(0x3d55891a),
                f32::from_bits(0x4019999a),
            )
        };
        v.copysign(x)
    };
    let mut rgb = [rgba[0], rgba[1], rgba[2]];
    if space != ResolvedMaterialColorSpace::Linear {
        rgb = rgb.map(transfer);
    }
    if space == ResolvedMaterialColorSpace::P3 {
        rgb = resolved_material_linear_p3(rgb)?;
    }
    let mut a = rgba[3];
    for &v in opacity_factors {
        a *= v;
        if !a.is_finite() {
            return Err(Error("opacity overflow"));
        }
    }
    let linear_rgba = [rgb[0], rgb[1], rgb[2], a];
    if !linear_rgba.into_iter().all(f32::is_finite) {
        return Err(Error("color resolution overflow"));
    }
    Ok(ResolvedMaterialHDRColor {
        linear_rgba,
        headroom,
    })
}

/// Explicit UnitPoint animation coordinates, scaled by 128.
pub fn resolved_material_focus_encode(point: [f64; 2]) -> Result<[f64; 2]> {
    if !point.into_iter().all(f64::is_finite) {
        return Err(Error("invalid resolved focus point"));
    }
    let out = point.map(|x| x * 128.);
    if !out.into_iter().all(f64::is_finite) {
        return Err(Error("focus coordinate overflow"));
    }
    Ok(out)
}
pub fn resolved_material_focus_decode(payload: [f64; 2]) -> Result<[f64; 2]> {
    if !payload.into_iter().all(f64::is_finite) {
        return Err(Error("invalid resolved focus payload"));
    }
    Ok(payload.map(|x| x / 128.))
}

/// Concrete resolved material vector. Canonical sorted interchange entries
/// are not native dictionary traversal order. Tint labels
/// are caller-resolved equality identities, never native pointer values.
/// Pair arithmetic is composed from the public UnitPoint contract; the
/// nonzero private focus producer and arbitrary extra dictionaries are open.
#[derive(Clone, Debug, PartialEq)]
pub struct ResolvedMaterialVector {
    pub scalar: f32,
    pub pair: [f64; 2],
    pub styles: Vec<(ResolvedMaterialStyleKey, f64)>,
    pub tints: Vec<(u64, [f32; 5])>,
}

/// Explicit field-level transport to resolved colors and UnitPoint.
#[derive(Clone, Debug, PartialEq)]
pub struct ResolvedMaterialVectorFields {
    pub scalar: f32,
    pub focus: [f64; 2],
    pub styles: Vec<(ResolvedMaterialStyleKey, f64)>,
    pub tints: Vec<(u64, ResolvedMaterialHDRColor)>,
}

impl ResolvedMaterialVector {
    fn validate(&self) -> Result<()> {
        if !self.scalar.is_finite()
            || !self.pair.into_iter().all(f64::is_finite)
            || self.styles.len() > 4096
            || self.tints.len() > 4096
        {
            return Err(Error("invalid resolved material vector"));
        }
        resolved_material_style_combine(&self.styles, &[], false)?;
        let mut keys = std::collections::BTreeSet::new();
        for (key, payload) in &self.tints {
            if *key > 9_007_199_254_740_991
                || !payload.iter().all(|v| v.is_finite())
                || !keys.insert(*key)
            {
                return Err(Error("invalid resolved tint entry"));
            }
        }
        Ok(())
    }

    /// Construct the resolved vector from explicit semantic style entries,
    /// UnitPoint and resolved linear HDR colors. No automatic key creation.
    pub fn from_resolved(
        scalar: f32,
        focus: [f64; 2],
        styles: Vec<(ResolvedMaterialStyleKey, f64)>,
        tints: &[(u64, ResolvedMaterialHDRColor)],
    ) -> Result<Self> {
        if tints.len() > 4096 {
            return Err(Error("invalid resolved tint extent"));
        }
        let mut result = Self {
            scalar,
            pair: resolved_material_focus_encode(focus)?,
            styles: resolved_material_style_combine(&styles, &[], false)?,
            tints: tints
                .iter()
                .map(|(key, color)| {
                    Ok((
                        *key,
                        resolved_material_hdr_encode(color.linear_rgba, color.headroom)?,
                    ))
                })
                .collect::<Result<Vec<_>>>()?,
        };
        result.validate()?;
        result.tints.sort_unstable_by_key(|e| e.0);
        Ok(result)
    }

    pub fn decoded_tints(&self) -> Result<Vec<(u64, ResolvedMaterialHDRColor)>> {
        self.validate()?;
        let mut colors = self
            .tints
            .iter()
            .map(|(key, value)| Ok((*key, resolved_material_hdr_decode(*value)?)))
            .collect::<Result<Vec<_>>>()?;
        colors.sort_unstable_by_key(|e| e.0);
        Ok(colors)
    }

    /// Decode the explicit typed lanes; this does not select a private
    /// style, key, focus event or optical binding.
    pub fn to_resolved(&self) -> Result<ResolvedMaterialVectorFields> {
        Ok(ResolvedMaterialVectorFields {
            scalar: self.scalar,
            focus: resolved_material_focus_decode(self.pair)?,
            styles: resolved_material_style_combine(&self.styles, &[], false)?,
            tints: self.decoded_tints()?,
        })
    }

    /// Exact finite sparse/scalar and observed keyed HDR arithmetic.
    /// Keep zero HDR lanes: metadata and dictionary presence are not zero.
    pub fn combine(&self, rhs: &Self, subtract: bool) -> Result<Self> {
        self.validate()?;
        rhs.validate()?;
        let combine = |a: f64, b: f64| if subtract { a - b } else { a + b };
        let mut tints: std::collections::BTreeMap<_, _> = self.tints.iter().copied().collect();
        for &(key, value) in &rhs.tints {
            let old = tints.get(&key).copied().unwrap_or([0.; 5]);
            tints.insert(key, resolved_material_hdr_combine(old, value, subtract)?);
        }
        let out = Self {
            scalar: if subtract {
                self.scalar - rhs.scalar
            } else {
                self.scalar + rhs.scalar
            },
            pair: std::array::from_fn(|i| combine(self.pair[i], rhs.pair[i])),
            styles: resolved_material_style_combine(&self.styles, &rhs.styles, subtract)?,
            tints: tints.into_iter().collect(),
        };
        out.validate()?;
        Ok(out)
    }

    /// Finite nonzero scale; reject sparse zero/underflow as before.
    pub fn scale(&self, factor: f64) -> Result<Self> {
        self.validate()?;
        if !factor.is_finite() || factor == 0. || !(factor as f32).is_finite() {
            return Err(Error("unqualified material vector scale"));
        }
        let mut out = Self {
            scalar: self.scalar * factor as f32,
            pair: self.pair.map(|v| v * factor),
            styles: self
                .styles
                .iter()
                .map(|&(key, value)| (key, value * factor))
                .collect(),
            tints: self
                .tints
                .iter()
                .map(|(key, value)| Ok((*key, resolved_material_hdr_scale(*value, factor)?)))
                .collect::<Result<Vec<_>>>()?,
        };
        out.validate()?;
        out.styles.sort_unstable_by_key(|e| e.0);
        out.tints.sort_unstable_by_key(|e| e.0);
        Ok(out)
    }

    /// Caller supplies actual observed order as exact key permutations.
    /// No hash-table slot allocation or traversal order is inferred.
    pub fn norm(
        &self,
        style_order: &[ResolvedMaterialStyleKey],
        tint_order: &[u64],
    ) -> Result<ResolvedMaterialNorm> {
        self.validate()?;
        fn ordered<K: Ord + Copy, V: Copy>(entries: &[(K, V)], order: &[K]) -> Result<Vec<V>> {
            if entries.len() != order.len() {
                return Err(Error("invalid material slot order"));
            }
            let mut map: std::collections::BTreeMap<K, V> = entries.iter().copied().collect();
            order
                .iter()
                .map(|k| map.remove(k).ok_or(Error("invalid material slot order")))
                .collect()
        }
        let sparse = ordered(&self.styles, style_order)?;
        let colors = ordered(&self.tints, tint_order)?;
        resolved_material_norm(
            self.scalar,
            self.pair,
            &sparse,
            resolved_material_hdr_norm(&colors)?,
        )
    }
}

/// Native resolved wrapper clock, in construction order (inner to outer).
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum ResolvedAnimationWrapper {
    Delay(f64),
    Speed(f64),
    Logical(f64),
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ResolvedAnimationClock {
    pub time: f64,
    pub logical_complete: bool,
    pub logical_override: Option<bool>,
    pub delegates_velocity: bool,
    pub delegates_merge: bool,
}
pub fn resolved_animation_clock(
    wrappers: &[ResolvedAnimationWrapper],
    elapsed: f64,
    logical_complete: bool,
) -> Result<ResolvedAnimationClock> {
    if wrappers.is_empty() || wrappers.len() > 64 || !elapsed.is_finite() {
        return Err(Error("invalid animation wrapper clock"));
    }
    let mut time = elapsed;
    let mut logical_override = None;
    for w in wrappers.iter().rev() {
        match *w {
            ResolvedAnimationWrapper::Delay(v) if v.is_finite() => time = (time - v).max(0.),
            ResolvedAnimationWrapper::Speed(v) if v.is_finite() => time *= v,
            ResolvedAnimationWrapper::Logical(v) if v.is_finite() => {
                if logical_override.is_none() {
                    logical_override = Some(logical_complete || time >= v);
                }
            }
            _ => return Err(Error("invalid animation wrapper")),
        }
        if !time.is_finite() {
            return Err(Error("animation clock overflow"));
        }
    }
    Ok(ResolvedAnimationClock {
        time,
        logical_complete,
        logical_override,
        delegates_velocity: false,
        delegates_merge: false,
    })
}
pub fn resolved_animation_clock_complete(
    clock: ResolvedAnimationClock,
    child_logical_complete: bool,
) -> bool {
    clock.logical_override.unwrap_or(child_logical_complete)
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ResolvedRepeatState {
    pub start: f64,
    pub last_time: f64,
    pub cycle: u64,
    pub logical_complete: bool,
    pub finished: bool,
}
pub fn resolved_repeat_zero() -> ResolvedRepeatState {
    ResolvedRepeatState {
        start: 0.,
        last_time: 0.,
        cycle: 0,
        logical_complete: false,
        finished: false,
    }
}
fn validate_repeat(state: ResolvedRepeatState, elapsed: f64) -> Result<()> {
    if ![state.start, state.last_time, elapsed]
        .into_iter()
        .all(f64::is_finite)
        || state.start < 0.
        || state.last_time < state.start
        || elapsed < state.last_time
        || elapsed > 1e6
        || state.cycle > 9_007_199_254_740_991
        || state.finished
    {
        return Err(Error("invalid or completed repeat state"));
    }
    Ok(())
}
pub fn resolved_repeat_clock(
    state: ResolvedRepeatState,
    elapsed: f64,
) -> Result<ResolvedAnimationClock> {
    validate_repeat(state, elapsed)?;
    Ok(ResolvedAnimationClock {
        time: elapsed - state.start,
        logical_complete: state.logical_complete,
        logical_override: None,
        delegates_velocity: false,
        delegates_merge: false,
    })
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ResolvedRepeatStep<const N: usize> {
    pub state: ResolvedRepeatState,
    pub position: Option<[f64; N]>,
    pub reset_child: bool,
    pub velocity: Option<[f64; N]>,
}
#[allow(clippy::too_many_arguments)]
pub fn resolved_repeat_advance<const N: usize>(
    kind: ResolvedSpringKind,
    mut state: ResolvedRepeatState,
    count: Option<u64>,
    autoreverses: bool,
    target: [f64; N],
    elapsed: f64,
    child_position: Option<[f64; N]>,
    child_logical_complete: bool,
) -> Result<ResolvedRepeatStep<N>> {
    validate_repeat(state, elapsed)?;
    if N != kind.width()
        || count.is_some_and(|n| n > 9_007_199_254_740_991)
        || !target
            .into_iter()
            .all(|x| x.is_finite() && kind.round(x) == x)
        || child_position
            .is_some_and(|p| !p.into_iter().all(|x| x.is_finite() && kind.round(x) == x))
    {
        return Err(Error("invalid repeat sample"));
    }
    let reversed = autoreverses && state.cycle % 2 == 1;
    let mut reset_child = false;
    let position = if let Some(child) = child_position {
        Some(if reversed {
            std::array::from_fn(|i| kind.round(target[i] - child[i]))
        } else {
            child
        })
    } else {
        if state.cycle == 9_007_199_254_740_991 {
            return Err(Error("repeat cycle overflow"));
        }
        state.cycle += 1;
        state.start = elapsed;
        state.finished = count.is_some_and(|n| state.cycle >= n.max(1));
        reset_child = !state.finished;
        if state.finished {
            None
        } else {
            Some(if reversed { [0.; N] } else { target })
        }
    };
    if position.is_some_and(|p| !p.into_iter().all(f64::is_finite)) {
        return Err(Error("repeat position overflow"));
    }
    state.last_time = elapsed;
    state.logical_complete = child_logical_complete;
    Ok(ResolvedRepeatStep {
        state,
        position,
        reset_child,
        velocity: None,
    })
}
/// An explicit wrapper stack sharing the repeat AnimationStateKey within one
/// native context. Construction order is inner to outer. A nested repeat
/// reads the same incoming start/cycle; on child nil its write occurs during
/// unwind, and an outer nil transition may overwrite an inner write.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum ResolvedAnimationStackWrapper {
    Delay(f64),
    Speed(f64),
    Logical(f64),
    Repeat {
        count: Option<u64>,
        autoreverses: bool,
    },
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ResolvedAnimationStackState {
    pub start: f64,
    pub last_time: f64,
    pub cycle: u64,
    pub logical_complete: bool,
    pub finished: bool,
}
pub fn resolved_animation_stack_zero() -> ResolvedAnimationStackState {
    ResolvedAnimationStackState {
        start: 0.,
        last_time: 0.,
        cycle: 0,
        logical_complete: false,
        finished: false,
    }
}
const MAX_STACK_CYCLE: u64 = 9_007_199_254_740_991;
fn animation_stack_plan(
    wrappers: &[ResolvedAnimationStackWrapper],
    state: ResolvedAnimationStackState,
    elapsed: f64,
) -> Result<(f64, Vec<f64>)> {
    if wrappers.is_empty()
        || wrappers.len() > 64
        || state.finished
        || ![state.start, state.last_time, elapsed]
            .into_iter()
            .all(f64::is_finite)
        || state.last_time < 0.
        || elapsed < state.last_time
        || elapsed > 1e6
        || state.cycle > MAX_STACK_CYCLE
    {
        return Err(Error("invalid or completed animation stack"));
    }
    let mut times = vec![0.; wrappers.len()];
    let mut time = elapsed;
    for (i, wrapper) in wrappers.iter().enumerate().rev() {
        times[i] = time;
        time = match *wrapper {
            ResolvedAnimationStackWrapper::Delay(v) if v.is_finite() => (time - v).max(0.),
            ResolvedAnimationStackWrapper::Speed(v) if v.is_finite() => time * v,
            ResolvedAnimationStackWrapper::Logical(v) if v.is_finite() => time,
            ResolvedAnimationStackWrapper::Repeat { count, .. }
                if count.map_or(true, |n| n <= MAX_STACK_CYCLE) =>
            {
                time - state.start
            }
            _ => return Err(Error("invalid animation stack wrapper")),
        };
        if !time.is_finite() {
            return Err(Error("animation stack clock overflow"));
        }
    }
    Ok((time, times))
}
/// Native-derived leaf elapsed time. Negative child times are intentional;
/// an independent solver must admit that domain before evaluation.
pub fn resolved_animation_stack_clock(
    wrappers: &[ResolvedAnimationStackWrapper],
    state: ResolvedAnimationStackState,
    elapsed: f64,
) -> Result<ResolvedAnimationClock> {
    let (time, times) = animation_stack_plan(wrappers, state, elapsed)?;
    let logical_override = wrappers.iter().zip(times).rev().find_map(|(w, t)| match w {
        ResolvedAnimationStackWrapper::Logical(v) => Some(state.logical_complete || t >= *v),
        _ => None,
    });
    Ok(ResolvedAnimationClock {
        time,
        logical_complete: state.logical_complete,
        logical_override,
        delegates_velocity: false,
        delegates_merge: false,
    })
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ResolvedAnimationStackStep<const N: usize> {
    pub state: ResolvedAnimationStackState,
    pub position: Option<[f64; N]>,
    pub reset_child: bool,
    pub velocity: Option<[f64; N]>,
}
/// Unwind the actual child result through the same resolved stack. A reset
/// clears the child solver state, not the shared repeat clock/cycle nor the
/// outer logical flag. No physical clock or automatic scheduling is inferred.
#[allow(clippy::too_many_arguments)]
pub fn resolved_animation_stack_advance<const N: usize>(
    kind: ResolvedSpringKind,
    wrappers: &[ResolvedAnimationStackWrapper],
    state: ResolvedAnimationStackState,
    target: [f64; N],
    elapsed: f64,
    child_position: Option<[f64; N]>,
    child_logical_complete: bool,
) -> Result<ResolvedAnimationStackStep<N>> {
    let (_, times) = animation_stack_plan(wrappers, state, elapsed)?;
    let valid = |p: [f64; N]| p.into_iter().all(|x| x.is_finite() && kind.round(x) == x);
    if N != kind.width() || !valid(target) || child_position.is_some_and(|p| !valid(p)) {
        return Err(Error("invalid animation stack child"));
    }
    let mut next = state;
    let mut position = child_position;
    let mut logical = child_logical_complete;
    let mut reset = false;
    for (wrapper, time) in wrappers.iter().zip(times) {
        match *wrapper {
            ResolvedAnimationStackWrapper::Logical(v) => {
                logical = state.logical_complete || time >= v
            }
            ResolvedAnimationStackWrapper::Repeat {
                count,
                autoreverses,
            } => {
                let reversed = autoreverses && state.cycle % 2 == 1;
                if let Some(p) = position {
                    if reversed {
                        position = Some(std::array::from_fn(|i| kind.round(target[i] - p[i])));
                    }
                } else {
                    if state.cycle == MAX_STACK_CYCLE {
                        return Err(Error("animation stack cycle overflow"));
                    }
                    // Snapshot at entry, last write on unwind. Do not read
                    // inner repeat's newly written state as this entry's state.
                    next.cycle = state.cycle + 1;
                    next.start = time;
                    reset = true;
                    if count.map_or(true, |n| next.cycle < n.max(1)) {
                        position = Some(if reversed { [0.; N] } else { target });
                    }
                }
            }
            _ => {}
        }
        if position.is_some_and(|p| !valid(p)) {
            return Err(Error("animation stack position overflow"));
        }
    }
    next.last_time = elapsed;
    next.finished = position.is_none();
    next.logical_complete = logical;
    Ok(ResolvedAnimationStackStep {
        state: next,
        position,
        reset_child: reset && !next.finished,
        velocity: None,
    })
}

/// Resolved transaction identity and disablesAnimations flag. The host
/// supplies animation identities and the observed modifier traversal.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ResolvedAnimationTransaction {
    pub animation: Option<String>,
    pub disables_animations: bool,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum ResolvedTransactionOperation {
    Implicit {
        animation: Option<String>,
        changed: bool,
    },
    Explicit(Option<String>),
    Disable(bool),
}
pub fn resolved_animation_transaction(
    mut state: ResolvedAnimationTransaction,
    operation: ResolvedTransactionOperation,
) -> ResolvedAnimationTransaction {
    match operation {
        ResolvedTransactionOperation::Implicit { animation, changed } => {
            if changed && !state.disables_animations {
                state.animation = animation;
            }
        }
        ResolvedTransactionOperation::Explicit(animation) => state.animation = animation,
        ResolvedTransactionOperation::Disable(value) => state.disables_animations = value,
    }
    state
}

/// Public transaction visit with per-implicit-modifier value history. The
/// observed event marker is explicit, not a private pointer or a scheduler
/// guess. Empty previous values mean initial traversal, not a value change.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum ResolvedTraversalOperation {
    Checkpoint,
    Implicit {
        animation: Option<String>,
        value: String,
    },
    Explicit(Option<String>),
    Disable(bool),
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ResolvedAnimationTraversal {
    pub event_id: u64,
    pub values: Vec<String>,
    pub checkpoints: Vec<ResolvedAnimationTransaction>,
}
pub fn resolved_animation_traversal(
    previous: &[String],
    root: ResolvedAnimationTransaction,
    event_id: u64,
    operations: &[ResolvedTraversalOperation],
) -> Result<ResolvedAnimationTraversal> {
    let n = operations
        .iter()
        .filter(|o| matches!(o, ResolvedTraversalOperation::Implicit { .. }))
        .count();
    if event_id > MAX_STACK_CYCLE
        || operations.is_empty()
        || operations.len() > 256
        || (!previous.is_empty() && previous.len() != n)
    {
        return Err(Error("invalid animation traversal"));
    }
    let mut state = root;
    let mut values = Vec::with_capacity(n);
    let mut checkpoints = Vec::new();
    for op in operations {
        let operation = match op {
            ResolvedTraversalOperation::Checkpoint => {
                checkpoints.push(state.clone());
                continue;
            }
            ResolvedTraversalOperation::Implicit { animation, value } => {
                let changed = previous.get(values.len()).is_some_and(|v| v != value);
                values.push(value.clone());
                ResolvedTransactionOperation::Implicit {
                    animation: animation.clone(),
                    changed,
                }
            }
            ResolvedTraversalOperation::Explicit(a) => {
                ResolvedTransactionOperation::Explicit(a.clone())
            }
            ResolvedTraversalOperation::Disable(b) => ResolvedTransactionOperation::Disable(*b),
        };
        state = resolved_animation_transaction(state, operation);
    }
    Ok(ResolvedAnimationTraversal {
        event_id,
        values,
        checkpoints,
    })
}

/// A public marked owned-model input. The event marker identifies the
/// supplied transaction scope, not a private SwiftUI transaction address.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ResolvedScheduledInput {
    pub event_id: u64,
    pub root: ResolvedAnimationTransaction,
    pub payload: String,
    pub values: Vec<String>,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum ResolvedScheduleAction {
    Write(ResolvedScheduledInput),
    Drain,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ResolvedScheduleStep {
    pub pending: Option<ResolvedScheduledInput>,
    pub visits: Vec<ResolvedScheduledInput>,
}
/// Bounded observed same-owned-view marked write/drain protocol. Same
/// marker writes replace the pending input, a distinct marker flushes
/// that pending visit, and an explicit drain emits the pending visit then
/// a default unmarked visit of the same input. The caller supplies the
/// drain; this does not predict arbitrary SwiftUI or display scheduling.
pub fn resolved_animation_schedule(
    mut pending: Option<ResolvedScheduledInput>,
    action: ResolvedScheduleAction,
) -> Result<ResolvedScheduleStep> {
    let valid = |x: &ResolvedScheduledInput| {
        x.event_id > 0 && x.event_id <= MAX_STACK_CYCLE && x.values.len() <= 256
    };
    if pending.as_ref().is_some_and(|x| !valid(x)) {
        return Err(Error("invalid scheduled input"));
    }
    let mut visits = Vec::new();
    match action {
        ResolvedScheduleAction::Write(input) => {
            if !valid(&input) {
                return Err(Error("invalid scheduled input"));
            }
            if let Some(old) = pending.take() {
                if old.values.len() != input.values.len()
                    || old.event_id == input.event_id && old.root != input.root
                {
                    return Err(Error("inconsistent marked transaction input"));
                }
                if old.event_id != input.event_id {
                    visits.push(old);
                }
            }
            pending = Some(input);
        }
        ResolvedScheduleAction::Drain => {
            if let Some(old) = pending.take() {
                let mut replay = old.clone();
                replay.event_id = 0;
                replay.root = ResolvedAnimationTransaction {
                    animation: None,
                    disables_animations: false,
                };
                visits.push(old);
                visits.push(replay);
            }
        }
    }
    Ok(ResolvedScheduleStep { pending, visits })
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ResolvedSpringParameters {
    pub response: f64,
    pub damping_fraction: f64,
    pub blend_duration: f64,
}
const CURVE_QUANTUM: f64 = 1. / 1048576.;
fn curve_coefficients(p: f64, q: f64) -> [f64; 3] {
    let c = 3. * p;
    let b = 3. * (q - p) - c;
    [1. - c - b, b, c]
}
fn curve_sample([a, b, c]: [f64; 3], t: f64) -> f64 {
    ((a * t + b) * t + c) * t
}
fn curve_derivative([a, b, c]: [f64; 3], t: f64) -> f64 {
    (3. * a * t + 2. * b) * t + c
}
fn curve_root(c: [f64; 3], x: f64) -> Result<f64> {
    let mut t = x;
    for _ in 0..8 {
        let e = curve_sample(c, t) - x;
        if e.abs() < CURVE_QUANTUM {
            return Ok(t);
        }
        let d = curve_derivative(c, t);
        if d.abs() < 1e-6 {
            break;
        }
        t -= e / d;
    }
    let (mut lo, mut hi) = (0., 1.);
    t = x;
    for _ in 0..128 {
        let v = curve_sample(c, t);
        if (v - x).abs() < CURVE_QUANTUM {
            return Ok(t);
        }
        if x > v {
            lo = t;
        } else {
            hi = t;
        }
        let z = (hi - lo) * 0.5 + lo;
        if z == t {
            return Ok(t);
        }
        t = z;
    }
    Err(Error("unresolved cubic curve root"))
}
fn curve_quantize(v: f64) -> f64 {
    (v / CURVE_QUANTUM).round() * CURVE_QUANTUM
}
/// Resolved native cubic UnitCurve; the derivative is absent for a
/// nonfinite native slope. Explicit controls, independent of pixels.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ResolvedCubicCurve {
    pub value: f64,
    pub velocity: Option<f64>,
}
pub fn resolved_cubic_curve(controls: [f64; 4], progress: f64) -> Result<ResolvedCubicCurve> {
    let [x1, y1, x2, y2] = controls;
    if !controls.into_iter().all(f64::is_finite)
        || !progress.is_finite()
        || !(0. ..=1.).contains(&x1)
        || !(0. ..=1.).contains(&x2)
        || y1.abs() > 4.
        || y2.abs() > 4.
    {
        return Err(Error("invalid resolved cubic curve"));
    }
    let a = curve_coefficients(x1, x2);
    let b = curve_coefficients(y1, y2);
    let t = curve_root(a, progress.clamp(0., 1.))?;
    let (dx, dy) = (curve_derivative(a, t), curve_derivative(b, t));
    let value = curve_quantize(curve_sample(b, t));
    let slope = if dx == 0. {
        if dy == 0. {
            1.
        } else {
            f64::INFINITY
        }
    } else {
        curve_quantize(dy / dx)
    };
    if !value.is_finite() {
        return Err(Error("nonfinite resolved cubic value"));
    }
    Ok(ResolvedCubicCurve {
        value,
        velocity: slope.is_finite().then_some(slope),
    })
}
/// Native timing animation: no animation velocity, endpoint inclusive,
/// no logical-completion latch of its own.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ResolvedCubicAnimation<const N: usize> {
    pub position: Option<[f64; N]>,
    pub velocity: Option<[f64; N]>,
    pub logical_complete: bool,
    pub finished: bool,
}
pub fn resolved_cubic_animation<const N: usize>(
    kind: ResolvedSpringKind,
    controls: [f64; 4],
    duration: f64,
    target: [f64; N],
    elapsed: f64,
) -> Result<ResolvedCubicAnimation<N>> {
    if kind.width() != N
        || !duration.is_finite()
        || duration < 0.
        || !elapsed.is_finite()
        || !target
            .into_iter()
            .all(|x| x.is_finite() && kind.round(x) == x)
    {
        return Err(Error("invalid resolved cubic animation"));
    }
    let curve = resolved_cubic_curve(
        controls,
        if duration == 0. || elapsed <= 0. {
            0.
        } else if elapsed >= duration {
            1.
        } else {
            elapsed / duration
        },
    )?;
    if duration == 0. || elapsed > duration {
        return Ok(ResolvedCubicAnimation {
            position: None,
            velocity: None,
            logical_complete: false,
            finished: true,
        });
    }
    let position = target.map(|x| kind.round(x * kind.round(curve.value)));
    if !position.into_iter().all(f64::is_finite) {
        return Err(Error("nonfinite resolved cubic animation"));
    }
    Ok(ResolvedCubicAnimation {
        position: Some(position),
        velocity: None,
        logical_complete: false,
        finished: false,
    })
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ResolvedCircularKind {
    In,
    Out,
    InOut,
}
fn circular_value(kind: ResolvedCircularKind, x: f64) -> (f64, f64) {
    match kind {
        ResolvedCircularKind::In => {
            let r = (1. - x * x).sqrt();
            (1. - r, (x / r).abs())
        }
        ResolvedCircularKind::Out => {
            let d = x - 1.;
            ((1. - d * d).sqrt(), (d / (-(x - 2.) * x).sqrt()).abs())
        }
        ResolvedCircularKind::InOut => {
            if x < 0.5 {
                (
                    (1. - (1. - x * (4. * x)).sqrt()) * 0.5,
                    ((x + x) / (1. + x * (-4. * x)).sqrt()).abs(),
                )
            } else {
                (
                    ((x * (8. - 4. * x) - 3.).sqrt() + 1.) * 0.5,
                    ((x + x - 2.) / (x * (-4. * x + 8.) - 3.).sqrt()).abs(),
                )
            }
        }
    }
}
pub fn resolved_circular_curve(
    kind: ResolvedCircularKind,
    progress: f64,
) -> Result<ResolvedCubicCurve> {
    if !progress.is_finite() || !(0. ..=1.).contains(&progress) {
        return Err(Error("invalid circular progress"));
    }
    let (value, v) = circular_value(kind, progress);
    Ok(ResolvedCubicCurve {
        value,
        velocity: v.is_finite().then_some(v),
    })
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ResolvedCircularAnimation<const N: usize> {
    pub position: Option<[f64; N]>,
    pub velocity: Option<[f64; N]>,
    pub logical_complete: bool,
    pub finished: bool,
    pub velocity_singular: bool,
}
pub fn resolved_circular_animation<const N: usize>(
    kind: ResolvedSpringKind,
    curve: ResolvedCircularKind,
    duration: f64,
    target: [f64; N],
    elapsed: f64,
) -> Result<ResolvedCircularAnimation<N>> {
    if N != kind.width()
        || !duration.is_finite()
        || duration < 0.
        || !elapsed.is_finite()
        || !target
            .into_iter()
            .all(|x| x.is_finite() && kind.round(x) == x)
    {
        return Err(Error("invalid circular animation"));
    }
    if duration == 0. || elapsed > duration {
        return Ok(ResolvedCircularAnimation {
            position: None,
            velocity: None,
            logical_complete: false,
            finished: true,
            velocity_singular: false,
        });
    }
    let (factor, slope) = circular_value(
        curve,
        if elapsed <= 0. {
            0.
        } else if elapsed >= duration {
            1.
        } else {
            elapsed / duration
        },
    );
    let position = target.map(|x| kind.round(x * kind.round(factor)));
    let velocity = if slope.is_finite() {
        Some(target.map(|x| {
            kind.round(
                (if kind == ResolvedSpringKind::Scalar64 {
                    x / duration
                } else {
                    kind.round(x * kind.round(1. / duration))
                }) * kind.round(slope),
            )
        }))
    } else {
        None
    };
    if !position.into_iter().all(f64::is_finite)
        || velocity.is_some_and(|v| !v.into_iter().all(f64::is_finite))
    {
        return Err(Error("circular animation overflow"));
    }
    Ok(ResolvedCircularAnimation {
        position: Some(position),
        velocity,
        logical_complete: false,
        finished: false,
        velocity_singular: velocity.is_none(),
    })
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ResolvedInterpolatingSpringParameters {
    pub mass: f64,
    pub stiffness: f64,
    pub damping: f64,
    pub initial_velocity: f64,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ResolvedInterpolatingSpring<const N: usize> {
    pub position: Option<[f64; N]>,
    pub velocity: Option<[f64; N]>,
    pub logical_complete: bool,
    pub finished: bool,
    pub settling_time: Option<f64>,
}
/// Bounded finite resolved native analytic spring; not the FluidSpring
/// recurrence. Transcendental boundary residuals are explicitly guarded.
pub fn resolved_interpolating_spring<const N: usize>(
    kind: ResolvedSpringKind,
    params: ResolvedInterpolatingSpringParameters,
    target: [f64; N],
    elapsed: f64,
    logical_complete: bool,
) -> Result<ResolvedInterpolatingSpring<N>> {
    let ResolvedInterpolatingSpringParameters {
        mass,
        stiffness,
        damping,
        initial_velocity: iv,
    } = params;
    if N != kind.width()
        || ![mass, stiffness, damping, iv, elapsed]
            .into_iter()
            .all(f64::is_finite)
        || !(0.125..=4.).contains(&mass)
        || !(1. ..=500.).contains(&stiffness)
        || damping < 0.
        || iv.abs() > 6.
        || !(0. ..=1e6).contains(&elapsed)
        || !target
            .into_iter()
            .all(|x| x.is_finite() && kind.round(x) == x)
    {
        return Err(Error("invalid interpolating spring sample"));
    }
    let w = (stiffness / mass).sqrt();
    let z = (damping / (2. * (mass * stiffness).sqrt())).min(1.);
    let a = z * w;
    let (b, end) = if z < 1. {
        let b = w * (1. - z * z).sqrt();
        (
            b,
            if z == 0. {
                f64::INFINITY
            } else {
                ((1. + ((a - iv) / b).abs()) / 0.001).ln() / a
            },
        )
    } else {
        let residual = |t: f64| ((-w * t).exp() * (1. + (w - iv) * t)).abs();
        let mut start = if iv > w { 1. / w + 1. / (iv - w) } else { 0. };
        if residual(start) <= 0.001 {
            start = 0.;
        }
        let mut end = 0.;
        let mut i = 0;
        while end < start || residual(end) > 0.001 {
            if i >= 10000 {
                return Err(Error("unresolved critical settling search"));
            }
            end += 0.1;
            i += 1;
        }
        (0., end)
    };
    if z != 0. && !end.is_finite() {
        return Err(Error("nonfinite interpolating settling time"));
    }
    if z > 0. && z < 1. && (elapsed - end).abs() <= 16. * f64::EPSILON * end.abs().max(1.) {
        return Err(Error("unqualified interpolating settling boundary"));
    }
    let finished = elapsed >= end;
    let factor = if z < 1. {
        1. - (-a * elapsed).exp() * ((b * elapsed).cos() + (a - iv) / b * (b * elapsed).sin())
    } else {
        1. - (-w * elapsed).exp() * (1. + (w - iv) * elapsed)
    };
    let position = if finished {
        None
    } else {
        Some(target.map(|x| kind.round(x * kind.round(factor))))
    };
    if position.is_some_and(|p| !p.into_iter().all(f64::is_finite)) {
        return Err(Error("interpolating spring overflow"));
    }
    Ok(ResolvedInterpolatingSpring {
        position,
        velocity: None,
        logical_complete: logical_complete
            || (!finished && elapsed >= 2. * std::f64::consts::PI / stiffness.sqrt()),
        finished,
        settling_time: end.is_finite().then_some(end),
    })
}

/// Native public duration/bounce constructor (interactive uses extra bounce).
/// Rejects the native infinite-damping sentinel outside the finite solver.
pub fn resolved_spring_parameters(
    duration: f64,
    bounce: f64,
    blend_duration: f64,
    interactive: bool,
) -> Result<ResolvedSpringParameters> {
    if ![duration, bounce, blend_duration]
        .into_iter()
        .all(f64::is_finite)
        || duration < 0.
        || blend_duration < 0.
    {
        return Err(Error("invalid native spring parameters"));
    }
    let b = if interactive { 0.15 + bounce } else { bounce };
    let damping_fraction = if b <= -1. {
        f64::INFINITY
    } else if b < 0. {
        1. / (b + 1.)
    } else if b == 0. {
        1.
    } else {
        1. - b.min(1.)
    };
    if !damping_fraction.is_finite() {
        return Err(Error("nonfinite native damping fraction"));
    }
    Ok(ResolvedSpringParameters {
        response: duration,
        damping_fraction,
        blend_duration,
    })
}

/// Native integrated state. time can overshoot a sampled clock by one tick.
/// finished is the normal nil-result gate; logical_complete is a sticky
/// separate transaction flag. Early-finish context delegation is excluded.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ResolvedSpringState<const N: usize> {
    pub kind: ResolvedSpringKind,
    pub position: [f64; N],
    pub velocity: [f64; N],
    pub acceleration: [f64; N],
    pub time: f64,
    pub start: f64,
    pub blend_delta: f64,
    pub logical_complete: bool,
    pub finished: bool,
}
pub fn resolved_spring_zero<const N: usize>(
    kind: ResolvedSpringKind,
) -> Result<ResolvedSpringState<N>> {
    if N != kind.width() {
        return Err(Error("unsupported resolved spring vector"));
    }
    Ok(ResolvedSpringState {
        kind,
        position: [0.; N],
        velocity: [0.; N],
        acceleration: [0.; N],
        time: 0.,
        start: 0.,
        blend_delta: 0.,
        logical_complete: false,
        finished: false,
    })
}
/// Enter a resolved fluid spring from a non-fluid animation's sampled
/// position (or old target if it returned nil), with zero momentum.
/// The previous evaluator and logical completion are host-resolved inputs.
pub fn resolved_spring_from_sample<const N: usize>(
    kind: ResolvedSpringKind,
    position: [f64; N],
    elapsed: f64,
    logical_complete: bool,
) -> Result<ResolvedSpringState<N>> {
    let mut state = resolved_spring_zero(kind)?;
    state.position = position;
    state.time = elapsed;
    state.start = elapsed;
    state.logical_complete = logical_complete;
    spring_inputs(
        &state,
        ResolvedSpringParameters {
            response: 0.,
            damping_fraction: 0.,
            blend_duration: 0.,
        },
        position,
        elapsed,
    )?;
    Ok(state)
}
fn spring_inputs<const N: usize>(
    s: &ResolvedSpringState<N>,
    params: ResolvedSpringParameters,
    target: [f64; N],
    elapsed: f64,
) -> Result<()> {
    if N != s.kind.width()
        || ![
            params.response,
            params.damping_fraction,
            params.blend_duration,
            s.time,
            s.start,
            s.blend_delta,
            elapsed,
        ]
        .into_iter()
        .all(f64::is_finite)
        || params.response < 0.
        || params.damping_fraction < 0.
        || params.blend_duration < 0.
        || !(0. ..=1e6).contains(&elapsed)
        || !(0. ..=elapsed).contains(&s.start)
        || !(0. ..=1e6 + 1. / 300.).contains(&s.time)
        || elapsed < s.time - 1. / 300. - 1e-9
        || ![s.position, s.velocity, s.acceleration, target]
            .into_iter()
            .flatten()
            .all(|x| x.is_finite() && x.abs() <= 1e100 && s.kind.round(x) == x)
    {
        return Err(Error("invalid resolved spring state"));
    }
    Ok(())
}
fn integrate_spring<const N: usize>(
    kind: ResolvedSpringKind,
    position: &mut [f64; N],
    velocity: &mut [f64; N],
    acceleration: &mut [f64; N],
    mut time: f64,
    target: [f64; N],
    elapsed: f64,
    k: f64,
    c: f64,
) -> Result<f64> {
    const DT: f64 = 1. / 300.;
    let q = |x| kind.round(x);
    let (h, hh, k, c) = (q(DT), q(1. / 600.), q(k), q(c));
    if elapsed - time > 1. {
        time = elapsed - 1. / 60.;
    }
    while time < elapsed {
        for i in 0..N {
            let mid = q(velocity[i] + q(acceleration[i] * hh));
            position[i] = q(position[i] + q(mid * h));
            acceleration[i] = q(q(mid * c) + q(q(target[i] - position[i]) * k));
            velocity[i] = q(mid + q(acceleration[i] * hh));
        }
        time += DT;
    }
    if !position
        .iter()
        .chain(velocity.iter())
        .chain(acceleration.iter())
        .all(|x| x.is_finite())
    {
        return Err(Error("resolved native spring overflow"));
    }
    Ok(time)
}
pub fn resolved_spring_advance<const N: usize>(
    mut state: ResolvedSpringState<N>,
    params: ResolvedSpringParameters,
    target: [f64; N],
    elapsed: f64,
) -> Result<ResolvedSpringState<N>> {
    spring_inputs(&state, params, target, elapsed)?;
    let (response, k, c) = resolved_spring_coefficients(
        params.response,
        params.damping_fraction,
        params.blend_duration,
        state.blend_delta,
        state.start,
        elapsed,
    )?;
    let kind = state.kind;
    state.time = integrate_spring(
        kind,
        &mut state.position,
        &mut state.velocity,
        &mut state.acceleration,
        state.time,
        target,
        elapsed,
        k,
        c,
    )?;
    let residual = std::array::from_fn::<_, N, _>(|i| kind.round(target[i] - state.position[i]));
    let tolerance = target.map(|x| kind.round(x * kind.round(0.01)));
    let (vn, an, rn, tn) = (
        kind.norm(state.velocity),
        kind.norm(state.acceleration),
        kind.norm(residual),
        kind.norm(tolerance),
    );
    if ![vn, an, rn, tn].into_iter().all(f64::is_finite) {
        return Err(Error("resolved native spring norm overflow"));
    }
    state.finished = vn.max(an) <= 0.0036 && (tn <= 0. || rn <= tn);
    state.logical_complete |= elapsed - state.start >= response;
    Ok(state)
}
pub fn resolved_spring_retarget<const N: usize>(
    mut state: ResolvedSpringState<N>,
    previous_params: ResolvedSpringParameters,
    previous_target: [f64; N],
    next_params: ResolvedSpringParameters,
    elapsed: f64,
) -> Result<ResolvedSpringState<N>> {
    let sampled = resolved_spring_advance(state, previous_params, previous_target, elapsed)?;
    state.position = if sampled.finished {
        previous_target
    } else {
        sampled.position
    };
    // Native merges preserve the pre-merge velocity and acceleration.
    state.time = elapsed;
    state.start = elapsed;
    state.blend_delta = previous_params.response - next_params.response;
    state.logical_complete = sampled.logical_complete;
    state.finished = false;
    spring_inputs(&state, next_params, previous_target, elapsed)?;
    Ok(state)
}

/// Explicit ordered key universe for a resolved mixed spring. Each norm
/// reduces the active subset in the supplied order. This is not an
/// automatic native dictionary allocator. The four norm sites may use
/// independently supplied orders.
#[derive(Clone, Debug, PartialEq)]
pub struct ResolvedMaterialSpringOrder {
    pub styles: Vec<ResolvedMaterialStyleKey>,
    pub tints: Vec<u64>,
}
#[derive(Clone, Debug, PartialEq)]
pub struct ResolvedMaterialSpringNormOrders {
    pub velocity: ResolvedMaterialSpringOrder,
    pub acceleration: ResolvedMaterialSpringOrder,
    pub tolerance: ResolvedMaterialSpringOrder,
    pub residual: ResolvedMaterialSpringOrder,
}
impl ResolvedMaterialSpringOrder {
    fn validate(&self) -> Result<()> {
        if self.styles.len() > 64
            || self.tints.len() > 64
            || !self.styles.iter().all(material_style_key_valid)
            || self.tints.iter().any(|k| *k > 9_007_199_254_740_991)
            || self
                .styles
                .iter()
                .collect::<std::collections::BTreeSet<_>>()
                .len()
                != self.styles.len()
            || self
                .tints
                .iter()
                .collect::<std::collections::BTreeSet<_>>()
                .len()
                != self.tints.len()
        {
            return Err(Error("invalid mixed spring key order"));
        }
        Ok(())
    }
    fn norm(&self, value: &ResolvedMaterialVector) -> Result<f64> {
        let styles: Vec<_> = self
            .styles
            .iter()
            .copied()
            .filter(|k| value.styles.iter().any(|e| e.0 == *k))
            .collect();
        let tints: Vec<_> = self
            .tints
            .iter()
            .copied()
            .filter(|k| value.tints.iter().any(|e| e.0 == *k))
            .collect();
        Ok(value.norm(&styles, &tints)?.total)
    }
}
/// Caller-resolved finite generic spring over the Pass 23 typed vector
/// arithmetic. Native public custom mixed-vector controls and actual
/// private arithmetic joins support the recurrence, not private
/// producer/allocator, nonzero private focus, early finish or scheduling.
#[derive(Clone, Debug, PartialEq)]
pub struct ResolvedMaterialSpringState {
    pub position: ResolvedMaterialVector,
    pub velocity: ResolvedMaterialVector,
    pub acceleration: ResolvedMaterialVector,
    pub time: f64,
    pub start: f64,
    pub blend_delta: f64,
    pub logical_complete: bool,
    pub finished: bool,
}
impl ResolvedMaterialSpringState {
    fn vector_zero() -> ResolvedMaterialVector {
        ResolvedMaterialVector {
            scalar: 0.,
            pair: [0.; 2],
            styles: vec![],
            tints: vec![],
        }
    }
    pub fn zero() -> Self {
        Self {
            position: Self::vector_zero(),
            velocity: Self::vector_zero(),
            acceleration: Self::vector_zero(),
            time: 0.,
            start: 0.,
            blend_delta: 0.,
            logical_complete: false,
            finished: false,
        }
    }
    fn validate_vector(v: &ResolvedMaterialVector) -> Result<()> {
        if v.styles.len() > 64
            || v.tints.len() > 64
            || v.pair.iter().any(|v| v.abs() > 1e100)
            || v.styles.iter().any(|e| e.1.abs() > 1e100)
        {
            return Err(Error("invalid mixed spring vector extent"));
        }
        v.validate()
    }
    /// Resolved non-fluid handoff: caller provides independently evaluated
    /// old position (or old target on nil), not an inferred velocity.
    pub fn from_sample(
        position: ResolvedMaterialVector,
        elapsed: f64,
        logical_complete: bool,
    ) -> Result<Self> {
        Self::validate_vector(&position)?;
        if !(0. ..=1e6).contains(&elapsed) {
            return Err(Error("invalid mixed spring clock"));
        }
        let mut s = Self::zero();
        s.position = position;
        s.time = elapsed;
        s.start = elapsed;
        s.logical_complete = logical_complete;
        Ok(s)
    }
    fn validate(
        &self,
        params: ResolvedSpringParameters,
        target: &ResolvedMaterialVector,
        elapsed: f64,
        order: &ResolvedMaterialSpringNormOrders,
    ) -> Result<()> {
        if ![
            params.response,
            params.damping_fraction,
            params.blend_duration,
            self.time,
            self.start,
            self.blend_delta,
            elapsed,
        ]
        .into_iter()
        .all(f64::is_finite)
            || params.response < 0.
            || params.damping_fraction <= 0.
            || params.blend_duration < 0.
            || !(0. ..=1e6).contains(&elapsed)
            || !(0. ..=elapsed).contains(&self.start)
            || !(0. ..=1e6 + 1. / 300.).contains(&self.time)
            || elapsed < self.time - 1. / 300. - 1e-9
        {
            return Err(Error("invalid mixed spring operands"));
        }
        for v in [&self.position, &self.velocity, &self.acceleration, target] {
            Self::validate_vector(v)?;
        }
        for o in [
            &order.velocity,
            &order.acceleration,
            &order.tolerance,
            &order.residual,
        ] {
            o.validate()?;
        }
        Ok(())
    }
    /// Exact resolved fixed-step operation order. Rejects unqualified zero
    /// scale and overflow instead of guessing private table semantics.
    /// Only the combined whole-vector normal finish gate is evaluated.
    pub fn advance(
        &self,
        params: ResolvedSpringParameters,
        target: &ResolvedMaterialVector,
        elapsed: f64,
        orders: &ResolvedMaterialSpringNormOrders,
    ) -> Result<Self> {
        self.validate(params, target, elapsed, orders)?;
        let (response, k, c) = resolved_spring_coefficients(
            params.response,
            params.damping_fraction,
            params.blend_duration,
            self.blend_delta,
            self.start,
            elapsed,
        )?;
        let mut s = self.clone();
        const DT: f64 = 1. / 300.;
        const HALF: f64 = 1. / 600.;
        if elapsed - s.time > 1. {
            s.time = elapsed - 1. / 60.;
        }
        while s.time < elapsed {
            let mid = s.acceleration.scale(HALF)?.combine(&s.velocity, false)?;
            s.position = s.position.combine(&mid.scale(DT)?, false)?;
            let damping = mid.scale(c)?;
            let force = target.combine(&s.position, true)?.scale(k)?;
            s.acceleration = damping.combine(&force, false)?;
            s.velocity = s.acceleration.scale(HALF)?.combine(&mid, false)?;
            for v in [&s.position, &s.velocity, &s.acceleration] {
                Self::validate_vector(v)?;
            }
            s.time += DT;
        }
        let residual = target.combine(&s.position, true)?;
        let vn = orders.velocity.norm(&s.velocity)?;
        let an = orders.acceleration.norm(&s.acceleration)?;
        s.finished = false;
        if vn.max(an) <= 0.0036 {
            let tn = orders.tolerance.norm(&target.scale(0.01)?)?;
            s.finished = tn <= 0. || orders.residual.norm(&residual)? <= tn;
        }
        s.logical_complete |= elapsed - s.start >= response;
        Ok(s)
    }
    /// The previous solver is sampled at the actual merge time; keep its
    /// pre-merge velocity/acceleration (not the sampled copies).
    pub fn retarget(
        &self,
        previous: ResolvedSpringParameters,
        previous_target: &ResolvedMaterialVector,
        next: ResolvedSpringParameters,
        elapsed: f64,
        previous_orders: &ResolvedMaterialSpringNormOrders,
    ) -> Result<Self> {
        let sampled = self.advance(previous, previous_target, elapsed, previous_orders)?;
        let mut s = self.clone();
        s.position = if sampled.finished {
            previous_target.clone()
        } else {
            sampled.position
        };
        s.time = elapsed;
        s.start = elapsed;
        s.blend_delta = previous.response - next.response;
        s.logical_complete = sampled.logical_complete;
        s.finished = false;
        s.validate(next, previous_target, elapsed, previous_orders)?;
        Ok(s)
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct BackdropSpringState {
    pub position: f64,
    pub velocity: f64,
    pub acceleration: f64,
    pub time: f64,
}
/// Default response .5, damping fraction 1, blend duration 0. Returns
/// pre-settling state; callers provide animation time and initial conditions.
pub fn native_backdrop_spring(
    mut state: BackdropSpringState,
    target: f64,
    elapsed: f64,
) -> Result<BackdropSpringState> {
    const DT: f64 = 1. / 300.;
    let (_, k, damping) = resolved_spring_coefficients(0.5, 1., 0., 0., 0., 0.)?;
    if ![
        state.position,
        state.velocity,
        state.acceleration,
        state.time,
        target,
        elapsed,
    ]
    .into_iter()
    .all(f64::is_finite)
        || state.time < 0.
        || elapsed < 0.
        || state.position.abs() > 1e6
        || target.abs() > 1e6
        || state.velocity.abs() > 1e8
        || state.acceleration.abs() > 1e10
        || elapsed > 1e6
        || state.time > 1e6 + DT
        || elapsed < state.time - DT - 1e-9
    {
        return Err(Error("invalid default backdrop spring operands"));
    }
    let (mut p, mut v, mut a) = ([state.position], [state.velocity], [state.acceleration]);
    state.time = integrate_spring(
        ResolvedSpringKind::Scalar64,
        &mut p,
        &mut v,
        &mut a,
        state.time,
        [target],
        elapsed,
        k,
        damping,
    )?;
    state.position = p[0];
    state.velocity = v[0];
    state.acceleration = a[0];
    Ok(state)
}
/// Continuous branch equation, bounded by the observed light trajectory and
/// settled branch evidence. Does not select a branch or a completion time.
pub fn native_backdrop_face(luminance: f32, material_scheme: Scheme) -> Result<Matrix> {
    if !(0. ..=1.).contains(&luminance) {
        return Err(Error("invalid native backdrop luminance"));
    }
    let light = material_scheme == Scheme::Light;
    let q = f64::from(luminance);
    let black = ((q - f64::from(if light { 0.2_f32 } else { 0.1_f32 })) as f32).clamp(0.1, 0.8);
    // Pass 24: direct scalar spring-to-descriptor joins discriminate
    // the wider light-white add from the old prematurely rounded constant.
    // Exact on admitted dynamic and settled controls, not a general producer proof.
    let white =
        ((q + if light { 0.4 } else { 0.5 }) as f32).clamp(0.5, if light { 0.97 } else { 0.9 });
    let alpha = if light {
        (0.75 - 0.5 * q).clamp(0.25, 0.6)
    } else {
        (0.25 + q * 5. / 14.).clamp(0.25, 0.5)
    } as f32;
    let rgb = if light { alpha } else { 0. };
    Ok(Matrix {
        white,
        black,
        saturation: 1.,
        premultiplied_fill: [rgb, rgb, rgb, alpha],
    })
}

#[derive(Clone, Copy, Debug)]
pub struct RegularBackdropFeedback {
    pub luminance: f32,
    pub target: f32,
    pub settled: bool,
    pub face: Matrix,
}
/// Noninterrupted fixed-branch Regular feedback from a resolved native
/// 1/64 notification. Scalar Float32 transport and termination are bounded
/// by four joined trajectories, not the general vector animation policy.
pub fn native_regular_backdrop_feedback(
    initial: f32,
    notification: f32,
    scheme: Scheme,
    elapsed: f64,
) -> Result<RegularBackdropFeedback> {
    if !(0. ..=1.).contains(&initial)
        || !(0. ..=1.).contains(&notification)
        || (notification * 64.).fract() != 0.
        || !(0. ..=1.).contains(&elapsed)
    {
        return Err(Error("invalid bounded Regular backdrop feedback"));
    }
    let target = native_backdrop_observer_target(notification)?;
    let threshold = if scheme == Scheme::Light {
        7. / 32.
    } else {
        29. / 32.
    };
    if (initial >= threshold) != (target >= threshold) {
        return Err(Error("unqualified material branch transition"));
    }
    let branch = if initial >= threshold {
        Scheme::Light
    } else {
        Scheme::Dark
    };
    let delta = target - initial;
    let (_, k, c) = resolved_spring_coefficients(0.5, 1., 0., 0., 0., 0.)?;
    let (mut position, mut velocity, mut acceleration) = ([0.], [0.], [0.]);
    integrate_spring(
        ResolvedSpringKind::Scalar32,
        &mut position,
        &mut velocity,
        &mut acceleration,
        0.,
        [f64::from(delta)],
        elapsed,
        k,
        c,
    )?;
    let (p, v, a) = (
        position[0] as f32,
        velocity[0] as f32,
        acceleration[0] as f32,
    );
    let settled = resolved_scalar_spring_finished(delta, p, v, a);
    let luminance = if settled { target } else { initial + p };
    Ok(RegularBackdropFeedback {
        luminance,
        target,
        settled,
        face: native_backdrop_face(luminance, branch)?,
    })
}

#[cfg(test)]
mod spring_state_native_tests {
    use super::*;
    #[test]
    fn resolved_scalar_gate_boundaries() {
        // Regenerate the independent ARM C witness input stream without
        // embedding the evidence directory in the consumer crate.
        let mut hash = 0xcbf29ce484222325_u64;
        let mut count = 0;
        let mut emit = |d: f32, p: f32, v: f32, a: f32| {
            let out = resolved_scalar_spring_finished(d, p, v, a);
            for byte in [d, p, v, a]
                .into_iter()
                .flat_map(|x| x.to_bits().to_le_bytes())
                .chain([u8::from(out)])
            {
                hash = (hash ^ u64::from(byte)).wrapping_mul(0x100000001b3);
            }
            count += 1;
        };
        emit(0.78125, 0.7734375, 0., 0.);
        emit(0.78125, 0.7734375_f32.next_down(), 0., 0.);
        emit(0.78125, 0.7734375_f32.next_up(), 0., 0.);
        emit(0., 0., 0., 0.);
        emit(0., 0., 0.07, 0.);
        emit(0., 0., 0., 0.07);
        let mut seed = 0x82f61a9d_u32;
        let mut next = || {
            seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
            seed
        };
        for i in 0..4096 {
            let d = ((next() >> 8) as i32 - 8388608) as f32 / 8388608.;
            let mut v =
                f32::from_bits((0.06_f32.to_bits() as i32 + (next() % 17) as i32 - 8) as u32);
            let mut a = if i & 1 != 0 {
                f32::from_bits((0.06_f32.to_bits() as i32 + (next() % 17) as i32 - 8) as u32)
            } else {
                0.
            };
            if i & 2 != 0 {
                v = -v;
            }
            if i & 4 != 0 {
                a = -a;
            }
            let mut p = d - d * 0.01_f32;
            for _ in 0..next() % 5 {
                p = if i & 8 != 0 {
                    p.next_up()
                } else {
                    p.next_down()
                };
            }
            if i & 16 != 0 {
                v = 0.;
            }
            emit(d, p, v, a);
        }
        assert_eq!(count, 4102);
        assert_eq!(hash, 0x9ef84426a44a8d19);
    }
    #[test]
    fn resolved_coefficient_words() {
        // Distinct exact native inputs and response/stiffness output words.
        let rows = [
            [
                0x3fe0000000000000,
                0x3ff0000000000000,
                0x0000000000000000,
                0x0000000000000000,
                0x0000000000000000,
                0x0000000000000000,
                0x3fe0000000000000,
                0x4063bd3cc9be45de,
            ],
            [
                0x3fd3333333333333,
                0x3ff0000000000000,
                0x0000000000000000,
                0x0000000000000000,
                0x0000000000000000,
                0x0000000000000000,
                0x3fd3333333333333,
                0x407b6a62a66bd2d2,
            ],
            [
                0x3fd3333333333333,
                0x3ff0000000000000,
                0x3fc999999999999a,
                0x3fc999999999999a,
                0x3fa467de7d400000,
                0x3fb3cf31de200000,
                0x3fded138734ad2a5,
                0x4065488e49579f8a,
            ],
            [
                0x3fded138734ad2a5,
                0x3ff0000000000000,
                0x0000000000000000,
                0x0000000000000000,
                0x0000000000000000,
                0x0000000000000000,
                0x3fded138734ad2a5,
                0x4065488e49579f8a,
            ],
            [
                0x3fd3333333333333,
                0x3ff0000000000000,
                0x3fc999999999999a,
                0x3fc999999999999a,
                0x3fa467de7d400000,
                0x3feb1b1ee2440000,
                0x3fd3333333333333,
                0x407b6a62a66bd2d2,
            ],
            [
                0x3fe6666666666666,
                0x3ff0000000000000,
                0x0000000000000000,
                0x0000000000000000,
                0x0000000000000000,
                0x0000000000000000,
                0x3fe6666666666666,
                0x4054245d60256bdd,
            ],
        ];
        for row in rows {
            let val = |i: usize| f64::from_bits(row[i]);
            let (r, k, _) =
                resolved_spring_coefficients(val(0), val(1), val(2), val(3), val(4), val(5))
                    .unwrap();
            assert_eq!(r.to_bits(), row[6]);
            assert_eq!(k.to_bits(), row[7]);
        }
        assert_eq!(
            resolved_spring_coefficients(0.005, 0.65, 0., 0., 0., 0.)
                .unwrap()
                .1
                .to_bits(),
            0x40e5_f8ff_ffff_ffff
        );
        assert_eq!(
            resolved_spring_coefficients(0., 1., 0., 0., 0., 0.)
                .unwrap()
                .1
                .to_bits(),
            0x40e5_f8ff_ffff_ffff
        );
        assert!(resolved_spring_coefficients(f64::NAN, 1., 0., 0., 0., 0.).is_err());
    }
}

/// Explicit retained reducer input. Signed words and an independently
/// supplied tile count are not a reconstruction of the native producer.
#[derive(Clone, Copy, Debug)]
pub enum ResolvedBackdropReduction<'a> {
    Bgra8([u8; 4]),
    RgbaSums {
        rgba: [f32; 4],
        scale: f32,
    },
    LumaAlphaTiles {
        tiles: &'a [[f32; 2]],
        count: usize,
        scale: f32,
    },
}
pub fn native_resolved_backdrop_reduction(input: ResolvedBackdropReduction<'_>) -> Result<f32> {
    let out = match input {
        ResolvedBackdropReduction::Bgra8(v) => {
            return native_backdrop_luma(BackdropLumaInput::Bgra8(v))
        }
        ResolvedBackdropReduction::RgbaSums { rgba, scale } => {
            if !rgba.into_iter().all(f32::is_finite) || !scale.is_finite() {
                return Err(Error("invalid signed aggregate"));
            }
            let [r, g, b, a] = rgba.map(f64::from);
            if a <= 0. {
                return Ok(-1.);
            }
            (((g.mul_add(0.7152, r * 0.2126) + b * 0.0722) * f64::from(scale)) / a) as f32
        }
        ResolvedBackdropReduction::LumaAlphaTiles {
            tiles,
            count,
            scale,
        } => {
            if tiles.len() > 65536 || count > tiles.len() || !scale.is_finite() {
                return Err(Error("invalid resolved tile count"));
            }
            let n = count - count % 8;
            let mut sums = [[0_f32; 2]; 8];
            for (i, p) in tiles[..n].iter().enumerate() {
                if !p.iter().copied().all(f32::is_finite) {
                    return Err(Error("invalid consumed tile pair"));
                }
                sums[i % 8][0] += p[0];
                sums[i % 8][1] += p[1];
            }
            let reduce = |j: usize| {
                ((sums[0][j] + sums[5][j]) + (sums[1][j] + sums[4][j]))
                    + ((sums[3][j] + sums[7][j]) + (sums[2][j] + sums[6][j]))
            };
            let a = reduce(1);
            if !a.is_finite() {
                return Err(Error("resolved alpha overflow"));
            }
            if a <= 0. {
                return Ok(-1.);
            }
            (scale * reduce(0)) / a
        }
    };
    if out.is_finite() {
        Ok(out)
    } else {
        Err(Error("resolved reduction overflow"))
    }
}
/// Independently observed delegate-to-observer lattice transport.
pub fn native_backdrop_observer_target(notification: f32) -> Result<f32> {
    if !(0. ..=1.).contains(&notification) || (notification * 64.).fract() != 0. {
        return Err(Error("invalid native notification"));
    }
    Ok((notification * 32.).round() / 32.)
}
/// Explicit HOST decision, not an inferred native async scheduling rule.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum BackdropDelivery {
    Accepted,
    Stale,
    Cancelled,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ResolvedBackdropDelivery {
    pub delivery: BackdropDelivery,
    pub raw: Option<f32>,
    pub notification: Option<f32>,
    pub target: Option<f32>,
}
pub fn resolved_backdrop_delivery(
    input: ResolvedBackdropReduction<'_>,
    delivery: BackdropDelivery,
) -> Result<ResolvedBackdropDelivery> {
    let mut out = ResolvedBackdropDelivery {
        delivery,
        raw: None,
        notification: None,
        target: None,
    };
    if delivery != BackdropDelivery::Accepted {
        return Ok(out);
    }
    let raw = native_resolved_backdrop_reduction(input)?;
    out.raw = Some(raw);
    if (0. ..=1.).contains(&raw) {
        let notification = crate::public::native_luma_notification(raw)?;
        out.notification = Some(notification);
        out.target = Some(native_backdrop_observer_target(notification)?);
    }
    Ok(out)
}

// Pass 31B: observed positive-normal target libm constants, not fitted output words.
const NATIVE_POW_LOG: [u64; 256] = [
    0x3ff6c16c16c16c17,
    0xc05042bd4b9a7c99,
    0x3ff6a13cd1537290,
    0xc050014332be0033,
    0x3ff6816816816817,
    0xc04f804ae8d0cd02,
    0x3ff661ec6a5122f9,
    0xc04efec61b011f85,
    0x3ff642c8590b2164,
    0xc04e7df5fe538ab3,
    0x3ff623fa77016240,
    0xc04dfdd89d586e2b,
    0x3ff6058160581606,
    0xc04d7e6c0abc3579,
    0x3ff5e75bb8d015e7,
    0xc04cffae611ad12b,
    0x3ff5c9882b931057,
    0xc04c819dc2d45fe4,
    0x3ff5ac056b015ac0,
    0xc04c043859e2fdb3,
    0x3ff58ed2308158ed,
    0xc04b877c57b1b070,
    0x3ff571ed3c506b3a,
    0xc04b0b67f4f46810,
    0x3ff5555555555555,
    0xc04a8ff971810a5e,
    0x3ff5390948f40feb,
    0xc04a152f142981b4,
    0x3ff51d07eae2f815,
    0xc0499b072a96c6b2,
    0x3ff5015015015015,
    0xc04921800924dd3b,
    0x3ff4e5e0a72f0539,
    0xc048a8980abfbd32,
    0x3ff4cab88725af6e,
    0xc048304d90c11fd3,
    0x3ff4afd6a052bf5b,
    0xc047b89f02cf2aad,
    0x3ff49539e3b2d067,
    0xc047418acebbf18f,
    0x3ff47ae147ae147b,
    0xc046cb0f6865c8ea,
    0x3ff460cbc7f5cf9a,
    0xc046552b49986277,
    0x3ff446f86562d9fb,
    0xc045dfdcf1eeae0e,
    0x3ff42d6625d51f87,
    0xc0456b22e6b578e5,
    0x3ff4141414141414,
    0xc044f6fbb2cec598,
    0x3ff3fb013fb013fb,
    0xc0448365e695d797,
    0x3ff3e22cbce4a902,
    0xc044106017c3eca3,
    0x3ff3c995a47babe7,
    0xc0439de8e1559f6f,
    0x3ff3b13b13b13b14,
    0xc0432bfee370ee68,
    0x3ff3991c2c187f63,
    0xc042baa0c34be1ec,
    0x3ff3813813813814,
    0xc04249cd2b13cd6c,
    0x3ff3698df3de0748,
    0xc041d982c9d52708,
    0x3ff3521cfb2b78c1,
    0xc04169c05363f158,
    0x3ff33ae45b57bcb2,
    0xc040fa848044b351,
    0x3ff323e34a2b10bf,
    0xc0408bce0d95fa38,
    0x3ff30d190130d190,
    0xc0401d9bbcfa61d4,
    0x3ff2f684bda12f68,
    0xc03f5fd8a9063e35,
    0x3ff2e025c04b8097,
    0xc03e857d3d361368,
    0x3ff2c9fb4d812ca0,
    0xc03dac22d3e441d3,
    0x3ff2b404ad012b40,
    0xc03cd3c712d31109,
    0x3ff29e4129e4129e,
    0xc03bfc67a7fff4cc,
    0x3ff288b01288b013,
    0xc03b2602497d5346,
    0x3ff27350b8812735,
    0xc03a5094b54d2828,
    0x3ff25e22708092f1,
    0xc0397c1cb13c7ec1,
    0x3ff2492492492492,
    0xc038a8980abfbd32,
    0x3ff23456789abcdf,
    0xc037d60496cfbb4c,
    0x3ff21fb78121fb78,
    0xc037046031c79f85,
    0x3ff20b470c67c0d9,
    0xc03633a8bf437ce1,
    0x3ff1f7047dc11f70,
    0xc03563dc29ffacb2,
    0x3ff1e2ef3b3fb874,
    0xc03494f863b8df35,
    0x3ff1cf06ada2811d,
    0xc033c6fb650cde51,
    0x3ff1bb4a4046ed29,
    0xc032f9e32d5bfdd1,
    0x3ff1a7b9611a7b96,
    0xc0322dadc2ab3497,
    0x3ff19453808ca29c,
    0xc03162593186da70,
    0x3ff1811811811812,
    0xc03097e38ce60649,
    0x3ff16e0689427379,
    0xc02f9c95dc1d1165,
    0x3ff15b1e5f75270d,
    0xc02e0b1ae8f2fd56,
    0x3ff1485f0e0acd3b,
    0xc02c7b528b70f1c5,
    0x3ff135c81135c811,
    0xc02aed391ab6674e,
    0x3ff12358e75d3033,
    0xc02960caf9abb7ca,
    0x3ff1111111111111,
    0xc027d60496cfbb4c,
    0x3ff0fef010fef011,
    0xc0264ce26c067157,
    0x3ff0ecf56be69c90,
    0xc024c560fe68af88,
    0x3ff0db20a88f4696,
    0xc0233f7cde14cf5a,
    0x3ff0c9714fbcda3b,
    0xc021bb32a600549d,
    0x3ff0b7e6ec259dc8,
    0xc020387efbca869e,
    0x3ff0a6810a6810a7,
    0xc01d6ebd1f1febfe,
    0x3ff0953f39010954,
    0xc01a6f9c377dd31b,
    0x3ff0842108421084,
    0xc0177394c9d958d5,
    0x3ff073260a47f7c6,
    0xc0147aa07357704f,
    0x3ff0624dd2f1a9fc,
    0xc01184b8e4c56af8,
    0x3ff05197f7d73404,
    0xc00d23afc49139f9,
    0x3ff0410410410410,
    0xc00743ee861f3556,
    0x3ff03091b51f5e1a,
    0xc0016a21e20a0a45,
    0x3ff0204081020408,
    0xbff72c7ba20f7327,
    0x3ff0101010101010,
    0xbfe720d9c06a835f,
    0x3ff0000000000000,
    0x0000000000000000,
    0x3fefc07f01fc07f0,
    0x3ff6fe50b6ef0851,
    0x3fef81f81f81f820,
    0x4006e79685c2d22a,
    0x3fef44659e4a4271,
    0x40111cd1d5133413,
    0x3fef07c1f07c1f08,
    0x4016bad3758efd87,
    0x3feecc07b301ecc0,
    0x401c4dfab90aab5f,
    0x3fee9131abf0b767,
    0x4020eb389fa29f9b,
    0x3fee573ac901e574,
    0x4023aa2fdd27f1c3,
    0x3fee1e1e1e1e1e1e,
    0x402663f6fac91316,
    0x3fede5d6e3f8868a,
    0x402918a16e46335b,
    0x3fedae6076b981db,
    0x402bc84240adabba,
    0x3fed77b654b82c34,
    0x402e72ec117fa5b2,
    0x3fed41d41d41d41d,
    0x40308c588cda79e4,
    0x3fed0cb58f6ec074,
    0x4031dcd197552b7b,
    0x3fecd85689039b0b,
    0x40332ae9e278ae1a,
    0x3feca4b3055ee191,
    0x403476a9f983f74d,
    0x3fec71c71c71c71c,
    0x4035c01a39fbd688,
    0x3fec3f8f01c3f8f0,
    0x40370742d4ef027f,
    0x3fec0e070381c0e0,
    0x40384c2bd02f03b3,
    0x3febdd2b899406f7,
    0x40398edd077e70df,
    0x3febacf914c1bad0,
    0x403acf5e2db4ec94,
    0x3feb7d6c3dda338b,
    0x403c0db6cdd94dee,
    0x3feb4e81b4e81b4f,
    0x403d49ee4c325970,
    0x3feb2036406c80d9,
    0x403e840be74e6a4d,
    0x3feaf286bca1af28,
    0x403fbc16b902680a,
    0x3feac5701ac5701b,
    0x4040790adbb03009,
    0x3fea98ef606a63be,
    0x40411307dad30b76,
    0x3fea6d01a6d01a6d,
    0x4041ac05b291f070,
    0x3fea41a41a41a41a,
    0x40424407ab0e073a,
    0x3fea16d3f97a4b02,
    0x4042db10fc4d9aaf,
    0x3fe9ec8e951033d9,
    0x40437124cea4cded,
    0x3fe9c2d14ee4a102,
    0x404406463b1b0449,
    0x3fe999999999999a,
    0x40449a784bcd1b8b,
    0x3fe970e4f80cb872,
    0x40452dbdfc4c96b3,
    0x3fe948b0fcd6e9e0,
    0x4045c01a39fbd688,
    0x3fe920fb49d0e229,
    0x4046518fe4677ba7,
    0x3fe8f9c18f9c18fa,
    0x4046e221cd9d0cde,
    0x3fe8d3018d3018d3,
    0x404771d2ba7efb3c,
    0x3fe8acb90f6bf3aa,
    0x404800a563161c54,
    0x3fe886e5f0abb04a,
    0x40488e9c72e0b226,
    0x3fe8618618618618,
    0x40491bba891f1709,
    0x3fe83c977ab2bedd,
    0x4049a802391e232f,
    0x3fe8181818181818,
    0x404a33760a7f6051,
    0x3fe7f405fd017f40,
    0x404abe18797f1f49,
    0x3fe7d05f417d05f4,
    0x404b47ebf73882a1,
    0x3fe7ad2208e0ecc3,
    0x404bd0f2e9e79031,
    0x3fe78a4c8178a4c8,
    0x404c592fad295b56,
    0x3fe767dce434a9b1,
    0x404ce0a4923a587d,
    0x3fe745d1745d1746,
    0x404d6753e032ea0f,
    0x3fe724287f46debc,
    0x404ded3fd442364c,
    0x3fe702e05c0b8170,
    0x404e726aa1e754d2,
    0x3fe6e1f76b4337c7,
    0x404ef6d67328e220,
];
const NATIVE_POW_EXP: [u64; 128] = [
    0x3ff0000000000000,
    0x3feff63da9fb3335,
    0x3fefec9a3e778061,
    0x3fefe315e86e7f85,
    0x3fefd9b0d3158574,
    0x3fefd06b29ddf6de,
    0x3fefc74518759bc8,
    0x3fefbe3ecac6f383,
    0x3fefb5586cf9890f,
    0x3fefac922b7247f7,
    0x3fefa3ec32d3d1a2,
    0x3fef9b66affed31b,
    0x3fef9301d0125b51,
    0x3fef8abdc06c31cc,
    0x3fef829aaea92de0,
    0x3fef7a98c8a58e51,
    0x3fef72b83c7d517b,
    0x3fef6af9388c8dea,
    0x3fef635beb6fcb75,
    0x3fef5be084045cd4,
    0x3fef54873168b9aa,
    0x3fef4d5022fcd91d,
    0x3fef463b88628cd6,
    0x3fef3f49917ddc96,
    0x3fef387a6e756238,
    0x3fef31ce4fb2a63f,
    0x3fef2b4565e27cdd,
    0x3fef24dfe1f56381,
    0x3fef1e9df51fdee1,
    0x3fef187fd0dad990,
    0x3fef1285a6e4030b,
    0x3fef0cafa93e2f56,
    0x3fef06fe0a31b715,
    0x3fef0170fc4cd831,
    0x3feefc08b26416ff,
    0x3feef6c55f929ff1,
    0x3feef1a7373aa9cb,
    0x3feeecae6d05d866,
    0x3feee7db34e59ff7,
    0x3feee32dc313a8e5,
    0x3feedea64c123422,
    0x3feeda4504ac801c,
    0x3feed60a21f72e2a,
    0x3feed1f5d950a897,
    0x3feece086061892d,
    0x3feeca41ed1d0057,
    0x3feec6a2b5c13cd0,
    0x3feec32af0d7d3de,
    0x3feebfdad5362a27,
    0x3feebcb299fddd0d,
    0x3feeb9b2769d2ca7,
    0x3feeb6daa2cf6642,
    0x3feeb42b569d4f82,
    0x3feeb1a4ca5d920f,
    0x3feeaf4736b527da,
    0x3feead12d497c7fd,
    0x3feeab07dd485429,
    0x3feea9268a5946b7,
    0x3feea76f15ad2148,
    0x3feea5e1b976dc09,
    0x3feea47eb03a5585,
    0x3feea34634ccc320,
    0x3feea23882552225,
    0x3feea155d44ca973,
    0x3feea09e667f3bcd,
    0x3feea012750bdabf,
    0x3fee9fb23c651a2f,
    0x3fee9f7df9519484,
    0x3fee9f75e8ec5f74,
    0x3fee9f9a48a58174,
    0x3fee9feb564267c9,
    0x3feea0694fde5d3f,
    0x3feea11473eb0187,
    0x3feea1ed0130c132,
    0x3feea2f336cf4e62,
    0x3feea427543e1a12,
    0x3feea589994cce13,
    0x3feea71a4623c7ad,
    0x3feea8d99b4492ed,
    0x3feeaac7d98a6699,
    0x3feeace5422aa0db,
    0x3feeaf3216b5448c,
    0x3feeb1ae99157736,
    0x3feeb45b0b91ffc6,
    0x3feeb737b0cdc5e5,
    0x3feeba44cbc8520f,
    0x3feebd829fde4e50,
    0x3feec0f170ca07ba,
    0x3feec49182a3f090,
    0x3feec86319e32323,
    0x3feecc667b5de565,
    0x3feed09bec4a2d33,
    0x3feed503b23e255d,
    0x3feed99e1330b358,
    0x3feede6b5579fdbf,
    0x3feee36bbfd3f37a,
    0x3feee89f995ad3ad,
    0x3feeee07298db666,
    0x3feef3a2b84f15fb,
    0x3feef9728de5593a,
    0x3feeff76f2fb5e47,
    0x3fef05b030a1064a,
    0x3fef0c1e904bc1d2,
    0x3fef12c25bd71e09,
    0x3fef199bdd85529c,
    0x3fef20ab5fffd07a,
    0x3fef27f12e57d14b,
    0x3fef2f6d9406e7b5,
    0x3fef3720dcef9069,
    0x3fef3f0b555dc3fa,
    0x3fef472d4a07897c,
    0x3fef4f87080d89f2,
    0x3fef5818dcfba487,
    0x3fef60e316c98398,
    0x3fef69e603db3285,
    0x3fef7321f301b460,
    0x3fef7c97337b9b5f,
    0x3fef864614f5a129,
    0x3fef902ee78b3ff6,
    0x3fef9a51fbc74c83,
    0x3fefa4afa2a490da,
    0x3fefaf482d8e67f1,
    0x3fefba1bee615a27,
    0x3fefc52b376bba97,
    0x3fefd0765b6e4540,
    0x3fefdbfdad9cbe14,
    0x3fefe7c1819e90d8,
    0x3feff3c22b8f71f1,
];
const NATIVE_POW_LP: [u64; 4] = [
    0xc0471559dca827eb,
    0x404ec71c53b3b1e8,
    0xc05715476529654c,
    0x40671547652aef42,
];
const NATIVE_POW_EP: [u64; 2] = [0x3eeebfbdff30d656, 0x3f762e4453e10dae];
const NATIVE_POW_CLAMP: [u64; 2] = [0x40e0000000000000, 0xc0e0000000000000];

fn native_positive_normal_powf(x: f32, y: f32) -> f32 {
    debug_assert!(x.is_normal() && x.is_sign_positive() && y.is_finite() && y != 0.);
    if x == 1. || y == 1. {
        return x;
    }
    let bits = x.to_bits();
    let t = bits.wrapping_sub(0x3f338000);
    let i = ((t >> 16) & 127) as usize;
    let k = (t & 0xff800000) as i32;
    let z = f32::from_bits(bits.wrapping_sub(k as u32)) as f64;
    let r = z.mul_add(f64::from_bits(NATIVE_POW_LOG[i * 2]), -1.);
    let a = f64::from_bits(NATIVE_POW_LOG[i * 2 + 1]) + f64::from(k >> 16);
    let p = NATIVE_POW_LP.map(f64::from_bits);
    let q = NATIVE_POW_EP.map(f64::from_bits);
    let poly = r.mul_add(p[0], p[1]).mul_add(r * r, r.mul_add(p[2], p[3]));
    let v = (f64::from(y) * poly.mul_add(r, a)).clamp(
        f64::from_bits(NATIVE_POW_CLAMP[1]),
        f64::from_bits(NATIVE_POW_CLAMP[0]),
    );
    let n = v.round() as i64;
    let u = v - n as f64;
    let scale = f64::from_bits(NATIVE_POW_EXP[(n & 127) as usize].wrapping_add((n as u64) << 45));
    (u.mul_add(q[0], q[1]) * u).mul_add(scale, scale) as f32
}

#[cfg(test)]
mod native_output_producer_power_tests {
    use super::native_positive_normal_powf;
    #[test]
    fn retained_native_power_words() {
        let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("evidence/qualification/native-output-producer-v1/power-replay.tsv.gz");
        let data = std::process::Command::new("gzip")
            .arg("-dc")
            .arg(path)
            .output()
            .unwrap();
        assert!(data.status.success());
        let s = String::from_utf8(data.stdout).unwrap();
        let mut count = 0;
        for line in s.lines() {
            let v: Vec<_> = line
                .split_whitespace()
                .map(|x| u32::from_str_radix(x, 16).unwrap())
                .collect();
            assert_eq!(
                native_positive_normal_powf(f32::from_bits(v[0]), f32::from_bits(v[1])).to_bits(),
                v[2],
                "{line}"
            );
            count += 1;
        }
        assert_eq!(count, 101944 + 9968);
    }
}
