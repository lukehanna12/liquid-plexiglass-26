//! Explicit retained C-stage successor arithmetic. Not active-display equivalence.
use super::{Error, Result};

pub type HalfColor = [u16; 4];

fn valid(w: u16) -> bool {
    w & 0x7c00 != 0x7c00
}

fn units(w: u16) -> i128 {
    let e = (w >> 10) & 31;
    let m = (w & 1023) as i128 + if e > 0 { 1024 } else { 0 };
    let a = m << e.saturating_sub(1);
    if w & 0x8000 != 0 {
        -a
    } else {
        a
    }
}

fn nearest(n: u128, shift: u32) -> u128 {
    let d = 1u128 << shift;
    let q = n / d;
    let r = n % d;
    q + u128::from(2 * r > d || (2 * r == d && q & 1 != 0))
}

fn pack48(n: i128) -> u16 {
    if n == 0 {
        return 0;
    }
    let sign = if n < 0 { 0x8000 } else { 0 };
    let a = n.unsigned_abs();
    let mut e = a.ilog2() as i32 - 48;
    if e < -14 {
        return sign | nearest(a, 24) as u16;
    }
    let mut m = nearest(a, (e + 38) as u32);
    if m == 2048 {
        e += 1;
        m = 1024;
    }
    if e > 15 {
        return sign | 0x7c00;
    }
    sign | (((e + 15) as u16) << 10) | (m as u16 - 1024)
}

fn value(w: u16) -> f64 {
    if w & 0x7c00 == 0x7c00 {
        return if w & 0x8000 == 0 {
            f64::INFINITY
        } else {
            f64::NEG_INFINITY
        };
    }
    if w == 0x8000 {
        return -0.;
    }
    units(w) as f64 / 16777216.
}

fn bits(x: f64) -> u16 {
    crate::output_color::half_bits(x)
}

pub fn first_successor(source: HalfColor, destination: HalfColor) -> Result<HalfColor> {
    if !source.into_iter().chain(destination).all(valid) {
        return Err(Error("finite half source and destination required"));
    }
    let s = source.map(value);
    let d = destination.map(value);
    let inverse = value(bits((1f32 - s[3] as f32) as f64)) as f32;
    Ok(std::array::from_fn(|i| {
        let v = (d[i] as f32 * inverse + s[i] as f32) as f64;
        bits(if i == 3 { v.clamp(0., 1.) } else { v })
    }))
}

pub fn second_successor(
    source: HalfColor,
    dest0: HalfColor,
    dest1: HalfColor,
    mask: u16,
    covered: bool,
) -> Result<(HalfColor, HalfColor)> {
    if !source
        .into_iter()
        .chain(dest0)
        .chain(dest1)
        .chain([mask])
        .all(valid)
        || !(0. ..=1.).contains(&value(mask))
    {
        return Err(Error("finite half colors and unit mask required"));
    }
    if !covered {
        return Ok((dest0, dest1));
    }
    let src = source.map(|w| bits(value(w) * value(mask)));
    let inv = bits(1. - value(src[3]));
    if !src.into_iter().chain([inv]).all(valid) {
        return Err(Error("half source transport overflow"));
    }
    let mut out =
        std::array::from_fn(|i| pack48(units(inv) * units(dest0[i]) + (units(src[i]) << 24)));
    out[3] = bits(value(out[3]).clamp(0., 1.));
    Ok((out, dest1))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn mask_and_secondary_attachment() {
        let s = [0x3800, 0x3400, 0, 0x3800];
        let d = [0x3400, 0x3800, 0x3c00, 0x3c00];
        let other = [0x8000, 1, 0x3c00, 0];
        assert_eq!(
            first_successor(s, d).unwrap(),
            [0x3900, 0x3800, 0x3800, 0x3c00]
        );
        assert_eq!(
            second_successor(s, d, other, 0x3c00, true).unwrap(),
            (first_successor(s, d).unwrap(), other)
        );
        assert_eq!(
            second_successor(s, d, other, 0x3800, false).unwrap(),
            (d, other)
        );
    }
}

