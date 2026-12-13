//! Continuous, logical-point CPU implementation. No rasterized geometry.
//! Native algebra is bounded evidence, not a claim of universal equivalence.
#![forbid(unsafe_code)]
use std::{fmt, sync::Arc};

pub const TARGET: &str = "macOS 26.5.1 / 25F80 / Apple M2 / G14G";
pub type Vec2 = [f64; 2];
pub type Color = [f64; 4];
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Error(pub &'static str);
impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(self.0)
    }
}
impl std::error::Error for Error {}
type Result<T> = std::result::Result<T, Error>;
fn finite(v: &[f64]) -> bool {
    v.iter().all(|x| x.is_finite())
}
fn sat(x: f64) -> f64 {
    x.clamp(0., 1.)
}
fn mix(a: f64, b: f64, t: f64) -> f64 {
    a + (b - a) * t
}
fn len(p: Vec2) -> f64 {
    p[0].hypot(p[1])
}
fn sign(x: f64) -> f64 {
    if x >= 0. {
        1.
    } else {
        -1.
    }
}
const K: f64 = 1.5286649465560913;
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Field {
    pub distance: f64,
    pub normal: Vec2,
}
fn quadrant(q: Vec2, r: f64, b: Vec2) -> Field {
    let k = r.abs() * K;
    let adj = mix(k, r.abs(), b[0].max(b[1]));
    let xy = [q[0] + adj, q[1] + adj];
    let n = [((q[0] + k) / k).max(0.), ((q[1] + k) / k).max(0.)];
    let rad = len(n);
    let big = n[0].max(n[1]);
    let u = if big > 0. {
        sat(n[0].min(n[1]) / big)
    } else {
        0.
    };
    let poly = (((3.1560099124908447 - u * 0.9260540008544922) * u - 3.6412200927734375) * u
        + 1.268030047416687)
        * u
        + 0.2685309946537018;
    let rounded = rad + 1. - 1. / (1. - u * u * sat(rad) * poly);
    let smooth = len([
        (n[0] * K - 0.5286650061607361).max(0.),
        (n[1] * K - 0.5286650061607361).max(0.),
    ]) * 0.6541655659675598
        + 0.3458344340324402;
    let axis = if n[1] > n[0] { 1. } else { -1. };
    let value = mix(
        mix(rounded, smooth, b[0]),
        mix(rounded, smooth, b[1]),
        sat(0.5 - axis + axis * u),
    );
    let v = [xy[0].max(0.), xy[1].max(0.)];
    let l = len(v);
    Field {
        distance: xy[0].max(xy[1]).min(0.) + k * (value - 1.),
        normal: if l > 0. {
            [v[0] / l, v[1] / l]
        } else if xy[0] > xy[1] {
            [1., 0.]
        } else {
            [0., 1.]
        },
    }
}
fn factor(r: f64, h: f64) -> f64 {
    if r >= 0. {
        1.
    } else {
        sat((-K - h / r) * -1.891557216644287)
    }
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Shape {
    Mode4 { radius: f64 },
    Mode5 { radii: [f64; 4] },
    Rounded { radius: f64 },
}
impl Shape {
    pub fn field(self, p: Vec2, size: Vec2) -> Result<Field> {
        if !finite(&p) || !finite(&size) || size.iter().any(|v| *v <= 0.) {
            return Err(Error("invalid logical geometry"));
        }
        let h = [size[0] / 2., size[1] / 2.];
        let q = [p[0].abs() - h[0], p[1].abs() - h[1]];
        let s = [sign(p[0]), sign(p[1])];
        let v = match self {
            Self::Mode4 { radius: r } => {
                if !r.is_finite() || r <= 0. {
                    return Err(Error("mode4 requires positive radius"));
                }
                let mut a = quadrant(q, r, [0., 0.]);
                a.normal = [a.normal[0] * s[0], a.normal[1] * s[1]];
                a
            }
            Self::Mode5 {
                radii: [tl, tr, br, bl],
            } => {
                if !finite(&[tl, tr, br, bl]) || [tl, tr, br, bl].contains(&0.) {
                    return Err(Error("mode5 requires four nonzero signed radii"));
                }
                let a = factor((tl + tr) / 2., h[0]);
                let b = factor((tl + bl) / 2., h[1]);
                let c = factor((bl + br) / 2., h[0]);
                let d = factor((tr + br) / 2., h[1]);
                let mut best = Field {
                    distance: f64::NEG_INFINITY,
                    normal: [0., 0.],
                };
                for (sx, sy, r, bx, by) in [
                    (1., -1., tr, a, d),
                    (-1., -1., tl, a, b),
                    (1., 1., br, c, d),
                    (-1., 1., bl, c, b),
                ] {
                    let mut v = quadrant([sx * p[0] - h[0], sy * p[1] - h[1]], r, [bx, by]);
                    v.normal = [v.normal[0] * sx, v.normal[1] * sy];
                    if v.distance > best.distance {
                        best = v
                    }
                }
                best
            }
            Self::Rounded { radius: r } => {
                if !r.is_finite() || r < 0. || r > h[0].min(h[1]) {
                    return Err(Error("invalid circular corner radius"));
                }
                let a = [q[0] + r, q[1] + r];
                let b = [a[0].max(0.), a[1].max(0.)];
                let l = len(b);
                let normal = if l > 0. {
                    [
                        if p[0] == 0. { 0. } else { s[0] * b[0] / l },
                        if p[1] == 0. { 0. } else { s[1] * b[1] / l },
                    ]
                } else if a[0] > a[1] {
                    [if p[0] == 0. { 0. } else { s[0] }, 0.]
                } else if a[1] > a[0] {
                    [0., if p[1] == 0. { 0. } else { s[1] }]
                } else {
                    [0., 0.]
                };
                Field {
                    distance: l + a[0].max(a[1]).min(0.) - r,
                    normal,
                }
            }
        };
        if !finite(&[v.distance, v.normal[0], v.normal[1]]) {
            return Err(Error("nonfinite optical field"));
        }
        Ok(v)
    }
}
pub fn envelope(distance: f64, amount: f64, height: f64) -> Result<f64> {
    if !finite(&[distance, amount, height]) || height <= 0. {
        return Err(Error("invalid envelope"));
    }
    let t = sat(-distance / height);
    let u = 1. - t;
    Ok(amount * u * u / (1. + (t * (2. - t)).sqrt()))
}
pub fn native_public_blur_radius(regular: bool, size: Vec2) -> Result<f64> {
    if !finite(&size) || size.iter().any(|x| *x < 0.) {
        return Err(Error("invalid public dimensions"));
    }
    let m = size[0].min(size[1]);
    Ok(if regular {
        (2. + ((m - 48.) / 112.) * 2.).clamp(2., 4.)
    } else {
        (5. + ((m - 48.) / 72.) * 5.).clamp(5., 10.)
    })
}
/// Native mounted inactive filter scalar producer, explicit display scale.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct MountedFilterScalars {
    pub snapped_size: Vec2,
    pub inner_amount: f64,
    pub inner_height: f64,
    pub bleed_amount: f64,
    pub bleed_height: f64,
    pub shadow_amount: f64,
    pub shadow_height: f64,
    pub radius: f64,
    pub refraction_distance0: f64,
    pub refraction_distance1: f64,
}
pub fn native_mounted_filter_scalars(
    regular: bool,
    rect: [f64; 4],
    display_scale: f64,
) -> Result<MountedFilterScalars> {
    let [x, y, w, h] = rect;
    if !finite(&rect)
        || x < 0.
        || y < 0.
        || w <= 0.
        || h <= 0.
        || !display_scale.is_finite()
        || display_scale <= 0.
    {
        return Err(Error("invalid mounted native layout"));
    }
    let edge = |v: f64| -> Result<f64> {
        let t = (v * display_scale).round();
        if !t.is_finite() || t.abs() > 9007199254740991. {
            return Err(Error("native layout coordinate exhausted"));
        }
        Ok(t)
    };
    let size = [
        f64::from(((edge(x + w)? - edge(x)?) / display_scale) as f32),
        f64::from(((edge(y + h)? - edge(y)?) / display_scale) as f32),
    ];
    mounted_filter_from_size(regular, size, display_scale)
}
fn mounted_filter_from_size(
    regular: bool,
    size: Vec2,
    display_scale: f64,
) -> Result<MountedFilterScalars> {
    let end = 1. / display_scale - 1.;
    if !finite(&size) || size.iter().any(|v| *v <= 0.) || !end.is_finite() {
        return Err(Error("native snapped geometry exhausted"));
    }
    let d = size[0].min(size[1]);
    let bleed = if regular { 0.35 * d } else { 0. };
    Ok(MountedFilterScalars {
        snapped_size: size,
        inner_amount: (if regular { -0.8 * d } else { -d }).max(-60.),
        inner_height: ((if regular { 0.25 } else { 0.36 }) * d).min(20.),
        bleed_amount: bleed,
        bleed_height: bleed,
        shadow_amount: (0.625 * d).min(75.),
        shadow_height: 0.4 * d,
        radius: native_public_blur_radius(regular, size)?,
        refraction_distance0: -1.,
        refraction_distance1: end,
    })
}
/// Public mounted model-layer route; not private descriptor mode.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum MountedShape {
    Rectangle,
    Capsule,
    Circle,
    Continuous,
    Circular,
    Uneven,
    Triangle,
}
impl MountedShape {
    fn contents(self) -> bool {
        matches!(self, Self::Uneven | Self::Triangle)
    }
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum MountedElementMode {
    Bounds,
    Contents,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum MountedCornerCurve {
    Circular,
    Continuous,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct MountedShapeElement {
    pub mode: MountedElementMode,
    pub corner_curve: MountedCornerCurve,
    pub element_bounds: [f64; 4],
    pub element_position: Vec2,
    pub corner_radius: f64,
    pub contents_one_value_distance: f64,
    pub contents_zero_value_distance: f64,
    pub scalars: MountedFilterScalars,
}
/// Bounded public layout-size to backdrop model bounds projection.
/// Exact Float32 content extents, bounded analytic Float64 residual.
pub fn native_mounted_shape_bounds(shape: MountedShape, layout_size: Vec2) -> Result<[f64; 4]> {
    if !finite(&layout_size) || layout_size.iter().any(|&x| x <= 0.) {
        return Err(Error("invalid resolved layout size"));
    }
    let [w, h] = layout_size;
    let d = w.min(h);
    let out = if shape == MountedShape::Circle {
        [(w - d) / 2., (h - d) / 2., d, d]
    } else if shape.contents() {
        [0., 0., f64::from(w as f32), f64::from(h as f32)]
    } else {
        [0., 0., w, h]
    };
    if !finite(&out) || out[2] <= 0. || out[3] <= 0. {
        return Err(Error("invalid shape bounds"));
    }
    Ok(out)
}
/// Twice projected mounted model-layer AABB with intermediate local
/// snapping. Explicit read-back wrapper affine; not private SDF transform.
pub fn native_mounted_transformed_shape_bounds(
    shape: MountedShape,
    layout_size: Vec2,
    affine: [f64; 6],
    display_scale: f64,
) -> Result<[f64; 4]> {
    if !finite(&layout_size)
        || layout_size.iter().any(|&v| v <= 0.)
        || !finite(&affine)
        || !display_scale.is_finite()
        || display_scale <= 0.
    {
        return Err(Error("invalid mounted projection input"));
    }
    let [a, b, c, d, x, y] = affine;
    let det = a * d - b * c;
    if !det.is_finite() || det == 0. {
        return Err(Error("singular mounted transform"));
    }
    let (u, v, k, l) = (d / det, -b / det, -c / det, a / det);
    let inv = [u, v, k, l, -(u * x + k * y), -(v * x + l * y)];
    if !finite(&inv) {
        return Err(Error("mounted inverse overflow"));
    }
    fn project(r: [f64; 4], t: [f64; 6]) -> Result<[f64; 4]> {
        let [x, y, w, h] = r;
        let [a, b, c, d, tx, ty] = t;
        let mut points = [[0.; 2]; 4];
        let mut i = 0;
        for u in [x, x + w] {
            for v in [y, y + h] {
                points[i] = [a * u + c * v + tx, b * u + d * v + ty];
                i += 1;
            }
        }
        if !points.iter().all(|v| finite(v)) {
            return Err(Error("mounted projection overflow"));
        }
        let mut lo = points[0];
        let mut hi = points[0];
        for p in &points[1..] {
            for j in 0..2 {
                lo[j] = lo[j].min(p[j]);
                hi[j] = hi[j].max(p[j]);
            }
        }
        let out = [lo[0], lo[1], hi[0] - lo[0], hi[1] - lo[1]];
        if !finite(&out) {
            return Err(Error("mounted projection extent overflow"));
        }
        Ok(out)
    }
    let q = project(
        project([0., 0., layout_size[0], layout_size[1]], affine)?,
        inv,
    )?;
    let edge = |x: f64| -> Result<f64> {
        let t = x * display_scale;
        let f = t.floor();
        let v = f + if t - f >= 0.5 { 1. } else { 0. };
        if !v.is_finite() || v.abs() > 9007199254740991. {
            return Err(Error("mounted projection exhausted"));
        }
        Ok(v / display_scale)
    };
    let (left, top, right, bottom) = (
        edge(q[0])?,
        edge(q[1])?,
        edge(q[0] + q[2])?,
        edge(q[1] + q[3])?,
    );
    if !(right > left && bottom > top) {
        return Err(Error("mounted projection collapsed"));
    }
    let mut out = project(
        project([left, top, right - left, bottom - top], affine)?,
        inv,
    )?;
    if shape == MountedShape::Circle {
        let [x, y, w, h] = out;
        let d = w.min(h);
        out = [x + (w - d) / 2., y + (h - d) / 2., d, d];
    }
    if shape.contents() {
        out = out.map(|v| f64::from(v as f32));
    }
    if shape == MountedShape::Triangle {
        let [x, y, w, h] = out;
        let points = [[x + w / 2., y], [x + w, y + h], [x, y + h]].map(|p| {
            if p.iter().all(|x| x.abs() <= 32767.) {
                p.map(|x| f64::from(x as f32))
            } else {
                p
            }
        });
        let (mut lo, mut hi) = (points[0], points[0]);
        for p in points.iter().skip(1) {
            for i in 0..2 {
                lo[i] = lo[i].min(p[i]);
                hi[i] = hi[i].max(p[i]);
            }
        }
        out = [lo[0], lo[1], hi[0] - lo[0], hi[1] - lo[1]].map(|v| f64::from(v as f32));
    }
    if !finite(&out) || out[2] <= 0. || out[3] <= 0. {
        return Err(Error("mounted projection exhausted"));
    }
    Ok(out)
}
/// Exact admitted model-element fields from caller-resolved backdrop
/// bounds. Content texture samples, private geometry and GPU not inferred.
pub fn native_mounted_shape_element(
    shape: MountedShape,
    regular: bool,
    backdrop_bounds: [f64; 4],
    radius: f64,
    display_scale: f64,
) -> Result<MountedShapeElement> {
    let [x, y, w, h] = backdrop_bounds;
    if !finite(&backdrop_bounds)
        || w <= 0.
        || h <= 0.
        || !radius.is_finite()
        || radius < 0.
        || !display_scale.is_finite()
        || display_scale <= 0.
    {
        return Err(Error("invalid resolved mounted shape"));
    }
    let contents = shape.contents();
    if contents && backdrop_bounds.iter().any(|&v| f64::from(v as f32) != v) {
        return Err(Error("expected resolved content-backed bounds"));
    }
    let pos = if contents {
        [(x - 8.).floor(), (y - 8.).floor()]
    } else {
        [x, y]
    };
    let extent = if contents {
        [(x + w + 8.).ceil() - pos[0], (y + h + 8.).ceil() - pos[1]]
    } else {
        [w, h]
    };
    if !finite(&extent)
        || contents
            && (pos
                .iter()
                .any(|v| !v.is_finite() || v.abs() > 9007199254740991.)
                || extent.iter().any(|&v| v > 9007199254740991. || v <= 16.))
    {
        return Err(Error("native element extent exhausted"));
    }
    let d = w.min(h);
    let scalars = mounted_filter_from_size(regular, [w, h], display_scale)?;
    let corner_radius = match shape {
        MountedShape::Rectangle | MountedShape::Uneven | MountedShape::Triangle => 0.,
        MountedShape::Circle | MountedShape::Capsule => d / 2.,
        _ => radius.min(d / 2.),
    };
    Ok(MountedShapeElement {
        mode: if contents {
            MountedElementMode::Contents
        } else {
            MountedElementMode::Bounds
        },
        corner_curve: if matches!(shape, MountedShape::Capsule | MountedShape::Continuous) {
            MountedCornerCurve::Continuous
        } else {
            MountedCornerCurve::Circular
        },
        element_bounds: [0., 0., extent[0], extent[1]],
        element_position: pos,
        corner_radius,
        contents_one_value_distance: if contents { -scalars.inner_height } else { 1. },
        contents_zero_value_distance: if contents { 8. } else { 0. },
        scalars,
    })
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct MountedAffine {
    pub lanes: [f64; 4],
    pub position: Vec2,
}
/// Direct public CoreGraphics binary64 composition: first a, then b.
pub fn native_public_affine_concat(a: [f64; 6], b: [f64; 6]) -> Result<[f64; 6]> {
    if !finite(&a) || !finite(&b) {
        return Err(Error("invalid public affine"));
    }
    let [x, y, z, w, u, v] = a;
    let [aa, bb, cc, dd, tx, ty] = b;
    let out = [
        aa.mul_add(x, cc * y),
        bb.mul_add(x, dd * y),
        aa.mul_add(z, cc * w),
        bb.mul_add(z, dd * w),
        aa.mul_add(u, cc * v) + tx,
        bb.mul_add(u, dd * v) + ty,
    ];
    if !finite(&out) {
        return Err(Error("public affine composition exhausted"));
    }
    Ok(out)
}
pub fn native_public_affine_point(t: [f64; 6], p: Vec2) -> Result<Vec2> {
    if !finite(&t) || !finite(&p) {
        return Err(Error("invalid public affine point"));
    }
    let [a, b, c, d, tx, ty] = t;
    let [x, y] = p;
    let out = [a.mul_add(x, c * y) + tx, b.mul_add(x, d * y) + ty];
    if !finite(&out) {
        return Err(Error("public affine point exhausted"));
    }
    Ok(out)
}
fn native_public_standard_rect(r: [f64; 4]) -> Result<[f64; 4]> {
    if !r.iter().all(|v| v.is_finite()) || r[2].abs().max(r[3].abs()) == f64::MAX {
        return Err(Error("invalid public rectangle"));
    }
    let [x, y, w, h] = r;
    let r = [
        if w < 0. { x + w } else { x },
        if h < 0. { y + h } else { y },
        w.abs(),
        h.abs(),
    ];
    for k in 0..2 {
        let end = r[k] + r[k + 2];
        if !r[k].is_finite() || !end.is_finite() || (r[k + 2] > 0. && end == r[k]) {
            return Err(Error("public rectangle transport exhausted"));
        }
    }
    Ok(r)
}

/// Public CoreGraphics rectangle relations, for explicit same-coordinate-space inputs.
/// The finite dyadic witness does not qualify the external private SDF clip operation.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct NativePublicRectRelations {
    pub standardized_a: [f64; 4],
    pub standardized_b: [f64; 4],
    pub intersection: Option<[f64; 4]>,
    pub union: [f64; 4],
    pub intersects: bool,
    pub intersection_empty: bool,
}

pub fn native_public_rect_relations(a: [f64; 4], b: [f64; 4]) -> Result<NativePublicRectRelations> {
    let a = native_public_standard_rect(a)?;
    let b = native_public_standard_rect(b)?;
    let ae = [a[0] + a[2], a[1] + a[3]];
    let be = [b[0] + b[2], b[1] + b[3]];
    let lo = [a[0].max(b[0]), a[1].max(b[1])];
    let hi = [ae[0].min(be[0]), ae[1].min(be[1])];
    let intersection = if hi[0] < lo[0] || hi[1] < lo[1] {
        None
    } else {
        Some([lo[0], lo[1], hi[0] - lo[0], hi[1] - lo[1]])
    };
    let ul = [a[0].min(b[0]), a[1].min(b[1])];
    let union = [
        ul[0],
        ul[1],
        ae[0].max(be[0]) - ul[0],
        ae[1].max(be[1]) - ul[1],
    ];
    if !union.iter().all(|v| v.is_finite()) {
        return Err(Error("public rectangle union exhausted"));
    }
    // CGRect.intersects is not equivalent to a non-null or nonempty intersection:
    // a degenerate interval intersects at a shared lower endpoint, not upper.
    let intersects = (0..2).all(|k| a[k] == b[k] || (a[k] < be[k] && b[k] < ae[k]));
    Ok(NativePublicRectRelations {
        standardized_a: a,
        standardized_b: b,
        intersection,
        union,
        intersects,
        intersection_empty: intersection.is_none_or(|r| r[2] == 0. || r[3] == 0.),
    })
}

/// Project a standardized public rectangle through the qualified public affine
/// point arithmetic. Returns its AABB in the transform's destination space,
/// not a polygon intersection or a private SDF descriptor.
pub fn native_public_rect_transform(r: [f64; 4], t: [f64; 6]) -> Result<[f64; 4]> {
    let [x, y, w, h] = native_public_standard_rect(r)?;
    let mut lo = [f64::INFINITY; 2];
    let mut hi = [f64::NEG_INFINITY; 2];
    for u in [x, x + w] {
        for v in [y, y + h] {
            let p = native_public_affine_point(t, [u, v])?;
            for k in 0..2 {
                lo[k] = lo[k].min(p[k]);
                hi[k] = hi[k].max(p[k]);
            }
        }
    }
    let out = [lo[0], lo[1], hi[0] - lo[0], hi[1] - lo[1]];
    if !out.iter().all(|v| v.is_finite()) {
        return Err(Error("public rectangle projection exhausted"));
    }
    Ok(out)
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct MountedAffineChain {
    pub lanes: [f64; 4],
    pub position: Vec2,
    pub discarded: usize,
}
/// Adjacent public transformEffect modifiers, not across a clip boundary.
/// Position is a bounded model; exact downstream state requires read-back.
pub fn native_mounted_affine_chain(
    stages: &[[f64; 6]],
    base_origin: Vec2,
    layout_width: f64,
    rtl: bool,
) -> Result<MountedAffineChain> {
    if stages.len() > 1024 || stages.iter().any(|t| !finite(t)) {
        return Err(Error("invalid mounted affine chain"));
    }
    let identity = [1., 0., 0., 1., 0., 0.];
    let origin = native_mounted_affine(identity, base_origin, layout_width, rtl)?;
    let mut composed = identity;
    let mut local = [0., 0.];
    let mut position = origin.position;
    let mut discarded = 0;
    for &t in stages {
        let [a, b, c, d, _, _] = t;
        let det = a * d - b * c;
        if !det.is_finite() {
            return Err(Error("mounted affine determinant exhausted"));
        }
        if det == 0. {
            discarded += 1;
            continue;
        }
        let step = native_mounted_affine(t, [0., 0.], layout_width, rtl)?;
        let absolute = native_mounted_affine(t, base_origin, layout_width, rtl)?;
        let [a, b, c, d] = step.lanes;
        position = native_public_affine_point(
            [a, b, c, d, absolute.position[0], absolute.position[1]],
            local,
        )?;
        local =
            native_public_affine_point([a, b, c, d, step.position[0], step.position[1]], local)?;
        composed = native_public_affine_concat(composed, t)?;
    }
    let lanes = native_mounted_affine(composed, [0., 0.], layout_width, rtl)?.lanes;
    Ok(MountedAffineChain {
        lanes,
        position,
        discarded,
    })
}
/// Explicit public affine to mounted wrapper; no private SDF transform selection.
pub fn native_mounted_affine(
    affine: [f64; 6],
    base_origin: Vec2,
    layout_width: f64,
    rtl: bool,
) -> Result<MountedAffine> {
    if !finite(&affine) || !finite(&base_origin) || !layout_width.is_finite() || layout_width <= 0.
    {
        return Err(Error("invalid mounted affine operands"));
    }
    let [a, b, c, d, tx, ty] = affine;
    let [x, y] = base_origin;
    let w = layout_width;
    let lanes = [a, if rtl { -b } else { b }, if rtl { -c } else { c }, d].map(|v| {
        if v == 0. {
            0.
        } else {
            v
        }
    });
    let position = if rtl {
        [x + (w - (a * w + tx)), y + (w * b + ty)]
    } else {
        [x + tx, y + ty]
    };
    if !finite(&position) {
        return Err(Error("mounted affine position overflow"));
    }
    Ok(MountedAffine { lanes, position })
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct ObservedSdfContentImage {
    pub width: u32,
    pub height: u32,
    pub bytes_per_row: u32,
    pub bits_per_component: u8,
    pub bits_per_pixel: u8,
    pub alpha_info: u8,
    pub color_space: &'static str,
}
/// Metadata only for the observed 2x owned content-backed SDF image branch.
pub fn native_observed_sdf_content_image(element_size: Vec2) -> Result<ObservedSdfContentImage> {
    if !finite(&element_size)
        || element_size
            .iter()
            .any(|&v| v <= 0. || v.fract() != 0. || v > 0x1fffffff as f64)
    {
        return Err(Error("invalid content image dimensions"));
    }
    let width = 2 * element_size[0] as u32;
    let height = 2 * element_size[1] as u32;
    Ok(ObservedSdfContentImage {
        width,
        height,
        bytes_per_row: 4 * width,
        bits_per_component: 10,
        bits_per_pixel: 32,
        alpha_info: 6,
        color_space: "kCGColorSpaceSRGB",
    })
}
/// Admitted public model-layer shape families, including explicitly delegated
/// paths. The enum is a resolved family, not a classifier for arbitrary Path.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum PublicMountedShapeRoute {
    Rectangle,
    Capsule,
    Circle,
    Continuous,
    Circular,
    Uneven,
    Triangle,
    CircularCapsule,
    EqualUneven,
    CircularUneven,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct PublicMountedShapeState {
    pub mode: MountedElementMode,
    pub corner_curve: MountedCornerCurve,
    pub element_bounds: [f64; 4],
    pub element_position: Vec2,
    pub corner_radius: f64,
    pub contents_one_value_distance: f64,
    pub contents_zero_value_distance: f64,
    pub contents_scale: u8,
    pub content_image: Option<ObservedSdfContentImage>,
}

/// Explicit resolved mounted backdrop bounds, including finite collapsed
/// geometry. Content image is metadata only, not a capture or raster cache.
pub fn native_public_mounted_shape_route(
    shape: PublicMountedShapeRoute,
    regular: bool,
    backdrop_bounds: [f64; 4],
    radius: f64,
) -> Result<PublicMountedShapeState> {
    use PublicMountedShapeRoute::*;
    let [x, y, w, h] = backdrop_bounds;
    if !finite(&backdrop_bounds) || w < 0. || h < 0. || !radius.is_finite() || radius < 0. {
        return Err(Error("invalid resolved public shape route"));
    }
    let contents = matches!(shape, Uneven | Triangle | EqualUneven | CircularUneven);
    if contents && backdrop_bounds.iter().any(|&v| f64::from(v as f32) != v) {
        return Err(Error("expected resolved content-backed bounds"));
    }
    let d = w.min(h);
    let corner_radius = match shape {
        Rectangle | Uneven | Triangle | EqualUneven | CircularUneven => 0.,
        Capsule | Circle | CircularCapsule => d / 2.,
        Continuous | Circular => radius.min(d / 2.),
    };
    let continuous = (shape == Continuous && radius > 0.) || (shape == Capsule && d > 0.);
    let pos = if contents {
        [(x - 8.).floor(), (y - 8.).floor()]
    } else {
        [x, y]
    };
    let extent = if contents {
        [(x + w + 8.).ceil() - pos[0], (y + h + 8.).ceil() - pos[1]]
    } else {
        [w, h]
    };
    if !finite(&extent)
        || contents
            && (pos.iter().any(|v| v.abs() > 9007199254740991.) || extent.iter().any(|&v| v < 16.))
    {
        return Err(Error("public shape route transport exhausted"));
    }
    let content_image = if contents {
        Some(native_observed_sdf_content_image(extent)?)
    } else {
        None
    };
    Ok(PublicMountedShapeState {
        mode: if contents {
            MountedElementMode::Contents
        } else {
            MountedElementMode::Bounds
        },
        corner_curve: if continuous {
            MountedCornerCurve::Continuous
        } else {
            MountedCornerCurve::Circular
        },
        element_bounds: [0., 0., extent[0], extent[1]],
        element_position: pos,
        corner_radius,
        contents_one_value_distance: if contents {
            -((if regular { 0.25 } else { 0.36 }) * d).clamp(2., 20.)
        } else {
            1.
        },
        contents_zero_value_distance: if contents { 8. } else { 0. },
        contents_scale: if contents { 2 } else { 1 },
        content_image,
    })
}

/// Candidate for the observed positive-size, bounds-backed, explicit-scalar
/// descriptor route. Does not produce presence flags or infer a sentinel.
/// A missing candidate is not evidence of a native draw being absent.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct PublicAnalyticRadiusCandidate {
    pub radius_bits: u32,
    pub masked_shape_word: u8,
}

pub fn native_public_analytic_radius_candidate(
    shape: PublicMountedShapeRoute,
    backdrop_bounds: [f64; 4],
    radius: f64,
) -> Result<Option<PublicAnalyticRadiusCandidate>> {
    let state = native_public_mounted_shape_route(shape, false, backdrop_bounds, radius)?;
    if state.mode != MountedElementMode::Bounds
        || backdrop_bounds[2] == 0.
        || backdrop_bounds[3] == 0.
    {
        return Ok(None);
    }
    let r = state.corner_radius as f32;
    if !r.is_finite() {
        return Err(Error("public analytic radius transport exhausted"));
    }
    Ok(Some(PublicAnalyticRadiusCandidate {
        radius_bits: if r == 0. { 0 } else { r.to_bits() },
        masked_shape_word: if state.corner_curve == MountedCornerCurve::Continuous {
            1
        } else {
            0
        },
    }))
}

pub fn observed_blur_word(radius: f32, transform: f32, surface: f32) -> Result<f32> {
    if [radius, transform, surface]
        .iter()
        .any(|v| !v.is_finite() || *v < 0.)
    {
        return Err(Error("invalid blur word operands"));
    }
    Ok(radius * ((transform * surface) * 1.6))
}
pub fn blur_lod(word: f32, distribution: f32) -> Result<f64> {
    if [word, distribution]
        .iter()
        .any(|v| !v.is_finite() || *v < 0.)
    {
        return Err(Error("invalid lod operands"));
    }
    let t = word * distribution;
    Ok((if t < 2. { 0.5 * t + 1. } else { t } as f64)
        .log2()
        .max(0.))
}
/// Analytic integral of the clamped, piecewise-linear basis along one axis.
/// Fixed source grid is independent of output sample density.
pub fn axis_weights(n: usize, lo: f64, hi: f64) -> Result<Vec<f64>> {
    check_footprint(n, lo, hi)?;
    let mut weights = vec![0.; n];
    axis_weights_range(n, lo, hi, 0, &mut weights)?;
    Ok(weights)
}
fn check_footprint(n: usize, lo: f64, hi: f64) -> Result<()> {
    if n == 0 || !finite(&[lo, hi]) || hi < lo {
        return Err(Error("invalid source footprint"));
    }
    Ok(())
}
// The exact nonzero support is a contiguous clamped range. The dense public
// API and sparse integration share the original ordered weight arithmetic.
enum SparseWeights {
    Inline { values: [f64; 16], len: usize },
    Heap(Vec<f64>),
}
impl SparseWeights {
    fn new(len: usize) -> Self {
        if len <= 16 {
            Self::Inline {
                values: [0.; 16],
                len,
            }
        } else {
            Self::Heap(vec![0.; len])
        }
    }
    fn as_mut_slice(&mut self) -> &mut [f64] {
        match self {
            Self::Inline { values, len } => &mut values[..*len],
            Self::Heap(values) => values,
        }
    }
    fn as_slice(&self) -> &[f64] {
        match self {
            Self::Inline { values, len } => &values[..*len],
            Self::Heap(values) => values,
        }
    }
}
fn sparse_axis_weights(n: usize, lo: f64, hi: f64) -> Result<(usize, SparseWeights)> {
    check_footprint(n, lo, hi)?;
    let last = (n - 1) as f64;
    let start = lo.clamp(0., last).floor() as usize;
    let end = if hi == lo {
        (start + 1).min(n - 1)
    } else {
        hi.clamp(0., last).ceil() as usize
    };
    let mut weights = SparseWeights::new(end - start + 1);
    axis_weights_range(n, lo, hi, start, weights.as_mut_slice())?;
    Ok((start, weights))
}
fn axis_weights_range(n: usize, lo: f64, hi: f64, start: usize, w: &mut [f64]) -> Result<()> {
    let end = start + w.len() - 1;
    if n == 1 {
        w[0] = 1.;
        return Ok(());
    }
    let last = (n - 1) as f64;
    if hi == lo {
        let p = lo.clamp(0., last);
        let i = p.floor() as usize;
        let t = p - i as f64;
        w[i - start] += 1. - t;
        w[(i + 1).min(n - 1) - start] += t;
        return Ok(());
    }
    let width = hi - lo;
    if !width.is_finite() {
        return Err(Error("source footprint too large"));
    }
    if start == 0 {
        w[0] += (hi.min(0.) - lo).max(0.);
    }
    if end == n - 1 {
        w[end - start] += (hi - lo.max(last)).max(0.);
    }
    let a0 = lo.max(0.);
    let b0 = hi.min(last);
    if a0 < b0 {
        for i in (a0.floor() as usize)..(b0.ceil() as usize) {
            let a = a0.max(i as f64) - i as f64;
            let b = b0.min((i + 1) as f64) - i as f64;
            let d = b - a;
            if d > 0. {
                let m = (a + b) / 2.;
                w[i - start] += d * (1. - m);
                w[i + 1 - start] += d * m
            }
        }
    }
    for v in w {
        *v /= width
    }
    Ok(())
}
#[derive(Clone, Debug)]
pub struct Scene {
    width: usize,
    height: usize,
    rgba: Arc<[Color]>,
    uniform_rgb: Option<[f64; 3]>,
    origin: Vec2,
    step: Vec2,
}
impl Scene {
    pub fn new(
        width: usize,
        height: usize,
        rgba: Vec<Color>,
        origin: Vec2,
        step: Vec2,
    ) -> Result<Self> {
        if width == 0
            || height == 0
            || width.checked_mul(height) != Some(rgba.len())
            || rgba.len() > 16_777_216
            || rgba.iter().any(|c| !finite(c))
            || !finite(&origin)
            || !finite(&step)
            || step.iter().any(|v| *v <= 0.)
        {
            return Err(Error("invalid fixed source"));
        }
        let [r, g, b, _] = rgba[0];
        let uniform_rgb = ([r, g, b].iter().all(|v| (0. ..=1.).contains(v))
            && rgba.iter().all(|c| *c == [r, g, b, 1.]))
        .then_some([r, g, b]);
        Ok(Self {
            width,
            height,
            rgba: rgba.into(),
            uniform_rgb,
            origin,
            step,
        })
    }
    /// Exact uniform opaque linear grayscale source, not a native reducer.
    pub fn uniform_gray(&self) -> Option<f64> {
        let [r, g, b] = self.uniform_rgb?;
        (r == g && g == b).then_some(r)
    }
    /// Exact uniform opaque linear RGB source, not a native reducer.
    pub fn uniform_rgb(&self) -> Option<[f64; 3]> {
        self.uniform_rgb
    }
    /// Share immutable texels while changing the logical lattice origin.
    pub fn with_origin(&self, origin: Vec2) -> Result<Self> {
        if !finite(&origin) {
            return Err(Error("invalid source origin"));
        }
        Ok(Self {
            origin,
            ..self.clone()
        })
    }
    /// Exact bilinear reconstruction on the fixed source lattice in constant time.
    pub fn sample(&self, p: Vec2) -> Result<Color> {
        if !finite(&p) {
            return Err(Error("invalid point"));
        }
        let x = (p[0] - self.origin[0]) / self.step[0];
        let y = (p[1] - self.origin[1]) / self.step[1];
        if !finite(&[x, y]) {
            return Err(Error("source lattice coordinates overflow"));
        }
        let u = x.clamp(0., (self.width - 1) as f64);
        let v = y.clamp(0., (self.height - 1) as f64);
        let i = u.floor() as usize;
        let j = (i + 1).min(self.width - 1);
        let k = v.floor() as usize;
        let l = (k + 1).min(self.height - 1);
        let tx = u - i as f64;
        let ty = v - k as f64;
        let weights = [
            (1. - tx) * (1. - ty),
            (1. - tx) * ty,
            tx * (1. - ty),
            tx * ty,
        ];
        let nodes = [
            self.rgba[k * self.width + i],
            self.rgba[l * self.width + i],
            self.rgba[k * self.width + j],
            self.rgba[l * self.width + j],
        ];
        Ok(std::array::from_fn(|c| {
            (0..4).map(|q| weights[q] * nodes[q][c]).sum()
        }))
    }
    pub fn integrate(&self, p: Vec2, r: Vec2) -> Result<Color> {
        if !finite(&p) || !finite(&r) || r.iter().any(|v| *v < 0.) {
            return Err(Error("invalid footprint"));
        }
        if r == [0., 0.] {
            return self.sample(p);
        }
        let x = (p[0] - self.origin[0]) / self.step[0];
        let y = (p[1] - self.origin[1]) / self.step[1];
        let rx = r[0] / self.step[0];
        let ry = r[1] / self.step[1];
        let (x0, wx) = sparse_axis_weights(self.width, x - rx, x + rx)?;
        let (y0, wy) = sparse_axis_weights(self.height, y - ry, y + ry)?;
        let mut out = [0.; 4];
        for (j, b) in wy
            .as_slice()
            .iter()
            .copied()
            .enumerate()
            .filter(|(_, b)| *b != 0.)
        {
            for (i, a) in wx.as_slice().iter().enumerate().filter(|(_, a)| **a != 0.) {
                for (k, v) in out.iter_mut().enumerate() {
                    *v += self.rgba[(y0 + j) * self.width + x0 + i][k] * a * b
                }
            }
        }
        Ok(out)
    }
    pub fn diamond(&self, p: Vec2, pitch: Vec2) -> Result<Color> {
        if !finite(&pitch) || pitch.iter().any(|x| *x <= 0.) {
            return Err(Error("invalid diamond pitch"));
        }
        let mut out = [0.; 4];
        for y in -2i32..=2 {
            for x in -2i32..=2 {
                let m = x.abs() + y.abs();
                if m > 2 {
                    continue;
                }
                let w = match m {
                    0 => 0.10546875,
                    1 => 0.0902099609375,
                    _ => {
                        if x.abs() == 1 && y.abs() == 1 {
                            0.07708740234375
                        } else {
                            0.05633544921875
                        }
                    }
                };
                let c = self.sample([
                    p[0] + 2. * x as f64 * pitch[0],
                    p[1] + 2. * y as f64 * pitch[1],
                ])?;
                for k in 0..4 {
                    out[k] += c[k] * w
                }
            }
        }
        Ok(out)
    }
}
#[derive(Clone, Copy, Debug)]
pub enum Kernel {
    Box { radius: Vec2 },
    Diamond { pitch: Vec2 },
}
#[derive(Clone, Copy, Debug)]
pub enum Face {
    Clear {
        black: f64,
        white: f64,
    },
    Regular {
        rows: [[f64; 4]; 3],
    },
    AirBackground {
        rows: [[f64; 4]; 3],
    },
    /// Ordinary renderer projection with an independently qualified inactive
    /// full-coverage byte interior; fringe retains portable interpolation.
    InactiveInterior {
        rows: [[f64; 4]; 3],
        rgb: [f64; 3],
        radius: f64,
    },
    Identity,
}
#[derive(Clone, Copy, Debug)]
pub struct Material {
    pub amount: f64,
    pub depth: f64,
    pub face: Face,
    pub kernel: Kernel,
    pub tint: Color,
    pub film: f64,
}
#[derive(Clone, Copy, Debug, Default)]
pub struct Interaction {
    pub pointer: Vec2,
    pub velocity: Vec2,
    pub hover: f64,
    pub press: f64,
}
#[derive(Clone, Copy, Debug)]
pub struct Surface {
    pub center: Vec2,
    pub size: Vec2,
    pub shape: Shape,
    pub material: Material,
    pub interaction: Interaction,
}
impl Surface {
    pub fn evaluate(&self, scene: &Scene, p: Vec2) -> Result<Color> {
        let m = self.material;
        if matches!(m.face, Face::Identity) {
            return Ok([0.; 4]);
        }
        let local = [p[0] - self.center[0], p[1] - self.center[1]];
        let f = self.shape.field(local, self.size)?;
        self.evaluate_field(scene, p, f)
    }
    pub fn evaluate_field(&self, scene: &Scene, p: Vec2, f: Field) -> Result<Color> {
        let m = self.material;
        if matches!(m.face, Face::Identity) {
            return Ok([0.; 4]);
        }
        if !finite(&[p[0], p[1], f.distance, f.normal[0], f.normal[1]]) {
            return Err(Error("invalid explicit continuous field"));
        }
        if f.distance > 0. {
            return Ok([0.; 4]);
        }
        let disp = envelope(f.distance, m.amount, m.depth)?;
        let i = self.interaction;
        if !finite(&[
            i.pointer[0],
            i.pointer[1],
            i.velocity[0],
            i.velocity[1],
            i.hover,
            i.press,
            m.film,
        ]) || !(0. ..=1.).contains(&i.hover)
            || !(0. ..=1.).contains(&i.press)
            || !(0. ..=1.).contains(&m.film)
            || !m.tint.iter().all(|v| (0. ..=1.).contains(v))
        {
            return Err(Error("invalid material/interaction"));
        }
        let d = self.size[0].min(self.size[1]);
        let reach = self
            .size
            .map(|z| 24f64.max(d * 0.8) * (z / d.max(1.)).clamp(1., 2.4));
        let rel = [
            (p[0] - i.pointer[0]) / reach[0],
            (p[1] - i.pointer[1]) / reach[1],
        ];
        let prox = (-(rel[0] * rel[0] + rel[1] * rel[1])).exp();
        let shift = [0, 1].map(|k| {
            prox * (rel[k] * (i.hover * 0.55 + i.press * 1.1)
                + i.velocity[k] * (i.hover * 0.42 + i.press * 0.65))
        });
        let at = [
            p[0] + f.normal[0] * disp + shift[0],
            p[1] + f.normal[1] * disp + shift[1],
        ];
        let src = match m.kernel {
            Kernel::Box { radius } => scene.integrate(at, radius)?,
            Kernel::Diamond { pitch } => scene.diamond(at, pitch)?,
        };
        if let Face::AirBackground { rows } = m.face {
            return air_material::background(src, rows);
        }
        let rim = (-f.distance.abs() * 1.16).exp();
        let edge = (rim * 0.28).clamp(0., 0.28);
        let light = prox * (i.hover * 0.075 + i.press * 0.06) + rim * prox * i.press * 0.035;
        let mut color = [0.; 4];
        for k in 0..3 {
            let c = match m.face {
                Face::Clear { black, white } => {
                    black + sat(src[k] + edge + light) * (white - black)
                }
                Face::Regular { rows } | Face::InactiveInterior { rows, .. } => sat(src[0]
                    * rows[k][0]
                    + src[1] * rows[k][1]
                    + src[2] * rows[k][2]
                    + rows[k][3]
                    + (edge + light) * 0.75),
                Face::AirBackground { .. } => unreachable!(),
                Face::Identity => 0.,
            };
            color[k] = mix(c, m.tint[k], m.tint[3] * m.film)
        }
        if let Face::InactiveInterior { rgb, radius, .. } = m.face {
            let q = [
                (p[0] - self.center[0]).abs() - self.size[0] / 2. + radius,
                (p[1] - self.center[1]).abs() - self.size[1] / 2. + radius,
            ];
            let distance = q[0].max(0.).hypot(q[1].max(0.)) + q[0].max(q[1]).min(0.) - radius;
            let t = (-distance / 2.).clamp(0., 1.);
            let w = t * t * (3. - 2. * t);
            for k in 0..3 {
                color[k] = if w == 1. {
                    rgb[k]
                } else {
                    color[k] + (rgb[k] - color[k]) * w
                };
            }
        }
        color[3] = 1.;
        if !finite(&color) {
            return Err(Error("nonfinite color"));
        }
        Ok(color)
    }
}
#[derive(Clone, Copy, Debug)]
pub struct Viewport {
    pub width: usize,
    pub height: usize,
    pub origin: Vec2,
    pub density: f64,
    pub magnification: f64,
    pub samples: usize,
}
impl Viewport {
    pub fn render(&self, surface: &Surface, scene: &Scene) -> Result<Vec<Color>> {
        self.render_with(surface, scene, |p, _| surface.evaluate(scene, p))
    }
    /// Localize the surface, source, viewport and active pointer together.
    pub fn rebase(
        &self,
        surface: &Surface,
        scene: &Scene,
        anchor: Vec2,
        origin_offset: Vec2,
    ) -> Result<(Surface, Scene, Self)> {
        if !finite(&anchor) || !finite(&origin_offset) || !finite(&surface.interaction.pointer) {
            return Err(Error("invalid frame anchor"));
        }
        let relative = |p: Vec2| [p[0] - anchor[0], p[1] - anchor[1]];
        let center = relative(surface.center);
        let mut origin = relative(self.origin);
        for i in 0..2 {
            origin[i] += origin_offset[i];
        }
        let mut interaction = surface.interaction;
        interaction.pointer = if interaction.hover != 0. || interaction.press != 0. {
            relative(interaction.pointer)
        } else {
            origin
        };
        if !finite(&center) || !finite(&origin) || !finite(&interaction.pointer) {
            return Err(Error("local coordinates overflow"));
        }
        Ok((
            Surface {
                center,
                interaction,
                ..*surface
            },
            scene.with_origin(relative(scene.origin))?,
            Self { origin, ..*self },
        ))
    }
    pub fn render_rebased(
        &self,
        surface: &Surface,
        scene: &Scene,
        anchor: Vec2,
        origin_offset: Vec2,
    ) -> Result<Vec<Color>> {
        let (surface, scene, viewport) = self.rebase(surface, scene, anchor, origin_offset)?;
        viewport.render(&surface, &scene)
    }
    pub(crate) fn validate_precision(&self, surface: &Surface, scene: &Scene) -> Result<()> {
        let n = self
            .width
            .checked_mul(self.height)
            .ok_or(Error("tile overflow"))?;
        let rate = self.density * self.magnification;
        if n == 0
            || n > 16_777_216
            || n.checked_mul(self.samples)
                .and_then(|x| x.checked_mul(self.samples))
                .map_or(true, |x| x > 67_108_864)
            || !finite(&[
                rate,
                self.density,
                self.magnification,
                self.origin[0],
                self.origin[1],
            ])
            || self.density <= 0.
            || self.magnification <= 0.
            || rate <= 0.
            || !(1..=16).contains(&self.samples)
        {
            return Err(Error("invalid viewport"));
        }
        // Bound coordinate transport relative to the requested output footprint.
        // This is a dispatch guard, not a formal bound on the entire optical operator.
        let pixel = 1. / rate;
        let span = [self.width as f64 / rate, self.height as f64 / rate];
        if !finite(&[
            pixel,
            span[0],
            span[1],
            self.origin[0] + span[0],
            self.origin[1] + span[1],
        ]) || pixel <= 0.
        {
            return Err(Error("viewport footprint overflow"));
        }
        let extent = self
            .origin
            .into_iter()
            .chain(surface.center)
            .chain(surface.size)
            .chain(scene.origin)
            .chain(scene.step)
            .map(f64::abs)
            .fold(1f64, f64::max)
            .max(self.width as f64 / rate)
            .max(self.height as f64 / rate);
        if extent * f64::EPSILON * 16. > pixel / 16. {
            return Err(Error(
                "coordinate precision exhausted; rebase or use higher precision",
            ));
        }
        Ok(())
    }
    // Shared final-pixel quadrature for independently evaluated logical fields.
    pub(crate) fn render_with(
        &self,
        surface: &Surface,
        scene: &Scene,
        mut sample: impl FnMut(Vec2, f64) -> Result<Color>,
    ) -> Result<Vec<Color>> {
        self.validate_precision(surface, scene)?;
        let n = self.width * self.height;
        let rate = self.density * self.magnification;
        let pixel = 1. / rate;
        let mut out = vec![[0.; 4]; n];
        let count = (self.samples * self.samples) as f64;
        for y in 0..self.height {
            for x in 0..self.width {
                for sy in 0..self.samples {
                    for sx in 0..self.samples {
                        let p = [
                            self.origin[0]
                                + (x as f64 + (sx as f64 + 0.5) / self.samples as f64) / rate,
                            self.origin[1]
                                + (y as f64 + (sy as f64 + 0.5) / self.samples as f64) / rate,
                        ];
                        let c = sample(p, pixel / 16.)?;
                        if !finite(&c) || !(0. ..=1.).contains(&c[3]) {
                            return Err(Error("invalid output sample"));
                        }
                        for k in 0..4 {
                            out[y * self.width + x][k] +=
                                c[k] * if k < 3 { c[3] } else { 1. } / count
                        }
                    }
                }
            }
        }
        Ok(out)
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn axes_partition() {
        for n in [1, 2, 9] {
            for (lo, hi) in [(-10., -2.), (-3., 4.5), (0.5, 0.5), (3., 40.), (-5., 50.)] {
                let w = axis_weights(n, lo, hi).unwrap();
                assert!((w.iter().sum::<f64>() - 1.).abs() < 1e-12);
                assert!(w.iter().all(|x| *x >= 0.))
            }
        }
    }
    #[test]
    fn scaling() {
        for mode in [
            Shape::Mode4 { radius: 12. },
            Shape::Mode5 {
                radii: [-12., -8., -4., -5.],
            },
            Shape::Rounded { radius: 10. },
        ] {
            let p = [47., 20.];
            let a = mode.field(p, [100., 60.]).unwrap();
            for scale in [0.001, 1000., 1e6] {
                let shape = match mode {
                    Shape::Mode4 { radius } => Shape::Mode4 {
                        radius: radius * scale,
                    },
                    Shape::Mode5 { radii } => Shape::Mode5 {
                        radii: radii.map(|r| r * scale),
                    },
                    Shape::Rounded { radius } => Shape::Rounded {
                        radius: radius * scale,
                    },
                };
                let b = shape
                    .field(p.map(|v| v * scale), [100. * scale, 60. * scale])
                    .unwrap();
                assert!((a.distance - b.distance / scale).abs() < 1e-8);
                for k in 0..2 {
                    assert!((a.normal[k] - b.normal[k]).abs() < 1e-8)
                }
            }
        }
    }
    #[test]
    fn clear_and_identity() {
        let scene =
            Scene::new(2, 2, vec![[0.25, 0.5, 0.75, 1.]; 4], [0., 0.], [100., 100.]).unwrap();
        let mut s = Surface {
            center: [50., 50.],
            size: [60., 40.],
            shape: Shape::Rounded { radius: 8. },
            material: Material {
                amount: -40.,
                depth: 10.,
                face: Face::Clear {
                    black: 0.,
                    white: 1.,
                },
                kernel: Kernel::Diamond { pitch: [1., 1.] },
                tint: [0.; 4],
                film: 1.,
            },
            interaction: Interaction::default(),
        };
        let a = s.evaluate(&scene, [50., 50.]).unwrap();
        assert_eq!(a[3], 1.);
        assert!((a[0] - 0.25).abs() < 0.002);
        assert_eq!(s.evaluate(&scene, [0., 0.]).unwrap(), [0.; 4]);
        s.material.face = Face::Identity;
        assert_eq!(s.evaluate(&scene, [50., 50.]).unwrap(), [0.; 4]);
    }
    #[test]
    fn same_logical_sample() {
        let p = [4., 5.];
        let scene = Scene::new(2, 2, vec![[0.3, 0.3, 0.3, 1.]; 4], [0., 0.], [10., 10.]).unwrap();
        let s = Surface {
            center: p,
            size: [20., 20.],
            shape: Shape::Mode4 { radius: 4. },
            material: Material {
                amount: -10.,
                depth: 5.,
                face: Face::Clear {
                    black: 0.,
                    white: 1.,
                },
                kernel: Kernel::Box { radius: [1., 1.] },
                tint: [0.; 4],
                film: 1.,
            },
            interaction: Interaction::default(),
        };
        for density in [1., 2., 16., 1000.] {
            let v = Viewport {
                width: 1,
                height: 1,
                origin: [p[0] - 0.5 / density, p[1] - 0.5 / density],
                density,
                magnification: 1.,
                samples: 1,
            };
            assert_eq!(
                v.render(&s, &scene).unwrap()[0],
                s.evaluate(&scene, p).unwrap()
            );
        }
    }
}

pub mod public;

pub mod vector;

pub mod air_material;

pub mod compositor;
pub mod output_color;

pub mod native_appearance;
pub mod native_filter;
pub mod native_interaction;
pub mod native_tint;

pub mod air_foreground;
pub mod air_optics;
pub mod constant_half_storage_block;
pub mod explicit_storage_truncation;
pub mod half_sampler;
pub mod hidden_control_material;
pub mod sampled_control_allocation;
pub mod sampled_control_assembly;
pub mod sampled_control_mesh;
pub mod sampled_optics;

#[cfg(test)]
mod rebased_frame_tests {
    use super::*;

    #[test]
    fn large_world_translation_preserves_subpixel_optics_and_shares_source() {
        let a = 1e14;
        let source = Scene::new(2, 2, vec![[0.2, 0.3, 0.4, 1.]; 4], [0.; 2], [128.; 2]).unwrap();
        let distant = source.with_origin([a; 2]).unwrap();
        assert!(Arc::ptr_eq(&source.rgba, &distant.rgba));
        let surface = public::Glass::CLEAR
            .surface(
                [0., 0., 120., 60.],
                public::PublicShape::Capsule,
                Interaction::default(),
            )
            .unwrap();
        let far = Surface {
            center: [a + 60., a + 30.],
            ..surface
        };
        let local = Viewport {
            width: 1,
            height: 1,
            origin: [60., -1e-6],
            density: 1.,
            magnification: 1e6,
            samples: 1,
        };
        let view = Viewport {
            origin: [a + 60., a],
            ..local
        };
        assert!(view.render(&far, &distant).is_err());
        for offset in [-1e-6, 1e-6] {
            let expected = Viewport {
                origin: [60., offset],
                ..local
            }
            .render(&surface, &source)
            .unwrap();
            let actual = view
                .render_rebased(&far, &distant, [a; 2], [0., offset])
                .unwrap();
            assert_eq!(expected, actual);
            assert_eq!(actual[0][3], if offset < 0. { 0. } else { 1. });
        }
    }
}
pub mod clock_font;
pub mod shell;

pub mod shell_native_material;

pub mod window_appearance;

mod backdrop_feedback;
mod control_evidence;
pub mod native_controls;
mod public_sdk;
pub mod segment_lens_v1;
pub mod segment_track_v1;
pub mod segment_rest_filter_v1;
pub mod segment_rest_matrix_v1;

pub mod geometry {
    pub mod field {
        pub use crate::native_controls::Rect as ControlRect;
        pub use crate::public::native_sdf_union_pair;
        pub use crate::public::union_field;
        pub use crate::public::PublicShape;
        pub use crate::shell::Rect;
        pub use crate::vector::FillRule;
        pub use crate::vector::Path;
        pub use crate::vector::{
            native_public_outline, native_public_path, native_public_path_elements,
            PublicPathElement, PublicPathShape,
        };
        pub use crate::Field;
        pub use crate::Shape;
        pub use crate::Vec2;
        pub use crate::{
            native_mounted_affine, native_mounted_affine_chain, native_observed_sdf_content_image,
            native_public_affine_concat, native_public_affine_point, native_public_rect_relations,
            native_public_rect_transform, MountedAffine, MountedAffineChain,
            NativePublicRectRelations, ObservedSdfContentImage,
        };
        pub use crate::{
            native_mounted_shape_bounds, native_mounted_shape_element,
            native_mounted_transformed_shape_bounds, native_public_analytic_radius_candidate,
            native_public_mounted_shape_route, MountedCornerCurve, MountedElementMode,
            MountedShape, MountedShapeElement, PublicAnalyticRadiusCandidate,
            PublicMountedShapeRoute, PublicMountedShapeState,
        };
        pub use crate::{
            native_sdf_bind_prefix, native_sdf_draw_bindings_v1, native_sdf_mesh_v1,
            native_sdf_prepare, native_sdf_resolved_grid_v1, NativeSdfDescriptorInput,
            NativeSdfDrawBindingV1, NativeSdfDrawHelperV1, NativeSdfDrawRoute, NativeSdfGrid,
            NativeSdfMeshDrawV1, NativeSdfMeshV1, NativeSdfPrepared, NativeSdfReady,
        };
        pub use crate::{
            native_sdf_bounds, native_sdf_scissor, NativeSdfBounds, NativeSdfBoundsInput,
        };
        pub use crate::{
            native_sdf_half_extents, native_sdf_materialize, native_sdf_mode,
            native_sdf_mode_25f80, native_sdf_resolved_prefix, native_sdf_select_shape,
            native_sdf_transform, NativeSdfMaterializer, NativeSdfPrivateShape,
            NativeSdfResolvedGeometry, NativeSdfTransform,
        };
        pub use crate::{NativeSdfPrefix, NativeSdfRepresentation};
    }
}
pub mod compositing {
    pub mod color {
        pub use crate::output_color::decode_srgb;
        pub use crate::output_color::encode_fixed_output;
        pub use crate::output_color::encode_srgb;
        pub use crate::output_color::standalone_display_conversion;
        pub use crate::output_color::Format;
        pub use crate::Color;
    }
    pub mod operators {
        pub use crate::compositor::first_successor;
        pub use crate::compositor::second_successor;
        pub use crate::compositor::HalfColor;
        pub use crate::compositor::{finite_blend, FiniteBlendMode};
    }
}
pub mod optics {
    pub mod refraction {
        pub use crate::envelope;
    }
    pub mod blur {
        pub use crate::blur_lod;
        pub use crate::native_public_blur_radius;
        pub use crate::observed_blur_word;
        pub use crate::public::native_blur_caller;
        pub use crate::public::native_blur_caller_with_gate;
        pub use crate::public::native_blur_context;
        pub use crate::public::native_readback_transform_scale;
        pub use crate::public::native_resolved_blur;
        pub use crate::public::BlurCaller;
        pub use crate::public::BlurCallerResult;
        pub use crate::public::BlurContext;
        pub use crate::public::ResolvedBlurContext;
        pub use crate::public::ResolvedBlurResult;
        pub use crate::public::{
            native_appkit_inactive_material, native_bind_material_blur_word,
            native_material_blur_chain, native_material_scalars, NativeAppKitInactiveMaterial,
            NativeMaterialBlurChainInput, NativeMaterialBlurChainResult, NativeMaterialScalars,
        };
        pub use crate::{native_mounted_filter_scalars, MountedFilterScalars};
    }
    pub mod bindings {
        pub use crate::backdrop_feedback::native_backdrop_face;
        pub use crate::backdrop_feedback::native_backdrop_luma;
        pub use crate::backdrop_feedback::native_backdrop_scheme;
        pub use crate::backdrop_feedback::native_backdrop_spring;
        pub use crate::backdrop_feedback::native_regular_backdrop_feedback;
        pub use crate::backdrop_feedback::BackdropLumaInput;
        pub use crate::backdrop_feedback::BackdropSpringState;
        pub use crate::backdrop_feedback::RegularBackdropFeedback;
        pub use crate::backdrop_feedback::{
            native_backdrop_observer_target, native_resolved_backdrop_reduction,
            resolved_backdrop_delivery, BackdropDelivery, ResolvedBackdropDelivery,
            ResolvedBackdropReduction,
        };
        pub use crate::backdrop_feedback::{
            resolved_animation_clock, resolved_animation_clock_complete,
            resolved_animation_schedule, resolved_animation_stack_advance,
            resolved_animation_stack_clock, resolved_animation_stack_zero,
            resolved_animation_transaction, resolved_animation_traversal,
            resolved_circular_animation, resolved_circular_curve, resolved_cubic_animation,
            resolved_cubic_curve, resolved_interpolating_spring, resolved_material_color,
            resolved_material_focus_decode, resolved_material_focus_encode,
            resolved_material_hdr_combine, resolved_material_hdr_decode,
            resolved_material_hdr_encode, resolved_material_hdr_norm, resolved_material_hdr_scale,
            resolved_material_linear_p3, resolved_material_norm, resolved_material_sparse_combine,
            resolved_material_sparse_scale, resolved_material_style_combine,
            resolved_material_style_key, resolved_repeat_advance, resolved_repeat_clock,
            resolved_repeat_zero, resolved_spring_advance, resolved_spring_from_sample,
            resolved_spring_parameters, resolved_spring_retarget, resolved_spring_zero,
            ResolvedAnimationClock, ResolvedAnimationStackState, ResolvedAnimationStackStep,
            ResolvedAnimationStackWrapper, ResolvedAnimationTransaction,
            ResolvedAnimationTraversal, ResolvedAnimationWrapper, ResolvedCircularAnimation,
            ResolvedCircularKind, ResolvedCubicAnimation, ResolvedCubicCurve,
            ResolvedInterpolatingSpring, ResolvedInterpolatingSpringParameters,
            ResolvedMaterialColorSpace, ResolvedMaterialHDRColor, ResolvedMaterialNorm,
            ResolvedMaterialSpringNormOrders, ResolvedMaterialSpringOrder,
            ResolvedMaterialSpringState, ResolvedMaterialStyleKey, ResolvedMaterialVector,
            ResolvedMaterialVectorFields, ResolvedRepeatState, ResolvedRepeatStep,
            ResolvedScheduleAction, ResolvedScheduleStep, ResolvedScheduledInput,
            ResolvedSpringKind, ResolvedSpringParameters, ResolvedSpringState,
            ResolvedTransactionOperation, ResolvedTraversalOperation,
        };
        pub use crate::native_filter::decode;
        pub use crate::native_filter::resolve;
        pub use crate::native_filter::resolve_container_batch;
        pub use crate::native_filter::resolve_materialization_filter;
        pub use crate::native_filter::resolve_materialization_phases;
        pub use crate::native_filter::Binding;
        pub use crate::native_filter::Inputs;
        pub use crate::native_filter::Layout;
        pub use crate::native_filter::Matrix;
        pub use crate::native_filter::{
            binding_displacement_v1, binding_fields_v1, binding_program_v1, envelope_half_v1,
            resolve_appkit_binding_v2, resolve_background_binding_v1, AppKitBindingContextV2,
            BackgroundScalarsV1, BindingFieldV1, BindingLayoutV1, BindingProgramV1, BindingWordsV1,
        };
        pub use crate::public::container_batch_filter_scalars;
        pub use crate::public::native_container_filter_scalars;
        pub use crate::public::native_luma_notification;
        pub use crate::public::native_regular_capsule_lattice_binding;
        pub use crate::public::native_regular_capsule_notification_binding;
        pub use crate::public::native_regular_capsule_resolved_binding;
        pub use crate::public::ContainerFilterScalars;
    }
    pub mod rendering {
        pub use crate::public::render_air_union_frame;
        pub use crate::public::render_air_union_with_tint;
    }
    pub mod background {
        pub use crate::air_material::background;
        pub use crate::air_material::composite;
        pub use crate::air_material::face;
        pub use crate::air_material::Composite;
        pub use crate::air_material::EPSILON;
        pub use crate::air_optics::continuous_lod;
        pub use crate::air_optics::coverage;
        pub use crate::air_optics::evaluate;
        pub use crate::air_optics::evaluate_background;
        pub use crate::air_optics::Bleed;
        pub use crate::air_optics::Evaluation;
        pub use crate::air_optics::Point;
        pub use crate::air_optics::Uniforms;
    }
    pub mod foreground {
        pub use crate::air_foreground::evaluate;
        pub use crate::air_foreground::validate;
        pub use crate::air_foreground::Point;
        pub use crate::air_foreground::Uniforms;
    }
}
pub mod sampling {
    pub mod scene {
        pub use crate::axis_weights;
        pub use crate::Kernel;
        pub use crate::Scene;
    }
    pub mod mipmaps {
        pub use crate::air_optics::MipSource;
        pub use crate::air_optics::{
            public_blit_bgra8_downsample, public_blit_bgra8_srgb_downsample,
            public_blit_xr_downsample, EncodedFormat, EncodedMipTexture,
        };
        pub use crate::half_sampler::public_blit_half_downsample;
        pub use crate::public::native_mip_capture_bounds;
        pub use crate::public::native_mip_selection;
        pub use crate::public::native_mip_surface_flags;
        pub use crate::public::MipCaptureBounds;
        pub use crate::public::MipSelection;
    }
    pub mod half {
        pub use crate::half_sampler::axis;
        pub use crate::half_sampler::blend_bits;
        pub use crate::half_sampler::mip_weights;
        pub use crate::half_sampler::trilinear_bits;
        pub use crate::half_sampler::MipTexture;
        pub use crate::half_sampler::Texture;
        pub use crate::output_color::half_toward_zero_bits;
    }
}
pub mod glass {
    pub mod material {
        pub use crate::public::Glass;
        pub use crate::public::Scheme;
        pub use crate::public::Style;
        pub use crate::Face;
        pub use crate::Material;
    }
    pub mod effect {
        pub use crate::public::default_glass_shape_size;
        pub use crate::public::glass_effect_view;
        pub use crate::public::Effect;
        pub use crate::public::NamedSurface;
        pub use crate::public_sdk::AppKitGlassView;
        pub use crate::public_sdk::DefaultGlassEffectShape;
        pub use crate::Interaction;
        pub use crate::Surface;
    }
    pub mod transition {
        pub use crate::public::interaction_step;
        pub use crate::public::native_materialization_phases;
        pub use crate::public::native_materialization_pose;
        pub use crate::public::transition;
        pub use crate::public::transition_effect;
        pub use crate::public::transition_presence;
        pub use crate::public::MaterializationPose;
        pub use crate::public::Transition;
    }
    pub mod container {
        pub use crate::public::{
            native_inactive_container_blur_alphas, native_inactive_container_filter_scalars,
            native_inactive_container_material_dimensions, native_resolved_container_group,
            native_resolved_container_morph, native_resolved_container_ownership,
            native_resolved_container_registrations, native_resolved_container_transfer,
            native_resolved_container_transfer_ordered, resolve_native_container_morph_binding,
            resolve_native_container_transfer_binding,
            resolve_native_container_transfer_binding_auto, ContainerElementDescriptor,
            ContainerElementOwner, ContainerGroupDescriptor, ContainerGroupOwner,
            ContainerMaterialProfile, ContainerMemberIdentity, ContainerMorphStart,
            ContainerMorphTarget, ContainerOwnershipChange, ContainerRegistration,
            ContainerRegistrationKind, ContainerRegistrationMatch, ContainerReplacementOrder,
            ContainerTransferElement, ContainerTransferMember, ContainerTransferOwner,
            ContainerTransferRole, EffectContainer, ResolvedContainerElement,
            ResolvedContainerGroup, ResolvedContainerMaterial, ResolvedContainerMorph,
            ResolvedContainerOwnership, ResolvedContainerRegistrations,
            ResolvedContainerTransferBinding, ResolvedContainerTransferBranch,
        };
        pub use crate::public_sdk::swiftui_glass_container;
        pub use crate::public_sdk::AppKitGlassContainerView;
    }
}
pub mod rendering {
    pub mod frame {
        pub use crate::presentation::*;
        pub use crate::public::{
            resolved_native_animation_descriptor, resolved_native_animation_preset,
            resolved_temporal_dispatch, resolved_temporal_spatial_stages, resolved_temporal_step,
            resolved_temporal_zero, ResolvedNativeAnimationFamily, ResolvedNativeAnimationPreset,
            ResolvedTemporalAnimation, ResolvedTemporalDispatchAction,
            ResolvedTemporalDispatchPlan, ResolvedTemporalFamily, ResolvedTemporalFrame,
            ResolvedTemporalState, ResolvedTemporalTrack, ResolvedTemporalTrackKind,
            ResolvedTemporalVisit,
        };
    }
    pub mod precision {
        pub use crate::Viewport;
    }
    pub mod reference {
        pub use crate::public::sample_effect_group;
        pub use crate::public::sample_union;
    }
}
pub mod appearance {
    pub mod matrices {
        pub use crate::native_appearance::matrix_rows;
        pub use crate::public::native_affine_matrix;
        pub use crate::public::native_face_matrix;
        pub use crate::public::native_face_words;
    }
    pub mod tint {
        pub use crate::native_appearance::tint_vibrant_layer;
        pub use crate::native_tint::container_tint_matrix;
        pub use crate::native_tint::container_tint_weight;
        pub use crate::native_tint::static_tint_graph;
        pub use crate::native_tint::StaticTintGraph;
        pub use crate::native_tint::CONTAINER_TINT_CURVE;
        pub use crate::native_tint::{
            inactive_resolved_uniform_tint_half, inactive_tint_bytes, inactive_tint_half,
            inactive_tint_half_for_shape, inactive_tint_plan, inactive_tint_plan_for_shape,
            inactive_uniform_tint_bytes, inactive_uniform_tint_half,
            inactive_uniform_tint_half_for_shape, InactiveTintPlan, ResolvedInactiveFace,
        };
        pub use crate::public::container_appearance_plan;
        pub use crate::public::ContainerTintLayer;
    }
    pub mod vibrancy {
        pub use crate::native_appearance::button_vibrant_layer;
        pub use crate::native_appearance::vibrant_color_matrix;
        pub use crate::native_appearance::Vibrant;
    }
    pub mod highlight {
        pub use crate::native_appearance::key_fill_highlight;
        pub use crate::native_appearance::Highlight;
        pub use crate::native_appearance::HighlightResult;
    }
}
pub mod components {
    pub mod controls {
        pub use crate::native_controls::button_matrix;
        pub use crate::native_controls::button_resolved_face_optics;
        pub use crate::native_controls::button_size_optics;
        pub use crate::native_controls::button_text_matrix;
        pub use crate::native_controls::control_shadow_mask;
        pub use crate::native_controls::control_wrapper_optics;
        pub use crate::native_controls::glass_segment_layer_matrix;
        pub use crate::native_controls::hit_test;
        pub use crate::native_controls::menu_filter_scalars;
        pub use crate::native_controls::menu_optics;
        pub use crate::native_controls::menu_replay_bytes;
        pub use crate::native_controls::native_button_radius;
        pub use crate::native_controls::optics;
        pub use crate::native_controls::slider_thumb_matrix;
        pub use crate::native_controls::slider_thumb_optics;
        pub use crate::native_controls::timing;
        pub use crate::native_controls::toolbar_wrapper_optics;
        pub use crate::native_controls::wrapped_control_matrix;
        pub use crate::native_controls::ControlLayout;
        pub use crate::native_controls::Event;
        pub use crate::native_controls::Input;
        pub use crate::native_controls::Key;
        pub use crate::native_controls::Kind;
        pub use crate::native_controls::LayoutOptions;
        pub use crate::native_controls::MenuFilterScalars;
        pub use crate::native_controls::Motion;
        pub use crate::native_controls::OpticalLayer;
        pub use crate::native_controls::Phase;
        pub use crate::native_controls::Pose;
        pub use crate::native_controls::State;
        pub use crate::native_controls::Style;
        pub use crate::native_controls::DEFAULT_ACCENT;
        pub use crate::native_controls::{
            active_control_face_black, advance_focused_control_key, appkit_centered_menu_placement,
            appkit_menu_placement, intrinsic_metrics, layout_with_intrinsic, CommandMenuState,
            IntrinsicControlMetrics, IntrinsicControlSize,
        };
        pub use crate::native_controls::{
            control_wrapper_appearance, control_wrapper_feedback_optics, ControlWrapperAppearance,
            ControlWrapperFeedback, ControlWrapperFeedbackContext,
        };
        pub use crate::native_controls::{
            layout, layout_with_appkit_geometry, layout_with_window_activity, AppKitControlGeometry,
        };
        pub use crate::native_controls::{render_frame, render_frame_with_button_appearance};
        pub use crate::native_interaction::ButtonAppearance;
        pub use crate::native_interaction::ButtonEvent;
        pub use crate::native_interaction::ButtonState;
        pub use crate::native_interaction::{
            active_button_finite_matrix, owned_affine_hit_test, owned_view_hit_test,
            OwnedAffineHitView, OwnedDirectEventKind, OwnedDirectEventState, OwnedHitView,
            OwnedHoverCallback, OwnedHoverState, OwnedPressEvent, OwnedPressState, OwnedViewHit,
        };
        pub use crate::native_interaction::{
            appearance, resolved_appearance, resolved_backdrop_style_face, ResolvedButtonAppearance,
        };
        pub use crate::native_interaction::{
            owned_control_action, OwnedControlAction, OwnedControlValue,
        };
        pub use crate::public::glass_button_style;
        pub use crate::public::glass_button_style_for;
        pub use crate::public::glass_prominent_button_style;
        pub use crate::public_sdk::appkit_glass_button_effect;
        pub use crate::public_sdk::toolbar_background_plan;
        pub use crate::public_sdk::toolbar_glass_background;
        pub use crate::public_sdk::AppKitToolbarItemAppearance;
        pub use crate::public_sdk::AppKitToolbarStyle;
        pub use crate::public_sdk::ToolbarBackgroundGroup;
        pub use crate::public_sdk::ToolbarEntry;
        pub use crate::public_sdk::ToolbarItem;
        pub use crate::public_sdk::ToolbarSpacerSizing;
        pub use crate::public_sdk::ToolbarVisibility;
        pub use crate::public_sdk::APPKIT_GLASS_BEZEL_STYLE;
        pub use crate::segment_rest_matrix_v1::{segment_rest_matrix_binding_v1, segment_rest_matrix_sample_v1};
        pub use crate::segment_rest_filter_v1::{segment_rest_filter_sample_v1, SegmentRestFilterV1};
        pub use crate::segment_track_v1::{segment_track_binding_v1, segment_rest_material_v1, SegmentTrackInputV1, SegmentRestMaterialV1};
        pub use crate::segment_lens_v1::{
            segment_lens_corner_mix_v1, segment_lens_displacement_profile_v1,
            segment_lens_held_binding_v1, segment_lens_held_capture_plan_v1,
            segment_lens_held_corner_plan_v1, segment_lens_held_field_plan_v1,
            segment_lens_held_highlight_v1, segment_lens_held_material_v1,
            segment_lens_hit_test_v1, segment_lens_opacity_pair_v1, segment_lens_optical_phase_v1,
            segment_lens_source_capture_v1, segment_lens_spring_v1, segment_lens_target_v1,
            segment_lens_warp_sample_v1, segment_lens_warp_uniforms_v1, SegmentLensCaptureDrawV1,
            SegmentLensCapturePlanDrawV1, SegmentLensCaptureStageV1, SegmentLensEventV1,
            SegmentLensFieldPartV1, SegmentLensFieldStageV1, SegmentLensHeldBindingV1,
            SegmentLensHeldCapturePlanV1, SegmentLensHeldCornerPlanV1, SegmentLensHeldFieldPlanV1,
            SegmentLensInputV1, SegmentLensLabelCaptureV1, SegmentLensModelV1, SegmentLensTargetV1,
            SegmentLensWarpUniformsV1,
        };
    }
    pub mod clock {
        pub use crate::clock_font::clock_content_lanes;
        pub use crate::clock_font::clock_font_paths;
        pub use crate::clock_font::clock_glass_plan;
        pub use crate::clock_font::clock_glass_union_path;
        pub use crate::clock_font::clock_gradient_progress;
        pub use crate::clock_font::clock_optical_master_weight;
        pub use crate::clock_font::interpret_native_clock_content_word;
        pub use crate::clock_font::native_clock_content_format;
        pub use crate::clock_font::native_clock_glass_profile;
        pub use crate::clock_font::native_clock_glass_vibrant_layer;
        pub use crate::clock_font::native_clock_gradient_control_points;
        pub use crate::clock_font::validate_clock_request;
        pub use crate::clock_font::ClockContentFormat;
        pub use crate::clock_font::ClockGlassPlan;
        pub use crate::clock_font::ClockGlassProfile;
        pub use crate::clock_font::ClockGlassVariant;
        pub use crate::clock_font::ClockGlyph;
        pub use crate::clock_font::ClockOpticalMasters;
        pub use crate::clock_font::ClockRun;
        pub use crate::clock_font::Contours;
        pub use crate::clock_font::CLOCK_GRADIENT_CONTROL_POINTS;
        pub use crate::clock_font::NATIVE_CLOCK_FONT;
    }
    pub mod widgets {
        pub use crate::shell::desktop_widget;
        pub use crate::shell::WidgetLayout;
        pub use crate::shell::WidgetStyle;
        pub use crate::shell::WIDGET_CONTENT_SIZE;
        pub use crate::shell::WIDGET_HOST_SIZE;
    }
    pub mod apps {
        pub use crate::shell::apps_gallery;
        pub use crate::shell::search_apps;
        pub use crate::shell::AppRecord;
        pub use crate::shell::AppSlot;
        pub use crate::shell::AppsLayout;
        pub use crate::shell::AppsOptions;
        pub use crate::shell::APPS_SIZE;
    }
    pub mod dock {
        pub use crate::shell::dock_layout;
        pub use crate::shell::dock_magnification;
        pub use crate::shell::dock_resize;
        pub use crate::shell::DockLayout;
        pub use crate::shell::DockOrientation;
        pub use crate::shell::DockSeparator;
        pub use crate::shell::DOCK_SEPARATOR_HIT;
        pub use crate::shell::DOCK_THICKNESS;
        pub use crate::shell::DOCK_TILE_SIZE;
    }
    pub mod notifications {
        pub use crate::shell::apply_notification_pose;
        pub use crate::shell::notification_drag_pose;
        pub use crate::shell::notification_duration;
        pub use crate::shell::notification_hit_test;
        pub use crate::shell::notification_layout;
        pub use crate::shell::notification_pose;
        pub use crate::shell::NotificationCause;
        pub use crate::shell::NotificationEvent;
        pub use crate::shell::NotificationLayout;
        pub use crate::shell::NotificationOptions;
        pub use crate::shell::NotificationPhase;
        pub use crate::shell::NotificationPose;
        pub use crate::shell::NotificationState;
        pub use crate::shell::NotificationStyle;
    }
    pub mod layers {
        pub use crate::shell::render_layers;
        pub use crate::shell::render_layers_captured;
        pub use crate::shell::render_layers_foreground;
        pub use crate::shell::render_layers_native;
        pub use crate::shell::render_layers_native_foreground;
        pub use crate::shell::render_layers_with;
        pub use crate::shell::render_layers_with_foreground;
        pub use crate::shell::Layer;
        pub use crate::shell::LayerKind;
        pub use crate::shell::ShellForegroundBinding;
        pub use crate::shell_native_material::source_from_scene;
        pub use crate::shell_native_material::ShellMaterial;
        pub use crate::shell_native_material::ShellVibrancy;
    }
    pub mod window {
        pub use crate::window_appearance::inactive_window_profile;
        pub use crate::window_appearance::inactive_window_uniforms;
        pub use crate::window_appearance::native_window_capture_bytes;
        pub use crate::window_appearance::native_window_captured_binding;
        pub use crate::window_appearance::render_inactive_window_frame;
        pub use crate::window_appearance::render_window_glass_frame;
        pub use crate::window_appearance::window_appearance_weight;
        pub use crate::window_appearance::window_glass_foreground;
        pub use crate::window_appearance::window_glass_foreground_layer;
        pub use crate::window_appearance::window_glass_foreground_query;
        pub use crate::window_appearance::InactiveOptions;
        pub use crate::window_appearance::InactiveProfile;
        pub use crate::window_appearance::WindowActivation;
        pub use crate::window_appearance::WindowForeground;
        pub use crate::window_appearance::WindowTransition;
        pub use crate::window_appearance::{
            native_window_face_clamp, NativeWindowMaterialState, NativeWindowObservation,
            NativeWindowSelection, WindowAppearanceOptionsV2, WindowBindingContextV2,
            WindowFeedbackV2, WindowResolvedAppearanceV2,
        };
    }
}

pub mod presentation;

/// Retained private CPU mode predicate; both static floors verified on 25F80.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum NativeSdfRepresentation {
    CachedF32,
    IndirectF64,
}

pub fn native_sdf_mode(
    raw: [f64; 4],
    representation: NativeSdfRepresentation,
    second_pair_floor: f64,
) -> Result<([f32; 4], i32)> {
    if !second_pair_floor.is_finite() || !(second_pair_floor as f32).is_finite() {
        return Err(Error("invalid private static floor"));
    }
    let cached = representation == NativeSdfRepresentation::CachedF32;
    let first = f64::from(f32::from_bits(0x3c23d70a));
    let second = if cached {
        f64::from(second_pair_floor as f32)
    } else {
        second_pair_floor
    };
    let normalized = std::array::from_fn(|i| {
        let v = if cached {
            f64::from(raw[i] as f32)
        } else {
            raw[i]
        };
        let floor = if i < 2 { first } else { second };
        (if v < floor || (!cached && v == floor) {
            floor
        } else {
            v
        }) as f32
    });
    let mode = if normalized.iter().all(|x| *x == normalized[0]) {
        4
    } else {
        5
    };
    Ok((normalized, mode))
}

/// Target-specific private CPU mode predicate with recovered static operands.
pub fn native_sdf_mode_25f80(
    raw: [f64; 4],
    representation: NativeSdfRepresentation,
) -> Result<([f32; 4], i32)> {
    native_sdf_mode(raw, representation, f64::from_bits(0x3f847ae140000000))
}

/// Resolved mode-specific CPU inputs at QuartzCore 25F80 materialization.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum NativeSdfMaterializer {
    Mode4 { radius: f64 },
    Mode5 { normalized: [f32; 4] },
}

/// Exact finite CPU shape-lane transport, separate from the continuous field.
pub fn native_sdf_materialize(
    input: NativeSdfMaterializer,
    shape_flags: u8,
    scale: f32,
    half_extents: [f32; 2],
) -> Result<([f32; 4], f64)> {
    if shape_flags > 3
        || !scale.is_finite()
        || scale <= 0.
        || !half_extents.iter().all(|x| x.is_finite() && *x > 0.)
    {
        return Err(Error("invalid native materializer operands"));
    }
    let continuous = shape_flags != 0;
    let k = f64::from_bits(0x3ff875696e58a32f);
    let c = f64::from_bits(0x400721e8a7a4b61b);
    let (lanes, extent) = match input {
        NativeSdfMaterializer::Mode4 { radius } => {
            if !radius.is_finite()
                || radius <= 0.
                || continuous && half_extents.iter().any(|x| !(*x + *x).is_finite())
            {
                return Err(Error("invalid resolved radius"));
            }
            let scaled = radius * f64::from(scale);
            let extent = if continuous { scaled * k } else { scaled };
            let blend = half_extents.map(|x| {
                if continuous {
                    (f64::from(x + x) * f64::from_bits(0xbff721e8a7a4b61b) / extent + c)
                        .clamp(0., 1.) as f32
                } else {
                    1.
                }
            });
            ([blend[0], blend[1], scaled as f32, 0.], extent)
        }
        NativeSdfMaterializer::Mode5 { normalized } => {
            if !normalized.iter().all(|x| x.is_finite() && *x > 0.)
                || normalized.iter().all(|x| *x == normalized[0])
            {
                return Err(Error("invalid normalized mode-5 lanes"));
            }
            let scaled = normalized.map(|x| x * scale);
            let radius = scaled.into_iter().fold(0_f32, f32::max);
            let extent = f64::from(radius) * if continuous { k } else { 1. };
            (scaled.map(|x| if continuous { -x } else { x }), extent)
        }
    };
    if !extent.is_finite()
        || extent <= 0.
        || !lanes.iter().all(|x| x.is_finite())
        || match input {
            NativeSdfMaterializer::Mode4 { .. } => lanes[2] == 0.,
            NativeSdfMaterializer::Mode5 { .. } => lanes.contains(&0.),
        }
    {
        return Err(Error("native materializer transport exhausted"));
    }
    Ok((lanes, extent))
}

/// Resolved transform arithmetic from QuartzCore 25F80.
/// Nonidentity live producer selection and GPU equivalence remain open.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct NativeSdfTransform {
    pub normal_matrix: [f32; 4],
    pub area_scale: f32,
    pub reciprocal_axis_scale: f32,
}

pub fn native_sdf_transform(transform: Option<[f64; 4]>) -> Result<NativeSdfTransform> {
    let Some(raw) = transform else {
        return Ok(NativeSdfTransform {
            normal_matrix: [1., 0., 0., 1.],
            area_scale: 1.,
            reciprocal_axis_scale: 1.,
        });
    };
    let [a, b, c, d] = raw.map(|x| x as f32);
    if ![a, b, c, d].iter().all(|x| x.is_finite()) {
        return Err(Error("invalid resolved SDF transform"));
    }
    let m = d.mul_add(d, b * b).sqrt().max(c.mul_add(c, a * a).sqrt());
    let q = 1. / m;
    let area_scale = q * d.mul_add(a, -(c * b));
    let normal_matrix = [q * d, -(b * q), -(c * q), q * a];
    if !q.is_finite()
        || q <= 0.
        || !area_scale.is_finite()
        || area_scale == 0.
        || !normal_matrix.iter().all(|x| x.is_finite())
    {
        return Err(Error("SDF transform transport exhausted"));
    }
    Ok(NativeSdfTransform {
        normal_matrix,
        area_scale,
        reciprocal_axis_scale: q,
    })
}

/// Final bounds dimensions, area scale, and resolved Float32 inset.
pub fn native_sdf_half_extents(size: Vec2, area_scale: f32, inset: f32) -> Result<[f32; 2]> {
    if !size.iter().all(|x| x.is_finite() && *x > 0.)
        || !area_scale.is_finite()
        || area_scale <= 0.
        || !inset.is_finite()
    {
        return Err(Error("invalid resolved SDF extent"));
    }
    let out = size.map(|x| 0.5_f32.mul_add((x * f64::from(area_scale)) as f32, -inset));
    if !out.iter().all(|x| x.is_finite() && *x > 0.) {
        return Err(Error("SDF extent transport exhausted"));
    }
    Ok(out)
}

/// Resolved private radius descriptor and optional cached/indirect lanes.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct NativeSdfPrivateShape {
    pub radius_bits: Option<u32>,
    pub source_size: Option<Vec2>,
    pub cached_radii: Option<[f64; 4]>,
    pub indirect_radii: Option<[f64; 4]>,
}

/// Resolved 25F80 private shape selection; raw NaN payload is significant.
pub fn native_sdf_select_shape(input: NativeSdfPrivateShape) -> Result<NativeSdfMaterializer> {
    let lanes = if let Some(raw) = input.cached_radii {
        Some((raw, NativeSdfRepresentation::CachedF32))
    } else if let Some(raw) = input.indirect_radii {
        if input.radius_bits.is_none() {
            return Err(Error("indirect lanes require a radius descriptor"));
        }
        Some((raw, NativeSdfRepresentation::IndirectF64))
    } else {
        None
    };
    if let Some((raw, representation)) = lanes {
        let (normalized, mode) = native_sdf_mode_25f80(raw, representation)?;
        if !normalized.iter().all(|x| x.is_finite() && *x > 0.) {
            return Err(Error("untransportable private corner lanes"));
        }
        return Ok(if mode == 4 {
            NativeSdfMaterializer::Mode4 {
                radius: f64::from(normalized[0]),
            }
        } else {
            NativeSdfMaterializer::Mode5 { normalized }
        });
    }
    let floor = f32::from_bits(0x3c23d70a);
    let radius = match input.radius_bits {
        Some(0x7fe00000) => {
            let size = input.source_size.ok_or(Error(
                "automatic radius requires resolved source dimensions",
            ))?;
            if !size.iter().all(|x| x.is_finite() && *x > 0.) {
                return Err(Error("invalid resolved source dimensions"));
            }
            floor.max((size[0].min(size[1]) * 0.5) as f32)
        }
        Some(bits) => floor.max(f32::from_bits(bits)),
        None => floor,
    };
    if !radius.is_finite() {
        return Err(Error("untransportable private radius"));
    }
    Ok(NativeSdfMaterializer::Mode4 {
        radius: f64::from(radius),
    })
}

/// Explicit resolved rectangle operands; external clipping remains caller-owned.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct NativeSdfBoundsInput {
    pub bounds: [f64; 4],
    pub offset: [f32; 2],
    pub area_scale: f32,
    pub face_outset: f32,
    pub shifted_outset: f32,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct NativeSdfBounds {
    pub face_bounds: [f64; 4],
    pub shifted_bounds: [f64; 4],
    pub union_bounds: [f64; 4],
}

/// Finite rectangle expansion and union, 25F80 offsets 0x124..0x260.
pub fn native_sdf_bounds(input: NativeSdfBoundsInput) -> Result<NativeSdfBounds> {
    let [x, y, w, h] = input.bounds;
    if !input.bounds.iter().all(|x| x.is_finite())
        || w < 0.
        || h < 0.
        || w.max(h) == f64::MAX
        || !input.offset.iter().all(|x| x.is_finite())
        || !input.area_scale.is_finite()
        || input.area_scale <= 0.
        || !input.face_outset.is_finite()
        || !input.shifted_outset.is_finite()
    {
        return Err(Error("invalid resolved SDF bounds"));
    }
    let expand = |r: [f64; 4], outset: f32| {
        if w == 0. || h == 0. {
            return r;
        }
        let k = f64::from(-outset / input.area_scale);
        let ww = w - 2. * k;
        let hh = h - 2. * k;
        let size = if ww > 0. && hh > 0. {
            [ww, hh]
        } else {
            [0., 0.]
        };
        [r[0] + k, r[1] + k, size[0], size[1]]
    };
    let face = expand([x, y, w, h], input.face_outset);
    let shifted = expand(
        [
            x + f64::from(input.offset[0]),
            y + f64::from(input.offset[1]),
            w,
            h,
        ],
        input.shifted_outset,
    );
    let empty = |r: [f64; 4]| r[2] <= 0. || r[3] <= 0.;
    let union = if empty(face) {
        if empty(shifted) {
            face
        } else {
            shifted
        }
    } else if empty(shifted) {
        face
    } else {
        let l = face[0].min(shifted[0]);
        let t = face[1].min(shifted[1]);
        [
            l,
            t,
            (face[0] + face[2]).max(shifted[0] + shifted[2]) - l,
            (face[1] + face[3]).max(shifted[1] + shifted[3]) - t,
        ]
    };
    if !face
        .iter()
        .chain(&shifted)
        .chain(&union)
        .all(|x| x.is_finite())
    {
        return Err(Error("SDF rectangle transport exhausted"));
    }
    Ok(NativeSdfBounds {
        face_bounds: face,
        shifted_bounds: shifted,
        union_bounds: union,
    })
}

/// Integer coverage of explicitly clipped finite bounds; 25F80 0x270..0x2e4.
pub fn native_sdf_scissor(clipped: [f64; 4]) -> Result<[i32; 4]> {
    let [x, y, w, h] = clipped;
    if !clipped.iter().all(|x| x.is_finite()) || w < 0. || h < 0. {
        return Err(Error("expected finite resolved clipped bounds"));
    }
    if w == 0. || h == 0. {
        return Ok([0; 4]);
    }
    let l = x.max(-536870911.).floor();
    let t = y.max(-536870911.).floor();
    let r = (x + w).min(536870912.).ceil();
    let b = (y + h).min(536870912.).ceil();
    if r < l || b < t {
        return Err(Error(
            "SDF clipped region exceeds supported integer transport",
        ));
    }
    Ok([l as i32, t as i32, (r - l) as i32, (b - t) as i32])
}

/// Host-resolved geometry; no public-to-private state inference.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct NativeSdfResolvedGeometry {
    pub transform: Option<[f64; 4]>,
    pub size: Vec2,
    pub inset: f32,
    pub normal_blend: f32,
    pub shape_flags: u8,
    pub face_enabled: bool,
    pub materializer: NativeSdfMaterializer,
}

