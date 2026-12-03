//! Mosaic: authored scale-adaptive clock-text tint, independent of native defaults.
use std::ops::{Add, Mul, Sub};

/// Clock body and geometric operands in logical points, not output pixels.
#[derive(Clone, Copy, Debug)]
pub struct MosaicPoint {
    pub base: [f64; 3],
    pub distance: f64,
    pub normal: [f64; 2],
    pub edge_width: f64,
    pub size: f64,
    /// Omit for white, full alpha (exact neutral glass).
    pub tint: Option<MosaicTint>,
    pub gain: f64,
    pub backdrop: [f64; 3],
    /// Optional exact neutral result from the calling compositor.
    pub untinted: Option<[f64; 3]>,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct MosaicError;
impl std::fmt::Display for MosaicError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str("invalid Mosaic operands")
    }
}
impl std::error::Error for MosaicError {}
/// Normalized display RGB and a single tint alpha (not glyph opacity).
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct MosaicTint([f64; 4]);
impl Default for MosaicTint {
    fn default() -> Self {
        Self([1.; 4])
    }
}
impl MosaicTint {
    pub fn normalized(rgba: [f64; 4]) -> Result<Self, MosaicError> {
        if rgba.iter().all(|&x| within(x, 0., 1.)) {
            Ok(Self(rgba))
        } else {
            Err(MosaicError)
        }
    }
    pub fn rgb(rgb: [u8; 3]) -> Self {
        Self([
            rgb[0] as f64 / 255.,
            rgb[1] as f64 / 255.,
            rgb[2] as f64 / 255.,
            1.,
        ])
    }
    pub fn rgba(rgb: [u8; 3], alpha: f64) -> Result<Self, MosaicError> {
        let mut c = Self::rgb(rgb).0;
        c[3] = alpha;
        Self::normalized(c)
    }
    pub fn from_hex(hex: &str) -> Result<Self, MosaicError> {
        let raw = hex.strip_prefix('#').ok_or(MosaicError)?;
        if !matches!(raw.len(), 6 | 8) || !raw.bytes().all(|b| b.is_ascii_hexdigit()) {
            return Err(MosaicError);
        }
        let byte = |i| u8::from_str_radix(&raw[i..i + 2], 16).map_err(|_| MosaicError);
        Self::rgba(
            [byte(0)?, byte(2)?, byte(4)?],
            if raw.len() == 8 {
                byte(6)? as f64 / 255.
            } else {
                1.
            },
        )
    }
    pub fn components(self) -> [f64; 4] {
        self.0
    }
}