/// Observed RGBA16Float blend descriptor, attachment zero only.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum FiniteBlendMode {
    SourceOver,
    DestinationIn,
}

/// Compose one resolved fragment onto a stored half attachment. The caller
/// supplies raster coverage, source fragment words and the distinct secondary
/// attachment. No automatic geometry or resource selection is implied.
pub fn finite_blend(
    mode: FiniteBlendMode,
    source: HalfColor,
    destination: HalfColor,
    secondary: HalfColor,
    covered: bool,
) -> Result<(HalfColor, HalfColor)> {
    if ![source, destination, secondary]
        .iter()
        .all(|c| c.iter().copied().all(valid) && (0. ..=1.).contains(&value(c[3])))
    {
        return Err(Error("finite half colors with unit alpha required"));
    }
    if !covered {
        return Ok((destination, secondary));
    }
    let out = match mode {
        FiniteBlendMode::SourceOver => first_successor(source, destination)?,
        FiniteBlendMode::DestinationIn => destination.map(|w| bits(value(w) * value(source[3]))),
    };
    if !out.into_iter().all(valid) {
        return Err(Error("finite blend overflow"));
    }
    Ok((out, secondary))
}

/// One finite explicit capture-copy/diamond/downsample chain. Source is the
/// actual finite clamp rectangle, with base relative to that rectangle.
/// No automatic crop, dispatch, or source resource selection is implied.
pub fn finite_capture_mips(
    source: &[u16],
    size: [usize; 2],
    base: [i32; 2],
    mip: [usize; 2],
    no_base: bool,
) -> Result<Vec<Vec<u16>>> {
    let [w, h] = size;
    let [dw, dh] = mip;
    if w == 0
        || h == 0
        || w > 4096
        || h > 4096
        || source.len() != w * h * 4
        || source.iter().any(|&v| !valid(v) || value(v).abs() > 4.)
        || ![dw, dh]
            .into_iter()
            .all(|d| (2..=2048).contains(&d) && d.is_power_of_two())
        || base.iter().any(|&x| !(-32768..=32767).contains(&x))
    {
        return Err(Error("invalid finite capture mip operands"));
    }
    let get = |x: i32, y: i32, c: usize| {
        value(
            source[(y.clamp(0, h as i32 - 1) as usize * w + x.clamp(0, w as i32 - 1) as usize) * 4
                + c],
        )
    };
    let half = |x: f64| value(bits(x));
    fn diamond(tap: impl Fn(i32, i32) -> f64) -> f64 {
        let half = |x| value(bits(x));
        let sum = |g: &[(i32, i32)]| {
            g[1..]
                .iter()
                .fold(tap(g[0].0, g[0].1), |s, &(x, y)| half(s + tap(x, y)))
        };
        let a = sum(&[(0, -2), (-2, 0), (2, 0), (0, 2)]);
        let b = sum(&[(-1, -1), (1, -1), (-1, 1), (1, 1)]);
        let c = sum(&[(0, -1), (-1, 0), (1, 0), (0, 1)]);
        let mut z = half(tap(0, 0) * value(0x2ec0));
        for (v, k) in [(b, 0x2cef), (c, 0x2dc6), (a, 0x2b36)] {
            z = half(z + v * value(k));
        }
        z
    }
    let mut levels = Vec::new();
    if !no_base {
        let mut out = Vec::with_capacity(dw * dh * 16);
        for y in 0..2 * dh {
            for x in 0..2 * dw {
                for c in 0..4 {
                    out.push(bits(get(base[0] + x as i32, base[1] + y as i32, c)));
                }
            }
        }
        levels.push(out);
    }
    let mut out = Vec::with_capacity(dw * dh * 4);
    for y in 0..dh {
        for x in 0..dw {
            for c in 0..4 {
                let z = diamond(|a, b| {
                    let xx = base[0] + 2 * (x as i32 + a);
                    let yy = base[1] + 2 * (y as i32 + b);
                    half(
                        half(
                            half(half(get(xx + 1, yy, c) + get(xx, yy, c)) + get(xx, yy + 1, c))
                                + get(xx + 1, yy + 1, c),
                        ) * 0.25,
                    )
                });
                out.push(if c < 3 && z.abs() < value(0x068e) {
                    0
                } else {
                    bits(z)
                });
            }
        }
    }
    let tex = crate::half_sampler::Texture::new(dw, dh, out.clone())?;
    let mut down = Vec::with_capacity(dw * dh);
    let (nw, nh) = (dw / 2, dh / 2);
    for y in 0..nh {
        for x in 0..nw {
            for c in 0..4 {
                let z = diamond(|a, b| {
                    let u = (x as f32 + a as f32 + 0.5) * (1. / nw as f32);
                    let v = (y as f32 + b as f32 + 0.5) * (1. / nh as f32);
                    // Finite bounded source and dimensions validated above.
                    value(
                        tex.sample_bits(u as f64, v as f64, c)
                            .expect("bounded half sample"),
                    )
                });
                down.push(bits(z));
            }
        }
    }
    levels.push(out);
    levels.push(down);
    Ok(levels)
}

