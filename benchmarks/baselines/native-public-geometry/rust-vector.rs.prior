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
    let pad = 64. * f64::EPSILON * lo.iter().chain(hi.iter()).fold(1f64, |a, b| a.max(b.abs()));
    (lo[0].max(-hi[0]).max(0.).hypot(lo[1].max(-hi[1]).max(0.)) - pad).max(0.)
}
fn nearest(c: &[Vec2], tolerance: f64) -> Result<Vec2> {
    if c.len() == 2 {
        let a = c[0];
        let b = [c[1][0] - a[0], c[1][1] - a[1]];
        let d = len(b);
        let t = if d == 0. {
            0.
        } else {
            sat(-(a[0] * b[0] + a[1] * b[1]) / (d * d))
        };
        return Ok(lerp(c[0], c[1], t));
    }
    let mut best = if len(c[0]) < len(*c.last().unwrap()) {
        c[0]
    } else {
        *c.last().unwrap()
    };
    let mut stack = vec![c.to_vec()];
    let mut nodes = 0usize;
    while let Some(v) = stack.pop() {
        nodes += 1;
        if nodes > 200_000 {
            return Err(Error("curve budget exhausted"));
        }
        if lower(&v) >= len(best) - tolerance {
            continue;
        }
        let (l, r) = split(&v, 0.5);
        let mid = *l.last().unwrap();
        if len(mid) < len(best) {
            best = mid
        }
        if l == v || r == v {
            return Err(Error("curve subdivision exhausted"));
        }
        if lower(&l) < lower(&r) {
            stack.push(r);
            stack.push(l)
        } else {
            stack.push(l);
            stack.push(r)
        }
    }
    Ok(best)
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
            .fold(1f64, |a, b| a.max(b.abs()));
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
    let mut sum = 0.;
    for c in contour {
        let a: Vec<Vec2> = c.iter().map(|p| [p[0] - o[0], p[1] - o[1]]).collect();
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
        for (i, contour) in self.contours.iter().enumerate() {
            for segment in contour {
                let c: Vec<Vec2> = segment.iter().map(|a| [a[0] - p[0], a[1] - p[1]]).collect();
                if !self.active[i] {
                    continue;
                }
                let v = nearest(&c, tolerance)?;
                if len(v) < len(best) {
                    best = v
                }
                winding += crossing(&c)?;
            }
        }
        let d = len(best);
        if !d.is_finite() || d <= tolerance {
            return Err(Error("unresolved vector boundary"));
        }
        let inside = match self.fill_rule {
            FillRule::EvenOdd => winding.abs() % 2 == 1,
            FillRule::NonZero => winding != 0,
        };
        let s = if inside { -1. } else { 1. };
        Ok(Field {
            distance: d * s,
            normal: [-best[0] / d * s, -best[1] / d * s],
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