/// Canonical prefix consumed by the existing captured-frame renderer.
pub fn native_sdf_resolved_prefix(input: NativeSdfResolvedGeometry) -> Result<[u8; 48]> {
    if !input.normal_blend.is_finite() || !(0. ..=1.).contains(&input.normal_blend) {
        return Err(Error("invalid resolved SDF normal blend"));
    }
    let transform = native_sdf_transform(input.transform)?;
    let half = native_sdf_half_extents(input.size, transform.area_scale, input.inset)?;
    let (lanes, _) = native_sdf_materialize(
        input.materializer,
        input.shape_flags,
        transform.area_scale,
        half,
    )?;
    let mode = match input.materializer {
        NativeSdfMaterializer::Mode4 { .. } => 4.,
        NativeSdfMaterializer::Mode5 { .. } => 5.,
    };
    let mode = if input.face_enabled { mode } else { -mode };
    let values = [
        half[0],
        half[1],
        mode,
        input.normal_blend,
        transform.normal_matrix[0],
        transform.normal_matrix[1],
        transform.normal_matrix[2],
        transform.normal_matrix[3],
        lanes[0],
        lanes[1],
        lanes[2],
        lanes[3],
    ];
    let mut bytes = [0_u8; 48];
    for (i, value) in values.into_iter().enumerate() {
        bytes[4 * i..4 * i + 4].copy_from_slice(&value.to_le_bytes());
    }
    NativeSdfPrefix::decode(&bytes)?;
    Ok(bytes)
}