/// Explicit native straight-strip stage in the ordinary AIR frame API.
/// Logical mapping is independent of output density; scissor and quad
/// derivatives are explicitly final-raster execution state.
#[derive(Clone, Debug)]
pub struct FiniteSpatialStage {
    pub operator: FiniteSpatialOperator,
    pub mapping_rect: [f64; 4],
    pub sdf_rect: [f64; 4],
    pub scissor: [usize; 4],
}
#[derive(Clone, Debug)]
pub enum FiniteSpatialSource {
    Original(usize),
    Current([i32; 2]),
}
#[derive(Clone, Debug)]
pub enum FiniteSpatialOperator {
    Optical {
        binding: crate::native_filter::BindingWordsV1,
        edr_word: u16,
        bleed_positive: Option<bool>,
        source: FiniteSpatialSource,
    },
    Vibrancy {
        uniform: Box<[u16; 128]>,
        coverage: f64,
        backdrop: bool,
    },
    Highlight {
        uniform: Box<[u16; 128]>,
        normal: crate::Vec2,
    },
    Mask {
        coverage: f64,
    },
}

fn finite_strip_distance(d: f32) -> f64 {
    let h = |v: f64| value(bits(v));
    let k = 4.0f32 * 1.5286649465560913f32;
    let n = ((d + k) / k).max(0.);
    let q = (n * 1.5286649465560913f32 - 0.5286650061607361f32).max(0.);
    let z = h((q * 0.6541655659675598f32 + 0.3458344340324402f32 - 1.) as f64);
    h(h((d + 4.).min(0.) as f64) + h((k * z as f32) as f64))
}