#[derive(Clone, Copy)]
struct V([f64; 3]);
impl Add for V {
    type Output = Self;
    fn add(self, b: Self) -> Self {
        Self(std::array::from_fn(|i| self.0[i] + b.0[i]))
    }
}
impl Sub for V {
    type Output = Self;
    fn sub(self, b: Self) -> Self {
        Self(std::array::from_fn(|i| self.0[i] - b.0[i]))
    }
}
impl Mul<f64> for V {
    type Output = Self;
    fn mul(self, b: f64) -> Self {
        Self(self.0.map(|x| x * b))
    }
}
impl Mul<V> for V {
    type Output = Self;
    fn mul(self, b: V) -> Self {
        Self(std::array::from_fn(|i| self.0[i] * b.0[i]))
    }
}
fn v(x: f64) -> V {
    V([x; 3])
}
fn clamp(x: f64) -> f64 {
    x.clamp(0., 1.)
}
fn mix(a: f64, b: f64, t: f64) -> f64 {
    a + (b - a) * t
}
fn smooth(a: f64, b: f64, x: f64) -> f64 {
    let t = clamp((x - a) / (b - a));
    t * t * (3. - 2. * t)
}
fn blend(a: V, b: V, t: f64) -> V {
    a + (b - a) * t
}
fn dot(a: V, b: V) -> f64 {
    a.0[0] * b.0[0] + a.0[1] * b.0[1] + a.0[2] * b.0[2]
}
fn lum(a: V) -> f64 {
    dot(a, V([0.2126, 0.7152, 0.0722]))
}
fn half(x: f64) -> f64 {
    let w = crate::output_color::half_bits(x as f32 as f64);
    let sign = if w & 0x8000 != 0 { -1. } else { 1. };
    let e = (w >> 10) & 31;
    let m = w & 1023;
    if e == 0 {
        sign * (m as f64) * 2f64.powi(-24)
    } else {
        sign * ((1024 + m) as f64) * 2f64.powi(e as i32 - 25)
    }
}
fn h3(a: V) -> V {
    V(a.0.map(half))
}
fn vibrant(c: V) -> V {
    let rows = [
        [
            1.6030999422073364,
            -1.3351999521255493,
            -0.13459999859333038,
        ],
        [-0.3967999815940857, 0.6649999618530273, -0.1348000019788742],
        [-0.3969999849796295, -1.3349000215530396, 1.8651999235153198],
    ];
    V(rows.map(|r| half(dot(c, h3(V(r))) + half(1.1999999284744263)).clamp(-0.75, half(1.2))))
}
fn lobe(d: f64, aa: f64, n: [f64; 2], dir: [f64; 2]) -> f64 {
    let t = clamp(d / 0.75);
    let curve = mix(if t < 1. { 1. } else { 0. }, 1. - t, 0.7);
    let band = clamp(0.5 + d / aa) * curve * clamp(0.5 + (0.75 - d) / aa);
    let spread = half(0.8726646259971648_f64.cos());
    let a = half(
        band * clamp((half(n[0] * dir[0] + n[1] * dir[1]) - spread) / (1. - spread).max(0.0001)),
    );
    half(a / half(1. + (1. - a)).max(0.0001))
}
fn highlight(p: &MosaicPoint) -> f64 {
    let len = p.normal[0].hypot(p.normal[1]).max(0.0001);
    let d = -p.distance / len;
    let aa = (p.edge_width / len).max(0.0001);
    let n = p.normal.map(|x| x / len);
    let r = 0.7071067811865476;
    clamp(half(lobe(d, aa, n, [r, -r]) + lobe(d, aa, n, [-r, r])))
}
fn gamut(c: V, y: f64) -> V {
    let z = c - v(y);
    let mut s = 1_f64;
    for a in z.0 {
        if a > 0. {
            s = s.min((1. - y) / a);
        } else if a < 0. {
            s = s.min(-y / a);
        }
    }
    v(y) + z * clamp(s)
}
fn chroma(c: V, t: V, a: f64) -> V {
    gamut(c + (t - v(lum(t))) * a, clamp(lum(c)))
}
fn recolor(c: V, t: V, a: f64) -> V {
    let y = clamp(lum(c));
    blend(c, gamut(v(y) + (t - v(lum(t))) * (y * 2.).min(1.), y), a)
}
fn atten(c: V, d: f64, f: f64) -> V {
    c * mix(1., f, clamp(d))
}
fn dye(c: V, t: V, f: f64, p: f64) -> V {
    c * V(t.0.map(|x| f + (1. - f) * x.powf(p)))
}
fn shaped(c: V, target: f64) -> V {
    let y = clamp(lum(c));
    gamut(
        v(target) + (c - v(y)) * (target / y.max(0.001)).min(1.),
        target,
    )
}
struct State {
    b: V,
    v: V,
    t: V,
    h: f64,
    y: f64,
    rho: f64,
    mid: f64,
    tl: f64,
    a: V,
    blend: V,
    transmission: V,
    bias: V,
}
const IDS: [u32; 17] = [
    3, 9, 11, 13, 14, 15, 16, 17, 19, 25, 26, 27, 28, 29, 30, 31, 32,
];
fn candidate(id: u32, x: &State, edge_scale: V) -> V {
    let reserve = |body: V, target: V, h: f64| body + (target - body) * clamp(h) * edge_scale;
    let State {
        b,
        v: vv,
        t,
        h,
        y,
        rho,
        mid,
        tl,
        a,
        blend: bb,
        transmission: c,
        bias,
    } = *x;
    match id {
        3 => atten(reserve(a, vibrant(a), h), rho, 0.075),
        9 => reserve(
            dye(b, t, 0.12, 0.75) + atten(a - b, rho, 0.20),
            vv,
            h * 0.75,
        ),
        11 => reserve(bb, vv, h),
        13 => reserve(atten(bb, rho, 0.055), vv, h),
        14 => reserve(atten(bb, rho * (0.45 + 0.55 * mid), 0.055), vv, h * 0.82),
        15 => reserve(
            atten(bb, rho * (0.25 + 0.75 * (1. - y).sqrt()), 0.04),
            vv,
            h * 0.76,
        ),
        16 => reserve(atten(bb, rho, 0.09), vv, h.powf(1.8)),
        17 => reserve(
            atten(bb, rho, 0.08),
            blend(vv, dye(vv, t, 0.16, 1.), 0.55),
            h * 0.55,
        ),
        19 => reserve(
            atten(chroma(bb, t, 0.08 + 0.22 * (1. - tl)), rho, 0.12),
            vv,
            h * 0.78,
        ),
        25 => reserve(
            dye(b, t, 0.035, 1.6) + bias * mix(1., 0.11, rho),
            vv,
            h * 0.78,
        ),
        26 => reserve(
            dye(b, t, 0.07, 1.) + bias * mix(1., 0.13, rho),
            vv,
            (h * 1.25).min(1.),
        ),
        27 => reserve(
            chroma(dye(b, t, 0.09, 0.65) + bias * mix(1., 0.22, rho), t, 0.22),
            vv,
            h * 0.72,
        ),
        28 => reserve(
            dye(b, t, 0.012, 2.) + bias * mix(1., 0.025, rho),
            vv,
            h * h * 0.82,
        ),
        29 => reserve(
            dye(b, t, 0.14, 0.85) + bias * mix(1., 0.08, rho * (0.52 + 0.48 * mid)),
            vv,
            h * 0.64,
        ),
        30 => reserve(shaped(c, clamp(lum(c)) * mix(1., 0.13, rho)), vv, h * 0.82),
        31 => reserve(
            dye(b, t, 0.07, 1.) + bias * mix(1., 0.13, rho),
            vv,
            mix((h * 1.25).min(1.), h * 0.78, 0.48),
        ),
        32 => {
            let b3 = atten(a, rho, 0.075);
            let e3 = atten(vibrant(a), rho, 0.075);
            let b9 = dye(b, t, 0.12, 0.75) + atten(a - b, rho, 0.20);
            shaped(b3, clamp(lum(b9))) + (e3 - b3) * h * edge_scale
        }
        _ => unreachable!(),
    }
}
fn hue(t: V, value: f64, sat: f64) -> [f64; 3] {
    let [r, g, b] = t.0;
    if value - r.min(g.min(b)) <= 0.000001 {
        return [0.; 3];
    }
    let angle = (3_f64.sqrt() * (g - b)).atan2(2. * r - g - b) * 57.2957795131;
    let angle = if angle < 0. { angle + 360. } else { angle };
    let f = smooth(0.03, 0.20, sat);
    [
        smooth(195., 228., angle) * (1. - smooth(275., 310., angle)) * smooth(0.35, 0.80, sat),
        smooth(18., 43., angle) * (1. - smooth(145., 176., angle)),
        smooth(145., 173., angle) * (1. - smooth(195., 226., angle)),
    ]
    .map(|x| x * f)
}
fn weights(size: f64, value: f64, bg: [f64; 3], hue: [f64; 3], h: f64) -> [f64; 17] {
    let mut w = [0.; 17];
    let pos = clamp((size - 10.) / 86.) * 4.;
    let lo = (pos.floor() as usize).min(3);
    let f = smooth(0., 1., pos - lo as f64);
    let [dark, light, mixed] = bg;
    let [deep, warm, cyan] = hue;
    let cool = clamp(deep + cyan);
    let black: [&[(usize, f64)]; 5] = [
        &[(0, 1.)],
        &[(15, 0.45), (9, 0.35), (3, 0.20)],
        &[(3, 0.40), (7, 0.35), (14, 0.25)],
        &[(4, 1.)],
        &[(6, 0.85), (7, 0.15)],
    ];
    let middle: [&[(usize, f64)]; 5] = [
        &[(2, 1.)],
        &[(7, 1.)],
        &[(8, 0.40), (13, 0.35), (1, 0.25)],
        &[(16, 1.)],
        &[(6, 1.)],
    ];
    for (k, a) in [(lo, 1. - f), (lo + 1, f)] {
        let lower = if value <= 0.5 { 0 } else { 1 };
        let q = smooth(lower as f64 * 0.5, (lower + 1) as f64 * 0.5, value);
        for (regime, amount) in [(lower, a * (1. - q)), (lower + 1, a * q)] {
            if amount <= 0. {
                continue;
            }
            let mut put = |i: usize, b: f64| w[i] += amount * b;
            if regime != 2 {
                for &(i, b) in if regime == 0 { black[k] } else { middle[k] } {
                    put(i, b);
                }
                continue;
            }
            match k {
                0 => {
                    let q = 0.7 * deep + 0.5 * cyan;
                    put(5, 1. - q);
                    put(7, q);
                }
                1 => {
                    let q = 0.55 * light + 0.40 * mixed;
                    let dim = mix(1., 0.68, deep * light * (1. - h));
                    put(7, dim * (1. - q));
                    put(14, dim * q);
                }
                2 => {
                    let q = (warm + 0.5 * cyan).clamp(0., 1. - deep);
                    put(1, deep);
                    put(11, q);
                    put(10, 1. - deep - q);
                }
                3 => {
                    let a = deep * 0.50 + (1. - deep) * (0.60 * light + 0.25 * mixed);
                    let b = deep * 0.30 + (1. - deep) * (0.50 * dark + 0.25 * light + 0.40 * mixed);
                    put(10, a);
                    put(13, b);
                    put(9, 1. - a - b);
                }
                _ => {
                    put(13, light * 0.55);
                    put(10, light * 0.45);
                    put(11, dark * (0.45 - 0.20 * deep));
                    put(8, dark * 0.30);
                    put(1, dark * (0.25 + 0.20 * deep));
                    put(9, mixed * (1. - cool));
                    put(12, mixed * cool);
                }
            }
        }
    }
    w
}
fn within(x: f64, a: f64, b: f64) -> bool {
    x.is_finite() && x >= a && x <= b
}
/// Nine resolution-independent points in the normalized glyph rectangle.
pub fn probe_positions() -> [[f64; 2]; 9] {
    std::array::from_fn(|i| [0.16 + 0.34 * (i % 3) as f64, 0.20 + 0.30 * (i / 3) as f64])
}
/// Classify nine mip-filtered display RGB probes as dark/light/mixed.
pub fn backdrop_weights(samples: [[f64; 3]; 9]) -> Result<[f64; 3], MosaicError> {
    if !samples.iter().flatten().all(|v| v.is_finite()) {
        return Err(MosaicError);
    }
    let ys = samples.map(|c| clamp(lum(V(c))));
    let mean = ys.iter().sum::<f64>() / 9.;
    let spread = (ys.iter().map(|x| x * x).sum::<f64>() / 9. - mean * mean)
        .max(0.)
        .sqrt();
    let m = smooth(0.055, 0.17, spread);
    let l = smooth(0.25, 0.70, mean);
    Ok([(1. - m) * (1. - l), (1. - m) * l, m])
}
/// Sample the existing optical source in logical coordinates at LOD 3.
pub fn sample_backdrop(
    rect: [f64; 4],
    mut sample: impl FnMut([f64; 2], f64) -> [f64; 3],
) -> Result<[f64; 3], MosaicError> {
    if !rect.iter().all(|v| v.is_finite()) || rect[2] <= 0. || rect[3] <= 0. {
        return Err(MosaicError);
    }
    backdrop_weights(
        probe_positions().map(|[x, y]| sample([rect[0] + x * rect[2], rect[1] + y * rect[3]], 3.)),
    )
}
/// Apply the complete Mosaic model. No geometry or native material mutation.
pub fn evaluate(p: &MosaicPoint) -> Result<[f64; 3], MosaicError> {
    if !p.base.iter().all(|&x| within(x, -0.75, 1.))
        || !p.normal.iter().all(|&x| within(x, -2., 2.))
        || !p.backdrop.iter().all(|&x| within(x, 0., 1.))
        || (p.backdrop.iter().sum::<f64>() - 1.).abs() > 1e-6
        || !p.size.is_finite()
        || p.size <= 0.
        || !within(p.distance, -1e6, 1e6)
        || !within(p.edge_width, 0., 1e6)
        || p.edge_width <= 0.
        || !within(p.gain, 0., 1e4)
        || p.untinted
            .is_some_and(|c| !c.iter().all(|&x| within(x, -0.75, 1.25)))
    {
        return Err(MosaicError);
    }
    let b = V(p.base);
    let rgba = p.tint.unwrap_or_default().0;
    let t = V([rgba[0], rgba[1], rgba[2]]);
    let eta = rgba[3];
    let c = h3(b + v(0.25));
    let vv = vibrant(c);
    let h = highlight(p);
    let native = p.untinted.unwrap_or_else(|| {
        h3(blend(c, vv, h)).0.map(|x| {
            if p.gain > 0. {
                (x + 0.075 * p.gain).clamp(-0.75, 1.2)
            } else {
                x
            }
        })
    });
    let min = t.0[0].min(t.0[1].min(t.0[2]));
    let white = smooth(0.85, 1., min);
    if eta == 0. || white >= 1. {
        return Ok(native);
    }
    let value = t.0[0].max(t.0[1].max(t.0[2]));
    let sat = (value - min) / value.max(0.000001);
    let tl = clamp(lum(t));
    let rho = clamp(1. - value + 0.22 * value * (1. - tl));
    let bias = v(0.25) + (t - v(tl)) * 0.25;
    let y = clamp(lum(c));
    let x = State {
        b,
        v: vv,
        t,
        h,
        y,
        rho,
        mid: 4. * y * (1. - y),
        tl,
        a: chroma(c, t, 0.5),
        blend: recolor(c, t, 0.85),
        transmission: chroma(b, t, 0.28) + bias,
        bias,
    };
    let w = weights(p.size, value, p.backdrop, hue(t, value, sat), h);
    let darkness = 0.85 * (1. - smooth(0.10, 0.95, value)) + 0.15 * (1. - smooth(0.10, 0.95, tl));
    let retention =
        1. - 0.85 * darkness * smooth(0.15, 0.55, clamp(lum(b))) * (1. - 0.15 * p.backdrop[2]);
    let pigment = 0.18 * (value - min);
    let edge_scale =
        V(t.0.map(|c| retention * (1. - pigment * (1. - c / value.max(0.000001)))));
    let mut q = v(0.);
    for (i, &a) in w.iter().enumerate() {
        if a > 0. {
            q = q + candidate(IDS[i], &x, edge_scale) * a;
        }
    }
    q = V(std::array::from_fn(|i| {
        (q.0[i] + 0.075 * p.gain * (mix(1., 0.20, rho) + 0.80 * h * rho * edge_scale.0[i]))
            .clamp(-0.75, 1.2)
    }));
    Ok(blend(V(native), q, eta * (1. - white)).0)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn mosaic_parity_fixture() {
        let Some(path) = std::env::var_os("LP_MOSAIC_FIXTURE") else {
            return;
        };
        for line in std::fs::read_to_string(path).unwrap().lines() {
            let q: Vec<f64> = line
                .split_whitespace()
                .map(|x| x.parse().unwrap())
                .collect();
            let p = MosaicPoint {
                base: q[0..3].try_into().unwrap(),
                distance: q[3],
                normal: q[4..6].try_into().unwrap(),
                edge_width: q[6],
                size: q[7],
                tint: Some(MosaicTint::normalized(q[8..12].try_into().unwrap()).unwrap()),
                gain: q[12],
                backdrop: q[13..16].try_into().unwrap(),
                untinted: None,
            };
            let [a, b, c] = evaluate(&p).unwrap();
            println!("MOSAIC {a:.17} {b:.17} {c:.17}");
        }
    }
    #[test]
    fn mosaic_neutral_and_density() {
        let mut p = MosaicPoint {
            base: [0.2, 0.4, 0.6],
            distance: -3.,
            normal: [1., 0.],
            edge_width: 1.,
            size: 53.,
            tint: Some(MosaicTint::rgb([0; 3])),
            gain: 0.,
            backdrop: [1., 0., 0.],
            untinted: Some([0.5, 0.7, 0.9]),
        };
        assert!(evaluate(&p)
            .unwrap()
            .iter()
            .zip(p.untinted.unwrap())
            .all(|(a, b)| *a < b));
        p.tint = Some(MosaicTint::rgba([0; 3], 0.).unwrap());
        assert_eq!(evaluate(&p).unwrap(), p.untinted.unwrap());
        p.tint = None;
        assert_eq!(evaluate(&p).unwrap(), p.untinted.unwrap());
        p.size = 0.;
        assert_eq!(evaluate(&p), Err(MosaicError));
        assert_eq!(backdrop_weights([[0.; 3]; 9]).unwrap(), [1., 0., 0.]);
        assert_eq!(backdrop_weights([[1.; 3]; 9]).unwrap(), [0., 1., 0.]);
    }
}
