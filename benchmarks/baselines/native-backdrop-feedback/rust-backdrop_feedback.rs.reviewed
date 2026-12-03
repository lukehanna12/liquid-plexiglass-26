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
    const HALF_DT: f64 = 1. / 600.;
    let omega = 2. * std::f64::consts::PI / 0.5;
    let k = omega * omega;
    let damping = -2. * k.sqrt();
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
    if elapsed - state.time > 1. {
        state.time = elapsed - 1. / 60.;
    }
    while state.time < elapsed {
        let mid = state.velocity + state.acceleration * HALF_DT;
        state.position += mid * DT;
        state.acceleration = mid * damping + (target - state.position) * k;
        state.velocity = mid + state.acceleration * HALF_DT;
        state.time += DT;
    }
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
    let white = ((q + f64::from(if light { 0.4_f32 } else { 0.5_f32 })) as f32)
        .clamp(0.5, if light { 0.97 } else { 0.9 });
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
    let target = (notification * 32.).round() / 32.;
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
    let omega = 2. * std::f64::consts::PI / 0.5;
    let k = (omega * omega) as f32;
    let c = (-2. * (omega * omega).sqrt()) as f32;
    let dt = 1. / 300.;
    let h = dt as f32;
    let hh = (1. / 600.) as f32;
    let (mut p, mut v, mut a, mut time) = (0_f32, 0_f32, 0_f32, 0_f64);
    while time < elapsed {
        let mid = v + a * hh;
        p += mid * h;
        a = mid * c + (delta - p) * k;
        v = mid + a * hh;
        time += dt;
    }
    let d = f64::from(delta);
    let settled = delta == 0.
        || f64::from(v).powi(2).max(f64::from(a).powi(2)) <= 0.0036
            && (d - f64::from(p)).powi(2) < (d * 0.01).powi(2);
    let luminance = if settled { target } else { initial + p };
    Ok(RegularBackdropFeedback {
        luminance,
        target,
        settled,
        face: native_backdrop_face(luminance, branch)?,
    })
}