fn strip_distances(
    stage: &FiniteSpatialStage,
    view: &crate::Viewport,
    shadow: [f64; 2],
) -> Result<Vec<f32>> {
    let [lx, ly, lw, lh] = stage.mapping_rect;
    let [x0, y0, x1, y1] = stage.sdf_rect;
    if stage
        .mapping_rect
        .iter()
        .chain(&stage.sdf_rect)
        .any(|v| !v.is_finite())
        || lw <= 0.
        || lh <= 0.
        || x1 <= x0
        || y1 <= y0
    {
        return Err(Error("invalid finite spatial mapping"));
    }
    let rate = view.density * view.magnification;
    let pos = |x: f64, y: f64| {
        [
            x0 + (x1 - x0) * (x - lx) / lw,
            y0 + (y1 - y0) * (y - ly) / lh,
        ]
    };
    for [x, y] in [
        pos(view.origin[0], view.origin[1]),
        pos(
            view.origin[0] + view.width as f64 / rate,
            view.origin[1] + view.height as f64 / rate,
        ),
    ] {
        if !(8. ..=28.).contains(&x)
            || !(4. ..=12.).contains(&y)
            || !(4. ..=32.).contains(&(x + shadow[0]))
            || !(0. ..=16.).contains(&(y + shadow[1]))
        {
            return Err(Error("outside qualified positive straight strip"));
        }
    }
    (0..view.width)
        .map(|x| {
            let v = pos(view.origin[0] + (x as f64 + 0.5) / rate, view.origin[1])[0] - 24.;
            if v as f32 as f64 != v {
                return Err(Error("finite strip vertex interpolation not exact"));
            }
            Ok(v as f32)
        })
        .collect()
}
fn strip_coverage(d: f64, fw: f64) -> f64 {
    value(bits(
        ((0.5 + value(bits(-d / value(bits(fw)).max(value(0x068e))))) as f32).clamp(0., 1.) as f64,
    ))
}
fn frame_mips(
    raw: &[u16],
    size: [usize; 2],
    base: [i32; 2],
) -> Result<crate::air_optics::MipSource> {
    let levels = finite_capture_mips(raw, size, base, [16, 16], false)?;
    crate::air_optics::MipSource::from_half_words(
        levels
            .into_iter()
            .enumerate()
            .map(|(i, l)| (32 >> i, 32 >> i, l))
            .collect(),
    )
}
pub(crate) fn render_finite_spatial_frame(
    sources: &[&[u16]],
    stages: &[FiniteSpatialStage],
    view: &crate::Viewport,
    source_rect: [f64; 4],
    initial: &[u16],
) -> Result<Vec<crate::Color>> {
    use crate::native_filter::BindingLayoutV1::{Sdf128, Sdf272};
    use FiniteSpatialOperator::*;
    let finite = |v: &[f64]| v.iter().all(|v| v.is_finite());
    let valid_source = |v: &[u16]| {
        v.chunks_exact(4)
            .all(|p| p[3] <= 0x3c00 && p[..3].iter().all(|&w| w <= bits(2. * value(p[3]))))
    };
    let rate = view.density * view.magnification;
    if view.samples != 1
        || view.width == 0
        || view.height == 0
        || view.width % 2 != 0
        || view.height % 2 != 0
        || view.width.checked_mul(view.height).map_or(true, |n| {
            n > 65536 || view.width > 4096 || view.height > 4096 || n * 4 != initial.len()
        })
        || !finite(&source_rect)
        || source_rect[2] <= 0.
        || source_rect[3] <= 0.
        || !rate.is_finite()
        || rate <= 0.
        || !finite(&view.origin)
        || sources.is_empty()
        || sources.len() > 16
        || stages.is_empty()
        || stages.len() > 32
        || sources.iter().any(|s| s.len() != 4096 || !valid_source(s))
        || !valid_source(initial)
    {
        return Err(Error("invalid finite spatial frame"));
    }
    let mut mips: Vec<Option<crate::air_optics::MipSource>> =
        (0..sources.len()).map(|_| None).collect();
    let mut out = initial.to_vec();
    let half = |v| value(bits(v));
    let f = |v: f64| v as f32 as f64;
    let valid_cov = |c: f64| (0. ..=1.).contains(&c) && half(c) == c;
    for stage in stages {
        let [sx, sy, w, h] = stage.scissor;
        if w == 0
            || h == 0
            || sx.checked_add(w).map_or(true, |x| x > view.width)
            || sy.checked_add(h).map_or(true, |y| y > view.height)
        {
            return Err(Error("invalid finite spatial scissor"));
        }
        let pixels =
            (sy..sy + h).flat_map(|y| (sx..sx + w).map(move |x| (x, y, 4 * (y * view.width + x))));
        match &stage.operator {
            Vibrancy {
                uniform,
                coverage,
                backdrop,
            } => {
                if !uniform.iter().copied().all(valid) || !valid_cov(*coverage) {
                    return Err(Error("invalid finite spatial appearance binding"));
                }
                let u = |i: usize| value(uniform[i]);
                let matrix = std::array::from_fn(|r| std::array::from_fn(|j| u(48 + 4 * j + r)));
                for (_, _, i) in pixels {
                    let destination = std::array::from_fn(|k| value(out[i + k]));
                    let sampled = if *backdrop {
                        std::array::from_fn(|k| value(initial[i + k]))
                    } else {
                        destination
                    };
                    let result = crate::native_appearance::Vibrant {
                        source_alpha: *coverage,
                        sampled,
                        destination,
                        matrix,
                        clamp_limit: u(68),
                        preserve_hue: u(69) > 0.,
                    }
                    .evaluate_finite()?;
                    out[i..i + 4].copy_from_slice(&result.map(bits));
                }
            }
            Mask { coverage } => {
                if !valid_cov(*coverage) {
                    return Err(Error("invalid finite spatial mask"));
                }
                let distances = strip_distances(stage, view, [0., 0.])?;
                let d: Vec<_> = distances.into_iter().map(finite_strip_distance).collect();
                for (x, _, i) in pixels {
                    let a = bits(half(
                        strip_coverage(d[x], f((d[x ^ 1] - d[x]).abs())) * coverage,
                    ));
                    let dest = out[i..i + 4].try_into().unwrap();
                    let (v, _) = finite_blend(
                        FiniteBlendMode::DestinationIn,
                        [0, 0, 0, a],
                        dest,
                        [0; 4],
                        true,
                    )?;
                    out[i..i + 4].copy_from_slice(&v);
                }
            }
            Highlight { uniform, normal } => {
                if !uniform.iter().copied().all(valid)
                    || normal
                        .iter()
                        .any(|&v| !v.is_finite() || v.abs() > 1. || half(v) != v)
                    || *normal == [0., 0.]
                {
                    return Err(Error("invalid finite spatial highlight binding"));
                }
                let u = |i: usize| value(uniform[i]);
                let v = |i: usize| std::array::from_fn(|k| u(i + k));
                let key = v(104);
                let fill = v(108);
                let shaping = v(112);
                let d: Vec<_> = strip_distances(stage, view, [0., 0.])?
                    .into_iter()
                    .map(finite_strip_distance)
                    .collect();
                let inv = half(
                    1. / half(half(normal[0] * normal[0]) + half(normal[1] * normal[1])).sqrt(),
                );
                let nd = |x: usize| f(-half(d[x] + shaping[3]) * inv);
                for (x, _, i) in pixels {
                    let q = crate::native_appearance::Highlight {
                        field: [d[x], normal[0], normal[1], 0.],
                        key,
                        fill,
                        shaping,
                        key_color: v(116),
                        fill_color: v(120),
                        fwidth: f((nd(x ^ 1) - nd(x)).abs()),
                    }
                    .evaluate_finite(true)?;
                    let dest = out[i..i + 4].try_into().unwrap();
                    let (result, _) = finite_blend(
                        FiniteBlendMode::SourceOver,
                        q.rgba.map(bits),
                        dest,
                        [0; 4],
                        !q.discarded,
                    )?;
                    out[i..i + 4].copy_from_slice(&result);
                }
            }
            Optical {
                binding,
                edr_word,
                bleed_positive,
                source,
            } => {
                if !matches!(binding.layout, Sdf128 | Sdf272) {
                    return Err(Error("invalid finite spatial optical layout"));
                }
                let bytes = binding.pack()?;
                let read =
                    |i: usize| f32::from_le_bytes(bytes[i..i + 4].try_into().unwrap()) as f64;
                let a: [f64; 12] = std::array::from_fn(|i| read(i * 4));
                let foreground = binding.layout == Sdf128;
                let program = crate::native_filter::binding_program_v1(
                    binding.layout,
                    *bleed_positive,
                    *edr_word,
                )?;
                if a[0] != 24.
                    || a[1] != 32.
                    || a[2].abs() != 4.
                    || a[3] != 0.
                    || a[5] != 0.
                    || a[7] != 1.
                    || a[8] != 1.
                    || a[9] != 1.
                    || a[10] != 4.
                    || a[11] != 0.
                    || [a[4], a[6]]
                        .iter()
                        .any(|&v| !v.is_finite() || half(v) != v || v.abs() > 1.)
                {
                    return Err(Error("outside qualified finite straight SDF prefix"));
                }
                let shadow = if foreground {
                    [0., 0.]
                } else {
                    [read(112), read(116)]
                };
                let distances = strip_distances(stage, view, shadow)?;
                let d: Vec<_> = distances
                    .iter()
                    .copied()
                    .map(finite_strip_distance)
                    .collect();
                // Explicit resource ownership. A current-attachment capture
                // always creates a new generation; only original immutable
                // sources may be reused within this frame.
                let current;
                let source = match source {
                    FiniteSpatialSource::Original(index) => {
                        if *index >= sources.len() {
                            return Err(Error("invalid finite spatial source index"));
                        }
                        if mips[*index].is_none() {
                            mips[*index] = Some(frame_mips(sources[*index], [32, 32], [0, 0])?);
                        }
                        mips[*index].as_ref().unwrap()
                    }
                    FiniteSpatialSource::Current(base) => {
                        current = frame_mips(&out, [view.width, view.height], *base)?;
                        &current
                    }
                };
                let fg = if foreground {
                    Some(binding.decode_foreground(program.edr_word)?)
                } else {
                    None
                };
                for (x, y, i) in pixels {
                    let uv = [
                        (view.origin[0] + (x as f64 + 0.5) / rate - source_rect[0])
                            / source_rect[2],
                        (view.origin[1] + (y as f64 + 0.5) / rate - source_rect[1])
                            / source_rect[3],
                    ];
                    if uv.iter().any(|&v| !v.is_finite() || f(v) != v) {
                        return Err(Error("finite strip UV not exact"));
                    }
                    let fw = f((d[x ^ 1] - d[x]).abs());
                    let normal = [a[4], a[6]];
                    let color = if let Some(u) = &fg {
                        crate::air_foreground::evaluate_finite(
                            crate::air_foreground::Point {
                                uv,
                                normal,
                                distance: d[x],
                                fwidth: fw,
                                field_opacity: 1.,
                            },
                            u,
                            |uv, lod| source.sample(uv, lod),
                        )?
                    } else {
                        let p = crate::air_optics::Point {
                            uv,
                            normal: if a[2] < 0. { [0., 0.] } else { normal },
                            distance: if a[2] < 0. { 0. } else { d[x] },
                            coverage: if a[2] < 0. {
                                0.
                            } else {
                                strip_coverage(d[x], fw)
                            },
                            shadow_distance: finite_strip_distance(distances[x] + shadow[0] as f32),
                            shadow_shape_opacity: 1.,
                        };
                        binding
                            .evaluate_native_background(
                                bleed_positive.ok_or(Error("explicit bleed branch required"))?,
                                program.edr_word,
                                p,
                                source,
                            )?
                            .rgba
                    };
                    let dest = out[i..i + 4].try_into().unwrap();
                    let (v, _) = finite_blend(
                        FiniteBlendMode::SourceOver,
                        color.map(bits),
                        dest,
                        [0; 4],
                        true,
                    )?;
                    out[i..i + 4].copy_from_slice(&v);
                }
            }
        }
    }
    Ok(out
        .chunks_exact(4)
        .map(|v| std::array::from_fn(|i| value(v[i])))
        .collect())
}
