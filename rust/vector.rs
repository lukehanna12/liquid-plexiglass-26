//! Query-local analytic curve fields with adaptive control-hull bounds.
//! Simple, nonintersecting contours; both winding fill rules. No fixed tessellation.
use super::*;
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum FillRule {
    EvenOdd,
    NonZero,
}
#[derive(Clone, Debug)]
pub struct Path {
    contours: Vec<Vec<Vec<Vec2>>>,
    active: Vec<bool>,
    tolerance: f64,
    fill_rule: FillRule,
}
fn lerp(a: Vec2, b: Vec2, t: f64) -> Vec2 {
    [mix(a[0], b[0], t), mix(a[1], b[1], t)]
}
fn split(c: &[Vec2], t: f64) -> (Vec<Vec2>, Vec<Vec2>) {
    let mut row = c.to_vec();
    let mut a = vec![row[0]];
    let mut b = vec![*row.last().unwrap()];
    while row.len() > 1 {
        row = row.windows(2).map(|w| lerp(w[0], w[1], t)).collect();
        a.push(row[0]);
        b.push(*row.last().unwrap());
    }
    b.reverse();
    (a, b)
}
fn at(c: &[Vec2], t: f64) -> Vec2 {
    let mut a = c.to_vec();
    while a.len() > 1 {
        a = a.windows(2).map(|w| lerp(w[0], w[1], t)).collect()
    }
    a[0]
}
fn lower(c: &[Vec2]) -> f64 {
    let mut lo = [f64::INFINITY; 2];
    let mut hi = [f64::NEG_INFINITY; 2];
    for p in c {
        for k in 0..2 {
            lo[k] = lo[k].min(p[k]);
            hi[k] = hi[k].max(p[k]);
        }
    }
    let pad = 64.
        * f64::EPSILON
        * lo.iter()
            .chain(hi.iter())
            .fold(f64::MIN_POSITIVE, |a, b| a.max(b.abs()));
    (lo[0].max(-hi[0]).max(0.).hypot(lo[1].max(-hi[1]).max(0.)) - pad).max(0.)
}
// Candidate stationary roots of B(t) dot B'(t), in local normalized
// coordinates. The control-hull subdivision independently bounds distance.
fn polynomial_candidates(mut c: Vec<f64>) -> Vec<f64> {
    while c.len() > 1 && *c.last().unwrap() == 0. {
        c.pop();
    }
    let scale = c.iter().fold(0f64, |m, v| m.max(v.abs()));
    if scale <= 0. || !scale.is_finite() || c.len() == 1 {
        return vec![];
    }
    for v in &mut c {
        *v /= scale;
    }
    if c.len() == 2 {
        let t = -c[0] / c[1];
        return if t > 0. && t < 1. { vec![t] } else { vec![] };
    }
    let critical = polynomial_candidates(
        c.iter()
            .enumerate()
            .skip(1)
            .map(|(i, v)| *v * i as f64)
            .collect(),
    );
    let mut knots = vec![0.];
    knots.extend_from_slice(&critical);
    knots.push(1.);
    let mut roots = critical;
    let value = |t: f64| {
        c.iter()
            .rev()
            .skip(1)
            .fold(*c.last().unwrap(), |v, a| v * t + a)
    };
    for w in knots.windows(2) {
        let (mut lo, mut hi) = (w[0], w[1]);
        let (mut a, b) = (value(lo), value(hi));
        if a == 0. || b == 0. || a.is_sign_positive() == b.is_sign_positive() {
            continue;
        }
        for _ in 0..64 {
            let mid = (lo + hi) * 0.5;
            if mid == lo || mid == hi {
                break;
            }
            let m = value(mid);
            if m == 0. {
                lo = mid;
                hi = mid;
                break;
            }
            if m.is_sign_positive() == a.is_sign_positive() {
                lo = mid;
                a = m;
            } else {
                hi = mid;
            }
        }
        roots.push((lo + hi) * 0.5);
    }
    roots.retain(|t| *t > 0. && *t < 1.);
    roots.sort_by(f64::total_cmp);
    roots.dedup();
    roots
}
fn stationary_candidates(c: &[Vec2]) -> Vec<f64> {
    let n = c.len() - 1;
    let extent = c.iter().flatten().fold(0f64, |m, x| m.max(x.abs()));
    if extent <= 0. || !extent.is_finite() {
        return vec![];
    }
    let a: Vec<_> = c.iter().map(|p| [p[0] / extent, p[1] / extent]).collect();
    let mut coeff = vec![
        a[0],
        std::array::from_fn(|k| n as f64 * (a[1][k] - a[0][k])),
    ];
    if n >= 2 {
        coeff.push(std::array::from_fn(|k| {
            (if n == 2 { 1. } else { 3. }) * (a[2][k] - 2. * a[1][k] + a[0][k])
        }));
    }
    if n == 3 {
        coeff.push(std::array::from_fn(|k| {
            a[3][k] - 3. * a[2][k] + 3. * a[1][k] - a[0][k]
        }));
    }
    let mut dot = vec![0.; 2 * n];
    for i in 0..=n {
        for j in 1..=n {
            dot[i + j - 1] += j as f64 * (coeff[i][0] * coeff[j][0] + coeff[i][1] * coeff[j][1]);
        }
    }
    polynomial_candidates(dot)
}
fn nearest(c: &[Vec2], tolerance: f64) -> Result<(Vec2, f64)> {
    if c.len() == 2 {
        let a = c[0];
        let b = [c[1][0] - a[0], c[1][1] - a[1]];
        let d = len(b);
        let t = if d == 0. {
            0.
        } else {
            let numerator = -(a[0] * b[0] + a[1] * b[1]);
            let denominator = d * d;
            if numerator.is_finite() && denominator.is_finite() && denominator >= f64::MIN_POSITIVE
            {
                sat(numerator / denominator)
            } else {
                sat((-a[0] * (b[0] / d) - a[1] * (b[1] / d)) / d)
            }
        };
        return Ok((lerp(c[0], c[1], t), t));
    }
    let (mut best, mut best_t) = if len(c[0]) < len(*c.last().unwrap()) {
        (c[0], 0.)
    } else {
        (*c.last().unwrap(), 1.)
    };
    for t in stationary_candidates(c) {
        let q = at(c, t);
        if len(q) < len(best) {
            best = q;
            best_t = t;
        }
    }
    let mut stack = vec![(c.to_vec(), 0., 1.)];
    let mut nodes = 0usize;
    while let Some((v, a, b)) = stack.pop() {
        nodes += 1;
        if nodes > 200_000 {
            return Err(Error("curve budget exhausted"));
        }
        if lower(&v) >= len(best) - tolerance.min(len(best) / 8.) {
            continue;
        }
        let (l, r) = split(&v, 0.5);
        let mid = *l.last().unwrap();
        let t = (a + b) * 0.5;
        if len(mid) < len(best) {
            best = mid;
            best_t = t;
        }
        if l == v || r == v {
            return Err(Error("curve subdivision exhausted"));
        }
        if lower(&l) < lower(&r) {
            stack.push((r, t, b));
            stack.push((l, a, t))
        } else {
            stack.push((l, a, t));
            stack.push((r, t, b))
        }
    }
    Ok((best, best_t))
}
fn extrema(c: &[Vec2]) -> Vec<f64> {
    let d: Vec<f64> = c.windows(2).map(|w| w[1][1] - w[0][1]).collect();
    let scale = d.iter().fold(0f64, |a, b| a.max(b.abs()));
    if scale == 0. {
        return vec![];
    }
    let z: Vec<f64> = d.iter().map(|x| x / scale).collect();
    let mut roots = vec![];
    if z.len() == 2 {
        let a = z[1] - z[0];
        if a != 0. {
            roots.push(-z[0] / a)
        }
    }
    if z.len() == 3 {
        let a = z[0] - 2. * z[1] + z[2];
        let b = 2. * (z[1] - z[0]);
        let cc = z[0];
        if a == 0. {
            if b != 0. {
                roots.push(-cc / b)
            }
        } else {
            let disc = b * b - 4. * a * cc;
            if disc >= 0. {
                let q = -0.5 * (b + (if b >= 0. { 1. } else { -1. }) * disc.sqrt());
                if q == 0. {
                    roots.push(-b / (2. * a))
                } else {
                    roots.push(q / a);
                    roots.push(cc / q)
                }
            }
        }
    }
    roots.retain(|x| *x > 0. && *x < 1.);
    roots.sort_by(f64::total_cmp);
    roots.dedup();
    roots
}
fn crossing(c: &[Vec2]) -> Result<i32> {
    let mut ts = vec![0.];
    ts.extend(extrema(c));
    ts.push(1.);
    let mut winding = 0;
    let eps = 128.
        * f64::EPSILON
        * c.iter()
            .flat_map(|x| x.iter())
            .fold(f64::MIN_POSITIVE, |a, b| a.max(b.abs()));
    for w in ts.windows(2) {
        let (mut lo, mut hi) = (w[0], w[1]);
        let a = at(c, lo)[1];
        let b = at(c, hi)[1];
        let up = a <= 0. && b > 0.;
        let down = b <= 0. && a > 0.;
        if !up && !down {
            continue;
        }
        for _ in 0..64 {
            let m = (lo + hi) / 2.;
            if m == lo || m == hi {
                break;
            }
            if (at(c, m)[1] <= 0.) == up {
                lo = m
            } else {
                hi = m
            }
        }
        let x = at(c, (lo + hi) / 2.)[0];
        if x.abs() <= eps {
            return Err(Error("unresolved vector boundary"));
        }
        if x > 0. {
            winding += if up { 1 } else { -1 }
        }
    }
    Ok(winding)
}
fn area(contour: &[Vec<Vec2>]) -> f64 {
    let o = contour[0][0];
    let g = (3f64 / 5.).sqrt() / 2.;
    // Only orientation is consumed; normalize extremes before products.
    let extent = contour.iter().flatten().fold(0f64, |m, p| {
        m.max((p[0] - o[0]).abs()).max((p[1] - o[1]).abs())
    });
    if !extent.is_finite() {
        return f64::NAN;
    }
    let unit = if extent > 1e100 || (extent > 0. && extent < 1e-100) {
        extent
    } else {
        1.
    };
    let mut sum = 0.;
    for c in contour {
        let a: Vec<Vec2> = c
            .iter()
            .map(|p| [(p[0] - o[0]) / unit, (p[1] - o[1]) / unit])
            .collect();
        let n = (a.len() - 1) as f64;
        let d: Vec<Vec2> = a
            .windows(2)
            .map(|w| [(w[1][0] - w[0][0]) * n, (w[1][1] - w[0][1]) * n])
            .collect();
        for (t, w) in [(0.5 - g, 5. / 18.), (0.5, 4. / 9.), (0.5 + g, 5. / 18.)] {
            let p = at(&a, t);
            let q = at(&d, t);
            sum += w * (p[0] * q[1] - p[1] * q[0]);
        }
    }
    sum / 2.
}
impl Path {
    pub fn new(contours: Vec<Vec<Vec<Vec2>>>, tolerance: f64) -> Result<Self> {
        Self::new_with_fill_rule(contours, tolerance, FillRule::EvenOdd)
    }
    pub fn new_with_fill_rule(
        contours: Vec<Vec<Vec<Vec2>>>,
        tolerance: f64,
        fill_rule: FillRule,
    ) -> Result<Self> {
        if contours.is_empty()
            || !tolerance.is_finite()
            || tolerance <= 0.
            || contours.iter().map(Vec::len).sum::<usize>() > 1024
        {
            return Err(Error("invalid path budget"));
        }
        for c in &contours {
            if c.is_empty() {
                return Err(Error("empty contour"));
            }
            if c.iter().any(|v| v.len() < 2) {
                return Err(Error("invalid curve controls"));
            }
            for (i, v) in c.iter().enumerate() {
                if !(2..=4).contains(&v.len()) || v.iter().any(|p| !finite(p)) {
                    return Err(Error("invalid curve controls"));
                }
                if *v.last().unwrap() != c[(i + 1) % c.len()][0] {
                    return Err(Error("open contour"));
                }
            }
        }
        let mut active = vec![];
        for (i, c) in contours.iter().enumerate() {
            let p = c[0][0];
            let mut outside = 0;
            for (j, other) in contours.iter().enumerate() {
                if i == j {
                    continue;
                }
                for segment in other {
                    let local: Vec<Vec2> =
                        segment.iter().map(|a| [a[0] - p[0], a[1] - p[1]]).collect();
                    outside += crossing(&local)?;
                }
            }
            let a = area(c);
            if !a.is_finite() || a == 0. {
                return Err(Error("degenerate contour"));
            }
            let orientation = if a > 0. { 1 } else { -1 };
            active.push(
                fill_rule == FillRule::EvenOdd || (outside == 0) != (outside + orientation == 0),
            );
        }
        Ok(Self {
            contours,
            active,
            tolerance,
            fill_rule,
        })
    }
    /// Interpolate corresponding Bezier controls without rasterization.
    pub fn interpolate(&self, other: &Self, t: f64) -> Result<Self> {
        if !(0. ..=1.).contains(&t)
            || self.fill_rule != other.fill_rule
            || self.contours.len() != other.contours.len()
        {
            return Err(Error("incompatible vector transition"));
        }
        let mut result = self.contours.clone();
        for (a, b) in result.iter_mut().zip(&other.contours) {
            if a.len() != b.len() {
                return Err(Error("incompatible vector transition"));
            }
            for (a, b) in a.iter_mut().zip(b) {
                if a.len() != b.len() {
                    return Err(Error("incompatible vector transition"));
                }
                for (a, b) in a.iter_mut().zip(b) {
                    *a = lerp(*a, *b, t);
                }
            }
        }
        Self::new_with_fill_rule(result, self.tolerance.min(other.tolerance), self.fill_rule)
    }
    /// Original control hull must be inside the caller's declared logical bounds.
    pub fn within_rect(&self, rect: [f64; 4]) -> bool {
        finite(&rect)
            && rect[2] > 0.
            && rect[3] > 0.
            && self.contours.iter().flatten().flatten().all(|p| {
                p[0] >= rect[0]
                    && p[0] <= rect[0] + rect[2]
                    && p[1] >= rect[1]
                    && p[1] <= rect[1] + rect[3]
            })
    }
    pub fn field(&self, p: Vec2) -> Result<Field> {
        self.field_with_tolerance(p, self.tolerance)
    }
    /// Refine only the numerical curve-solving budget, never the geometry.
    pub fn field_with_tolerance(&self, p: Vec2, tolerance: f64) -> Result<Field> {
        if !tolerance.is_finite() || tolerance <= 0. {
            return Err(Error("invalid curve tolerance"));
        }
        let tolerance = tolerance.min(self.tolerance);
        if !finite(&p) {
            return Err(Error("invalid query"));
        }
        let mut best = [f64::INFINITY, 0.];
        let mut winding = 0;
        let mut tangent = None;
        for (i, contour) in self.contours.iter().enumerate() {
            for segment in contour {
                let c: Vec<Vec2> = segment.iter().map(|a| [a[0] - p[0], a[1] - p[1]]).collect();
                if !self.active[i] {
                    continue;
                }
                let (v, t) = nearest(&c, tolerance)?;
                if len(v) < len(best) {
                    best = v;
                    tangent = if t > 0. && t < 1. && segment.len() > 2 {
                        let n = (segment.len() - 1) as f64;
                        let derivative: Vec<_> = segment
                            .windows(2)
                            .map(|w| [n * (w[1][0] - w[0][0]), n * (w[1][1] - w[0][1])])
                            .collect();
                        let q = at(&derivative, t);
                        let length = len(q);
                        if length > 0. && length.is_finite() {
                            Some([q[0] / length, q[1] / length])
                        } else {
                            None
                        }
                    } else {
                        None
                    };
                }
                winding += crossing(&c)?;
            }
        }
        let d = len(best);
        if !d.is_finite() || d == 0. {
            return Err(Error("unresolved vector boundary"));
        }
        let inside = match self.fill_rule {
            FillRule::EvenOdd => winding.abs() % 2 == 1,
            FillRule::NonZero => winding != 0,
        };
        let s = if inside { -1. } else { 1. };
        let offset = [-best[0] / d * s, -best[1] / d * s];
        let normal = if let Some(t) = tangent {
            let n = [-t[1], t[0]];
            let dot = n[0] * offset[0] + n[1] * offset[1];
            if dot == 0. {
                offset
            } else {
                let sign = if dot < 0. { -1. } else { 1. };
                [n[0] * sign, n[1] * sign]
            }
        } else {
            offset
        };
        Ok(Field {
            distance: d * s,
            normal,
        })
    }
    pub fn sample(&self, surface: &Surface, scene: &Scene, p: Vec2) -> Result<Color> {
        let local = [p[0] - surface.center[0], p[1] - surface.center[1]];
        surface.evaluate_field(scene, p, self.field(local)?)
    }
    /// Localize world coordinates without changing the original vector controls.
    pub fn render_rebased(
        &self,
        surface: &Surface,
        scene: &Scene,
        viewport: &Viewport,
        anchor: Vec2,
        origin_offset: Vec2,
    ) -> Result<Vec<Color>> {
        let (surface, scene, viewport) = viewport.rebase(surface, scene, anchor, origin_offset)?;
        self.render(&surface, &scene, &viewport)
    }
    /// Render directly from original vector controls at each final pixel footprint.
    pub fn render(
        &self,
        surface: &Surface,
        scene: &Scene,
        viewport: &Viewport,
    ) -> Result<Vec<Color>> {
        viewport.render_with(surface, scene, |p, budget| {
            if matches!(surface.material.face, Face::Identity) {
                return Ok([0.; 4]);
            }
            let local = [p[0] - surface.center[0], p[1] - surface.center[1]];
            surface.evaluate_field(scene, p, self.field_with_tolerance(local, budget)?)
        })
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn curved_rim_normals_are_stable_at_final_footprint() {
        for curve in [
            vec![[-5., 0.], [0., -9.], [6., 0.]],
            vec![[-5., 0.], [-2., -8.], [4., -10.], [6., 0.]],
        ] {
            let degree = (curve.len() - 1) as f64;
            let derivative: Vec<Vec2> = curve
                .windows(2)
                .map(|w| [degree * (w[1][0] - w[0][0]), degree * (w[1][1] - w[0][1])])
                .collect();
            let path =
                Path::new(vec![vec![curve.clone(), vec![[6., 0.], [-5., 0.]]]], 1e-4).unwrap();
            for t in [0.187654321, 0.371234567, 0.712345678] {
                let p = at(&curve, t);
                let v = at(&derivative, t);
                let l = len(v);
                let n = [v[1] / l, -v[0] / l];
                for d in [-0.1, -0.001, -1e-7, -1e-9, 0.1, 0.001, 1e-7, 1e-9] {
                    let q = [p[0] + n[0] * d, p[1] + n[1] * d];
                    for zoom in [1., 10., 100., 1000., 1e6] {
                        let f = path.field_with_tolerance(q, 1. / (16. * zoom)).unwrap();
                        assert!((f.distance - d).abs() < 2e-13, "{f:?}");
                        assert!(
                            len([f.normal[0] - n[0], f.normal[1] - n[1]]) < 2e-9,
                            "{f:?}"
                        );
                    }
                }
            }
        }
    }
    #[test]
    fn vector_square() {
        let p = Path::new(
            vec![vec![
                vec![[-10., -10.], [10., -10.]],
                vec![[10., -10.], [10., 10.]],
                vec![[10., 10.], [-10., 10.]],
                vec![[-10., 10.], [-10., -10.]],
            ]],
            1e-6,
        )
        .unwrap();
        assert_eq!(
            p.field([3., 0.]).unwrap(),
            Field {
                distance: -7.,
                normal: [1., 0.]
            }
        );
        assert_eq!(
            p.field([12., 0.]).unwrap(),
            Field {
                distance: 2.,
                normal: [1., 0.]
            }
        );
    }
}

#[cfg(test)]
mod render_tests {
    use super::*;
    #[test]
    fn final_vector_render_preserves_original_controls_at_deep_zoom() {
        let path = Path::new(
            vec![vec![
                vec![[-10., -10.], [10., -10.]],
                vec![[10., -10.], [10., 10.]],
                vec![[10., 10.], [-10., 10.]],
                vec![[-10., 10.], [-10., -10.]],
            ]],
            0.001,
        )
        .unwrap();
        let scene = Scene::new(1, 1, vec![[0.2, 0.4, 0.6, 1.]], [0., 0.], [1., 1.]).unwrap();
        let surface = public::Glass::CLEAR
            .surface(
                [0., 0., 40., 40.],
                public::PublicShape::Rectangle,
                Interaction::default(),
            )
            .unwrap();
        let p = [25., 24.];
        let expected = path.sample(&surface, &scene, p).unwrap();
        for m in [1., 2., 100., 1e6] {
            let v = Viewport {
                width: 1,
                height: 1,
                origin: p.map(|x| x - 0.5 / m),
                density: 1.,
                magnification: m,
                samples: 1,
            };
            assert_eq!(path.render(&surface, &scene, &v).unwrap()[0], expected);
        }
    }
}

/// Bounded public SwiftUI Path element producer, not the private native glass SDF.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum PublicPathShape {
    Rectangle,
    Circle,
    Capsule,
    CircularCapsule,
    Continuous,
    Circular,
    UnevenContinuous,
    UnevenCircular,
}
#[derive(Clone, Debug, PartialEq)]
pub struct PublicPathElement {
    pub kind: u8,
    pub points: Vec<Vec2>,
}
fn compact_path_words<const N: usize>(v: [f64; N]) -> [f64; N] {
    if v.iter().all(|x| x.abs() <= 32767.) {
        v.map(|x| f64::from(x as f32))
    } else {
        v
    }
}
fn path_affine_point([a, b, c, d, tx, ty]: [f64; 6], [x, y]: Vec2) -> Result<Vec2> {
    let p = [
        c.mul_add(y, a.mul_add(x, tx)),
        d.mul_add(y, b.mul_add(x, ty)),
    ];
    if finite(&p) {
        Ok(p)
    } else {
        Err(Error("public Path affine exhausted"))
    }
}
/// Finite public Path command storage; original-degree controls only.
/// Explicit nonempty closed subpaths, with a 1024-command budget.
pub fn native_public_path_elements(
    elements: &[PublicPathElement],
    transform: [f64; 6],
) -> Result<Vec<PublicPathElement>> {
    if elements.len() < 3 || elements.len() > 1024 || !finite(&transform) {
        return Err(Error("invalid public Path commands"));
    }
    let matrix = compact_path_words(transform);
    let mut open = false;
    let mut drawn = false;
    let mut out = Vec::with_capacity(elements.len());
    for el in elements {
        let count = match el.kind {
            0 | 1 => 1,
            2 => 2,
            3 => 3,
            4 => 0,
            _ => return Err(Error("invalid public Path element")),
        };
        if el.points.len() != count || el.points.iter().any(|p| !finite(p)) {
            return Err(Error("invalid public Path element"));
        }
        match el.kind {
            0 => {
                if open {
                    return Err(Error("unclosed public Path subpath"));
                }
                open = true;
                drawn = false;
            }
            _ if !open => return Err(Error("missing public Path move")),
            4 => {
                if !drawn {
                    return Err(Error("empty public Path subpath"));
                }
                open = false;
            }
            _ => drawn = true,
        }
        let compact = el.points.iter().flatten().all(|x| x.abs() <= 32767.);
        let points = el
            .points
            .iter()
            .map(|p| {
                path_affine_point(
                    matrix,
                    if compact {
                        p.map(|x| f64::from(x as f32))
                    } else {
                        *p
                    },
                )
            })
            .collect::<Result<Vec<_>>>()?;
        out.push(PublicPathElement {
            kind: el.kind,
            points,
        });
    }
    if open {
        return Err(Error("unclosed public Path subpath"));
    }
    Ok(out)
}
fn collapsed_public_path(
    shape: PublicPathShape,
    rect: [f64; 4],
    radii: [f64; 4],
    transform: [f64; 6],
) -> Option<Vec<PublicPathElement>> {
    use PublicPathShape::*;
    let uneven = matches!(shape, UnevenContinuous | UnevenCircular);
    if !uneven
        && ((transform[1] == 0. && transform[2] == 0.)
            || (transform[0] == 0. && transform[3] == 0.))
    {
        return None;
    }
    let [mut x, mut y, mut w, mut h] = rect;
    if shape == Circle {
        let d = w.abs().min(h.abs());
        x += (w.abs() - d) / 2.;
        y += (h.abs() - d) / 2.;
        w = d;
        h = d;
    }
    let extra = if uneven {
        &radii[..]
    } else if matches!(shape, Continuous | Circular) {
        &radii[..2]
    } else {
        &radii[..0]
    };
    if [x, y, w, h]
        .iter()
        .chain(extra)
        .any(|v| v.abs() > f64::from(1e-5f32))
    {
        return None;
    }
    let [_, _, _, _, tx, ty] = compact_path_words(transform);
    let kinds: &[u8] = if shape == Circle {
        &[0, 3, 3, 3, 3, 4]
    } else if shape == Rectangle
        || matches!(shape, Capsule | CircularCapsule) && w.abs().min(h.abs()) == 0.
        || matches!(shape, Continuous | Circular) && radii[0] == 0. && radii[1] == 0.
    {
        &[0, 1, 1, 1, 4]
    } else {
        &[0, 1, 1, 1, 1, 4]
    };
    Some(
        kinds
            .iter()
            .map(|&kind| PublicPathElement {
                kind,
                points: vec![[tx, ty]; [1, 1, 2, 3, 0][kind as usize]],
            })
            .collect(),
    )
}
pub fn native_public_path(
    shape: PublicPathShape,
    rect: [f64; 4],
    radii: [f64; 4],
    transform: [f64; 6],
) -> Result<Vec<PublicPathElement>> {
    public_path_model(shape, rect, radii, transform, true)
}
fn public_path_model(
    shape: PublicPathShape,
    rect: [f64; 4],
    radii: [f64; 4],
    transform: [f64; 6],
    native_storage: bool,
) -> Result<Vec<PublicPathElement>> {
    use PublicPathShape::*;
    if !rect
        .iter()
        .chain(&radii)
        .chain(&transform)
        .all(|v| v.is_finite())
    {
        return Err(Error("invalid public path inputs"));
    }
    if native_storage {
        if let Some(path) = collapsed_public_path(shape, rect, radii, transform) {
            return Ok(path);
        }
    }
    let f = |v: f64| (v as f32) as f64;
    let uneven = matches!(shape, UnevenContinuous | UnevenCircular);
    let continuous = matches!(shape, Capsule | Continuous | UnevenContinuous);
    let capsule = matches!(shape, Capsule | CircularCapsule);
    let materialized = transform[1] != 0. || transform[2] != 0.;
    let mut radii = radii;
    let [ox, oy, mut w, mut h] = if materialized && matches!(shape, Continuous | Circular) {
        let [x, y, w, h, rx, ry] =
            compact_path_words([rect[0], rect[1], rect[2], rect[3], radii[0], radii[1]]);
        radii[0] = rx;
        radii[1] = ry;
        [x, y, w, h]
    } else if materialized && !uneven && shape != Circle {
        compact_path_words(rect)
    } else {
        rect
    };
    let [a, b, c, d, tx, ty] = if uneven || materialized {
        compact_path_words(transform)
    } else {
        transform
    };
    let (mut x, mut y) = (ox + w.min(0.), oy + h.min(0.));
    w = w.abs();
    h = h.abs();
    let mut out = Vec::new();
    let matrix = [a, b, c, d, tx, ty];
    let identity = matrix == [1., 0., 0., 1., 0., 0.];
    let mut add = |kind, pts: &[Vec2]| -> Result<()> {
        let points: Vec<_> = if identity {
            pts.iter().map(|p| p.map(|v| v + 0.)).collect()
        } else {
            pts.iter()
                .map(|&p| path_affine_point(matrix, p))
                .collect::<Result<Vec<_>>>()?
        };
        if !points.iter().flatten().all(|v| v.is_finite()) {
            return Err(Error("public path precision exhausted"));
        }
        out.push(PublicPathElement { kind, points });
        Ok(())
    };
    let box_path = |add: &mut dyn FnMut(u8, &[Vec2]) -> Result<()>, x, y, w, h| -> Result<()> {
        add(0, &[[x, y]])?;
        add(1, &[[x + w, y]])?;
        add(1, &[[x + w, y + h]])?;
        add(1, &[[x, y + h]])?;
        add(4, &[])
    };
    if ![ox, oy, w, h, a, b, c, d, tx, ty]
        .iter()
        .all(|v| v.is_finite())
    {
        return Err(Error("public path precision exhausted"));
    }
    if shape == Rectangle {
        box_path(&mut add, x, y, w, h)?;
        return Ok(out);
    }
    let q = 0.5522847498;
    if shape == Circle {
        let mut r = w.min(h) / 2.;
        if w > h {
            x = ox + (w / 2. - r);
        }
        if h > w {
            y = oy + (h / 2. - r);
        }
        w = 2. * r;
        h = w;
        if materialized {
            [x, y, w, h] = compact_path_words([x, y, w, h]);
            r = w / 2.;
        }
        add(0, &[[x + w, y + r]])?;
        for (cx, cy, sx, sy, rev) in [
            (x + w, y + h, -1., -1., false),
            (x, y + h, 1., -1., true),
            (x, y, 1., 1., false),
            (x + w, y, -1., 1., true),
        ] {
            let s = r * (1. - q);
            let pts = if rev {
                [[s, 0.], [0., s], [0., r]]
            } else {
                [[0., s], [s, 0.], [r, 0.]]
            };
            add(3, &pts.map(|[u, v]| [cx + sx * u, cy + sy * v]))?;
        }
        add(4, &[])?;
        return Ok(out);
    }
    let (mut rx, mut ry);
    if uneven {
        [x, y, w, h] = [x, y, w, h].map(f);
        let r = radii.map(|v| f(v.max(0.)));
        if !r.iter().all(|v| v.is_finite()) {
            return Err(Error("public path precision exhausted"));
        }
        let r: [f64; 4] = std::array::from_fn(|i| r[i].min((w / 2.).max(w - r[i ^ 1])));
        let r: [f64; 4] = std::array::from_fn(|i| r[i].min((h / 2.).max(h - r[3 - i])));
        rx = r;
        ry = r;
    } else {
        let r = w.min(h) / 2.;
        rx = [if capsule { r } else { r.min(radii[0]) }; 4];
        ry = [if capsule { r } else { r.min(radii[1]) }; 4];
        if rx.iter().chain(&ry).any(|&v| v <= 0.) {
            if !materialized || capsule || (radii[0] == 0. && radii[1] == 0.) {
                box_path(&mut add, x, y, w, h)?;
                return Ok(out);
            }
            rx = rx.map(|v| v.max(0.));
            ry = ry.map(|v| v.max(0.));
        }
    }
    if ![x, y, w, h]
        .iter()
        .chain(&rx)
        .chain(&ry)
        .all(|v| v.is_finite())
    {
        return Err(Error("public path precision exhausted"));
    }
    if rx.iter().chain(&ry).all(|&v| v == 0.) {
        add(0, &[[x + w, y + h / 2.]])?;
        for p in [[x + w, y + h], [x, y + h], [x, y], [x + w, y]] {
            add(1, &[p])?;
        }
        add(4, &[])?;
        return Ok(out);
    }
    let k = f(1.528665);
    let u = f(0.96);
    let v = f(0.82);
    let axis = |r: f64, l: f64, adj: f64| -> [f64; 7] {
        if !continuous {
            return [r, r * (1. - q), 0., 0., 0., 0., 0.];
        }
        if r == 0. {
            return [0.; 7];
        }
        let e = (k * r).min(l / (r + adj) * r);
        let t = ((e / r - 1.) / (k - 1.)).clamp(0., 1.);
        [
            e,
            r * f(u + f(f(f(1.08849) - u) * t)),
            r * f(v + f(f(f(0.868407) - v) * t)),
            r * f(0.631494),
            r * f(0.372824),
            r * f(0.16906),
            r * f(0.0749114),
        ]
    };
    add(0, &[[x + w, y + (h + ry[1] - ry[2]) / 2.]])?;
    for (i, cx, cy, sx, sy, rev) in [
        (2, x + w, y + h, -1., -1., false),
        (3, x, y + h, 1., -1., true),
        (0, x, y, 1., 1., false),
        (1, x + w, y, -1., 1., true),
    ] {
        let xx = axis(rx[i], w, rx[i ^ 1]);
        let yy = axis(ry[i], h, ry[3 - i]);
        let mut pts = if continuous {
            vec![
                [0., yy[0]],
                [0., yy[1]],
                [0., yy[2]],
                [xx[6], yy[3]],
                [xx[5], yy[4]],
                [xx[4], yy[5]],
                [xx[3], yy[6]],
                [xx[2], 0.],
                [xx[1], 0.],
                [xx[0], 0.],
            ]
        } else {
            vec![[0., yy[0]], [0., yy[1]], [xx[1], 0.], [xx[0], 0.]]
        };
        if rev {
            pts.reverse();
        }
        for p in &mut pts {
            *p = [cx + sx * p[0], cy + sy * p[1]];
        }
        add(1, &pts[..1])?;
        for chunk in pts[1..].chunks_exact(3) {
            add(3, chunk)?;
        }
    }
    add(4, &[])?;
    Ok(out)
}

/// Original-degree outline for a built-in public shape. No fixed tessellation.
pub fn native_public_outline(
    shape: PublicPathShape,
    rect: [f64; 4],
    radii: [f64; 4],
    transform: [f64; 6],
) -> Result<Vec<Vec<Vec<Vec2>>>> {
    let elements = public_path_model(shape, rect, radii, transform, false)?;
    let first = usize::from(elements[1].kind == 1 && elements.len() > 5);
    let start = elements[first].points[0];
    let mut last = start;
    let mut curves = Vec::new();
    for el in &elements[first + 1..] {
        let mut curve = vec![last];
        if el.kind == 4 {
            curve.push(start);
        } else {
            curve.extend_from_slice(&el.points);
        }
        if curve.iter().any(|p| *p != last) {
            curves.push(curve.clone());
        }
        last = *curve.last().unwrap();
    }
    if curves.is_empty() {
        return Err(Error("degenerate public outline"));
    }
    let value = area(&curves);
    if !value.is_finite() || value == 0. {
        return Err(Error("degenerate public outline"));
    }
    Ok(vec![curves])
}