/// The native 64-bit layer flag word is supplied as its upper 32 bits.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct NativeSdfDescriptorInput {
    pub layer_flags_high: u32,
    pub layer_flags_byte: u8,
    pub shape_flags_word: u32,
    pub descriptor_bounds: [f64; 4],
    pub layer_bounds: Option<[f64; 4]>,
    pub transform: Option<[f64; 4]>,
    pub offset: [f32; 2],
    pub face_outset: f32,
    pub shifted_outset: f32,
    pub clip_accepted: bool,
    pub clipped_bounds: Option<[f64; 4]>,
    pub surface_present: bool,
    pub radius_bits: Option<u32>,
    pub cached_radii: Option<[f64; 4]>,
    pub indirect_radii: Option<[f64; 4]>,
    pub normal_blend: f32,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum NativeSdfDrawRoute {
    SplitShifted,
    SplitFace,
    WholeShifted,
    WholeFace,
    Direct,
}

/// Only the first count coordinates are populated; unused capacity is zero.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct NativeSdfGrid {
    pub count: u8,
    pub x: [f64; 6],
    pub y: [f64; 6],
    pub sdf_x: [f32; 6],
    pub sdf_y: [f32; 6],
}

fn native_sdf_grid(
    bounds: NativeSdfBounds,
    scale: f32,
    half: [f32; 2],
    threshold: f64,
    route: NativeSdfDrawRoute,
) -> Result<Option<NativeSdfGrid>> {
    use NativeSdfDrawRoute::*;
    if route == Direct {
        return Ok(None);
    }
    let split = matches!(route, SplitShifted | SplitFace);
    let shifted = matches!(route, SplitShifted | WholeShifted);
    let count = if split { 4 } else { 2 } + if shifted { 2 } else { 0 };
    let axis = |i: usize| -> Result<([f64; 6], [f32; 6])> {
        let start = bounds.face_bounds[i];
        let end = start + bounds.face_bounds[2 + i];
        let h = half[i];
        let cut = threshold.min(f64::from(h)) as f32;
        let step = f64::from(cut / scale);
        let mut positions = [0.; 6];
        let mut coords = [0.; 6];
        let k = usize::from(shifted);
        positions[k] = start;
        coords[k] = -h;
        if split {
            positions[k + 1] = start + step;
            positions[k + 2] = end - step;
            coords[k + 1] = -h + cut;
            coords[k + 2] = h - cut;
        }
        let j = k + if split { 3 } else { 1 };
        positions[j] = end;
        coords[j] = h;
        if shifted {
            let other = bounds.shifted_bounds[i];
            let other_end = other + bounds.shifted_bounds[2 + i];
            let low = f64::from(start.min(other) as f32);
            let high = f64::from(end.max(other_end) as f32);
            positions[0] = low;
            positions[j + 1] = high;
            coords[0] = (low - start).mul_add(f64::from(scale), -f64::from(h)) as f32;
            coords[j + 1] = (high - end).mul_add(f64::from(scale), f64::from(h)) as f32;
        }
        if !positions.iter().all(|x| x.is_finite()) || !coords.iter().all(|x| x.is_finite()) {
            return Err(Error("SDF grid coordinate transport exhausted"));
        }
        Ok((positions, coords))
    };
    let (x, sdf_x) = axis(0)?;
    let (y, sdf_y) = axis(1)?;
    Ok(Some(NativeSdfGrid {
        count,
        x,
        y,
        sdf_x,
        sdf_y,
    }))
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct NativeSdfReady {
    pub bounds: NativeSdfBounds,
    pub scissor: [i32; 4],
    pub transform: NativeSdfTransform,
    pub shape_flags: u8,
    pub half_extents: [f32; 2],
    pub un_inset_half_extents: [f32; 2],
    pub material_extent: f64,
    pub threshold: f64,
    pub shifted: bool,
    pub route: NativeSdfDrawRoute,
    pub grid_size: u8,
    pub grid: Option<NativeSdfGrid>,
    pub prefix: [u8; 48],
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum NativeSdfPrepared {
    Alternate,
    Culled(NativeSdfBounds),
    Ready(NativeSdfReady),
}

/// Resolved geometry and draw topology, not a native mesh or clip producer.
pub fn native_sdf_prepare(q: NativeSdfDescriptorInput) -> Result<NativeSdfPrepared> {
    let rect = |r: [f64; 4]| r.iter().all(|x| x.is_finite()) && r[2] >= 0. && r[3] >= 0.;
    if !rect(q.descriptor_bounds) {
        return Err(Error("invalid resolved SDF layer descriptor"));
    }
    let override_bounds = q.layer_flags_high & 512 != 0;
    if !override_bounds && q.layer_flags_high & 256 != 0 {
        return Ok(NativeSdfPrepared::Alternate);
    }
    let source = if override_bounds {
        q.layer_bounds
            .ok_or(Error("missing resolved layer bounds"))?
    } else {
        q.descriptor_bounds
    };
    let transform = native_sdf_transform(q.transform)?;
    let bounds = native_sdf_bounds(NativeSdfBoundsInput {
        bounds: source,
        offset: q.offset,
        area_scale: transform.area_scale,
        face_outset: q.face_outset,
        shifted_outset: q.shifted_outset,
    })?;
    if !q.clip_accepted {
        return Ok(NativeSdfPrepared::Culled(bounds));
    }
    let scissor = native_sdf_scissor(
        q.clipped_bounds
            .ok_or(Error("missing resolved clipped bounds"))?,
    )?;
    if scissor[2] == 0 || scissor[3] == 0 {
        return Err(Error("accepted SDF clip must have positive coverage"));
    }
    let cached = q.layer_flags_byte & 2 != 0;
    if cached && q.cached_radii.is_none() {
        return Err(Error("cached SDF flag requires resolved lanes"));
    }
    let shape = native_sdf_select_shape(NativeSdfPrivateShape {
        radius_bits: q.radius_bits,
        source_size: Some([q.descriptor_bounds[2], q.descriptor_bounds[3]]),
        cached_radii: if cached { q.cached_radii } else { None },
        indirect_radii: if cached { None } else { q.indirect_radii },
    })?;
    let size = [bounds.face_bounds[2], bounds.face_bounds[3]];
    let shape_flags = (q.shape_flags_word & 3) as u8;
    let half_extents = native_sdf_half_extents(size, transform.area_scale, q.face_outset)?;
    let un_inset_half_extents = native_sdf_half_extents(size, transform.area_scale, 0.)?;
    let (_, material_extent) =
        native_sdf_materialize(shape, shape_flags, transform.area_scale, half_extents)?;
    let threshold = material_extent + f64::from(q.face_outset);
    if !threshold.is_finite() {
        return Err(Error("SDF dispatch threshold exhausted"));
    }
    let shifted = q.shifted_outset.max(q.offset[0]).max(q.offset[1]) > 0.;
    let split = threshold < f64::from(un_inset_half_extents[0].max(un_inset_half_extents[1]));
    use NativeSdfDrawRoute::*;
    let (route, grid_size) = match (split, shifted, q.surface_present) {
        (true, true, _) => (SplitShifted, 6),
        (true, false, _) => (SplitFace, 4),
        (false, _, false) => (Direct, 0),
        (false, true, true) => (WholeShifted, 4),
        (false, false, true) => (WholeFace, 2),
    };
    let grid = native_sdf_grid(
        bounds,
        transform.area_scale,
        un_inset_half_extents,
        threshold,
        route,
    )?;
    let prefix = native_sdf_resolved_prefix(NativeSdfResolvedGeometry {
        transform: q.transform,
        size,
        inset: q.face_outset,
        normal_blend: q.normal_blend,
        shape_flags,
        face_enabled: true,
        materializer: shape,
    })?;
    Ok(NativeSdfPrepared::Ready(NativeSdfReady {
        bounds,
        scissor,
        transform,
        shape_flags,
        half_extents,
        un_inset_half_extents,
        material_extent,
        threshold,
        shifted,
        route,
        grid_size,
        grid,
        prefix,
    }))
}

/// Explicit logical grid boundary for an already resolved draw route. This
/// does not select private clipping, infer a native descriptor or emit a mesh.
pub fn native_sdf_resolved_grid_v1(
    bounds: NativeSdfBounds,
    scale: f32,
    half: [f32; 2],
    threshold: f64,
    route: NativeSdfDrawRoute,
) -> Result<Option<NativeSdfGrid>> {
    let valid = |r: [f64; 4]| finite(&r) && r[2] >= 0. && r[3] >= 0.;
    if !valid(bounds.face_bounds)
        || !valid(bounds.shifted_bounds)
        || !valid(bounds.union_bounds)
        || !scale.is_finite()
        || scale <= 0.
        || half.iter().any(|v| !v.is_finite() || *v <= 0.)
        || !threshold.is_finite()
    {
        return Err(Error("invalid resolved logical SDF grid"));
    }
    native_sdf_grid(bounds, scale, half, threshold, route)
}

/// Caller-resolved local-context draw branch. Argument words describe the
/// retained helper ABI, NOT a count of executed native indices or vertices.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum NativeSdfDrawHelperV1 {
    QuadIndices,
    OnePartRect,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct NativeSdfDrawBindingV1 {
    pub mode: i32,
    pub helper: NativeSdfDrawHelperV1,
    pub argument3: u32,
    pub argument4: u32,
    pub binding: Vec<u8>,
}

/// 25F80 local context (backend flag clear) prefix/binding transport v1.
/// `split_face_comparator` is the resolved pair at the final 0xafc compare
/// (material extent, caller limit), needed only for SplitFace. Optical
/// suffix bytes are opaque; mode 0/1 are transport, not analytic decoding.
pub fn native_sdf_draw_bindings_v1(
    template: &[u8],
    prefix: &[u8],
    route: NativeSdfDrawRoute,
    backend: bool,
    split_face_comparator: Option<[f64; 2]>,
) -> Result<Vec<NativeSdfDrawBindingV1>> {
    use NativeSdfDrawHelperV1::*;
    use NativeSdfDrawRoute::*;
    if backend || !matches!(template.len(), 264 | 272) || prefix.len() != 48 {
        return Err(Error("unsupported SDF draw binding v1 context or size"));
    }
    let mode = NativeSdfPrefix::decode(prefix)?.mode();
    if mode < 0 || mode == 4 && prefix[44..48] != [0; 4] {
        return Err(Error("expected canonical positive SDF prefix"));
    }
    let mut entries = Vec::with_capacity(3);
    let mut add = |mode: i32, helper, argument3, argument4| {
        let mut binding = template.to_vec();
        binding[..48].copy_from_slice(prefix);
        binding[8..12].copy_from_slice(&(mode as f32).to_le_bytes());
        entries.push(NativeSdfDrawBindingV1 {
            mode,
            helper,
            argument3,
            argument4,
            binding,
        });
    };
    match route {
        SplitShifted => {
            add(mode, QuadIndices, 16, 36);
            add(-mode, QuadIndices, 64, 36);
            add(mode - 4, QuadIndices, 20, 36);
        }
        WholeShifted => {
            add(mode, QuadIndices, 4, 16);
            add(-mode, QuadIndices, 32, 16);
        }
        SplitFace => {
            let [extent, limit] =
                split_face_comparator.ok_or(Error("missing resolved split-face comparison"))?;
            if !extent.is_finite() || !limit.is_finite() || extent <= 0. {
                return Err(Error("invalid resolved split-face comparison"));
            }
            add(mode, QuadIndices, 16, 16);
            add(0, QuadIndices, if extent >= limit { 16 } else { 20 }, 16);
        }
        WholeFace => add(mode, QuadIndices, 4, 4),
        Direct => add(mode, OnePartRect, 0, 0),
    }
    Ok(entries)
}

/// Patch only a validated analytic geometry prefix; all optical bytes are preserved.
pub fn native_sdf_bind_prefix(template: &[u8], prefix: &[u8]) -> Result<Vec<u8>> {
    if !matches!(template.len(), 264 | 272) || prefix.len() != 48 {
        return Err(Error("expected SDF LPH template and exact 48-byte prefix"));
    }
    NativeSdfPrefix::decode(prefix)?;
    let mut bytes = template.to_vec();
    bytes[..48].copy_from_slice(prefix);
    Ok(bytes)
}

/// Explicit retained analytic SDF binding; no inferred public producer.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct NativeSdfPrefix {
    mode: i32,
    half_extents: Vec2,
    normal_blend: f64,
    normal_matrix: [f64; 4],
    lanes: [f64; 4],
}
impl NativeSdfPrefix {
    pub fn decode(bytes: &[u8]) -> Result<Self> {
        if ![48, 264, 272].contains(&bytes.len()) {
            return Err(Error("invalid analytic SDF prefix size"));
        }
        let a: [f64; 12] = std::array::from_fn(|i| {
            f64::from(f32::from_le_bytes(
                bytes[4 * i..4 * i + 4].try_into().unwrap(),
            ))
        });
        if ![4., -4., 5., -5.].contains(&a[2])
            || !finite(&a[..8])
            || a[..2].iter().any(|x| *x <= 0.)
            || !(0. ..=1.).contains(&a[3])
        {
            return Err(Error("unsupported analytic SDF header"));
        }
        let mode = a[2] as i32;
        let lanes = [a[8], a[9], a[10], a[11]];
        if mode.abs() == 4 {
            if !finite(&lanes[..3])
                || !(0. ..=1.).contains(&lanes[0])
                || !(0. ..=1.).contains(&lanes[1])
                || lanes[2] == 0.
            {
                return Err(Error("unsupported mode-4 shape lanes"));
            }
        } else if !finite(&lanes) || lanes.contains(&0.) {
            return Err(Error("unsupported mode-5 shape lanes"));
        }
        Ok(Self {
            mode,
            half_extents: [a[0], a[1]],
            normal_blend: a[3],
            normal_matrix: [a[4], a[5], a[6], a[7]],
            lanes,
        })
    }

    pub fn mode(&self) -> i32 {
        self.mode
    }

    pub fn half_extents(&self) -> Vec2 {
        self.half_extents
    }

    pub fn lanes(&self) -> [f64; 4] {
        self.lanes
    }

    /// Continuous AIR counterpart in native centered coordinates.
    pub fn field(&self, p: Vec2) -> Result<Field> {
        if !finite(&p) {
            return Err(Error("invalid native SDF position"));
        }
        let [x, y] = p;
        let [hw, hh] = self.half_extents;
        let [r0, r1, r2, r3] = self.lanes;
        let mut q = if self.mode.abs() == 4 {
            let mut q = quadrant([x.abs() - hw, y.abs() - hh], r2, [r0, r1]);
            q.normal = [q.normal[0] * sign(x), q.normal[1] * sign(y)];
            q
        } else {
            let mut q = Shape::Mode5 {
                radii: [r0, r1, r2, r3],
            }
            .field([x, -y], [2. * hw, 2. * hh])?;
            q.normal[1] = -q.normal[1];
            q
        };
        let radial = [x, y * hw / hh];
        let l = len(radial);
        if self.normal_blend != 0. && l == 0. {
            return Err(Error("undefined radial normal"));
        }
        let radial = if l == 0. {
            [0., 0.]
        } else {
            [radial[0] / l, radial[1] / l]
        };
        let n = [
            mix(q.normal[0], radial[0], self.normal_blend),
            mix(q.normal[1], radial[1], self.normal_blend),
        ];
        let l = len(n);
        if l == 0. {
            return Err(Error("undefined mixed normal"));
        }
        let [a, b, c, d] = self.normal_matrix;
        q.normal = [(a * n[0] + b * n[1]) / l, (c * n[0] + d * n[1]) / l];
        if !finite(&[q.distance, q.normal[0], q.normal[1]]) {
            return Err(Error("nonfinite native SDF field"));
        }
        Ok(q)
    }

    /// Signed-mode face gate and shifted shadow point, with explicit fwidth.
    pub fn air_point(
        &self,
        position: Vec2,
        uv: Vec2,
        fwidth: f64,
        shadow_offset: Vec2,
    ) -> Result<air_optics::Point> {
        if !finite(&position)
            || !finite(&uv)
            || !finite(&shadow_offset)
            || !fwidth.is_finite()
            || fwidth < 0.
        {
            return Err(Error("invalid captured SDF point operands"));
        }
        let (distance, normal, coverage) = if self.mode > 0 {
            let q = self.field(position)?;
            (
                q.distance,
                q.normal,
                air_optics::coverage(q.distance, fwidth, 1.)?,
            )
        } else {
            (0., [0., 0.], 0.)
        };
        let (shadow_distance, shadow_shape_opacity) = if coverage < 1. {
            let mut shadow = *self;
            shadow.normal_blend = 0.;
            shadow.normal_matrix = [1., 0., 0., 1.];
            let q = shadow.field([
                position[0] + shadow_offset[0],
                position[1] + shadow_offset[1],
            ])?;
            (q.distance, 1.)
        } else {
            (0., 0.)
        };
        Ok(air_optics::Point {
            uv,
            normal,
            distance,
            shadow_distance,
            coverage,
            shadow_shape_opacity,
        })
    }
}

/// Eight actually written lanes of the observed local shifted grid. The
/// native 48-byte record's unused/unqualified tail is not manufactured.
/// The transformed point4 outputs and UV operands must be supplied by caller.
#[derive(Clone, Debug, PartialEq)]
pub struct NativeSdfMeshV1 {
    pub vertices: Vec<[f32; 8]>,
    pub draws: Vec<NativeSdfMeshDrawV1>,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct NativeSdfMeshDrawV1 {
    pub quads: Vec<u16>,
    pub indices: Vec<u16>,
}
pub fn native_sdf_mesh_v1(
    grid: &NativeSdfGrid,
    transformed_positions: &[[f64; 4]],
    reciprocal: [f32; 2],
    negative_origin: [f32; 2],
    scale: f32,
    route: NativeSdfDrawRoute,
) -> Result<NativeSdfMeshV1> {
    let n = match route {
        NativeSdfDrawRoute::SplitShifted => 6usize,
        NativeSdfDrawRoute::WholeShifted => 4usize,
        _ => return Err(Error("unsupported local shifted mesh route")),
    };
    if usize::from(grid.count) != n
        || transformed_positions.len() != n * n
        || !finite(&grid.x[..n])
        || !finite(&grid.y[..n])
        || !grid.sdf_x[..n]
            .iter()
            .chain(&grid.sdf_y[..n])
            .all(|x| x.is_finite())
        || !reciprocal.iter().all(|x| x.is_finite() && *x > 0.)
        || !negative_origin.iter().all(|x| x.is_finite())
        || !scale.is_finite()
        || scale <= 0.
    {
        return Err(Error(
            "explicit finite local shifted mesh operands required",
        ));
    }
    let mut vertices = Vec::with_capacity(n * n);
    for (i, p) in transformed_positions.iter().enumerate() {
        let q = p.map(|v| v as f32);
        let u = q[0].mul_add(scale, negative_origin[0]) * reciprocal[0];
        let v = q[1].mul_add(scale, negative_origin[1]) * reciprocal[1];
        if !q.iter().all(|x| x.is_finite()) || !u.is_finite() || !v.is_finite() {
            return Err(Error("SDF mesh coordinate precision exhausted"));
        }
        vertices.push([
            q[0],
            q[1],
            q[2],
            q[3],
            grid.sdf_x[i % n],
            grid.sdf_y[i / n],
            u,
            v,
        ]);
    }
    // Cell origins and rotations are ordered native helper table entries;
    // do not reorder quads, or assume positive winding for other routes.
    const SPLIT: &[&[(u16, usize)]] = &[
        &[(7, 0), (9, 0), (21, 0), (19, 0)],
        &[
            (2, 0),
            (26, 0),
            (12, 0),
            (16, 0),
            (0, 0),
            (1, 0),
            (6, 0),
            (4, 0),
            (3, 0),
            (10, 0),
            (28, 0),
            (27, 0),
            (22, 0),
            (24, 0),
            (25, 0),
            (18, 0),
        ],
        &[(14, 0), (8, 0), (20, 0), (13, 0), (15, 0)],
    ];
    const WHOLE: &[&[(u16, usize)]] = &[
        &[(5, 0)],
        &[
            (0, 0),
            (2, 1),
            (10, 0),
            (8, 1),
            (1, 0),
            (4, 0),
            (6, 0),
            (9, 0),
        ],
    ];
    let groups = if n == 6 { SPLIT } else { WHOLE };
    let mut draws = Vec::with_capacity(groups.len());
    for group in groups {
        let mut quads = Vec::with_capacity(group.len() * 4);
        let mut indices = Vec::with_capacity(group.len() * 6);
        for &(i, rotate) in *group {
            let mut q = [i, i + 1, i + n as u16 + 1, i + n as u16];
            q.rotate_left(rotate);
            quads.extend(q);
            indices.extend([q[0], q[1], q[2], q[2], q[3], q[0]]);
        }
        draws.push(NativeSdfMeshDrawV1 { quads, indices });
    }
    Ok(NativeSdfMeshV1 { vertices, draws })
}

#[cfg(feature = "extensions")]
pub mod extensions;
