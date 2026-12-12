//! Resolution-independent native-evidence control composition. Timing is a measured
//! interpolation, not a recovered private event dispatcher or spring solver.
use crate::{
    air_optics::MipSource,
    control_evidence as evidence,
    native_appearance::{self, Vibrant},
    native_filter::{self, Binding},
    native_interaction::{
        self, ButtonAppearance, ButtonEvent, ButtonState, ResolvedButtonAppearance,
    },
    public::{Effect, Glass, PublicShape, Scheme},
    shell::{Layer, LayerKind},
    Color, Error, Result, Vec2, Viewport,
};

pub type Rect = [f64; 4];
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Kind {
    Button,
    Segmented,
    Slider,
    Dropdown,
    GlassSegmented,
    ToolbarSegmented,
    Toggle,
    GlassToggle,
}
impl Kind {
    fn is_segment(self) -> bool {
        matches!(
            self,
            Self::Segmented | Self::GlassSegmented | Self::ToolbarSegmented
        )
    }
    fn is_toggle(self) -> bool {
        matches!(self, Self::Toggle | Self::GlassToggle)
    }
    fn has_wrapper(self) -> bool {
        matches!(
            self,
            Self::GlassSegmented | Self::GlassToggle | Self::ToolbarSegmented
        )
    }
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Style {
    Regular,
    Clear,
    Prominent,
    Menu,
    SliderThumb,
    ControlWrapper,
    ToolbarWrapper,
}
impl Style {
    fn name(self) -> &'static str {
        match self {
            Self::Regular => "regular",
            Self::Clear => "clear",
            Self::Prominent => "prominent",
            Self::Menu => "menu",
            Self::SliderThumb => "slider-thumb",
            Self::ControlWrapper => "control-wrapper",
            Self::ToolbarWrapper => "toolbar-wrapper",
        }
    }
}
fn scheme_name(s: Scheme) -> &'static str {
    if s == Scheme::Dark {
        "dark"
    } else {
        "light"
    }
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Motion {
    None,
    SliderTap,
    ToggleSet,
    MenuCancel,
    MenuChoose,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Phase {
    Idle,
    Tracking,
    Open,
    Closing,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Key {
    Left,
    Right,
    Up,
    Down,
    Home,
    End,
    Enter,
    Space,
    Escape,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Event {
    Down,
    Move,
    Up,
    Cancel,
    Open,
    Choose,
    Dismiss,
    Key(Key),
    Set,
    Enable(bool),
    Focus(bool),
    Tick,
}
#[derive(Clone, Copy, Debug)]
pub struct Input {
    pub inside: bool,
    pub index: Option<usize>,
    pub position: Option<f64>,
    pub travel: Option<f64>,
    pub thumb: bool,
    pub value: Option<f64>,
    pub animate: bool,
}
impl Default for Input {
    fn default() -> Self {
        Self {
            inside: true,
            index: None,
            position: None,
            travel: None,
            thumb: false,
            value: None,
            animate: false,
        }
    }
}
#[derive(Clone, Debug)]
pub struct State {
    pub kind: Kind,
    pub scheme: Scheme,
    pub style: Style,
    pub count: usize,
    pub selected: usize,
    pub highlight: Option<usize>,
    pub value: f64,
    pub from: f64,
    pub target: f64,
    pub steps: usize,
    pub increment: f64,
    pub enabled: bool,
    pub focused: bool,
    pub reduce_motion: bool,
    pub rtl: bool,
    pub continuous: bool,
    pub switch_initial: Option<f64>,
    pub disabled_items: Vec<usize>,
    pub time: f64,
    pub start: f64,
    pub motion_velocity: Option<f64>,
    pub phase: Phase,
    pub motion: Motion,
    pub tracking: bool,
    pub pressed: bool,
    pub dragging: bool,
    pub drag_offset: f64,
    pub drag_travel: Option<f64>,
    pub drag_position: Option<f64>,
    pub thumb_from: Vec2,
    pub thumb_material_from: f64,
    pub thumb_spring: bool,
    pub thumb_carry: Option<f64>,
    pub thumb_start: f64,
    pub activate: bool,
    pub changed: bool,
}
#[derive(Clone, Copy, Debug)]
pub struct Pose {
    pub value: f64,
    pub opacity: f64,
    pub visible: bool,
    pub pressed: bool,
    pub selected: usize,
    pub highlight: Option<usize>,
    pub focused: bool,
    pub thumb_progress: Vec2,
    pub thumb_material: f64,
}
fn clamp(x: f64) -> f64 {
    x.clamp(0., 1.)
}
fn unit(x: f64) -> bool {
    (0. ..=1.).contains(&x)
}
fn rect_ok(r: Rect) -> bool {
    r.iter().all(|x| x.is_finite())
        && r[2] > 0.
        && r[3] > 0.
        && (r[0] + r[2]).is_finite()
        && (r[1] + r[3]).is_finite()
}
// The native slider compares distances to actual binary64 tick words.
fn snap(x: f64, n: usize) -> f64 {
    let v = clamp(x);
    if n == 0 {
        return v;
    }
    let step = 1. / n as f64;
    let i = ((v / step).floor() as usize).min(n);
    let lo = i as f64 * step;
    let hi = (i + 1).min(n) as f64 * step;
    if (hi - v).abs() < (v - lo).abs() {
        hi
    } else {
        lo
    }
}
fn knots(m: Motion) -> &'static [[f64; 2]] {
    match m {
        Motion::SliderTap => evidence::SLIDER_TAP,
        Motion::ToggleSet => TOGGLE_POSITION,
        Motion::MenuCancel => evidence::MENU_CANCEL,
        Motion::MenuChoose => evidence::MENU_CHOOSE,
        Motion::None => &[[0., 1.]],
    }
}
pub fn timing(m: Motion, t: f64) -> Result<f64> {
    curve_geometry(knots(m), t, m == Motion::ToggleSet)
}
fn curve(a: &[[f64; 2]], t: f64) -> Result<f64> {
    curve_geometry(a, t, false)
}
fn curve_geometry(a: &[[f64; 2]], t: f64, overshoot: bool) -> Result<f64> {
    curve_sample(a, t, overshoot, false)
}
fn curve_sample(a: &[[f64; 2]], t: f64, overshoot: bool, derivative: bool) -> Result<f64> {
    if !t.is_finite() || t < 0. {
        return Err(Error("invalid control timing"));
    }
    if t >= a.last().unwrap()[0] {
        return Ok(if derivative { 0. } else { a.last().unwrap()[1] });
    }
    let d = |i: usize| (a[i + 1][1] - a[i][1]) / (a[i + 1][0] - a[i][0]);
    let slope = |i: usize| {
        if i == 0 || i == a.len() - 1 {
            0.
        } else {
            let (x, y) = (d(i - 1), d(i));
            if x * y <= 0. {
                0.
            } else {
                2. * x * y / (x + y)
            }
        }
    };
    let i = (0..a.len() - 1).find(|&i| t < a[i + 1][0]).unwrap();
    let [v, y] = a[i];
    let [u, z] = a[i + 1];
    let h = u - v;
    let x = (t - v) / h;
    if derivative {
        return Ok(((6. * x * x - 6. * x) * y
            + (3. * x * x - 4. * x + 1.) * h * slope(i)
            + (-6. * x * x + 6. * x) * z
            + (3. * x * x - 2. * x) * h * slope(i + 1))
            / h);
    }
    let v = (2. * x * x * x - 3. * x * x + 1.) * y
        + (x * x * x - 2. * x * x + x) * h * slope(i)
        + (-2. * x * x * x + 3. * x * x) * z
        + (x * x * x - x * x) * h * slope(i + 1);
    Ok(if overshoot { v } else { clamp(v) })
}
// SwiftUI-hosted AppKit continuous outer geometry and separate native lift
// material opacity. Nominal phase interpolation is not private spring recovery.
const THUMB_SHAPE: &[[f64; 2]] = &[
    [0., 0.],
    [0.016, 0.],
    [0.033, 0.061239879162758],
    [0.050, 0.218833912290748],
    [0.067, 0.4044587132466],
    [0.083, 0.5794323997237],
    [0.100, 0.7252892518951],
    [0.117, 0.8369595485033],
    [0.133, 0.915887529928],
    [0.150, 0.9675],
    [0.175, 1.],
];
const THUMB_PRESS_SHAPE: &[[f64; 2]] = &[
    [0., 0.],
    [0.025, 0.],
    [0.043, 0.061239879162758],
    [0.060, 0.218833912290748],
    [0.076, 0.4044587132466],
    [0.093, 0.5794323997237],
    [0.110, 0.7252892518951],
    [0.126, 0.8369595485033],
    [0.144, 0.915887529928],
    [0.160, 0.9675],
    [0.175, 1.],
];
const THUMB_LIFT: &[[f64; 2]] = &[
    [0.0, 0.0],
    [0.016, 0.0],
    [0.033, 0.02],
    [0.05, 0.13],
    [0.067, 0.3],
    [0.083, 0.52],
    [0.1, 0.67],
    [0.12, 0.85],
    [0.145, 0.93],
    [0.175, 0.99],
    [0.205, 1.0],
];
const THUMB_UNLIFT: &[[f64; 2]] = &[
    [0.0, 0.0],
    [0.01, 0.03],
    [0.033, 0.04],
    [0.05, 0.35],
    [0.067, 0.53],
    [0.083, 0.68],
    [0.1, 0.81],
    [0.12, 0.92],
    [0.145, 0.96],
    [0.175, 1.0],
];
// Distinct measured switch lift envelopes; nominal time interpolation, not exact private springs.
const TOGGLE_GROW: &[[f64; 2]] = &[
    [0.0, 0.0],
    [0.035, 0.0],
    [0.051666666666666666, 0.01360321044921875],
    [0.06833333333333333, 0.05612659454345703],
    [0.085, 0.1291513442993164],
    [0.10166666666666667, 0.23175621032714844],
    [0.11833333333333333, 0.3587989807128906],
    [0.135, 0.4999656677246094],
    [0.15166666666666667, 0.6411352157592773],
    [0.16833333333333333, 0.7681884765625],
    [0.185, 0.8708066940307617],
    [0.20166666666666666, 0.9438457489013672],
    [0.21833333333333332, 0.9863834381103516],
    [0.23500000000000001, 1.0],
];
const TOGGLE_POSITION: &[[f64; 2]] = &[
    [0.0, 0.0],
    [0.05, 0.0],
    [0.06666666666666667, 0.018600506862761615],
    [0.08333333333333333, 0.07491195356651008],
    [0.09999999999999999, 0.15609240830984877],
    [0.11666666666666665, 0.2517507463205926],
    [0.13333333333333333, 0.35372530282088577],
    [0.15000000000000002, 0.4558261729792659],
    [0.16666666666666669, 0.5535624163950411],
    [0.18333333333333335, 0.6438702289328888],
    [0.2, 0.7248536793830971],
    [0.21666666666666667, 0.7955458665073193],
    [0.23333333333333334, 0.8556952976499564],
    [0.25, 0.9055798672360701],
    [0.26666666666666666, 0.9458489539848417],
    [0.2833333333333333, 0.9773927855688471],
    [0.3, 1.0012372637799922],
    [0.31666666666666665, 1.0184618296138166],
    [0.3333333333333333, 1.0301376086574021],
    [0.35, 1.0372829519378328],
    [0.36666666666666664, 1.040833522551215],
    [0.3833333333333333, 1.0416242282460455],
    [0.39999999999999997, 1.0403805265571175],
    [0.41666666666666663, 1.0377169011108802],
    [0.43333333333333335, 1.034140600920467],
    [0.45, 1.0300590302319093],
    [0.4666666666666667, 1.0257894611635596],
    [0.48333333333333334, 1.0215700056200765],
    [0.5, 1.0175710208565032],
    [0.55, 1.0],
];
// Finite native phase fit; analytic interruption only, no private spring identity claim.
const SWITCH_DECAY: f64 = 9.66257723;
const SWITCH_FREQUENCY: f64 = 9.54988865;
const SWITCH_RETARGET_DELAY: f64 = 0.024;
const SWITCH_RETARGET_END: f64 = 0.6;
fn switch_spring(x: f64, v: f64, q: f64, t: f64) -> (f64, f64) {
    damped_spring(x, v, q, t, SWITCH_DECAY, SWITCH_FREQUENCY)
}
fn damped_spring(x: f64, v: f64, q: f64, t: f64, a: f64, w: f64) -> (f64, f64) {
    if t == 0. {
        return (x, v);
    }
    let (e, c, s) = ((-a * t).exp(), (w * t).cos(), (w * t).sin());
    let d = x - q;
    (
        q + e * (d * c + (v + a * d) / w * s),
        e * (v * c - ((a * a + w * w) * d + a * v) / w * s),
    )
}
// Geometry phase recurrence constrains an empirically qualified material retarget.
fn slider_lift_release(from: f64, age: f64, t: f64) -> Result<f64> {
    if t == 0. {
        return Ok(from);
    }
    if t >= 0.4 {
        return Ok(0.);
    }
    let (a, w, delay) = (20.143530263147625, 16.421831724855004, 0.004);
    let v = 1.25 * curve_sample(THUMB_LIFT, age, false, true)?;
    if t <= delay {
        return Ok(clamp(damped_spring(from, v, 1., t, a, w).0));
    }
    let (x, dx) = damped_spring(from, v, 1., delay, a, w);
    let y = clamp(damped_spring(x, dx, 0., (t - delay) * 1.1, a, w).0);
    if t <= 0.32 {
        return Ok(y);
    }
    let k = (t - 0.32) / 0.08;
    Ok(y * (1. - k * k * (3. - 2. * k)))
}
impl State {
    fn switch_motion(&self, t: f64) -> Result<(f64, f64)> {
        let u = t - self.start;
        let Some(v) = self.motion_velocity else {
            return Ok((
                self.from + (self.target - self.from) * curve_geometry(TOGGLE_POSITION, u, true)?,
                (self.target - self.from) * curve_sample(TOGGLE_POSITION, u, true, true)?,
            ));
        };
        if u >= SWITCH_RETARGET_END {
            return Ok((self.target, 0.));
        }
        let old = 1. - self.target;
        if u <= SWITCH_RETARGET_DELAY {
            return Ok(switch_spring(self.from, v, old, u));
        }
        let (x, v) = switch_spring(self.from, v, old, SWITCH_RETARGET_DELAY);
        let (y, dy) = switch_spring(x, v, self.target, u - SWITCH_RETARGET_DELAY);
        if u <= 0.48 {
            return Ok((y, dy));
        }
        let h = SWITCH_RETARGET_END - 0.48;
        let k = (u - 0.48) / h;
        let f = 1. - k * k * (3. - 2. * k);
        let df = -6. * k * (1. - k) / h;
        Ok((
            self.target + (y - self.target) * f,
            dy * f + (y - self.target) * df,
        ))
    }
    fn thumb_active(&self) -> bool {
        self.kind == Kind::Slider && self.tracking && self.pressed
            || self.kind.is_toggle() && self.tracking
    }
    fn thumb_progress(&self, t: f64) -> Result<Vec2> {
        if let Some(age) = self
            .thumb_carry
            .filter(|_| !self.reduce_motion && self.kind.is_toggle())
        {
            let u = t - self.thumb_start;
            let v = curve(TOGGLE_GROW, age + u)? * (1. - curve(TOGGLE_GROW, u + 0.02)?);
            return Ok([v, v]);
        }
        let target = if self.thumb_active() { 1. } else { 0. };
        let w = if self.reduce_motion {
            1.
        } else {
            curve_geometry(
                if self.kind.is_toggle() {
                    if self.thumb_active() || !self.thumb_spring {
                        TOGGLE_GROW
                    } else {
                        TOGGLE_POSITION
                    }
                } else if self.thumb_active() {
                    THUMB_PRESS_SHAPE
                } else {
                    THUMB_SHAPE
                },
                t - self.thumb_start,
                self.kind.is_toggle(),
            )?
        };
        Ok(self.thumb_from.map(|v| v + (target - v) * w))
    }
    fn thumb_material(&self, t: f64) -> Result<f64> {
        if let Some(age) = self.thumb_carry.filter(|_| !self.reduce_motion) {
            let u = t - self.thumb_start;
            if self.kind == Kind::Slider {
                return slider_lift_release(self.thumb_material_from, age, u);
            }
            return Ok(clamp(
                curve(TOGGLE_GROW, age + u)? * (1. - curve(TOGGLE_GROW, u + 1. / 60. + 0.01)?),
            ));
        }
        let active = self.thumb_active();
        let target = if active { 1. } else { 0. };
        let w = if self.reduce_motion {
            1.
        } else {
            curve(
                if self.kind.is_toggle() {
                    if active || !self.thumb_spring {
                        TOGGLE_GROW
                    } else {
                        TOGGLE_POSITION
                    }
                } else if active {
                    THUMB_LIFT
                } else {
                    THUMB_UNLIFT
                },
                t - self.thumb_start
                    + if self.kind.is_toggle() && !active {
                        1. / 60.
                    } else {
                        0.
                    },
            )?
        };
        Ok(clamp(
            self.thumb_material_from + (target - self.thumb_material_from) * w,
        ))
    }
    fn finish_transition(&self, mut n: Self, p: Pose, t: f64) -> Result<Self> {
        if self.thumb_active() != n.thumb_active() {
            n.thumb_from = p.thumb_progress;
            n.thumb_material_from = p.thumb_material;
            n.thumb_start = t;
            n.thumb_spring = n.kind.is_toggle()
                && !n.thumb_active()
                && n.motion == Motion::ToggleSet
                && (n.changed || n.start == t);
            let age = t - self.thumb_start;
            n.thumb_carry = if (n.kind.is_toggle() || n.kind == Kind::Slider)
                && !n.thumb_spring
                && !n.thumb_active()
                && self.thumb_active()
                && !self.reduce_motion
                && self.thumb_from == [0.; 2]
                && self.thumb_material_from == 0.
                && age
                    < if n.kind.is_toggle() {
                        TOGGLE_GROW.last().unwrap()[0]
                    } else {
                        THUMB_LIFT.last().unwrap()[0]
                    } {
                Some(age)
            } else {
                None
            };
        }
        n.validate()?;
        Ok(n)
    }
    fn drag_value(&self, v: f64, travel: Option<f64>) -> f64 {
        v + match (self.drag_travel, travel) {
            (Some(a), Some(b)) if b > 0. => self.drag_offset * a / b,
            _ => self.drag_offset,
        }
    }

    pub fn new(kind: Kind) -> Self {
        Self {
            kind,
            scheme: Scheme::Dark,
            style: Style::Regular,
            count: 3,
            selected: 0,
            highlight: None,
            value: if kind.is_toggle() { 0. } else { 0.25 },
            from: if kind.is_toggle() { 0. } else { 0.25 },
            target: if kind.is_toggle() { 0. } else { 0.25 },
            steps: 0,
            increment: 0.,
            enabled: true,
            focused: false,
            reduce_motion: false,
            rtl: false,
            continuous: false,
            switch_initial: None,
            disabled_items: vec![],
            time: 0.,
            start: 0.,
            motion_velocity: None,
            phase: Phase::Idle,
            motion: Motion::None,
            tracking: false,
            pressed: false,
            dragging: false,
            drag_offset: 0.,
            drag_travel: None,
            drag_position: None,
            thumb_from: [0.; 2],
            thumb_material_from: 0.,
            thumb_spring: false,
            thumb_carry: None,
            thumb_start: 0.,
            activate: false,
            changed: false,
        }
    }
    pub fn validate(&self) -> Result<()> {
        if matches!(
            self.style,
            Style::Menu | Style::SliderThumb | Style::ControlWrapper | Style::ToolbarWrapper
        ) || self.count == 0
            || self.count > 128
            || self.selected >= self.count
            || self.highlight.is_some_and(|i| i >= self.count)
            || ![self.value, self.target].into_iter().all(unit)
            || !(if self.kind.is_toggle() {
                (-0.1..=1.1).contains(&self.from)
            } else {
                unit(self.from)
            })
            || self
                .motion_velocity
                .is_some_and(|v| !self.kind.is_toggle() || !v.is_finite())
            || self.thumb_carry.is_some_and(|v| {
                !self.kind.is_toggle() && self.kind != Kind::Slider
                    || !v.is_finite()
                    || v < 0.
                    || v >= if self.kind.is_toggle() {
                        TOGGLE_GROW.last().unwrap()[0]
                    } else {
                        THUMB_LIFT.last().unwrap()[0]
                    }
                    || self.thumb_active()
                    || self.thumb_spring
            })
            || self.continuous && !self.kind.is_toggle()
            || self
                .switch_initial
                .is_some_and(|v| !self.kind.is_toggle() || !self.tracking || (v != 0. && v != 1.))
            || !self.increment.is_finite()
            || self.kind != Kind::Slider && self.increment != 0.
            || self.steps > 1000000
            || !self.time.is_finite()
            || self.time < 0.
            || !self.start.is_finite()
            || self.start < 0.
            || self.start > self.time
            || !self.drag_offset.is_finite()
            || self.drag_travel.is_some_and(|x| !x.is_finite() || x <= 0.)
            || self.drag_position.is_some_and(|v| !unit(v))
            || self.kind.is_toggle() && self.value != 0. && self.value != 1.
            || self.motion == Motion::ToggleSet && !self.kind.is_toggle()
            || !unit(self.thumb_material_from)
            || !self.thumb_from.into_iter().all(|v| {
                if self.kind.is_toggle() {
                    (-0.1..=1.1).contains(&v)
                } else {
                    unit(v)
                }
            })
            || !self.thumb_start.is_finite()
            || self.thumb_start < 0.
            || self.thumb_start > self.time
            || self.pressed && !self.tracking
            || self
                .disabled_items
                .iter()
                .enumerate()
                .any(|(i, x)| *x >= self.count || self.disabled_items[..i].contains(x))
            || self.motion == Motion::SliderTap && self.kind != Kind::Slider
            || matches!(self.motion, Motion::MenuCancel | Motion::MenuChoose)
                && (self.kind != Kind::Dropdown || self.phase != Phase::Closing)
            || self.kind != Kind::Dropdown && matches!(self.phase, Phase::Open | Phase::Closing)
        {
            return Err(Error("invalid native control state"));
        }
        Ok(())
    }
    pub fn pose(&self, t: f64) -> Result<Pose> {
        self.validate()?;
        if !t.is_finite() || t < self.time {
            return Err(Error("control clock must be monotonic"));
        }
        let value = if self.motion == Motion::ToggleSet {
            if self.reduce_motion {
                self.target
            } else {
                self.switch_motion(t)?.0
            }
        } else if self.motion == Motion::SliderTap {
            self.from
                + (self.target - self.from)
                    * if self.reduce_motion {
                        1.
                    } else {
                        timing(self.motion, t - self.start)?
                    }
        } else {
            if self.kind.is_toggle() {
                self.drag_position.unwrap_or(self.value)
            } else {
                self.value
            }
        };
        let opacity = match self.phase {
            Phase::Open => 1.,
            Phase::Closing => {
                if self.reduce_motion {
                    0.
                } else {
                    timing(self.motion, t - self.start)?
                }
            }
            _ => 0.,
        };
        Ok(Pose {
            value,
            opacity,
            visible: opacity > 0.,
            pressed: self.pressed,
            selected: self.selected,
            highlight: self.highlight,
            focused: self.focused,
            thumb_progress: self.thumb_progress(t)?,
            thumb_material: self.thumb_material(t)?,
        })
    }
    fn allowed(&self, i: Option<usize>) -> bool {
        i.is_some_and(|x| x < self.count && !self.disabled_items.contains(&x))
    }
    fn stop(&mut self) {
        self.tracking = false;
        self.pressed = false;
        self.dragging = false;
        self.drag_offset = 0.;
        self.drag_travel = None;
        self.drag_position = None;
        self.switch_initial = None;
        if self.kind.is_segment() {
            self.highlight = None;
        }
        if self.phase == Phase::Tracking {
            self.phase = Phase::Idle;
        }
    }
    fn open(&mut self) {
        self.stop();
        self.phase = Phase::Open;
        self.motion = Motion::None;
        self.highlight = None;
    }
    fn close(&mut self, choose: bool) {
        self.stop();
        self.phase = if self.reduce_motion {
            Phase::Idle
        } else {
            Phase::Closing
        };
        self.motion = if self.reduce_motion {
            Motion::None
        } else if choose {
            Motion::MenuChoose
        } else {
            Motion::MenuCancel
        };
        self.start = self.time;
        if !choose || self.reduce_motion {
            self.highlight = None;
        }
    }
    fn select(&mut self, i: Option<usize>) {
        if self.allowed(i) {
            let i = i.unwrap();
            self.changed = self.selected != i;
            self.selected = i;
        }
    }
    fn set_value(&mut self, v: f64, visual: f64, animate: bool) -> Result<()> {
        if !v.is_finite() {
            return Err(Error("invalid slider value"));
        }
        let v = snap(v, self.steps);
        self.changed = self.value != v;
        self.value = v;
        self.from = visual;
        self.target = v;
        self.start = self.time;
        self.motion = if animate && !self.reduce_motion && visual != v {
            Motion::SliderTap
        } else {
            Motion::None
        };
        Ok(())
    }
    fn retarget_toggle(&mut self, v: f64, visual: f64) -> Result<()> {
        let carry = self.motion == Motion::ToggleSet
            && self.target != v
            && !self.reduce_motion
            && (self.motion_velocity.is_some() || self.time - self.start > 0.05);
        let velocity = if carry {
            Some(self.switch_motion(self.time)?.1)
        } else {
            None
        };
        self.motion_velocity = velocity;
        self.from = visual;
        self.target = v;
        self.start = self.time;
        self.motion = if !self.reduce_motion && (visual != v || velocity.is_some()) {
            Motion::ToggleSet
        } else {
            Motion::None
        };
        Ok(())
    }
    fn set_toggle(&mut self, v: f64, visual: f64) -> Result<()> {
        if !unit(v) {
            return Err(Error("invalid toggle value"));
        }
        let v = if v >= 0.5 { 1. } else { 0. };
        self.changed = self.value != v;
        self.value = v;
        if !(self.target == v && self.motion == Motion::ToggleSet) {
            self.retarget_toggle(v, visual)?;
        }
        self.drag_position = None;
        Ok(())
    }
    // Native NSSwitch full-track target selection; bounded normalized host operands.
    fn switch_drag_target(&self, pos: f64) -> f64 {
        let initial = self.switch_initial.unwrap_or(self.value);
        let side = |x: f64| {
            if if self.rtl { x > 0.5 } else { x >= 0.5 } {
                1.
            } else {
                0.
            }
        };
        if side(self.drag_offset) == initial {
            side(pos)
        } else if (if initial == 0. {
            pos - self.drag_offset
        } else {
            self.drag_offset - pos
        }) > 0.4
        {
            1. - initial
        } else {
            initial
        }
    }
    fn move_index(&mut self, dir: isize) {
        let mut i = if self.kind == Kind::Dropdown {
            self.highlight.map(|x| x as isize).unwrap_or(if dir > 0 {
                -1
            } else {
                self.count as isize
            })
        } else {
            self.selected as isize
        };
        for _ in 0..self.count {
            i += dir;
            if i < 0 || i >= self.count as isize {
                break;
            }
            let q = Some(i as usize);
            if self.allowed(q) {
                if self.kind == Kind::Dropdown {
                    self.highlight = q;
                } else {
                    self.select(q);
                }
                break;
            }
        }
    }
    fn choose(&mut self, i: Option<usize>) {
        if self.allowed(i) {
            self.highlight = i;
            if self.reduce_motion {
                self.select(i);
                self.activate = true;
            }
            self.close(true);
        }
    }
    pub fn advance(&self, event: Event, t: f64, input: Input) -> Result<Self> {
        let p = self.pose(t)?;
        if input.index.is_some_and(|i| i >= self.count)
            || input.position.is_some_and(|x| !x.is_finite())
            || input.travel.is_some_and(|x| !x.is_finite() || x < 0.)
        {
            return Err(Error("invalid control event operands"));
        }
        let mut n = self.clone();
        n.time = t;
        n.activate = false;
        n.changed = false;
        if n.motion == Motion::SliderTap && (n.reduce_motion || t - n.start >= 0.36)
            || n.motion == Motion::ToggleSet
                && (n.reduce_motion
                    || t - n.start
                        >= if n.motion_velocity.is_some() {
                            SWITCH_RETARGET_END
                        } else {
                            TOGGLE_POSITION.last().unwrap()[0]
                        })
        {
            n.motion = Motion::None;
            n.motion_velocity = None;
        }
        if n.phase == Phase::Closing && !p.visible {
            if n.motion == Motion::MenuChoose && n.highlight.is_some() {
                n.select(n.highlight);
                n.activate = true;
            }
            n.phase = Phase::Idle;
            n.motion = Motion::None;
            n.highlight = None;
        }
        match event {
            Event::Enable(v) => {
                n.enabled = v;
                if !v {
                    if n.kind.is_toggle() {
                        n.set_toggle(n.value, p.value)?;
                    }
                    n.stop();
                    if n.kind == Kind::Dropdown {
                        n.phase = Phase::Idle;
                        n.motion = Motion::None;
                        n.highlight = None;
                    }
                }
                return self.finish_transition(n, p, t);
            }
            Event::Focus(v) => {
                n.focused = v;
                if !v {
                    if n.kind.is_toggle() {
                        n.set_toggle(n.value, p.value)?;
                    }
                    n.stop();
                    if n.kind == Kind::Dropdown && n.phase == Phase::Open {
                        n.close(false);
                    }
                }
                return self.finish_transition(n, p, t);
            }
            Event::Tick => return self.finish_transition(n, p, t),
            Event::Set => {
                match n.kind {
                    Kind::Slider => n.set_value(
                        input.value.ok_or(Error("slider value required"))?,
                        p.value,
                        input.animate,
                    )?,
                    Kind::Toggle | Kind::GlassToggle => {
                        n.set_toggle(input.value.ok_or(Error("toggle value required"))?, p.value)?
                    }
                    Kind::Segmented
                    | Kind::GlassSegmented
                    | Kind::ToolbarSegmented
                    | Kind::Dropdown => {
                        if input.index.is_none() {
                            return Err(Error("selection required"));
                        }
                        if n.phase == Phase::Idle
                            && matches!(n.kind, Kind::Segmented | Kind::Dropdown)
                        {
                            let i = input.index.unwrap();
                            n.changed = n.selected != i;
                            n.selected = i;
                        } else {
                            n.select(input.index);
                        }
                    }
                    _ => return Err(Error("button has no set value")),
                };
                return self.finish_transition(n, p, t);
            }
            _ => {}
        }
        if !n.enabled {
            return self.finish_transition(n, p, t);
        }
        if event == Event::Cancel {
            if n.kind.is_toggle() {
                n.set_toggle(n.value, p.value)?;
            }
            n.stop();
            if n.kind == Kind::Dropdown && n.phase == Phase::Open {
                n.close(false);
            }
            if n.phase != Phase::Closing {
                n.highlight = None;
            }
            return self.finish_transition(n, p, t);
        }
        if let Event::Key(key) = event {
            match n.kind {
                Kind::Button => {
                    if matches!(key, Key::Enter | Key::Space) {
                        n.activate = true;
                    } else if key == Key::Escape {
                        n.stop();
                    }
                }
                Kind::Slider => {
                    let step = if n.steps > 0 {
                        1. / n.steps as f64
                    } else if n.increment > 0. && n.increment <= 1. {
                        n.increment
                    } else {
                        0.05
                    };
                    let v = match key {
                        Key::Left | Key::Right | Key::Up | Key::Down => Some(
                            n.value
                                + step
                                    * if key == Key::Right && !n.rtl
                                        || key == Key::Left && n.rtl
                                        || key == Key::Up
                                    {
                                        1.
                                    } else {
                                        -1.
                                    },
                        ),
                        _ => None,
                    };
                    if let Some(v) = v {
                        let arrow = matches!(key, Key::Left | Key::Right | Key::Up | Key::Down);
                        n.set_value(v, p.value, !arrow)?;
                        n.activate = arrow;
                    }
                }
                Kind::Toggle | Kind::GlassToggle => {
                    if matches!(key, Key::Space | Key::Enter) {
                        n.set_toggle(1. - n.value, p.value)?;
                        n.activate = true;
                    } else if key == Key::Escape {
                        n.set_toggle(n.value, p.value)?;
                        n.stop();
                    }
                }
                Kind::Segmented | Kind::GlassSegmented | Kind::ToolbarSegmented => {
                    if matches!(key, Key::Left | Key::Right) {
                        n.move_index(if (key == Key::Right) != n.rtl { 1 } else { -1 });
                    } else if matches!(key, Key::Home | Key::End) {
                        let i = (0..n.count)
                            .map(|i| if key == Key::Home { i } else { n.count - 1 - i })
                            .find(|i| n.allowed(Some(*i)));
                        n.select(i);
                    }
                }
                Kind::Dropdown => {
                    if key == Key::Escape && n.phase == Phase::Open {
                        n.close(false);
                    } else if matches!(key, Key::Enter | Key::Space) {
                        if n.phase != Phase::Open {
                            n.open();
                        } else {
                            n.choose(n.highlight);
                        }
                    } else if matches!(key, Key::Up | Key::Down) {
                        if n.phase != Phase::Open {
                            n.open();
                        }
                        n.move_index(if key == Key::Down { 1 } else { -1 });
                    }
                }
            }
            return self.finish_transition(n, p, t);
        }
        match n.kind {
            Kind::Dropdown => {
                if event == Event::Open
                    || event == Event::Down && input.inside && n.phase != Phase::Open
                {
                    n.open();
                } else if event == Event::Dismiss || event == Event::Down && !input.inside {
                    if n.phase == Phase::Open {
                        n.close(false);
                    }
                } else if event == Event::Move && n.phase == Phase::Open {
                    n.highlight = if input.inside && n.allowed(input.index) {
                        input.index
                    } else {
                        None
                    };
                } else if matches!(event, Event::Choose | Event::Up)
                    && n.phase == Phase::Open
                    && input.inside
                {
                    n.choose(input.index);
                }
            }
            Kind::Button => {
                let b_event = match event {
                    Event::Down => Some(ButtonEvent::Down),
                    Event::Move => Some(ButtonEvent::Move),
                    Event::Up => Some(ButtonEvent::Up),
                    _ => None,
                };
                if let Some(b_event) = b_event {
                    let b = ButtonState {
                        tracking: n.tracking,
                        pressed: n.pressed,
                        activate: false,
                    }
                    .advance(b_event, input.inside);
                    n.tracking = b.tracking;
                    n.pressed = b.pressed;
                    n.activate = b.activate;
                    if event == Event::Down {
                        n.phase = if input.inside {
                            Phase::Tracking
                        } else {
                            Phase::Idle
                        };
                    } else if event == Event::Up {
                        n.stop();
                    }
                }
            }
            Kind::Segmented | Kind::GlassSegmented | Kind::ToolbarSegmented => match event {
                Event::Down => {
                    n.tracking = input.inside && n.allowed(input.index);
                    n.pressed = n.tracking;
                    n.phase = if n.tracking {
                        Phase::Tracking
                    } else {
                        Phase::Idle
                    };
                    n.highlight = if n.tracking { input.index } else { None };
                }
                Event::Move if n.tracking => {
                    n.highlight = if input.inside && n.allowed(input.index) {
                        input.index
                    } else {
                        None
                    };
                    n.pressed = n.highlight.is_some();
                }
                Event::Up => {
                    if n.tracking && input.inside {
                        n.select(input.index);
                    }
                    n.stop();
                    n.highlight = None;
                }
                Event::Choose
                    if n.kind == Kind::Segmented
                        && n.phase == Phase::Idle
                        && n.allowed(input.index) =>
                {
                    n.select(input.index);
                    n.activate = true;
                }
                _ => {}
            },
            Kind::Toggle | Kind::GlassToggle => match event {
                Event::Down if input.inside => {
                    n.tracking = true;
                    n.pressed = true;
                    n.phase = Phase::Tracking;
                    n.dragging = false;
                    n.drag_offset = input.position.unwrap_or(n.value);
                    n.drag_position = None;
                    n.switch_initial = Some(n.value);
                }
                Event::Move if n.tracking && input.position.is_some() => {
                    let v = n.switch_drag_target(input.position.unwrap());
                    if v != n.drag_position.unwrap_or(n.value) {
                        n.dragging = true;
                        if n.continuous {
                            n.set_toggle(v, p.value)?;
                            n.activate = n.changed;
                        } else {
                            n.retarget_toggle(v, p.value)?;
                            n.drag_position = Some(v);
                        }
                    }
                }
                Event::Up if n.tracking => {
                    let v = if input.inside && !n.dragging {
                        1. - n.switch_initial.unwrap_or(n.value)
                    } else if let Some(pos) = input.position {
                        n.switch_drag_target(pos)
                    } else {
                        n.drag_position.unwrap_or(n.value)
                    };
                    n.set_toggle(v, p.value)?;
                    n.activate = n.changed;
                    n.stop();
                }
                _ => {}
            },
            Kind::Slider => match event {
                Event::Down if input.inside && input.position.is_some() => {
                    let v = input.position.unwrap();
                    n.tracking = true;
                    n.pressed = true;
                    n.phase = Phase::Tracking;
                    n.dragging = input.thumb;
                    n.drag_offset = if input.thumb { p.value - v } else { 0. };
                    n.drag_travel = input.travel.filter(|x| input.thumb && *x > 0.);
                    if !input.thumb {
                        n.set_value(v, p.value, true)?;
                    }
                }
                Event::Move if n.tracking && input.position.is_some() => {
                    n.dragging = true;
                    n.set_value(
                        n.drag_value(input.position.unwrap(), input.travel),
                        p.value,
                        false,
                    )?;
                }
                Event::Up if n.tracking => {
                    if n.dragging {
                        if let Some(v) = input.position {
                            n.set_value(n.drag_value(v, input.travel), p.value, false)?;
                        }
                    }
                    n.stop();
                }
                _ => {}
            },
        }
        self.finish_transition(n, p, t)
    }
}
/// Explicit resolved first-responder route from owned active SwiftUI/AppKit
/// local key delivery. Generic host keyboard policy remains unchanged.
pub fn advance_focused_control_key(s: &State, key: Key, t: f64) -> Result<State> {
    if !matches!(
        (s.kind, key),
        (
            Kind::Slider | Kind::Segmented | Kind::GlassSegmented,
            Key::Left | Key::Right | Key::Home | Key::End
        ) | (Kind::Toggle | Kind::GlassToggle, Key::Space | Key::Enter)
    ) {
        return Err(Error("unqualified focused control key"));
    }
    if !s.enabled {
        return s.advance(Event::Tick, t, Input::default());
    }
    if !s.focused {
        return Err(Error(
            "focused native control key requires confirmed first responder",
        ));
    }
    match (s.kind, key) {
        (Kind::Slider, Key::Left | Key::Right | Key::Home | Key::End) => {
            s.advance(Event::Key(key), t, Input::default())
        }
        (Kind::Segmented | Kind::GlassSegmented, Key::Left | Key::Right | Key::Home | Key::End) => {
            s.advance(Event::Tick, t, Input::default())
        }
        (Kind::Toggle | Kind::GlassToggle, Key::Space) => {
            s.advance(Event::Key(key), t, Input::default())
        }
        (Kind::Toggle | Kind::GlassToggle, Key::Enter) => {
            s.advance(Event::Tick, t, Input::default())
        }
        _ => Err(Error("unqualified focused control key")),
    }
}
/// Active Regular light button mixed-style black field. Resolved inputs,
/// not an automatic native source or a complete descriptor producer.
pub fn active_control_face_black(luminance: f64, dark_weight: f64) -> Result<f32> {
    if !(0. ..=1.).contains(&luminance) || !(0. ..=1.).contains(&dark_weight) {
        return Err(Error("invalid resolved active control face"));
    }
    let b = (luminance as f32 - 0.15f32).clamp(0.1f32, 0.85f32);
    Ok(b * (1. - dark_weight) as f32 + b * dark_weight as f32)
}
/// Nonselecting native menu command lifecycle. A command is an action, not
/// a Picker assignment; the last command is history, not selected state.
#[derive(Clone, Debug)]
pub struct CommandMenuState {
    pub scheme: Scheme,
    pub rtl: bool,
    pub count: usize,
    pub enabled: bool,
    pub disabled_items: Vec<usize>,
    pub time: f64,
    pub open: bool,
    pub highlight: Option<usize>,
    pub last_command: Option<usize>,
    pub invoked: Option<usize>,
}
impl CommandMenuState {
    pub fn new(count: usize) -> Result<Self> {
        let s = Self {
            scheme: Scheme::Dark,
            rtl: false,
            count,
            enabled: true,
            disabled_items: Vec::new(),
            time: 0.,
            open: false,
            highlight: None,
            last_command: None,
            invoked: None,
        };
        s.validate()?;
        Ok(s)
    }
    fn validate(&self) -> Result<()> {
        if self.count == 0
            || self.count > 128
            || !self.time.is_finite()
            || self.time < 0.
            || self.disabled_items.iter().any(|&i| i >= self.count)
            || self
                .disabled_items
                .iter()
                .enumerate()
                .any(|(i, x)| self.disabled_items[..i].contains(x))
            || [self.highlight, self.last_command, self.invoked]
                .into_iter()
                .flatten()
                .any(|i| i >= self.count)
            || !self.open && self.highlight.is_some()
            || !self.enabled && self.open
        {
            return Err(Error("invalid command menu state"));
        }
        Ok(())
    }
    pub fn advance(&self, event: Event, t: f64, input: Input) -> Result<Self> {
        self.validate()?;
        if !t.is_finite() || t < self.time || input.index.is_some_and(|i| i >= self.count) {
            return Err(Error("invalid command menu event"));
        }
        let mut n = self.clone();
        n.time = t;
        n.invoked = None;
        let allowed = input.index.filter(|i| !self.disabled_items.contains(i));
        match event {
            Event::Enable(enabled) => {
                n.enabled = enabled;
                if !n.enabled {
                    n.open = false;
                    n.highlight = None;
                }
            }
            Event::Dismiss => {
                n.open = false;
                n.highlight = None;
            }
            Event::Open if self.enabled => {
                n.open = true;
                n.highlight = None;
            }
            Event::Move if self.enabled && self.open => {
                n.highlight = allowed;
            }
            Event::Choose if self.enabled && self.open && allowed.is_some() => {
                n.invoked = allowed;
                n.last_command = allowed;
                n.open = false;
                n.highlight = None;
            }
            Event::Open | Event::Move | Event::Choose | Event::Tick => {}
            _ => return Err(Error("unqualified command menu event")),
        }
        n.validate()?;
        Ok(n)
    }
    pub fn layout(&self, o: LayoutOptions) -> Result<ControlLayout> {
        self.layout_with_geometry(o, None)
    }
    pub fn layout_with_geometry(
        &self,
        o: LayoutOptions,
        geometry: Option<AppKitControlGeometry<'_>>,
    ) -> Result<ControlLayout> {
        self.validate()?;
        let mut s = State::new(Kind::Dropdown);
        s.count = self.count;
        s.scheme = self.scheme;
        s.rtl = self.rtl;
        s.enabled = self.enabled;
        s.disabled_items = self.disabled_items.clone();
        s.time = self.time;
        s.start = self.time;
        s.thumb_start = self.time;
        if self.open {
            s = s.advance(Event::Open, self.time, Input::default())?;
            if let Some(i) = self.highlight {
                s = s.advance(
                    Event::Move,
                    self.time,
                    Input {
                        index: Some(i),
                        ..Default::default()
                    },
                )?;
            }
        }
        layout_impl(&s, self.time, o, geometry, true)
    }
}
/// Owned interior centered-anchor positioning. None denotes nil positioning
/// item; Some(row_top) is an explicit top offset in the measured menu.
pub fn appkit_centered_menu_placement(
    button: Rect,
    popup: Vec2,
    screen: Rect,
    rtl: bool,
    row_top: Option<f64>,
) -> Result<Rect> {
    if !rect_ok(button)
        || !rect_ok(screen)
        || !popup
            .into_iter()
            .all(|v| v.is_finite() && v > 0. && v.fract() == 0.)
        || [button[0], button[1], button[3]]
            .into_iter()
            .chain(screen)
            .any(|v| v.fract() != 0.)
        || (2. * button[2]).fract() != 0.
        || ![16., 20., 24., 28.].contains(&button[3])
        || row_top
            .is_some_and(|v| !v.is_finite() || v.fract() != 0. || v < 5. || v + 16. > popup[1])
    {
        return Err(Error("unqualified centered AppKit menu positioning"));
    }
    let [sx, sy, sw, sh] = screen;
    let [w, h] = popup;
    let x = button[0] - if rtl { w } else { 0. };
    let y = button[1] + button[3] / 2. + row_top.unwrap_or(0.) - h;
    if x < sx + 6. || x + w > sx + sw - 6. || y < sy + 6. || y + h > sy + sh - 6. {
        return Err(Error("unqualified centered AppKit menu edge placement"));
    }
    Ok([x, y, w, h])
}
/// Exact bounded public AppKit nil-positioning-item route at (0,0) in the
/// owned button; screen coordinates grow upward.
pub fn appkit_menu_placement(button: Rect, popup: Vec2, screen: Rect, rtl: bool) -> Result<Rect> {
    if !rect_ok(button)
        || !rect_ok(screen)
        || !popup.into_iter().all(|v| v.is_finite() && v > 0.)
        || button
            .into_iter()
            .chain(popup)
            .chain(screen)
            .any(|v| v.fract() != 0.)
    {
        return Err(Error("unqualified AppKit popup placement"));
    }
    let [sx, sy, sw, sh] = screen;
    let [w, h] = popup;
    let lo = sx + 6.;
    let hi = sx + sw - 6. - w;
    if hi < lo {
        return Err(Error("popup wider than qualified screen"));
    }
    let x = (button[0] - if rtl { w } else { 0. }).clamp(lo, hi);
    let top = button[1] + button[3];
    let below = top - h;
    let y = if below >= sy + 6. { below } else { top };
    if y < sy + 6. || y + h > sy + sh - 6. {
        return Err(Error("unqualified vertical popup placement"));
    }
    Ok([x, y, w, h])
}
// Native extended-sRGB accent decoded to linear light.
pub const DEFAULT_ACCENT: Color = [0., 0.19461785766275264, 1., 1.];
fn slider_track_paint(l: &Layer) -> Layer {
    if !matches!(
        l.id.as_str(),
        "track"
            | "fill-0"
            | "fill-1"
            | "fill-2"
            | "fill-3"
            | "fill-inactive-0"
            | "fill-inactive-1"
            | "fill-disabled"
    ) {
        return l.clone();
    }
    let LayerKind::Solid(c) = l.kind else {
        return l.clone();
    };
    // Native stored paint: half premultiplication, followed by half UNORM8 opacity.
    let half = |x: f64| {
        let w = crate::output_color::half_bits(x);
        let e = ((w >> 10) & 31) as i32;
        let m = f64::from(w & 1023);
        if e == 0 {
            m * 2_f64.powi(-24)
        } else {
            (1024. + m) * 2_f64.powi(e - 25)
        }
    };
    let o = half(f64::from((l.opacity as f32 * 255.).round()) / 255.);
    let a = half(half(c[3]) * o);
    let rgb = |x| {
        if a == 0. {
            0.
        } else {
            half(half(x * c[3]) * o) / a
        }
    };
    let mut out = l.clone();
    out.kind = LayerKind::Solid([rgb(c[0]), rgb(c[1]), rgb(c[2]), a]);
    out.opacity = 1.;
    out
}
#[derive(Clone, Copy, Debug)]
pub struct LayoutOptions {
    pub rect: Rect,
    pub accent: Color,
    pub menu_width: f64,
    pub row_height: f64,
    pub menu_gap: f64,
}
impl LayoutOptions {
    pub fn new(rect: Rect) -> Self {
        Self {
            rect,
            accent: DEFAULT_ACCENT,
            menu_width: 90.,
            row_height: 24.,
            menu_gap: 4.,
        }
    }
}
#[derive(Clone, Debug)]
pub struct OpticalLayer {
    pub rect: Rect,
    pub radius: f64,
    pub profile: Style,
    pub pressed: bool,
    pub opacity: f64,
}
/// A host-observed settled fresh-mount notification and resolved Context gamma.
#[derive(Clone, Copy, Debug)]
pub struct ControlWrapperFeedback {
    pub notification: f32,
    pub context_gamma: f32,
    pub fresh_mount: bool,
    pub settled: bool,
}
#[derive(Clone, Debug)]
pub struct ControlLayout {
    pub window_active: bool,
    pub wrapper_feedback: Option<ControlWrapperFeedback>,
    pub kind: Kind,
    pub scheme: Scheme,
    pub rtl: bool,
    pub rect: Rect,
    pub items: Vec<Rect>,
    pub menu_separators: Vec<(usize, Rect)>,
    /// Logical clip and host-resolved scroll-arrow slots, not glyph outlines.
    pub menu_clip: Option<Rect>,
    pub menu_scroll_arrows: Vec<MenuScrollArrow>,
    pub thumb: Option<Rect>,
    pub track: Option<Rect>,
    pub popup: Option<Rect>,
    pub solid: Vec<Layer>,
    pub glass: Option<OpticalLayer>,
    pub backdrop: Option<OpticalLayer>,
    pub pose: Pose,
}
impl ControlLayout {
    /// No automatic inference from an arbitrary source image or clock.
    pub fn with_wrapper_feedback(mut self, feedback: ControlWrapperFeedback) -> Result<Self> {
        let g = self
            .backdrop
            .as_ref()
            .filter(|g| g.profile == Style::ControlWrapper)
            .ok_or(Error(
                "settled wrapper feedback requires ordinary glass wrapper",
            ))?;
        if !matches!(self.kind, Kind::GlassToggle | Kind::GlassSegmented) {
            return Err(Error(
                "settled wrapper feedback requires ordinary glass wrapper",
            ));
        }
        control_wrapper_appearance(
            self.scheme,
            self.window_active,
            [g.rect[2], g.rect[3]],
            feedback,
        )?;
        self.wrapper_feedback = Some(feedback);
        Ok(self)
    }
}
fn neutral(s: Scheme, a: f64) -> Color {
    let c = if s == Scheme::Dark { 1. } else { 0. };
    [c, c, c, a]
}
pub fn native_button_radius(h: f64) -> Result<f64> {
    if !h.is_finite() || h <= 0. {
        return Err(Error("invalid button height"));
    }
    let a = [(13., 4.), (20., 5.), (24., 6.), (28., 14.), (36., 18.)];
    if h <= 13. {
        return Ok(4. * h / 13.);
    }
    if h >= 36. {
        return Ok(h / 2.);
    }
    for pair in a.windows(2) {
        let (x, y) = pair[0];
        let (u, v) = pair[1];
        if h <= u {
            return Ok(y + (v - y) * (h - x) / (u - x));
        }
    }
    unreachable!()
}
/// Explicit public AppKit geometry, separate from the default continuous path.
/// The segment mode transports declared logical widths; the slider mode is
/// limited to resting horizontal cells at the measured 2x backing scale.
#[derive(Clone, Copy, Debug)]
pub enum AppKitControlGeometry<'a> {
    SegmentWidths(&'a [f64]),
    MenuRows {
        separators: &'a [usize],
        origin: Option<Vec2>,
        separator_color: Option<Color>,
    },
    /// Resolved native standard-row viewport, no automatic screen placement.
    MenuViewport {
        origin: Vec2,
        height: f64,
        offset: f64,
        up: bool,
        down: bool,
    },
    RestingSlider {
        display_scale: f64,
    },
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct MenuScrollArrow {
    pub up: bool,
    pub rect: Rect,
    pub glyph: Rect,
}
/// AppKit size classes for the bounded public text-only measurement route.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum IntrinsicControlSize {
    Regular,
    Small,
    Mini,
    Large,
}
#[derive(Clone, Debug, PartialEq)]
pub struct IntrinsicControlMetrics {
    pub fit: Vec2,
    pub frame: Vec2,
    pub items: Vec<Rect>,
}
/// Measured label advances use the appropriate native font. They are inputs:
/// no browser font substitution, glyph reconstruction or native hit proof.
pub fn intrinsic_metrics(
    kind: Kind,
    size: IntrinsicControlSize,
    labels: &[f64],
    pulls_down: bool,
    rtl: bool,
    slider_width: Option<f64>,
) -> Result<IntrinsicControlMetrics> {
    let z = match size {
        IntrinsicControlSize::Regular => 0,
        IntrinsicControlSize::Small => 1,
        IntrinsicControlSize::Mini => 2,
        IntrinsicControlSize::Large => 3,
    };
    let h = [24., 20., 16., 28.][z];
    if labels.len() > 128 || !labels.iter().all(|&v| (0. ..=4000.).contains(&v)) {
        return Err(Error("invalid intrinsic label advances"));
    }
    let ceil_half = |v: f64| (2. * v).ceil() / 2.;
    let round_half = |v: f64| (2. * v).round() / 2.;
    let mut items = Vec::new();
    let mut frame = None;
    let fit = match kind {
        Kind::Button if labels.len() == 1 && !pulls_down => [
            ceil_half(labels[0] + [24., 20., 16., 28.][z]),
            [24., 20., 13., 28.][z],
        ],
        Kind::Segmented if !labels.is_empty() && !pulls_down => {
            let mut widths: Vec<f64> = labels
                .iter()
                .map(|&v| ceil_half(v + [20., 18., 14., 24.][z]).max(h))
                .collect();
            let w = widths.iter().sum::<f64>() + (widths.len() - 1) as f64;
            let mounted = widths.iter().map(|v| v.ceil()).sum::<f64>() + (widths.len() - 1) as f64;
            frame = Some([mounted, h]);
            if rtl {
                widths.reverse();
            }
            let slack = (mounted - w) / widths.len() as f64;
            let mut offset = 0.;
            for (i, v) in widths.into_iter().enumerate() {
                let lo = round_half(offset + i as f64 * slack);
                offset += v;
                let hi = round_half(offset + (i + 1) as f64 * slack);
                offset += 1.;
                items.push([lo, 0., hi - lo, h]);
            }
            if rtl {
                items.reverse();
            }
            [w, h]
        }
        Kind::Dropdown if !labels.is_empty() => {
            let v = if pulls_down {
                labels[0]
            } else {
                labels.iter().copied().fold(0., f64::max)
            };
            [(2. * (v + [48., 40., 32., 56.][z])).floor() / 2., h]
        }
        Kind::Toggle if labels.is_empty() && !pulls_down => [[54., 44., 36., 64.][z], h],
        Kind::Slider if labels.is_empty() && !pulls_down => {
            let w = slider_width
                .filter(|w| (199. ..=263.5).contains(w) && (2. * w).fract() == 0.)
                .ok_or(Error("unqualified horizontal slider width"))?;
            [w, [16., 14., 12., 20.][z]]
        }
        _ => return Err(Error("unqualified AppKit intrinsic declaration")),
    };
    Ok(IntrinsicControlMetrics {
        fit,
        frame: frame.unwrap_or(fit),
        items,
    })
}
/// Compose native fitted geometry with the existing independently rendered
/// control layout. Wrapped/toolbar intrinsic declarations remain unsupported.
pub fn layout_with_intrinsic(
    s: &State,
    t: f64,
    mut o: LayoutOptions,
    origin: Vec2,
    size: IntrinsicControlSize,
    labels: &[f64],
    slider_width: Option<f64>,
) -> Result<ControlLayout> {
    if !origin.into_iter().all(f64::is_finite)
        || s.kind == Kind::Button && s.style != Style::Regular
        || matches!(s.kind, Kind::Segmented | Kind::Dropdown) && labels.len() != s.count
    {
        return Err(Error("unqualified AppKit intrinsic layout"));
    }
    let m = intrinsic_metrics(s.kind, size, labels, false, s.rtl, slider_width)?;
    o.rect = [origin[0], origin[1], m.frame[0], m.frame[1]];
    match s.kind {
        Kind::Segmented => {
            let widths: Vec<_> = m.items.iter().map(|r| r[2]).collect();
            layout_with_appkit_geometry(s, t, o, AppKitControlGeometry::SegmentWidths(&widths))
        }
        Kind::Slider => layout_with_appkit_geometry(
            s,
            t,
            o,
            AppKitControlGeometry::RestingSlider { display_scale: 2. },
        ),
        _ => layout(s, t, o),
    }
}
pub fn layout(s: &State, t: f64, o: LayoutOptions) -> Result<ControlLayout> {
    layout_impl(s, t, o, None, true)
}
pub fn layout_with_appkit_geometry(
    s: &State,
    t: f64,
    o: LayoutOptions,
    geometry: AppKitControlGeometry<'_>,
) -> Result<ControlLayout> {
    layout_impl(s, t, o, Some(geometry), true)
}
/// Resolve window activity independently of the control interaction state.
pub fn layout_with_window_activity(
    s: &State,
    t: f64,
    o: LayoutOptions,
    geometry: Option<AppKitControlGeometry<'_>>,
    window_active: bool,
) -> Result<ControlLayout> {
    layout_impl(s, t, o, geometry, window_active)
}
fn layout_impl(
    s: &State,
    t: f64,
    o: LayoutOptions,
    geometry: Option<AppKitControlGeometry<'_>>,
    window_active: bool,
) -> Result<ControlLayout> {
    let p = s.pose(t)?;
    if !rect_ok(o.rect)
        || !o.accent.into_iter().all(unit)
        || !o.menu_width.is_finite()
        || o.menu_width < 24.
        || !o.row_height.is_finite()
        || o.row_height < 12.
        || !o.menu_gap.is_finite()
        || o.menu_gap < 0.
    {
        return Err(Error("invalid control geometry"));
    }
    let [x, y, w, h] = o.rect;
    let mut native_items = None;
    let mut native_slider = None;
    let mut native_menu = None;
    let mut native_menu_viewport = None;
    match geometry {
        Some(AppKitControlGeometry::SegmentWidths(widths)) => {
            let total = widths.iter().sum::<f64>() + widths.len().saturating_sub(1) as f64;
            if !matches!(s.kind, Kind::Segmented | Kind::GlassSegmented)
                || ![16., 20., 24., 28.].contains(&h)
                || widths.len() != s.count
                || !widths
                    .iter()
                    .all(|&v| (1. ..=4096.).contains(&v) && (2. * v).fract() == 0.)
                || (if s.kind == Kind::GlassSegmented {
                    total
                } else {
                    total.ceil()
                }) != w
            {
                return Err(Error("unqualified AppKit segment geometry"));
            }
            let slack = w - (widths.iter().sum::<f64>() + (widths.len() - 1) as f64);
            let mut offset = 0.;
            native_items = Some(
                widths
                    .iter()
                    .map(|&v| {
                        let b = [
                            x + if s.rtl {
                                w - offset - v
                            } else {
                                slack + offset
                            },
                            y,
                            v,
                            h,
                        ];
                        offset += v + 1.;
                        b
                    })
                    .collect::<Vec<_>>(),
            );
        }
        Some(AppKitControlGeometry::MenuRows {
            separators,
            origin,
            separator_color,
        }) => {
            if s.kind != Kind::Dropdown
                || ![16., 20., 24., 28.].contains(&h)
                || o.row_height != 24.
                || o.menu_width < 33.
                || o.menu_width.fract() != 0.
                || separators.iter().enumerate().any(|(j, i)| {
                    *i >= s.count || !s.disabled_items.contains(i) || separators[..j].contains(i)
                })
                || origin.is_some_and(|a| !a.into_iter().all(f64::is_finite))
                || separator_color.is_some_and(|a| !a.into_iter().all(unit))
            {
                return Err(Error("unqualified AppKit menu rows"));
            }
            native_menu = Some((separators, origin, separator_color));
        }
        Some(AppKitControlGeometry::MenuViewport {
            origin,
            height,
            offset,
            up,
            down,
        }) => {
            let full = 24. * s.count as f64 + 10.;
            let clip = height - 24. * (u8::from(up) + u8::from(down)) as f64;
            if s.kind != Kind::Dropdown
                || ![16., 20., 24., 28.].contains(&h)
                || o.row_height != 24.
                || o.menu_width < 33.
                || o.menu_width.fract() != 0.
                || !origin.into_iter().all(f64::is_finite)
                || !height.is_finite()
                || height.fract() != 0.
                || !offset.is_finite()
                || offset.fract() != 0.
                || clip <= 0.
                || offset < 0.
                || offset + clip > full
                || up != (offset > 0.)
                || down != (offset + clip < full)
            {
                return Err(Error("unqualified AppKit menu viewport"));
            }
            native_menu = Some((&[][..], Some(origin), None));
            native_menu_viewport = Some((height, offset, up, down, clip));
        }
        Some(AppKitControlGeometry::RestingSlider { display_scale }) => {
            let (kw, bh) = match h {
                12. => (16., 4.),
                14. => (18., 4.),
                16. => (20., 6.),
                20. => (24., 6.),
                _ => return Err(Error("unqualified AppKit slider height")),
            };
            if s.kind != Kind::Slider
                || display_scale != 2.
                || !(199. ..=263.5).contains(&w)
                || (2. * w).fract() != 0.
                || s.phase != Phase::Idle
                || s.tracking
                || s.motion != Motion::None
                || p.thumb_progress != [0., 0.]
                || p.thumb_material != 0.
            {
                return Err(Error("unqualified AppKit resting slider geometry"));
            }
            let v = if s.rtl { 1. - p.value } else { p.value };
            let center = kw / 2. + (w - kw) * v;
            let lo = (2. * (center - kw / 2.)).round() / 2.;
            let hi = (2. * (center + kw / 2.)).round() / 2.;
            native_slider = Some(([x + lo, y, hi - lo, h], [x, y + (h - bh) / 2., w, bh]));
        }
        None => {}
    }
    let k = h / 24.;
    let mut l = ControlLayout {
        window_active,
        wrapper_feedback: None,
        kind: s.kind,
        scheme: s.scheme,
        rtl: s.rtl,
        rect: o.rect,
        items: vec![],
        menu_separators: vec![],
        menu_clip: None,
        menu_scroll_arrows: vec![],
        thumb: None,
        track: None,
        popup: None,
        solid: vec![],
        glass: None,
        backdrop: if s.kind.has_wrapper() {
            Some(OpticalLayer {
                rect: o.rect,
                radius: w.min(h) / 2.,
                profile: if s.kind == Kind::ToolbarSegmented {
                    Style::ToolbarWrapper
                } else {
                    Style::ControlWrapper
                },
                pressed: s.pressed,
                opacity: 1.,
            })
        } else {
            None
        },
        pose: p,
    };
    let mut q = |id: &str, r: Rect, radius: f64, c: Color, opacity: f64| -> Result<()> {
        l.solid.push(Layer::new(
            id,
            r,
            radius.min(r[2] / 2.).min(r[3] / 2.),
            s.scheme,
            LayerKind::Solid(c),
            opacity,
        )?);
        Ok(())
    };
    let a = |alpha: f64| [o.accent[0], o.accent[1], o.accent[2], alpha * o.accent[3]];
    let n = |alpha| neutral(s.scheme, alpha);
    let oa = 0.09803921729326248;
    let seg_r = if s.kind == Kind::GlassSegmented {
        if h <= 24. {
            h / 4.
        } else {
            native_button_radius(h)?
        }
    } else if h == 28. {
        14.
    } else {
        6. * k
    };
    let seg_inset = if s.kind == Kind::GlassSegmented {
        1.
    } else {
        k
    };
    let seg_alpha = if s.kind == Kind::GlassSegmented {
        0.08
    } else {
        oa
    };
    if matches!(
        s.kind,
        Kind::Segmented | Kind::GlassSegmented | Kind::Dropdown
    ) {
        let z = if !s.enabled && s.kind == Kind::Dropdown {
            0.5
        } else {
            1.
        };
        q(
            "base",
            o.rect,
            seg_r,
            n(if s.kind == Kind::GlassSegmented {
                if s.scheme == Scheme::Dark {
                    0.08
                } else {
                    0.04
                }
            } else {
                0.0470588244497776
            }),
            z,
        )?;
        q("base-2", o.rect, seg_r, n(0.03), z)?;
    }
    match s.kind {
        Kind::ToolbarSegmented => {
            let tk = h / 36.;
            let sw = w / s.count as f64;
            let scale = tk.min(sw / 8.);
            let j_of = |i: usize| if s.rtl { s.count - 1 - i } else { i };
            let z = if s.enabled || h == 36. && sw >= 8. {
                1.
            } else {
                0.25
            };
            let gray = |v: f32| [f64::from(v), f64::from(v), f64::from(v), 1.];
            let fill = gray(if s.scheme == Scheme::Dark {
                0.13725489377975464
            } else {
                0.9019607901573181
            });
            let divider = gray(if s.scheme == Scheme::Dark {
                0.0784313753247261
            } else {
                0.9490196108818054
            });
            for i in 0..s.count {
                let j = j_of(i);
                let a = if j == 0 { 0. } else { scale };
                l.items.push([x + j as f64 * sw + a, y, sw - a, h]);
            }
            let pill = |i: usize| {
                let j = j_of(i);
                let a = if j == 0 { 4. * scale } else { 2. * scale };
                let b = if j == s.count - 1 { 4. * scale } else { scale };
                [
                    x + j as f64 * sw + a,
                    y + 4. * tk,
                    (sw - a - b).max(sw / 16.),
                    28. * tk,
                ]
            };
            q("selected", pill(s.selected), 14. * tk, fill, z)?;
            if let Some(i) = s.highlight.filter(|_| s.tracking) {
                q("press", pill(i), 14. * tk, fill, z)?;
            }
            for j in 1..s.count {
                let (left, right) = if s.rtl {
                    (s.count - j, s.count - j - 1)
                } else {
                    (j - 1, j)
                };
                if [left, right].contains(&s.selected)
                    || s.highlight.is_some_and(|i| [left, right].contains(&i))
                {
                    continue;
                }
                q(
                    &format!("divider-{j}"),
                    [x + j as f64 * sw, y + 8. * tk, scale, 20. * tk],
                    scale / 2.,
                    divider,
                    z,
                )?;
            }
        }
        Kind::Segmented | Kind::GlassSegmented => {
            let sw = w / s.count as f64;
            let exact_items = native_items.is_some();
            if let Some(items) = native_items {
                l.items = items;
            } else {
                for i in 0..s.count {
                    let j = if s.rtl { s.count - 1 - i } else { i };
                    l.items.push([x + j as f64 * sw, y, sw, h]);
                }
            }
            let inset_rect = |i: usize| {
                let b = l.items[i];
                if exact_items {
                    return b;
                }
                let j = if s.rtl { s.count - 1 - i } else { i };
                let v = if j == 0 {
                    0.
                } else {
                    seg_inset.min(b[2] * 0.1)
                };
                [b[0] + v, b[1], b[2] - v, b[3]]
            };
            let r = inset_rect(s.selected);
            let z = if s.enabled { 1. } else { 0.25 };
            if window_active {
                for (i, c) in [a(1.), n(seg_alpha), a(0.5), a(0.5)]
                    .into_iter()
                    .enumerate()
                {
                    q(&format!("selected-{i}"), r, seg_r, c, z)?;
                }
            } else {
                for (i, c) in [n(seg_alpha), n(0.03)].into_iter().enumerate() {
                    q(
                        &format!("selected-inactive-{i}"),
                        r,
                        seg_r,
                        c,
                        if s.enabled { 1. } else { 0.5 },
                    )?;
                }
            }
            if let Some(i) = s.highlight.filter(|&i| i != s.selected && s.tracking) {
                let r = inset_rect(i);
                q("press", r, seg_r, n(seg_alpha), 1.)?;
                q("press-2", r, seg_r, n(seg_alpha), 1.)?;
            }
            for j in 1..s.count {
                let (left, right) = if s.rtl {
                    (s.count - j, s.count - j - 1)
                } else {
                    (j - 1, j)
                };
                if [left, right].contains(&s.selected)
                    || s.highlight.is_some_and(|i| [left, right].contains(&i))
                {
                    continue;
                }
                let (dy, dh, dw) = match h {
                    16. => (3., 10., 1.),
                    20. => (4., 12., 1.),
                    24. => (5., 14., 1.),
                    28. => (5., 18., 1.),
                    _ => (5. * k, 14. * k, k),
                };
                q(
                    &format!("divider-{j}"),
                    if exact_items {
                        [l.items[left][0] + l.items[left][2], y + dy, 1., dh]
                    } else {
                        [x + j as f64 * sw, y + dy, dw.min(sw * 0.1), dh]
                    },
                    dw / 2.,
                    n(oa),
                    1.,
                )?;
            }
        }
        Kind::Toggle | Kind::GlassToggle => {
            // Observed normal switch dimensions, continuous logical scaling and fixed travel.
            // Ordinary and wrapped native switches share measured intrinsic
            // resting and held endpoints; intermediate timing is projected.
            let measured = [
                (36., 16., 21., 13., 12., 33., 20.5),
                (44., 20., 26., 16., 14., 40.5, 25.),
                (54., 24., 32., 20., 18., 50., 31.),
                (64., 28., 38., 24., 22., 59., 37.5),
            ]
            .into_iter()
            .find(|v| v.0 == w && v.1 == h);
            let (rest_w, rest_h, travel) = measured.map(|v| (v.2, v.3, v.4)).unwrap_or((
                w.min(32. * k),
                20. * k,
                (w - 36. * k).max(0.),
            ));
            let tw = rest_w + measured.map_or(18. * k, |v| v.5 - rest_w) * p.thumb_progress[0];
            let th = rest_h + measured.map_or(11. * k, |v| v.6 - rest_h) * p.thumb_progress[1];
            let ty = y + (h - th) / 2.;
            let edge = if measured.is_some() {
                (w - travel) / 2.
            } else {
                (w / 2.).min(18. * k)
            };
            let v = if s.rtl { 1. - p.value } else { p.value };
            let cx = x + edge + (w - 2. * edge) * v;
            let thumb = [cx - tw / 2., ty, tw, th];
            l.track = Some(o.rect);
            l.thumb = Some(thumb);
            let z = if s.enabled { 1. } else { 0.5 };
            let alpha = if s.kind == Kind::GlassToggle {
                0.08
            } else {
                oa
            };
            q(
                "toggle-off",
                o.rect,
                h / 2.,
                n(alpha),
                z * if window_active {
                    1. - clamp(p.value)
                } else {
                    1.
                },
            )?;
            if window_active {
                for (i, c) in [a(1.), n(alpha), a(0.5), a(0.5)].into_iter().enumerate() {
                    q(
                        &format!("toggle-on-{i}"),
                        o.rect,
                        h / 2.,
                        c,
                        (if s.enabled { 1. } else { 0.25 }) * clamp(p.value),
                    )?;
                }
            } else {
                let secondary = if s.kind == Kind::GlassToggle {
                    if s.scheme == Scheme::Dark {
                        0.08
                    } else {
                        0.04
                    }
                } else {
                    0.0470588244497776
                };
                q(
                    "toggle-inactive-1",
                    o.rect,
                    h / 2.,
                    n(secondary),
                    z * clamp(p.value),
                )?;
            }
            if p.thumb_material > 0. {
                q(
                    "toggle-press",
                    o.rect,
                    h / 2.,
                    n(alpha),
                    z * p.thumb_material,
                )?;
            }
            let body = if s.scheme == Scheme::Dark {
                0.9531050324440002
            } else {
                1.
            };
            let opaque = z * (1. - p.thumb_material);
            q(
                "toggle-thumb-shadow",
                [cx - tw / 2., ty + k, tw, th],
                tw.min(th) / 2.,
                [0., 0., 0., 0.07773755939056767],
                opaque,
            )?;
            q("thumb", thumb, th / 2., [body, body, body, 1.], opaque)?;
            if p.thumb_material > 0. {
                l.glass = Some(OpticalLayer {
                    rect: thumb,
                    radius: tw.min(th) / 2.,
                    profile: Style::SliderThumb,
                    pressed: s.pressed,
                    opacity: p.thumb_material,
                });
            }
        }
        Kind::Slider => {
            let k = h / 16.;
            let (rest_w, bar_h) = match h {
                12. => (16., 4.),
                14. => (18., 4.),
                16. => (20., 6.),
                20. => (24., 6.),
                _ => (20. * k, 6. * k),
            };
            // Held native thumb grows around the resting-width travel centre.
            let standard = matches!(h, 12. | 14. | 16. | 20.) && w >= 1.25 * rest_w;
            let tw = native_slider.map(|(r, _)| r[2]).unwrap_or_else(|| {
                w.min(if standard {
                    rest_w * (1. + 0.25 * p.thumb_progress[0])
                } else if matches!(h, 12. | 14. | 20.) {
                    rest_w + 5. * k * p.thumb_progress[0]
                } else {
                    (20. + 5. * p.thumb_progress[0]) * k
                })
            });
            let th = (16. + 4. * p.thumb_progress[1]) * k;
            let tk = th / 16.;
            let ty = y + (h - th) / 2.;
            let v = if s.rtl { 1. - p.value } else { p.value };
            let travel_w = if standard { rest_w } else { tw };
            let cx = native_slider
                .map(|(r, _)| r[0] + tw / 2.)
                .unwrap_or_else(|| x + travel_w / 2. + (w - travel_w) * v);
            let track = native_slider.map(|(_, r)| r).unwrap_or_else(|| {
                if matches!(h, 12. | 14. | 20.) {
                    [x, y + (h - bar_h) / 2., w, bar_h]
                } else {
                    [x, y + 5. * k, w, 6. * k]
                }
            });
            // Native endpoint fill blends track fraction and resting thumb
            // centre over the first/last 2%, independent of standard lift phase.
            // Continuous geometry remains unsnapped; the explicit 2x route
            // retains its edge rounding. One resting half-point tie is unresolved.
            let value = clamp(p.value);
            let resting = p.thumb_progress == [0., 0.] && p.thumb_material == 0.;
            let blend = 1_f64.min(50. * value).min(50. * (1. - value));
            let mut fill_w = if s.rtl { x + w - cx } else { cx - x };
            if matches!(h, 12. | 14. | 16. | 20.)
                && w >= rest_w
                && (standard || resting)
                && blend < 1.
            {
                fill_w = (1. - blend) * w * value + blend * ((w - rest_w) * value + rest_w / 2.);
                if native_slider.is_some() {
                    fill_w = if s.rtl {
                        w - (2. * (w - fill_w)).round() / 2.
                    } else {
                        (2. * fill_w).round() / 2.
                    };
                }
            }
            let fill = if s.rtl {
                [x + w - fill_w, track[1], fill_w, track[3]]
            } else {
                [x, track[1], fill_w, track[3]]
            };
            let thumb = native_slider
                .map(|(r, _)| r)
                .unwrap_or([cx - tw / 2., ty, tw, th]);
            let radius = track[3] / 2.;
            l.track = Some(track);
            l.thumb = Some(thumb);
            q("track", track, radius, n(oa), 1.)?;
            if fill[2] > 0. {
                if !window_active {
                    for (i, c) in [n(oa), n(0.0470588244497776)].into_iter().enumerate() {
                        q(
                            &format!("fill-inactive-{i}"),
                            fill,
                            radius,
                            c,
                            if s.enabled { 1. } else { 0.5 },
                        )?;
                    }
                } else if s.enabled {
                    for (i, c) in [a(1.), n(oa), a(0.5), a(0.5)].into_iter().enumerate() {
                        q(&format!("fill-{i}"), fill, radius, c, 1.)?;
                    }
                } else {
                    q("fill-disabled", fill, radius, n(oa), 0.25)?;
                }
                if standard && window_active && s.enabled && s.tracking && s.pressed {
                    q("fill-press", fill, radius, n(oa), 1.)?;
                }
            }
            let z = (if s.enabled { 1. } else { 0.5 }) * (1. - p.thumb_material);
            let dark = s.scheme == Scheme::Dark;
            let shadows = if dark {
                [(6., 3., 0.04451236540953556), (1., 1., 0.06632307068543485)]
            } else {
                [(4., 3., 0.), (2., 1., 0.07773755939056767)]
            };
            for (i, (_, dy, alpha)) in shadows.into_iter().enumerate() {
                if alpha == 0. {
                    continue;
                }
                q(
                    if i == 0 {
                        "thumb-shadow-wide"
                    } else {
                        "thumb-shadow-tight"
                    },
                    [thumb[0], ty + dy * tk, tw, th],
                    th / 2.,
                    [0., 0., 0., alpha],
                    z,
                )?;
            }
            let body = if dark { 0.9531050324440002 } else { 1. };
            q("thumb", thumb, th / 2., [body, body, body, 1.], z)?;
            if p.thumb_material > 0. {
                l.glass = Some(OpticalLayer {
                    rect: thumb,
                    radius: th.min(tw) / 2.,
                    profile: Style::SliderThumb,
                    pressed: s.pressed,
                    opacity: p.thumb_material,
                });
            }
        }
        Kind::Button => {
            l.glass = Some(OpticalLayer {
                rect: o.rect,
                radius: native_button_radius(h)?.min(w / 2.),
                profile: if !s.enabled && s.style == Style::Prominent {
                    Style::Regular
                } else {
                    s.style
                },
                pressed: s.pressed,
                opacity: 1.,
            });
        }
        Kind::Dropdown => {
            if p.visible {
                let mw = o.menu_width;
                let (separators, origin, separator_color) =
                    native_menu.unwrap_or((&[], None, None));
                let mh = o.row_height * s.count as f64 + 10. - 13. * separators.len() as f64;
                let [px, py] =
                    origin.unwrap_or([if s.rtl { x + w - mw } else { x }, y + h + o.menu_gap]);
                let visible_h = native_menu_viewport.map_or(mh, |v| v.0);
                let r = [px, py, mw, visible_h];
                l.popup = Some(r);
                if let Some((_, _, up, down, clip)) = native_menu_viewport {
                    l.menu_clip = Some([px, py + if up { 24. } else { 0. }, mw, clip]);
                    for (direction, shown, dy) in [(true, up, 0.), (false, down, visible_h - 24.)] {
                        if shown {
                            l.menu_scroll_arrows.push(MenuScrollArrow {
                                up: direction,
                                rect: [px, py + dy, mw, 24.],
                                glyph: [px + ((mw - 13.) / 2.).floor(), py + dy + 8., 13., 8.],
                            });
                        }
                    }
                }
                l.glass = Some(OpticalLayer {
                    rect: r,
                    radius: 12_f64.min(mw / 2.).min(visible_h / 2.),
                    profile: Style::Menu,
                    pressed: false,
                    opacity: p.opacity,
                });
                let mut top = py
                    + 5.
                    + native_menu_viewport.map_or(
                        0.,
                        |(_, offset, up, _, _)| if up { 24. - offset } else { -offset },
                    );
                for i in 0..s.count {
                    let sep = separators.contains(&i);
                    let rh = if sep { 11. } else { o.row_height };
                    if native_menu.is_none() {
                        top = py + 5. + i as f64 * o.row_height;
                    }
                    l.items.push([px + 5., top, mw - 10., rh]);
                    if sep {
                        let line = [px + 16., top + 5., mw - 32., 1.];
                        l.menu_separators.push((i, line));
                        if let Some(color) = separator_color {
                            q(&format!("menu-separator-{i}"), line, 0., color, 1.)?;
                        }
                    }
                    top += rh;
                }
                if let Some(i) = s.highlight.filter(|i| !separators.contains(i)) {
                    q(
                        "menu-highlight",
                        l.items[i],
                        7.,
                        if s.scheme == Scheme::Dark {
                            [
                                0.09020001450005832,
                                0.413474287014596,
                                0.9011678930430325,
                                1.,
                            ]
                        } else {
                            [0.03922000527381897, 0.5098000168800354, 1., 1.]
                        },
                        1.,
                    )?;
                }
            }
        }
    }
    Ok(l)
}
pub fn hit_test(l: &ControlLayout, p: Vec2) -> Result<Input> {
    if !p.into_iter().all(f64::is_finite) {
        return Err(Error("invalid hit point"));
    }
    let hit = |b: Rect| p[0] >= b[0] && p[0] <= b[0] + b[2] && p[1] >= b[1] && p[1] <= b[1] + b[3];
    let position = l.thumb.map(|b| {
        let edge = if l.kind.is_toggle() { 0. } else { b[2] / 2. };
        let travel = l.rect[2] - 2. * edge;
        let v = if travel == 0. {
            0.5
        } else {
            (p[0] - l.rect[0] - edge) / travel
        };
        if l.rtl {
            1. - v
        } else {
            v
        }
    });
    if position.is_some_and(|v| !v.is_finite()) {
        return Err(Error("invalid slider travel"));
    }
    Ok(Input {
        inside: if l.kind.is_toggle() {
            p[0] >= l.rect[0]
                && p[0] < l.rect[0] + l.rect[2]
                && p[1] >= l.rect[1]
                && p[1] < l.rect[1] + l.rect[3]
        } else {
            hit(l.rect) || l.popup.is_some_and(hit) || l.thumb.is_some_and(hit)
        },
        index: if l.menu_clip.is_none_or(|r| {
            p[0] >= r[0] && p[0] < r[0] + r[2] && p[1] >= r[1] && p[1] < r[1] + r[3]
        }) {
            l.items
                .iter()
                .enumerate()
                .find(|(i, b)| hit(**b) && !l.menu_separators.iter().any(|(j, _)| i == j))
                .map(|(i, _)| i)
        } else {
            None
        },
        thumb: l.thumb.is_some_and(hit),
        position,
        travel: l.thumb.map(|b| {
            if l.kind.is_toggle() {
                l.rect[2]
            } else {
                l.rect[2] - b[2]
            }
        }),
        value: None,
        animate: false,
    })
}
fn decode_hex(h: &str) -> Result<Vec<u8>> {
    (0..h.len())
        .step_by(2)
        .map(|i| u8::from_str_radix(&h[i..i + 2], 16).map_err(|_| Error("invalid control capture")))
        .collect()
}
// Lossless preparation of the finite source-owned capture catalogs. Each
// invocation gets owned bytes; no mutable optical inputs or results are cached.
fn capture_template(hex: &'static str, menu: bool) -> Result<Vec<u8>> {
    type Catalog = Vec<(&'static str, Result<Vec<u8>>)>;
    static BUTTONS: std::sync::OnceLock<Catalog> = std::sync::OnceLock::new();
    static MENUS: std::sync::OnceLock<Catalog> = std::sync::OnceLock::new();
    let (cache, table) = if menu {
        (&MENUS, evidence::MENU_REPLAY_TEMPLATES)
    } else {
        (&BUTTONS, evidence::BUTTON_CAPTURES)
    };
    cache
        .get_or_init(|| table.iter().map(|(_, h)| (*h, decode_hex(h))).collect())
        .iter()
        .find(|(h, _)| *h == hex)
        .ok_or(Error("missing control capture template"))?
        .1
        .clone()
}
/// Native menu scalar family and independently captured same-input replay packing.
/// Only finite measured endpoints establish native provenance. The general-size
/// continuation and selected source scale are explicit bounded assumptions.
#[derive(Clone, Copy, Debug)]
pub struct MenuFilterScalars {
    pub d: f64,
    pub radius: f64,
    pub inner_amount: f64,
    pub inner_height: f64,
    pub outer_amount: f64,
    pub outer_height: f64,
    pub shadow_amount: f64,
    pub shadow_height: f64,
    pub shadow_blur_radius: f64,
    pub shadow_opacity: f32,
    pub shadow_vibrancy: f32,
    pub sdr_shadow: f32,
    pub shadow_base_alpha: f32,
    pub bleed_amount: f64,
    pub bleed_height: f64,
    pub bleed_blur_radius: f64,
    pub bleed_opacity: f32,
    pub blur_distance: f64,
}
pub fn menu_filter_scalars(scheme: Scheme, size: Vec2) -> Result<MenuFilterScalars> {
    if !size.into_iter().all(|v| (4. ..=16384.).contains(&v)) {
        return Err(Error("invalid logical menu size"));
    }
    let d = size[0].min(size[1]);
    let dark = scheme == Scheme::Dark;
    let radius = ((d + 8.) / 42.).clamp(4. / 3., 4.);
    let v = clamp((d - 64.) / 96.);
    let z = clamp((d - 48.) / 112.);
    let sdr_shadow = 0.24_f32 * (radius / 4.) as f32;
    Ok(MenuFilterScalars {
        d,
        radius,
        inner_amount: (-60_f64).max(-0.8 * d),
        inner_height: 20_f64.min(0.25 * d),
        outer_amount: 0.2 * d,
        outer_height: 0.125 * d,
        shadow_amount: 75_f64.min(0.625 * d),
        shadow_height: 0.4 * d,
        shadow_blur_radius: if v > 0. { 40. } else { 0. },
        shadow_opacity: ((if dark { 0.4 } else { 0.5 }) - z * (if dark { 0.15 } else { 0.25 }))
            as f32,
        shadow_vibrancy: v as f32,
        sdr_shadow,
        shadow_base_alpha: sdr_shadow + if dark { 0. } else { 0.12_f32 },
        bleed_amount: 0.35 * d,
        bleed_height: 0.35 * d,
        bleed_blur_radius: if v > 0. { 0.7 * d } else { 0. },
        bleed_opacity: (v * if dark { 0.8 } else { 0.5 }) as f32,
        blur_distance: -0.5 * d,
    })
}
/// Native offscreen replay template with independently computed active lanes.
/// The SDF prefix and source-dependent displacement are not reconstructed.
pub fn menu_replay_bytes(
    scheme: Scheme,
    size: Vec2,
    selected_surface_scale: f64,
) -> Result<Vec<u8>> {
    let q = menu_filter_scalars(scheme, size)?;
    if !(selected_surface_scale > 0. && selected_surface_scale <= 1.) {
        return Err(Error("invalid menu source scale"));
    }
    let hex = evidence::MENU_REPLAY_TEMPLATES
        .iter()
        .find(|(s, _)| *s == scheme_name(scheme))
        .ok_or(Error("missing menu replay"))?
        .1;
    let mut bytes = capture_template(hex, true)?;
    let f = |b: &mut [u8], i: usize, x: f32| b[48 + i..52 + i].copy_from_slice(&x.to_le_bytes());
    let h = |b: &mut [u8], i: usize, x: f32| {
        b[48 + i..50 + i]
            .copy_from_slice(&crate::output_color::half_bits(f64::from(x)).to_le_bytes())
    };
    let factor = selected_surface_scale as f32 * 1.6_f32;
    let aux = |r: f64, o: f32| {
        if o == 0. {
            0.
        } else {
            r as f32 * 0.5_f32 * factor
        }
    };
    for (i, x) in [
        (16, q.inner_amount),
        (20, 1. / q.inner_height),
        (24, q.outer_amount),
        (28, 1. / q.outer_height),
        (48, q.bleed_amount),
        (52, 1. / q.bleed_height),
        (56, q.shadow_amount),
        (60, 1. / q.shadow_height),
    ] {
        f(&mut bytes, i, x as f32);
    }
    f(
        &mut bytes,
        40,
        crate::observed_blur_word(q.radius as f32, 1., selected_surface_scale as f32)?,
    );
    f(&mut bytes, 44, aux(q.bleed_blur_radius, q.bleed_opacity));
    f(&mut bytes, 72, aux(q.shadow_blur_radius, q.shadow_opacity));
    f(&mut bytes, 152, q.shadow_vibrancy);
    f(&mut bytes, 156, q.shadow_base_alpha);
    h(&mut bytes, 168, q.blur_distance as f32);
    h(&mut bytes, 180, q.bleed_opacity);
    h(&mut bytes, 190, q.shadow_opacity);
    let dark = scheme == Scheme::Dark;
    let words = crate::public::native_face_words(
        if dark { 0.5 } else { 1. },
        0.,
        if dark { 1. } else { 1.8 },
        [0., 0., 0., q.shadow_base_alpha],
    )?;
    for (i, w) in words.into_iter().flatten().enumerate() {
        bytes[176 + i * 2..178 + i * 2].copy_from_slice(&w.to_le_bytes());
    }
    Ok(bytes)
}
/// Same-input native menu replay with host remapped source extent, not a live
/// native popup binding. Exact source mapping and compositor remain host-owned.
pub fn menu_optics(scheme: Scheme, size: Vec2, source_rect: Rect, edr: f64) -> Result<Binding> {
    if !rect_ok(source_rect) || !edr.is_finite() || edr < 0. {
        return Err(Error("invalid menu optical context"));
    }
    let bytes = menu_replay_bytes(scheme, size, 0.25)?;
    let mut b = native_filter::decode(&bytes, native_filter::Layout::Sdf264, edr)?;
    b.uniforms.displacement_matrix = [1. / source_rect[2], 0., 0., -1. / source_rect[3]];
    Ok(b)
}
/// Measured slider lift CAFilter graph with bounded producer assumptions.
pub fn slider_thumb_optics(
    scheme: Scheme,
    size: Vec2,
    source_rect: Rect,
    edr: f64,
) -> Result<Binding> {
    if !rect_ok(source_rect)
        || !size.into_iter().all(|v| v.is_finite() && v > 0.)
        || !edr.is_finite()
        || edr < 0.
    {
        return Err(Error("invalid slider lift operands"));
    }
    let d = size[0].min(size[1]);
    let mut b = menu_optics(scheme, [90., 82.], source_rect, edr)?;
    let u = &mut b.uniforms;
    u.inner_amount = -0.5 * d;
    u.inner_height = 0.18 * d;
    u.outer_amount = 0.;
    u.outer_height = 1.;
    u.outer_start = -1.;
    u.outer_end = -0.5;
    u.blur_word = f64::from(crate::observed_blur_word(2., 1., 1.)?);
    u.shadow_amount = 0.25 * d;
    u.shadow_height = 1e-6;
    u.shadow_distance_offset = 0.;
    u.shadow_coverage_scale = 1. / 8.;
    u.shadow_blur_word = 0.;
    u.shadow_face_opacity = 0.;
    u.shadow_base_alpha = f64::from(1.08_f32);
    u.face_opacity = 1.;
    u.outer_opacity = 0.;
    u.blur_weights = [0., -0.25, -0.35009765625, -0.199951171875];
    u.blur_distances = [-10., 0., 0., 0.];
    u.complex = true;
    let face = crate::public::native_face_words(1., 0.1, 1., [0.; 4])?;
    // Actual native linear-context half words, identical across the held
    // slider and toggle captures. No unverified color producer is implied.
    let shadow = [
        [0xad1f, 0x0064, 0x8064, 0x35c1],
        [0x8007, 0xad1f, 0x001d, 0x3713],
        [0x0045, 0x8046, 0xad1f, 0x386b],
    ];
    let half = |w: u16| {
        let sign = if w & 0x8000 != 0 { -1. } else { 1. };
        let e = ((w >> 10) & 31) as i32;
        let m = f64::from(w & 1023);
        sign * if e == 0 {
            m * 2_f64.powi(-24)
        } else {
            (1024. + m) * 2_f64.powi(e - 25)
        }
    };
    u.face_rows = face.map(|r| r.map(half));
    u.shadow_rows = shadow.map(|r| r.map(half));
    u.shadow_opacity = half(crate::output_color::half_bits(f64::from(0.18_f32)));
    u.composite = crate::air_material::Composite {
        holding_opacity: 1.,
        holding_start: -1.,
        holding_end: -0.5,
        holding_white: half(crate::output_color::half_bits(f64::from(0.97_f32))),
        edr,
        ..Default::default()
    };
    b.shadow_offset = [0., -7.];
    b.bytes.clear();
    b.bleed = crate::air_optics::Bleed {
        rows: [[1., 0., 0., 0.], [0., 1., 0., 0.], [0., 0., 1., 0.]],
        darken: if scheme == Scheme::Light {
            [1., 0.]
        } else {
            [-1., 1.]
        },
        amount: 0.,
        height: 1.,
        blur_word: 0.,
        start: 1.,
        end: 0.,
        opacity: 0.,
    };
    Ok(b)
}
fn slider_thumb_foreground(
    size: Vec2,
    source_rect: Rect,
    edr: f64,
) -> crate::air_foreground::Uniforms {
    let h = size[1];
    let angle = -std::f64::consts::PI / 12.;
    crate::air_foreground::Uniforms {
        displacement_matrix: [1. / source_rect[2], 0., 0., -1. / source_rect[3]],
        refraction_amount: 0.,
        refraction_inv_height: 0.,
        refraction_offset: 0.,
        refraction_angle: [1., 0.],
        aberration_amount: h / 19.,
        aberration_inv_height: 0.,
        aberration_offset: h / 1.8,
        aberration_angle: [angle.cos(), angle.sin()],
        edge_start: -h * 0.2,
        edge_end: 0.,
        edge_opacity_start: 1.,
        edge_opacity_end: 0.,
        edr,
    }
}
/// Qualified settled face descriptors on ordinary 2x wrappers. Geometry
/// outside the four observed intrinsic heights and dynamic branch history
/// are not admitted. Source notification is explicitly supplied by the host.
#[derive(Clone, Copy, Debug)]
pub struct ControlWrapperAppearance {
    pub notification: f32,
    pub target: f32,
    pub branch: Scheme,
    pub active: bool,
    pub face: native_filter::Matrix,
    pub shadow: native_filter::Matrix,
    pub bleed: native_filter::Matrix,
    pub raw_shadow_alpha: f32,
    pub clamp: f32,
    pub scalars: crate::public::NativeMaterialScalars,
}
pub fn control_wrapper_appearance(
    scheme: Scheme,
    active: bool,
    size: Vec2,
    feedback: ControlWrapperFeedback,
) -> Result<ControlWrapperAppearance> {
    if !size.into_iter().all(f64::is_finite)
        || size[0] < size[1]
        || size[0] > 200.
        || ![16., 20., 24., 28.].contains(&size[1])
        || !feedback.fresh_mount
        || !feedback.settled
        || !feedback.context_gamma.is_finite()
        || feedback.context_gamma <= 0.
    {
        return Err(Error(
            "expected settled fresh-mount wrapper and explicit finite Context gamma",
        ));
    }
    let q = crate::backdrop_feedback::native_backdrop_observer_target(feedback.notification)?;
    let light = q
        >= if scheme == Scheme::Dark {
            29. / 32.
        } else {
            7. / 32.
        };
    let branch = if light { Scheme::Light } else { Scheme::Dark };
    let white = if active {
        ((f64::from(q) + 0.45) as f32).clamp(0.45, if light { 1.03 } else { 0.9 })
    } else {
        ((f64::from(q) + if light { 0.4 } else { 0.5 }) as f32)
            .clamp(0.5, if light { 0.97 } else { 0.9 })
    };
    let black = if active {
        (q - 0.15f32).clamp(0.1, 0.85)
    } else {
        (q - if light { 0.2f32 } else { 0.15f32 - 0.05f32 }).clamp(0.1, 0.8)
    };
    let alpha = if light {
        let t = f64::from((f64::from(q) - 0.3) as f32) / 0.7;
        (0.25f32 + ((1. - t) as f32) * (0.6f32 - 0.25f32)).clamp(0.25, 0.6)
    } else {
        (0.25f32 + (f64::from(q) * 5. / 14.) as f32).clamp(0.25, 0.5)
    };
    let raw_shadow_alpha = if light {
        let (lo, hi, a, b) = (0.4f32, 0.95f32, 0.3f32, 0.18f32);
        if q > hi {
            0.05
        } else {
            let t = f64::from(q - lo) / f64::from(hi - lo);
            (b + ((1. - t) * f64::from(a - b)) as f32).clamp(0.18, 0.3)
        }
    } else {
        0.
    };
    let scalars = crate::public::native_material_scalars(
        crate::public::Style::Regular,
        branch,
        if active {
            crate::public::ContainerMaterialProfile::Active
        } else {
            crate::public::ContainerMaterialProfile::Inactive
        },
        size[1],
        size[1],
        2.,
    )?;
    let matrix = |w, b, s, a, white_fill| {
        let c = if white_fill { a } else { 0. };
        native_filter::Matrix {
            white: w,
            black: b,
            saturation: s,
            premultiplied_fill: [c, c, c, a],
        }
    };
    let face = matrix(white, black, 1., alpha, light);
    let shadow = matrix(
        if light { 1. } else { 0.5 },
        0.,
        if light { 1.8 } else { 1. },
        raw_shadow_alpha + scalars.filter.sdr_shadow_opacity as f32,
        false,
    );
    let bleed = matrix(
        if light { 1. } else { 0.5 },
        if light { 0.9 } else { 0. },
        if light { 1.2 } else { 1. },
        0.,
        false,
    );
    Ok(ControlWrapperAppearance {
        notification: feedback.notification,
        target: q,
        branch,
        active,
        face,
        shadow,
        bleed,
        raw_shadow_alpha,
        clamp: crate::window_appearance::native_window_face_clamp(white)?,
        scalars,
    })
}
#[derive(Clone, Copy, Debug)]
pub struct ControlWrapperFeedbackContext {
    pub size: Vec2,
    pub source_rect: Rect,
    pub source_dimensions: [u32; 2],
    pub edr: f64,
    pub selected_surface_scale: f64,
    pub active: bool,
    pub feedback: ControlWrapperFeedback,
}
/// Compose settled wrapper appearance with the existing complete resolved
/// material writer. This is a portable logical remap, not native resource
/// or prefix reconstruction.
pub fn control_wrapper_feedback_optics(
    scheme: Scheme,
    c: ControlWrapperFeedbackContext,
) -> Result<(Binding, ControlWrapperAppearance)> {
    let a = control_wrapper_appearance(scheme, c.active, c.size, c.feedback)?;
    if !rect_ok(c.source_rect) {
        return Err(Error("invalid wrapper logical source rectangle"));
    }
    let p = a.scalars.filter;
    let q = native_filter::Inputs {
        source_dimensions: c.source_dimensions,
        transform_scale: 1.,
        selected_surface_scale: c.selected_surface_scale,
        blur_radius: p.blur_radius,
        bleed_opacity: p.bleed_opacity,
        bleed_blur_radius: p.bleed_blur_radius,
        shadow_opacity: p.shadow_opacity,
        shadow_blur_radius: p.shadow_blur_radius,
        shadow_offset: [0., if c.active { 8. } else { 0. }],
        face: a.face,
        shadow: a.shadow,
        bleed: a.bleed,
        bleed_darken: a.branch == Scheme::Light,
        holding_tone_enabled: a.scalars.sdr_holding_tone_enabled,
        clamp: f64::from(a.clamp),
        gamma: f64::from(c.feedback.context_gamma),
        debug_clamp_override: 0.,
        resolved_auxiliary_blur_words: Some([0., 0.]),
    };
    let words =
        native_filter::BindingWordsV1::unpack(&[0; 224], native_filter::BindingLayoutV1::Base224)?;
    let mut b = native_filter::resolve_window_material_binding(&words, c.edr, q, a.scalars)?;
    b.uniforms.displacement_matrix = [1. / c.source_rect[2], 0., 0., -1. / c.source_rect[3]];
    if !b
        .uniforms
        .displacement_matrix
        .into_iter()
        .all(f64::is_finite)
    {
        return Err(Error("wrapper logical mapping exhausted"));
    }
    b.bytes.clear();
    Ok((b, a))
}

// Actual active control fragment bindings qualify the same extended-white
// and linear-premultiplied appearance matrix writer used by window glass.
fn control_appearance_rows(face: native_filter::Matrix) -> Result<[[f64; 4]; 3]> {
    let fill = face.premultiplied_fill;
    if !fill.iter().all(|x| (0. ..=1.).contains(x)) || fill[..3].iter().any(|x| *x > fill[3]) {
        return Err(Error("invalid resolved control face fill"));
    }
    let matrix =
        crate::public::native_window_affine_matrix(face.white, face.black, face.saturation)?;
    let half = |x: f32| {
        let w = crate::output_color::half_bits(f64::from(x));
        let sign = if w & 0x8000 != 0 { -1. } else { 1. };
        let e = ((w >> 10) & 31) as i32;
        let m = f64::from(w & 1023);
        sign * if e == 0 {
            m * 2_f64.powi(-24)
        } else {
            (1024. + m) * 2_f64.powi(e - 25)
        }
    };
    let scale = 1. - fill[3];
    Ok(std::array::from_fn(|i| {
        std::array::from_fn(|j| {
            let v = matrix[i * 5 + [0, 1, 2, 4][j]] * scale;
            half(if j == 3 { v + fill[i] } else { v })
        })
    }))
}

/// Owned .glassEffect wrapper graph; explicit face witness, not adaptive selection.
pub fn control_wrapper_optics(scheme: Scheme, size: Vec2, sr: Rect, edr: f64) -> Result<Binding> {
    let mut b = menu_optics(scheme, size, sr, edr)?;
    let dark = scheme == Scheme::Dark;
    let u = &mut b.uniforms;
    let a = if dark {
        0.4620535969734192_f32
    } else {
        0.46875
    };
    let rgb = if dark { 0. } else { a };
    u.face_rows = control_appearance_rows(native_filter::Matrix {
        white: if dark { 0.9 } else { 1.0125 },
        black: if dark { 0.44375 } else { 0.4125 },
        saturation: 1.,
        premultiplied_fill: [rgb, rgb, rgb, a],
    })?;
    let shadow_alpha = if dark {
        0.08_f32
    } else {
        0.2645454704761505_f32 + 0.08_f32
    };
    u.shadow_rows = control_appearance_rows(native_filter::Matrix {
        white: if dark { 0.5 } else { 1. },
        black: 0.,
        saturation: if dark { 1. } else { 1.8 },
        premultiplied_fill: [0., 0., 0., shadow_alpha],
    })?;
    u.shadow_coverage_scale = 1. / 24.;
    u.shadow_opacity = if dark { 0.39990234375 } else { 0.5 };
    u.shadow_face_opacity = 0.;
    u.shadow_base_alpha = f64::from(shadow_alpha);
    u.composite.clamp_limit = if dark { 1. } else { 1.0283203125 };
    u.composite.holding_opacity = 1.;
    u.composite.holding_white = 0.97021484375;
    b.shadow_offset = [0., -8.];
    b.bytes.clear();
    Ok(b)
}
/// Native toolbar platter witness at 36pt; general dimensions and adaptive face are bounded.
pub fn toolbar_wrapper_optics(size: Vec2, sr: Rect, edr: f64) -> Result<Binding> {
    toolbar_wrapper_optics_activity(size, sr, edr, true)
}
fn toolbar_wrapper_optics_activity(
    size: Vec2,
    sr: Rect,
    edr: f64,
    active: bool,
) -> Result<Binding> {
    let mut b = control_wrapper_optics(Scheme::Dark, size, sr, edr)?;
    let admitted = active && size[1] == 36. && [184.5, 280.5, 318.].contains(&size[0]);
    if admitted {
        b.uniforms.shadow_coverage_scale = f64::from(1_f32 / 24.);
    } else {
        b.uniforms.shadow_rows = control_appearance_rows(native_filter::Matrix {
            white: 0.5,
            black: 0.,
            saturation: 1.,
            premultiplied_fill: [0.; 4],
        })?;
    }
    let words = crate::public::native_face_words(0.5676470398902893, 0.1, 1.3, [0.; 4])?;
    let half = |w: u16| {
        let sign = if w & 0x8000 != 0 { -1. } else { 1. };
        let e = ((w >> 10) & 31) as i32;
        let m = f64::from(w & 1023);
        sign * if e == 0 {
            m * 2_f64.powi(-24)
        } else {
            (1024. + m) * 2_f64.powi(e - 25)
        }
    };
    b.uniforms.face_rows = words.map(|r| r.map(half));
    b.uniforms.blur_word = f64::from(crate::observed_blur_word(
        2. / 3.,
        1.,
        if admitted { 0.5 } else { 0.25 },
    )?);
    Ok(b)
}
pub fn optics(
    profile: Style,
    scheme: Scheme,
    pressed: bool,
    source_rect: Rect,
    edr: f64,
) -> Result<(Binding, bool)> {
    if !rect_ok(source_rect) || !edr.is_finite() || edr < 0. {
        return Err(Error("invalid control optical context"));
    }
    if profile == Style::ToolbarWrapper {
        return Ok((
            toolbar_wrapper_optics([184.5, 36.], source_rect, edr)?,
            false,
        ));
    }
    if profile == Style::ControlWrapper {
        return Ok((
            control_wrapper_optics(scheme, [169.5, 24.], source_rect, edr)?,
            false,
        ));
    }
    if profile == Style::SliderThumb {
        return Ok((
            slider_thumb_optics(scheme, [25., 20.], source_rect, edr)?,
            false,
        ));
    }
    if profile == Style::Menu {
        return Ok((menu_optics(scheme, [90., 82.], source_rect, edr)?, false));
    }
    let key = format!("{}-{}", profile.name(), scheme_name(scheme));
    let capture = format!("{key}-{pressed}");
    let (mut b, captured) = if let Some((_, hex)) = evidence::BUTTON_CAPTURES
        .iter()
        .find(|(k, _)| *k == capture)
    {
        let mut bytes = capture_template(hex, false)?;
        let o = 48;
        for (h, f, v) in [(180, 52, 1_f32), (190, 76, 0_f32)] {
            if u16::from_le_bytes(bytes[o + h..o + h + 2].try_into().unwrap()) == 0
                && !f32::from_le_bytes(bytes[o + f..o + f + 4].try_into().unwrap()).is_finite()
            {
                bytes[o + f..o + f + 4].copy_from_slice(&v.to_le_bytes());
            }
        }
        (
            native_filter::decode(&bytes, native_filter::Layout::Sdf264, edr)?,
            true,
        )
    } else {
        let (mut uniforms, bleed, shadow_offset) =
            evidence::projected(&key).ok_or(Error("missing projected control graph"))?;
        uniforms.composite.edr = edr;
        (
            Binding {
                bytes: vec![],
                uniforms,
                bleed,
                shadow_offset,
                source_dimensions: None,
            },
            false,
        )
    };
    b.uniforms.displacement_matrix = [1. / source_rect[2], 0., 0., -1. / source_rect[3]];
    Ok((b, captured))
}
/// Project the measured five size profiles onto the normal-size binding.
pub fn button_size_optics(
    profile: Style,
    scheme: Scheme,
    pressed: bool,
    size: Vec2,
    sr: Rect,
    edr: f64,
) -> Result<(Binding, bool)> {
    let (mut b, captured) = optics(profile, scheme, pressed, sr, edr)?;
    if size.iter().any(|x| !x.is_finite() || *x <= 0.) {
        return Err(Error("invalid button size"));
    }
    let d = size[0].min(size[1]);
    if d != 24. {
        b.bytes.clear();
    }
    if ![13., 20., 24., 28., 36.].contains(&d) || d == 24. {
        return Ok((b, captured && d == 24.));
    }
    let clear = profile == Style::Clear;
    let recip = |h: f64| 1. / f64::from((1. / h) as f32);
    b.uniforms.inner_amount = f64::from(((if clear { -1. } else { -0.8 }) * d) as f32);
    b.uniforms.inner_height = recip((if clear { 0.36 } else { 0.25 }) * d);
    b.uniforms.outer_amount = f64::from((0.2 * d) as f32);
    b.uniforms.outer_height = recip(0.125 * d);
    b.uniforms.shadow_amount = f64::from((0.625 * d) as f32);
    b.uniforms.shadow_height = recip(0.4 * d);
    b.uniforms.blur_distances = [-0.5 * d, -1., 0., 0.];
    if !clear {
        b.bleed.amount = f64::from((0.35 * d) as f32);
        b.bleed.height = recip(0.35 * d);
    }
    // Not a captured ABI after modifying the resolved operands.
    b.bytes.clear();
    Ok((b, false))
}
/// Apply a current host-resolved adaptive face to the captured button template.
/// No automatic native feedback or interpolation is inferred. Other operands
/// retain the original button_size_optics geometry and source contract.
pub fn button_resolved_face_optics(
    profile: Style,
    scheme: Scheme,
    pressed: bool,
    size: Vec2,
    sr: Rect,
    edr: f64,
    face: native_filter::Matrix,
) -> Result<Binding> {
    if !matches!(profile, Style::Regular | Style::Clear | Style::Prominent) {
        return Err(Error("expected button material"));
    }
    let (mut b, _) = button_size_optics(profile, scheme, pressed, size, sr, edr)?;
    b.uniforms.face_rows = control_appearance_rows(face)?;
    // Resolved fields no longer represent an unmodified captured ABI.
    b.bytes.clear();
    Ok(b)
}
pub fn glass_segment_layer_matrix(scheme: Scheme, role: &str) -> Result<Option<([f32; 20], f64)>> {
    let index = match role {
        "base" => 0,
        "base-2" | "selected-inactive-1" => 1,
        "selected-1" | "selected-inactive-0" | "press" | "press-2" => 0,
        _ if role.starts_with("divider-") => 0,
        _ => return Ok(None),
    };
    let (mut m, _, c) = wrapped_control_matrix(Kind::GlassSegmented, scheme, index)?;
    if matches!(
        role,
        "selected-1" | "selected-inactive-0" | "press" | "press-2"
    ) || role.starts_with("divider-")
    {
        m[18] = 0.08;
    }
    Ok(Some((m, c)))
}
fn control_layer_matrix(
    kind: Kind,
    scheme: Scheme,
    role: &str,
) -> Result<Option<([f32; 20], f64)>> {
    if kind == Kind::GlassSegmented {
        return glass_segment_layer_matrix(scheme, role);
    }
    if kind != Kind::GlassToggle
        || !matches!(
            role,
            "toggle-off" | "toggle-on-1" | "toggle-inactive-1" | "toggle-press"
        )
    {
        return Ok(None);
    }
    let (mut m, _, c) = wrapped_control_matrix(Kind::GlassToggle, scheme, 0)?;
    m[18] = if role == "toggle-inactive-1" && scheme == Scheme::Light {
        0.04
    } else {
        0.08
    };
    Ok(Some((m, c)))
}
/// Captured vibrant-color matrices; exact private masks remain host supplied.
/// Ordered native baseline CAFilter matrices; host owns their masks and compositing.
pub fn wrapped_control_matrix(
    kind: Kind,
    scheme: Scheme,
    index: usize,
) -> Result<([f32; 20], Option<bool>, f64)> {
    let a: &[(&str,Option<bool>,f64)]=match (kind,scheme) {
        (Kind::GlassSegmented,Scheme::Dark)=>&[
            ("0000803f0000000000000000000000000000803f000000000000803f00000000000000000000803f00000000000000000000803f000000000000803f0000000000000000000000000ad7a33d00000000",Some(true),1.0),
            ("b24b4c3fa4f42dbf09528cbd000000003433733f67cd4ebefa1fa43eb17e8cbd000000003433733fcbde4ebe63ec2dbfe3706e3f000000003533733f0000000000000000000000008fc2f53c00000000",Some(true),0.0),
            ("0000803f0000000000000000000000000000803f000000000000803f00000000000000000000803f00000000000000000000803f000000000000803f0000000000000000000000000ad7a33d00000000",Some(true),1.0),
            ("0000803f0000000000000000000000000000803f000000000000803f00000000000000000000803f00000000000000000000803f000000000000803f0000000000000000000000003333733f00000000",Some(true),1.0),
            ("0000803f0000000000000000000000000000803f000000000000803f00000000000000000000803f00000000000000000000803f000000000000803f0000000000000000000000000ad7a33d00000000",Some(true),1.0),
            ("0000803f0000000000000000000000000000803f000000000000803f00000000000000000000803f00000000000000000000803f000000000000803f0000000000000000000000003333733f00000000",Some(true),1.0),
            ("7e8c2940121497bfd781f3bd000000009999193ef38eb3be7bf2e83f211ff4bd000000009999193e2aa9b3bef60697bfaa603840000000009999193e0000000000000000000000000000803f00000000",None,1.0),
        ],
        (Kind::GlassSegmented,Scheme::Light)=>&[
            ("0000803f000000000000000000000000000080bf000000000000803f0000000000000000000080bf00000000000000000000803f00000000000080bf0000000000000000000000000ad7233d00000000",Some(true),1.0),
            ("58044f3f12cd24bf5bed84bd0000000000000000d0ea43be1c6fb63e031a85bd00000000000000b334fc43bed2c424bf785d6f3f00000000000000000000000000000000000000008fc2f53c00000000",Some(true),0.0),
            ("0000803f000000000000000000000000000080bf000000000000803f0000000000000000000080bf00000000000000000000803f00000000000080bf0000000000000000000000000ad7a33d00000000",Some(true),1.0),
            ("0000803f000000000000000000000000000080bf000000000000803f0000000000000000000080bf00000000000000000000803f00000000000080bf0000000000000000000000000000803f00000000",Some(true),1.0),
            ("0000803f000000000000000000000000000080bf000000000000803f0000000000000000000080bf00000000000000000000803f00000000000080bf0000000000000000000000000ad7a33d00000000",Some(true),1.0),
            ("0000803f000000000000000000000000000080bf000000000000803f0000000000000000000080bf00000000000000000000803f00000000000080bf0000000000000000000000000000803f00000000",Some(true),1.0),
            ("3ee8993fe02d80bf16d9cebd000000006666663f075f98be9b55ff3e840dcfbd000000006666663f226c98be522780bf270fb33f000000006666663f0000000000000000000000000000803f00000000",None,1.0),
        ],
        (Kind::GlassToggle,Scheme::Dark)=>&[
            ("0000803f0000000000000000000000000000803f000000000000803f00000000000000000000803f00000000000000000000803f000000000000803f0000000000000000000000000ad7a33d00000000",Some(true),1.0),
            ("7e8c2940121497bfd781f3bd000000009999193ef38eb3be7bf2e83f211ff4bd000000009999193e2aa9b3bef60697bfaa603840000000009999193e0000000000000000000000000000803f00000000",None,1.0),
        ],
        (Kind::GlassToggle,Scheme::Light)=>&[
            ("0000803f000000000000000000000000000080bf000000000000803f0000000000000000000080bf00000000000000000000803f00000000000080bf0000000000000000000000000ad7a33d00000000",Some(true),1.0),
            ("3ee8993fe02d80bf16d9cebd000000006666663f075f98be9b55ff3e840dcfbd000000006666663f226c98be522780bf270fb33f000000006666663f0000000000000000000000000000803f00000000",None,1.0),
        ],
        _=>return Err(Error("invalid wrapped control kind")),
    };
    let (hex, aware, clamp) = *a
        .get(index)
        .ok_or(Error("unknown wrapped control matrix"))?;
    let bytes = decode_hex(hex)?;
    let mut m = [0_f32; 20];
    for (i, v) in m.iter_mut().enumerate() {
        *v = f32::from_le_bytes(bytes[i * 4..i * 4 + 4].try_into().unwrap());
    }
    Ok((m, aware, clamp))
}
pub fn slider_thumb_matrix(scheme: Scheme, index: usize) -> Result<[f32; 20]> {
    let hex = match (scheme, index) {
        (_, 0) => "711b0140cdcca4bf4aea04be00000000999919bf6f8184be64aa403fea04b4bd000000007958a8bd5cfe43bef8c224bfae47913f00000000cccc4c3e0000000000000000000000000000803f00000000",
        (Scheme::Dark, 1) => "86c9a43fe61d37bf2aa993bd000000000000403fd0b359bea7e8483f98dd93bd000000000000403f07ce59becb1037bf26c2b63f000000000000403f0000000000000000000000000000803f00000000",
        (Scheme::Light, 1) => "b515a33f5c8f42bf76e09cbd000000000000903f545267be31773d3fe3149dbd000000000000903f8b6c67be408242bfb12eb63f000000000000903f0000000000000000000000000000803f00000000",
        _ => return Err(Error("unknown slider lift matrix")),
    };
    let b = decode_hex(hex)?;
    Ok(std::array::from_fn(|i| {
        f32::from_le_bytes(b[4 * i..4 * i + 4].try_into().unwrap())
    }))
}
pub fn button_matrix(
    style: Style,
    scheme: Scheme,
    pressed: bool,
    role: &str,
) -> Option<([f32; 20], f64)> {
    let k = format!("{}-{}-{pressed}", style.name(), scheme_name(scheme));
    evidence::BUTTON_MATRICES
        .iter()
        .find(|(key, r, _, _)| *key == k && *r == role)
        .map(|(_, _, m, c)| (*m, *c))
}
/// Captured text matrix; disabled dark alpha is measured, light/other styles projected.
pub fn button_text_matrix(state: &State) -> Result<([f32; 20], f64)> {
    state.validate()?;
    if state.kind != Kind::Button {
        return Err(Error("button required"));
    }
    let (mut m, c) = button_matrix(
        if !state.enabled && state.style == Style::Prominent {
            Style::Regular
        } else {
            state.style
        },
        state.scheme,
        state.pressed,
        "text",
    )
    .ok_or(Error("missing button text matrix"))?;
    if !state.enabled {
        m[18] = if state.scheme == Scheme::Dark {
            0.28
        } else {
            0.3
        };
    }
    Ok((m, c))
}
// Authored continuous Gaussian convolution, evaluated on logical sample points.
fn normal_cdf(x: f64) -> f64 {
    let a = x.abs();
    let t = 1. / (1. + 0.2316419 * a);
    let tail = 0.3989422804014327
        * (-0.5 * a * a).exp()
        * t
        * (0.31938153
            + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
    if x >= 0. {
        1. - tail
    } else {
        tail
    }
}
pub fn control_shadow_mask(rect: Rect, sigma: f64, p: Vec2) -> Result<f64> {
    if !rect_ok(rect) || !sigma.is_finite() || sigma <= 0. || !p.into_iter().all(f64::is_finite) {
        return Err(Error("invalid control shadow"));
    }
    let [x, y, w, h] = rect;
    let r = w.min(h) / 2.;
    let dx = p[0] - x - w / 2.;
    let dy = p[1] - y - h / 2.;
    let step = w / 24.;
    if dx.abs() > w / 2. + 8. * sigma || dy.abs() > h / 2. + 8. * sigma {
        return Ok(0.);
    }
    let mut a = 0.;
    for i in 0..24 {
        let u = -w / 2. + (f64::from(i) + 0.5) * step;
        let v = (u.abs() - (w / 2. - r)).max(0.);
        let hh = h / 2. - r + (r * r - v * v).max(0.).sqrt();
        a += (-0.5 * ((dx - u) / sigma).powi(2)).exp() / sigma
            * 0.3989422804014327
            * step
            * (normal_cdf((hh - dy) / sigma) - normal_cdf((-hh - dy) / sigma));
    }
    Ok(clamp(a))
}
fn shadow_sigma(l: &Layer) -> Option<f64> {
    let scale = l.rect[3] / 16.;
    match l.id.as_str() {
        "toggle-thumb-shadow" => Some(l.rect[3] / 10.),
        "thumb-shadow-wide" => Some(if l.scheme == Scheme::Dark {
            6. * scale
        } else {
            4. * scale
        }),
        "thumb-shadow-tight" => Some(if l.scheme == Scheme::Dark {
            scale
        } else {
            2. * scale
        }),
        _ => None,
    }
}
fn control_solid_sample(l: &Layer, p: Vec2) -> Result<Color> {
    if let Some(sigma) = shadow_sigma(l) {
        if let LayerKind::Solid(c) = l.kind {
            let a = control_shadow_mask(l.rect, sigma, p)? * c[3] * l.opacity;
            return Ok([c[0] * a, c[1] * a, c[2] * a, a]);
        }
    }
    l.solid_sample(p)
}
fn over(d: Color, c: Color, o: f64) -> Color {
    std::array::from_fn(|i| c[i] * o + d[i] * (1. - c[3] * o))
}
// Oracle layer order with bounded continuous Gaussian quadrature and host
// soft-light/luma equations, not a private CoreAnimation kernel.
fn menu_selection_color(
    surface: &crate::Surface,
    source: &MipSource,
    b: &Binding,
    sr: Rect,
    p: Vec2,
    tint: Color,
) -> Result<Color> {
    let nodes = [-15. * 3_f64.sqrt(), 0., 15. * 3_f64.sqrt()];
    let weights = [1. / 6., 2. / 3., 1. / 6.];
    let mut rgb = [0.; 3];
    let field = |p: Vec2| {
        surface.shape.field(
            [p[0] - surface.center[0], p[1] - surface.center[1]],
            surface.size,
        )
    };
    for a in 0..3 {
        for c in 0..3 {
            let q = [p[0] + nodes[a], p[1] + nodes[c]];
            let g = field(q)?;
            let sd = field([q[0] + b.shadow_offset[0], q[1] + b.shadow_offset[1]])?.distance;
            let uv = [(q[0] - sr[0]) / sr[2], (q[1] - sr[1]) / sr[3]];
            let sample = source
                .evaluate_background(
                    crate::air_optics::Point {
                        uv,
                        normal: g.normal,
                        distance: g.distance,
                        shadow_distance: sd,
                        coverage: if g.distance <= 0. { 1. } else { 0. },
                        shadow_shape_opacity: 1.,
                    },
                    &b.uniforms,
                    Some(&b.bleed),
                )?
                .rgba;
            let color = over(source.sample(uv, 0.)?, sample, 1.);
            for k in 0..3 {
                rgb[k] += weights[a]
                    * weights[c]
                    * clamp(if color[3] > 0. {
                        color[k] / color[3]
                    } else {
                        0.
                    });
            }
        }
    }
    let l = clamp(0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]);
    let d = if l <= 0.25 {
        ((16. * l - 12.) * l + 4.) * l
    } else {
        l.sqrt()
    };
    Ok(std::array::from_fn(|i| {
        if i == 3 {
            1.
        } else {
            let t = tint[i];
            0.75 * t
                + 0.25
                    * if t <= 0.5 {
                        l - (1. - 2. * t) * l * (1. - l)
                    } else {
                        l + (2. * t - 1.) * (d - l)
                    }
        }
    }))
}
pub fn render_frame(
    l: &ControlLayout,
    source: &MipSource,
    source_rect: Rect,
    view: &Viewport,
    binding: Option<&Binding>,
) -> Result<Vec<Color>> {
    render_frame_impl(l, source, source_rect, view, binding, None)
}

/// Compose the resolved button overlay with the existing optical renderer.
/// Text masks remain host-owned, and all other binding fields are explicit.
pub fn render_frame_with_button_appearance(
    l: &ControlLayout,
    source: &MipSource,
    source_rect: Rect,
    view: &Viewport,
    binding: Option<&Binding>,
    resolved: ResolvedButtonAppearance,
) -> Result<Vec<Color>> {
    let g = l
        .glass
        .as_ref()
        .filter(|g| l.kind == Kind::Button && matches!(g.profile, Style::Regular | Style::Clear))
        .ok_or(Error(
            "resolved appearance requires regular or clear button",
        ))?;
    let a = native_interaction::resolved_appearance(g.pressed, resolved)?;
    render_frame_impl(l, source, source_rect, view, binding, Some(a))
}

// Active toolbar analytic highlight (bounded corner-field candidate).
fn toolbar_highlight_alpha(r: Rect, p: Vec2) -> Result<f64> {
    let [x, y, w, h] = r;
    let (hw, hh) = (w / 2., h / 2.);
    let (lx, ly) = (p[0] - x - hw, y + hh - p[1]);
    if lx.abs() > hw + 1. || ly.abs() > hh + 1. || ly.abs() < hh - 3. && lx.abs() < hw - 29. {
        return Ok(0.);
    }
    let rounded = lx.abs() > hw - 18. * 1.5286649465560913;
    let half = crate::air_optics::nrh;
    let at = |a: f64, b: f64| -> Color {
        let (px, py) = (a - x - hw, y + hh - b);
        let (qx, qy) = (px.abs() - hw, py.abs() - hh);
        let sign = |v: f64| if v >= 0. { 1. } else { -1. };
        let (dist, n) = if !rounded {
            let (a, b) = (half(qx), half(qy));
            (
                a.max(b),
                if a > b {
                    [sign(px), 0.]
                } else {
                    [0., sign(py)]
                },
            )
        } else {
            let k = 18. * 1.5286649465560913;
            let (nx, ny) = (((qx + k) / k).max(0.), ((qy + k) / k).max(0.));
            let rad = nx.hypot(ny);
            let big = nx.max(ny);
            let u = if big > 0. {
                (nx.min(ny) / big).clamp(0., 1.)
            } else {
                0.
            };
            let poly = (((3.1560099124908447 - u * 0.9260540008544922) * u - 3.6412200927734375)
                * u
                + 1.268030047416687)
                * u
                + 0.2685309946537018;
            let rounded = rad + 1. - 1. / (1. - u * u * rad.clamp(0., 1.) * poly);
            let smooth = (nx * 1.5286649465560913 - 0.5286650061607361)
                .max(0.)
                .hypot((ny * 1.5286649465560913 - 0.5286650061607361).max(0.))
                * 0.6541655659675598
                + 0.3458344340324402;
            let axis = if ny > nx { 1. } else { -1. };
            let v = rounded + (smooth - rounded) * (0.5 - axis + axis * u).clamp(0., 1.);
            let (hx, hy) = (qx + 18., qy + 18.);
            let dist = half(half(hx).max(half(hy)).min(0.) + half(k * half(v - 1.)));
            let (ax, ay) = (hx.max(0.), hy.max(0.));
            let len = ax.hypot(ay);
            let n = if len > 0. {
                [ax / len, ay / len]
            } else if hx > hy {
                [1., 0.]
            } else {
                [0., 1.]
            };
            (dist, [sign(px) * half(n[0]), sign(py) * half(n[1])])
        };
        let inv = half(1. / half(n[0] * n[0] + n[1] * n[1]).sqrt());
        [dist, half(n[0] * inv), half(n[1] * inv), 1.]
    };
    let q = at(p[0], p[1]);
    let nd = |v: Color| {
        (-half(v[0]) * half(1. / half(half(v[1] * v[1]) + half(v[2] * v[2])).sqrt())) as f32
    };
    let d = nd(q);
    let dx = if p[0].floor().rem_euclid(2.) == 0. {
        1.
    } else {
        -1.
    };
    let dy = if p[1].floor().rem_euclid(2.) == 0. {
        1.
    } else {
        -1.
    };
    let fw = f64::from((nd(at(p[0] + dx, p[1])) - d).abs() + (nd(at(p[0], p[1] + dy)) - d).abs());
    let a = native_appearance::Highlight {
        field: q,
        key: [1., -2f64.powi(-24), 0., -0.70703125],
        fill: [-0.70703125, 1., -2f64.powi(-24), 0.],
        shaping: [0.70703125, 0.70703125, 0.7001953125, 0.],
        key_color: [1.; 4],
        fill_color: [1.; 4],
        fwidth: fw,
    }
    .evaluate_finite_resolved_derivative()?;
    Ok(if a.discarded {
        0.
    } else {
        a.rgba[3].clamp(0., 1.)
    })
}
fn toolbar_highlight_matrix() -> [[f64; 5]; 4] {
    let w = [
        0x414c, 0xb59c, 0xb59d, 0, 0xbcb9, 0x3f48, 0xbcb8, 0, 0xaf9c, 0xafa1, 0x41c3, 0, 0, 0, 0,
        0x3c00, 0x30cd, 0x30cd, 0x30cd, 0,
    ];
    std::array::from_fn(|i| std::array::from_fn(|j| lift_half(w[j * 4 + i])))
}
// Native foreground capture V2. Exact observed word operation; the upstream
// portable composition and compact guard allocation remain bounded.
fn lift_source_plan(l: &ControlLayout) -> Option<(Rect, Rect, [usize; 2])> {
    let g = l.glass.as_ref()?;
    let [x, y, w, h] = g.rect;
    if g.profile != Style::SliderThumb
        || !g.pressed
        || g.opacity != 1.
        || !l.window_active
        || !g
            .rect
            .iter()
            .all(|v| v.is_finite() && (2. * v).fract() == 0.)
        || x.abs().max(y.abs()) > 1048576.
        || !(l.kind == Kind::Slider && [[22.5, 17.5], [25., 20.], [30., 25.]].contains(&[w, h])
            || l.kind == Kind::GlassToggle && w == 50. && h == 31.)
    {
        return None;
    }
    let (ox, oy) = (x.floor(), y.floor());
    let r = [x - ox, y - oy, w, h];
    let direct = r.iter().all(|v| v.fract() == 0.);
    if direct && (l.kind != Kind::Slider || w != 25. || h != 20.) {
        return None;
    }
    let prior = l
        .solid
        .iter()
        .find(|a| a.id == "fill-0" && a.opacity > 0.)
        .or_else(|| l.solid.iter().find(|a| a.id == "track"));
    let width = if direct {
        64.
    } else if l.kind == Kind::GlassToggle {
        128.
    } else {
        64. * (prior?.rect[2] / 64.).ceil()
    };
    if ![64., 128., 192.].contains(&width) {
        return None;
    }
    let guard = if direct { 4 } else { 0 };
    Some((
        r,
        [ox, oy, width, 64.],
        [
            (r[0] + w).ceil() as usize + guard,
            (r[1] + h).ceil() as usize + guard,
        ],
    ))
}
fn lift_half(w: u16) -> f64 {
    let sign = if w & 0x8000 != 0 { -1. } else { 1. };
    let exponent = ((w >> 10) & 31) as i32;
    let mantissa = (w & 1023) as f64;
    if exponent == 0 {
        sign * mantissa * 2f64.powi(-24)
    } else {
        sign * (1024. + mantissa) * 2f64.powi(exponent - 25)
    }
}
fn lift_foreground_words(r: Rect, width: usize, height: usize, words: &[u16]) -> Result<Vec<u16>> {
    let [x, y, w, h] = r;
    if !r.iter().all(|v| v.is_finite() && (v * 2.).fract() == 0.)
        || !(0. ..1.).contains(&x)
        || !(0. ..1.).contains(&y)
        || w < 1.
        || h < 1.
        || width > 4096
        || height > 4096
        || (x + w).ceil() > width as f64
        || (y + h).ceil() > height as f64
        || words.len() != width * height * 4
        || words
            .iter()
            .enumerate()
            .any(|(i, &v)| v & 0x7c00 == 0x7c00 || i % 4 == 3 && v > 0x3c00 && v != 0x8000)
    {
        return Err(Error("invalid LiftPortal capture"));
    }
    if r.iter().all(|v| v.fract() == 0.) {
        return Ok(words.to_vec());
    }
    let mut out = vec![0; words.len()];
    let (mx, my) = (w.floor() as usize - 1, h.floor() as usize - 1);
    for j in 0..(y + h).ceil() as usize {
        for i in 0..(x + w).ceil() as usize {
            let a = ((i as f64 + 1.).min(x + w) - (i as f64).max(x)).max(0.)
                * ((j as f64 + 1.).min(y + h) - (j as f64).max(y)).max(0.);
            let from = (j.min(my) * width + i.min(mx)) * 4;
            let to = (j * width + i) * 4;
            if a == 1. {
                out[to..to + 4].copy_from_slice(&words[from..from + 4]);
            } else {
                for k in 0..4 {
                    out[to + k] = crate::output_color::half_bits(lift_half(words[from + k]) * a);
                }
            }
        }
    }
    Ok(out)
}
fn prepare_lift_foreground(
    l: &ControlLayout,
    source: &MipSource,
    sr: Rect,
    plan: (Rect, Rect, [usize; 2]),
) -> Result<Option<(MipSource, Rect)>> {
    let (r, source_rect, [cw, ch]) = plan;
    let [ox, oy, w, h] = source_rect;
    let (width, height) = (w as usize, h as usize);
    let view = Viewport {
        width: cw,
        height: ch,
        origin: [ox, oy],
        density: 1.,
        magnification: 1.,
        samples: 1,
    };
    let layer = render_frame_stage(l, source, sr, &view, None, None, true)?;
    let mut words = vec![0; width * height * 4];
    for (i, c) in layer.iter().enumerate() {
        let c = c.map(|v| v as f32 as f64);
        let (x, y) = (i % cw, i / cw);
        let b = source.sample(
            [
                (ox + x as f64 + 0.5 - sr[0]) / sr[2],
                (oy + y as f64 + 0.5 - sr[1]) / sr[3],
            ],
            0.,
        )?;
        for k in 0..4 {
            let v = c[k] + b[k] * (1. - c[3]);
            let word = crate::output_color::half_bits(v);
            if !v.is_finite()
                || v.abs() > 65504.
                || word & 0x7c00 == 0x7c00
                || k == 3 && word > 0x3c00 && word != 0x8000
            {
                return Ok(None);
            }
            words[(y * width + x) * 4 + k] = word;
        }
    }
    let words = lift_foreground_words(r, width, height, &words)?;
    let values = words
        .chunks_exact(4)
        .map(|c| std::array::from_fn(|k| lift_half(c[k])))
        .collect();
    Ok(Some((
        MipSource::new(vec![(width, height, values)])?,
        source_rect,
    )))
}
fn render_frame_impl(
    l: &ControlLayout,
    source: &MipSource,
    source_rect: Rect,
    view: &Viewport,
    binding: Option<&Binding>,
    resolved_button: Option<ButtonAppearance>,
) -> Result<Vec<Color>> {
    render_frame_stage(
        l,
        source,
        source_rect,
        view,
        binding,
        resolved_button,
        false,
    )
}
fn render_frame_stage(
    l: &ControlLayout,
    source: &MipSource,
    source_rect: Rect,
    view: &Viewport,
    binding: Option<&Binding>,
    resolved_button: Option<ButtonAppearance>,
    background_only: bool,
) -> Result<Vec<Color>> {
    let rate = view.density * view.magnification;
    let n = view
        .width
        .checked_mul(view.height)
        .ok_or(Error("control size overflow"))?;
    let count = view
        .samples
        .checked_mul(view.samples)
        .ok_or(Error("control size overflow"))?;
    if n == 0
        || n > 16_777_216
        || count == 0
        || view.samples > 16
        || !rate.is_finite()
        || rate <= 0.
        || n.checked_mul(count)
            .and_then(|v| {
                v.checked_mul(
                    l.solid.len()
                        + 2
                        + usize::from(l.backdrop.is_some())
                        + if l
                            .glass
                            .as_ref()
                            .is_some_and(|g| g.profile == Style::SliderThumb)
                        {
                            7
                        } else {
                            0
                        }
                        + 24 * l.solid.iter().filter(|l| shadow_sigma(l).is_some()).count()
                        + 9 * l.solid.iter().filter(|l| l.id == "menu-highlight").count(),
                )
            })
            .is_none_or(|v| v > 134217728)
        || l.solid.len() > 512
        || !rect_ok(source_rect)
        || !rect_ok(l.rect)
        || !view.origin.into_iter().all(f64::is_finite)
    {
        return Err(Error("invalid control frame"));
    }
    let world = l
        .rect
        .into_iter()
        .chain(view.origin)
        .map(f64::abs)
        .fold(1., f64::max);
    if world * f64::EPSILON * 16. > 1. / rate / 16. {
        return Err(Error("control coordinate precision exhausted"));
    }
    if let Some(r) = l.menu_clip {
        if !rect_ok(r)
            || l.kind != Kind::Dropdown
            || l.glass.as_ref().is_none_or(|g| {
                g.profile != Style::Menu
                    || r[0] != g.rect[0]
                    || r[2] != g.rect[2]
                    || r[1] < g.rect[1]
                    || r[1] + r[3] > g.rect[1] + g.rect[3]
            })
        {
            return Err(Error("invalid menu clip"));
        }
    }
    let paint_layers = if l.kind == Kind::Slider {
        Some(l.solid.iter().map(slider_track_paint).collect::<Vec<_>>())
    } else {
        None
    };
    let solid = paint_layers.as_deref().unwrap_or(&l.solid);
    // Frame-local layer classification and native matrix preparation. No
    // sampled color or host-owned state is cached. Keep matrix errors lazy,
    // at the same first nonzero coverage that previously decoded the matrix.
    let wrapped_kind = matches!(l.kind, Kind::GlassSegmented | Kind::GlassToggle);
    let below: Vec<_> = solid
        .iter()
        .filter(|a| a.id != "menu-highlight" && !a.id.starts_with("menu-separator-"))
        .map(|a| (a, std::cell::OnceCell::new()))
        .collect();
    let highlights: Vec<_> = l
        .solid
        .iter()
        .filter(|a| a.id == "menu-highlight")
        .collect();
    let separators: Vec<_> = l
        .solid
        .iter()
        .filter(|a| a.id.starts_with("menu-separator-"))
        .collect();
    let mut out = vec![[0.; 4]; n];
    let owned = if let Some(g) = &l.glass {
        if binding.is_none() {
            Some(if g.profile == Style::SliderThumb {
                slider_thumb_optics(l.scheme, [g.rect[2], g.rect[3]], source_rect, 1.)?
            } else if g.profile == Style::Menu {
                menu_optics(l.scheme, [g.rect[2], g.rect[3]], source_rect, 1.)?
            } else {
                button_size_optics(
                    g.profile,
                    l.scheme,
                    g.pressed,
                    [g.rect[2], g.rect[3]],
                    source_rect,
                    1.,
                )?
                .0
            })
        } else {
            None
        }
    } else {
        None
    };
    let b = binding.or(owned.as_ref());
    let lift_source = if !background_only && binding.is_none() {
        if let Some(plan) = lift_source_plan(l) {
            prepare_lift_foreground(l, source, source_rect, plan)?
        } else {
            None
        }
    } else {
        None
    };
    let foreground_rect = lift_source.as_ref().map_or(source_rect, |(_, r)| *r);
    let foreground_source = lift_source.as_ref().map_or(source, |(s, _)| s);
    let thumb_foreground = l
        .glass
        .as_ref()
        .filter(|g| g.profile == Style::SliderThumb)
        .map(|g| {
            slider_thumb_foreground(
                [g.rect[2], g.rect[3]],
                foreground_rect,
                b.map_or(1., |x| x.uniforms.composite.edr),
            )
        });
    let button_matrices = if l.kind == Kind::Button {
        l.glass.as_ref().map(|g| {
            ["tint", "overlay"].map(|role| {
                let matrix = button_matrix(g.profile, l.scheme, g.pressed, role);
                let matrix = if role == "overlay" {
                    match resolved_button {
                        Some(a) => a.overlay_matrix.and_then(|m| matrix.map(|(_, c)| (m, c))),
                        None => matrix,
                    }
                } else {
                    matrix
                };
                matrix.map(|(m, c)| (native_appearance::matrix_rows(m), c))
            })
        })
    } else {
        None
    };
    if l.wrapper_feedback.is_some()
        && (!matches!(l.kind, Kind::GlassToggle | Kind::GlassSegmented)
            || l.backdrop
                .as_ref()
                .is_none_or(|g| g.profile != Style::ControlWrapper))
    {
        return Err(Error(
            "settled wrapper feedback requires ordinary glass wrapper",
        ));
    }
    let wrapper = if let Some(g) = &l.backdrop {
        Some(if let Some(feedback) = l.wrapper_feedback {
            control_wrapper_feedback_optics(
                l.scheme,
                ControlWrapperFeedbackContext {
                    size: [g.rect[2], g.rect[3]],
                    source_rect,
                    source_dimensions: source.dimensions().map(|d| d as u32),
                    edr: 1.,
                    selected_surface_scale: 0.25,
                    active: l.window_active,
                    feedback,
                },
            )?
            .0
        } else if g.profile == Style::ToolbarWrapper {
            toolbar_wrapper_optics_activity(
                [g.rect[2], g.rect[3]],
                source_rect,
                1.,
                l.window_active,
            )?
        } else {
            let mut b = control_wrapper_optics(l.scheme, [g.rect[2], g.rect[3]], source_rect, 1.)?;
            if !l.window_active {
                let effect = Effect::new(
                    "control-wrapper",
                    g.rect,
                    Glass::REGULAR.appearance(l.scheme),
                    PublicShape::Rounded([g.radius; 4]),
                )?;
                // Shared inactive branch; compact face selection remains a bounded proxy.
                b.uniforms = crate::window_appearance::inactive_window_uniforms(
                    &effect,
                    Some(&b.uniforms),
                    crate::window_appearance::InactiveOptions::new(source_rect),
                )?;
                b.uniforms.blur_word = f64::from(crate::observed_blur_word(2., 1., 0.25)?);
                b.bleed.opacity = 0.;
                b.shadow_offset = [0., 0.];
                b.bytes.clear();
            }
            b
        })
    } else {
        None
    };
    for sy in 0..view.samples {
        for sx in 0..view.samples {
            let origin = [
                view.origin[0] + ((sx as f64 + 0.5) / view.samples as f64 - 0.5) / rate,
                view.origin[1] + ((sy as f64 + 0.5) / view.samples as f64 - 0.5) / rate,
            ];
            let v = Viewport {
                origin,
                samples: 1,
                ..*view
            };
            let background = if let (Some(g), Some(b)) = (&l.backdrop, &wrapper) {
                let effect = Effect::new(
                    "control-wrapper",
                    g.rect,
                    Glass::REGULAR.appearance(l.scheme),
                    PublicShape::Rounded([g.radius; 4]),
                )?;
                Some(effect.render_air_background_frame(
                    source,
                    &b.uniforms,
                    &v,
                    source_rect,
                    b.shadow_offset,
                    Some(&b.bleed),
                )?)
            } else {
                None
            };
            let mut menu_surface = None;
            let optical = if let (Some(g), Some(b)) = (&l.glass, b) {
                let glass = if g.profile == Style::Clear {
                    Glass::CLEAR
                } else {
                    Glass::REGULAR
                }
                .appearance(l.scheme);
                let effect = Effect::new(
                    "control",
                    g.rect,
                    glass,
                    PublicShape::Rounded([g.radius; 4]),
                )?;
                if matches!(g.profile, Style::Menu | Style::SliderThumb) {
                    menu_surface = Some(effect.resolve(crate::Interaction::default())?);
                }
                Some(effect.render_air_background_frame(
                    source,
                    &b.uniforms,
                    &v,
                    source_rect,
                    b.shadow_offset,
                    Some(&b.bleed),
                )?)
            } else {
                None
            };
            let mask = if let Some(g) = &l.glass {
                Some(Layer::new(
                    "mask",
                    g.rect,
                    g.radius,
                    l.scheme,
                    LayerKind::Solid([1.; 4]),
                    1.,
                )?)
            } else {
                None
            };
            let toolbar = l.backdrop.as_ref().filter(|g| {
                l.kind == Kind::ToolbarSegmented
                    && l.window_active
                    && binding.is_none()
                    && g.opacity == 1.
                    && g.radius == 18.
                    && g.rect[3] == 36.
                    && [184.5, 280.5, 318.].contains(&g.rect[2])
            });
            let toolbar_matrix = toolbar.map(|_| toolbar_highlight_matrix());
            let (mut last_row, mut row_alpha) = (usize::MAX, None);
            for i in 0..n {
                let p = [
                    origin[0] + (i % view.width) as f64 / rate + 0.5 / rate,
                    origin[1] + (i / view.width) as f64 / rate + 0.5 / rate,
                ];
                let mut c = background.as_ref().map_or([0.; 4], |b| {
                    b[i].map(|v| v * l.backdrop.as_ref().unwrap().opacity)
                });
                if let Some(g) = toolbar {
                    let row = i / view.width;
                    if row != last_row {
                        last_row = row;
                        row_alpha = None;
                    }
                    let a = if (p[0] - g.rect[0] - g.rect[2] / 2.).abs() < g.rect[2] / 2. - 29. {
                        if let Some(a) = row_alpha {
                            a
                        } else {
                            let a = toolbar_highlight_alpha(g.rect, p)?;
                            row_alpha = Some(a);
                            a
                        }
                    } else {
                        toolbar_highlight_alpha(g.rect, p)?
                    };
                    if a > 0. {
                        let b = source.sample(
                            [
                                (p[0] - source_rect[0]) / source_rect[2],
                                (p[1] - source_rect[1]) / source_rect[3],
                            ],
                            0.,
                        )?;
                        c = native_appearance::vibrant_color_matrix(Vibrant {
                            source_alpha: a,
                            sampled: over(b, c, 1.),
                            destination: c,
                            matrix: toolbar_matrix.unwrap(),
                            clamp_limit: 1.,
                            preserve_hue: false,
                        })?;
                    }
                }
                for (a, matrix) in &below {
                    let sample = control_solid_sample(a, p)?;
                    if wrapped_kind && sample[3] > 0. {
                        if let Some((m, clamp_limit)) = matrix
                            .get_or_init(|| {
                                control_layer_matrix(l.kind, l.scheme, &a.id).map(|m| {
                                    m.map(|(rows, c)| (native_appearance::matrix_rows(rows), c))
                                })
                            })
                            .as_ref()
                            .map_err(Clone::clone)?
                        {
                            c = native_appearance::vibrant_color_matrix(Vibrant {
                                source_alpha: a.opacity,
                                sampled: c,
                                destination: c,
                                matrix: *m,
                                clamp_limit: *clamp_limit,
                                preserve_hue: false,
                            })?;
                            continue;
                        }
                    }
                    c = over(c, sample, 1.);
                }
                if let (Some(g), Some(f)) = (&l.glass, &optical) {
                    let mut q = f[i];
                    if !background_only && g.profile == Style::SliderThumb {
                        let s = menu_surface.as_ref().unwrap();
                        let f = s
                            .shape
                            .field([p[0] - s.center[0], p[1] - s.center[1]], s.size)?;
                        let u = thumb_foreground.as_ref().unwrap();
                        if f.distance <= 0. && f.distance >= u.edge_start {
                            let fg = foreground_source.evaluate_foreground(
                                crate::air_foreground::Point {
                                    uv: [
                                        (p[0] - foreground_rect[0]) / foreground_rect[2],
                                        (p[1] - foreground_rect[1]) / foreground_rect[3],
                                    ],
                                    normal: f.normal,
                                    distance: f.distance,
                                    fwidth: 0.,
                                    field_opacity: 1.,
                                },
                                u,
                            )?;
                            q = over(q, fg, 1.);
                        }
                    }
                    if mask.as_ref().unwrap().solid_sample(p)?[3] > 0. && l.kind == Kind::Button {
                        for (m, clamp_limit) in button_matrices.as_ref().unwrap().iter().flatten() {
                            q = native_appearance::vibrant_color_matrix(Vibrant {
                                source_alpha: 1.,
                                sampled: source.sample(
                                    [
                                        (p[0] - source_rect[0]) / source_rect[2],
                                        (p[1] - source_rect[1]) / source_rect[3],
                                    ],
                                    0.,
                                )?,
                                destination: q,
                                matrix: *m,
                                clamp_limit: *clamp_limit,
                                preserve_hue: false,
                            })?;
                        }
                    }
                    for a in &highlights {
                        if l.menu_clip.is_none_or(|r| {
                            p[0] >= r[0] && p[0] < r[0] + r[2] && p[1] >= r[1] && p[1] < r[1] + r[3]
                        }) && a.solid_sample(p)?[3] > 0.
                        {
                            if let (Some(s), Some(b), LayerKind::Solid(tint)) =
                                (&menu_surface, b, &a.kind)
                            {
                                q = menu_selection_color(s, source, b, source_rect, p, *tint)?;
                            } else {
                                q = over(q, a.solid_sample(p)?, 1.);
                            }
                        }
                    }
                    for a in &separators {
                        q = over(q, a.solid_sample(p)?, 1.);
                    }
                    c = over(c, q, g.opacity);
                }
                for k in 0..4 {
                    out[i][k] += c[k] / count as f64;
                }
            }
        }
    }
    Ok(out)
}

#[cfg(test)]
mod lift_foreground_source_tests {
    use super::*;
    #[test]
    fn retained_native_direct_and_masked_crop_words() {
        let data = std::fs::read_to_string(concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/evidence/qualification/control-lift-portal-v2/crops.tsv"
        ))
        .unwrap();
        fn words(s: &str) -> Vec<u16> {
            s.as_bytes()
                .chunks_exact(4)
                .map(|c| {
                    let lo = u8::from_str_radix(std::str::from_utf8(&c[..2]).unwrap(), 16).unwrap();
                    let hi = u8::from_str_radix(std::str::from_utf8(&c[2..]).unwrap(), 16).unwrap();
                    u16::from_le_bytes([lo, hi])
                })
                .collect()
        }
        let (mut total, mut masked, mut n, mut direct) = (0, 0, 0, 0);
        for line in data.lines() {
            let c = line.split('\t').collect::<Vec<_>>();
            let r = std::array::from_fn(|i| c[i + 1].parse::<f64>().unwrap());
            let w = c[5].parse::<usize>().unwrap();
            let h = c[6].parse::<usize>().unwrap();
            let input = words(c[7]);
            let expected = words(c[8]);
            assert_eq!(
                lift_foreground_words(r, w, h, &input).unwrap(),
                expected,
                "{}",
                c[0]
            );
            total += input.len();
            n += 1;
            if r.iter().all(|v| v.fract() == 0.) {
                direct += 1;
            } else {
                masked += input.len();
            }
        }
        assert_eq!((n, total, masked, direct), (19, 48216, 42216, 3));
        assert!(lift_foreground_words([0.25, 0., 2., 2.], 2, 2, &[0; 16]).is_err());
        let mut bad = [0; 16];
        bad[0] = 0x7c00;
        assert!(lift_foreground_words([0., 0., 2., 2.], 2, 2, &bad).is_err());
    }
    #[test]
    fn toolbar_highlight_native_mask_candidate() {
        let data = std::fs::read_to_string(concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/evidence/qualification/control-lift-portal-v3/analytic-alpha.tsv"
        ))
        .unwrap();
        let (mut n, mut straight, mut active, mut bad) = (0, 0, 0, 0);
        for line in data.lines() {
            let a = line
                .split('\t')
                .take(5)
                .map(|v| v.parse::<i32>().unwrap())
                .collect::<Vec<_>>();
            let got = crate::output_color::half_bits(
                toolbar_highlight_alpha(
                    [256.5, 208., 184.5, 36.],
                    [a[0] as f64 + 0.5, a[1] as f64 + 0.5],
                )
                .unwrap(),
            );
            assert_eq!(got, a[4] as u16, "point {} {}", a[0], a[1]);
            n += 1;
            if a[2] == 1 {
                straight += 1;
            }
            if a[3] != 0 {
                active += 1;
            }
            if a[3] != a[4] {
                assert_eq!(a[2], 0);
                bad += 1;
            }
        }
        assert_eq!((n, straight, active, bad), (7600, 4902, 477, 32));
    }
    #[test]
    fn native_toolbar_complete_background_descriptor() {
        let data = std::fs::read_to_string(concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/evidence/qualification/control-lift-portal-v2/toolbar.tsv"
        ))
        .unwrap();
        let mut count = 0;
        for line in data.lines() {
            let a = line.split('\t').collect::<Vec<_>>();
            let size = [a[1].parse::<f64>().unwrap(), a[2].parse::<f64>().unwrap()];
            let sr = [
                0.,
                0.,
                2. * a[3].parse::<f64>().unwrap(),
                2. * a[4].parse::<f64>().unwrap(),
            ];
            let raw = a[5]
                .as_bytes()
                .chunks_exact(2)
                .map(|x| u8::from_str_radix(std::str::from_utf8(x).unwrap(), 16).unwrap())
                .collect::<Vec<_>>();
            let native = native_filter::decode(&raw, native_filter::Layout::Sdf264, 1.).unwrap();
            let candidate = toolbar_wrapper_optics(size, sr, 1.).unwrap();
            let (x, y) = (native.uniforms, candidate.uniforms);
            macro_rules! eq {($($field:ident),*)=>{$(assert_eq!(x.$field,y.$field,"{}: {}",a[0],stringify!($field));)*}}
            eq!(
                face_rows,
                shadow_rows,
                blur_weights,
                blur_distances,
                inner_amount,
                inner_height,
                outer_amount,
                outer_height,
                blur_word,
                shadow_amount,
                shadow_height,
                shadow_distance_offset,
                shadow_coverage_scale,
                shadow_blur_word,
                face_opacity,
                shadow_opacity,
                shadow_face_opacity,
                shadow_base_alpha,
                outer_opacity,
                outer_start,
                outer_end,
                complex
            );
            assert_eq!(
                x.displacement_matrix,
                y.displacement_matrix.map(|v| v as f32 as f64)
            );
            assert_eq!(format!("{:?}", x.composite), format!("{:?}", y.composite));
            assert_eq!(native.shadow_offset, candidate.shadow_offset);
            let inactive = toolbar_wrapper_optics_activity(size, sr, 1., false).unwrap();
            assert_eq!(
                inactive.uniforms.blur_word,
                f64::from(0.2666666805744171_f32)
            );
            assert_ne!(inactive.uniforms.shadow_rows, y.shadow_rows);
            count += 1;
        }
        assert!(count >= 36);
    }
    #[test]
    fn default_recapture_differs_from_explicit_source_and_is_view_independent() {
        let source = MipSource::new(vec![(
            2,
            2,
            vec![
                [0.1, 0.2, 0.3, 1.],
                [0.8, 0.4, 0.1, 1.],
                [0.3, 0.6, 0.2, 1.],
                [0.6, 0.2, 0.7, 1.],
            ],
        )])
        .unwrap();
        let sr = [0., 0., 240., 80.];
        for scheme in [Scheme::Light, Scheme::Dark] {
            let mut s = State::new(Kind::Slider);
            s.scheme = scheme;
            s.value = 0.5;
            s.from = 0.5;
            s.target = 0.5;
            s.reduce_motion = true;
            let s = s
                .advance(
                    Event::Down,
                    0.,
                    Input {
                        position: Some(0.5),
                        thumb: true,
                        ..Default::default()
                    },
                )
                .unwrap();
            let l = layout_with_window_activity(
                &s,
                0.5,
                LayoutOptions::new([0., 30., 180., 16.]),
                None,
                true,
            )
            .unwrap();
            let g = l.glass.as_ref().unwrap();
            assert_eq!(g.rect, [77.5, 28., 25., 20.]);
            assert!(lift_source_plan(&l).is_some());
            let b = slider_thumb_optics(scheme, [25., 20.], sr, 1.).unwrap();
            let v = Viewport {
                width: 26,
                height: 20,
                origin: [77., 28.],
                density: 1.,
                magnification: 1.,
                samples: 1,
            };
            let a = render_frame(&l, &source, sr, &v, None).unwrap();
            let old = render_frame(&l, &source, sr, &v, Some(&b)).unwrap();
            assert!(a
                .iter()
                .zip(&old)
                .any(|(a, b)| a.iter().zip(b).any(|(x, y)| (x - y).abs() > 1e-4)));
            let z = render_frame(
                &l,
                &source,
                sr,
                &Viewport {
                    width: 1,
                    height: 1,
                    origin: [78.5 - 0.5e-6, 36.5 - 0.5e-6],
                    density: 1.,
                    magnification: 1e6,
                    samples: 1,
                },
                None,
            )
            .unwrap();
            assert!(a[8 * 26 + 1]
                .iter()
                .zip(z[0])
                .all(|(x, y)| (x - y).abs() < 1e-6));
        }
    }
}

#[cfg(test)]
mod adaptive_button_face_tests {
    use super::*;

    #[test]
    fn resolved_face_preserves_all_other_captured_operands() {
        let face = native_filter::Matrix {
            white: 0.9625,
            black: 0.3625,
            saturation: 1.,
            premultiplied_fill: [0.46875; 4],
        };
        let expected = [
            [
                0.486083984375,
                -0.1519775390625,
                -0.0153045654296875,
                0.6611328125,
            ],
            [
                -0.045166015625,
                0.37939453125,
                -0.015350341796875,
                0.6611328125,
            ],
            [
                -0.045196533203125,
                -0.1519775390625,
                0.51611328125,
                0.6611328125,
            ],
        ];
        for profile in [Style::Regular, Style::Clear, Style::Prominent] {
            for scheme in [Scheme::Dark, Scheme::Light] {
                for pressed in [false, true] {
                    for size in [[68.5, 24.], [120., 36.]] {
                        let sr = [0., 0., 128., 64.];
                        let (mut a, _) =
                            button_size_optics(profile, scheme, pressed, size, sr, 1.).unwrap();
                        let b = button_resolved_face_optics(
                            profile, scheme, pressed, size, sr, 1., face,
                        )
                        .unwrap();
                        assert_eq!(b.uniforms.face_rows, expected);
                        a.uniforms.face_rows = expected;
                        a.bytes.clear();
                        assert_eq!(format!("{a:?}"), format!("{b:?}"));
                    }
                }
            }
        }
        let invalid = native_filter::Matrix {
            black: f32::NAN,
            ..face
        };
        assert!(button_resolved_face_optics(
            Style::Regular,
            Scheme::Light,
            true,
            [68.5, 24.],
            [0., 0., 128., 64.],
            1.,
            invalid
        )
        .is_err());
    }
    #[test]
    fn prepared_capture_catalog_preserves_bytes_and_ownership() {
        for (menu, table) in [
            (false, evidence::BUTTON_CAPTURES),
            (true, evidence::MENU_REPLAY_TEMPLATES),
        ] {
            for (_, hex) in table {
                let expected = decode_hex(hex).unwrap();
                let mut a = capture_template(hex, menu).unwrap();
                assert_eq!(a, expected);
                a.fill(0);
                assert_eq!(capture_template(hex, menu).unwrap(), expected);
            }
        }
        for style in [Style::Regular, Style::Clear, Style::Prominent] {
            for scheme in [Scheme::Light, Scheme::Dark] {
                for pressed in [false, true] {
                    let key = format!("{}-{}-{pressed}", style.name(), scheme_name(scheme));
                    let hex = evidence::BUTTON_CAPTURES
                        .iter()
                        .find(|(k, _)| *k == key)
                        .unwrap()
                        .1;
                    let mut bytes = decode_hex(hex).unwrap();
                    let o = 48;
                    for (h, f, v) in [(180, 52, 1_f32), (190, 76, 0_f32)] {
                        if u16::from_le_bytes(bytes[o + h..o + h + 2].try_into().unwrap()) == 0
                            && !f32::from_le_bytes(bytes[o + f..o + f + 4].try_into().unwrap())
                                .is_finite()
                        {
                            bytes[o + f..o + f + 4].copy_from_slice(&v.to_le_bytes());
                        }
                    }
                    for edr in [-0., 0., 1., 2.25, f64::MAX] {
                        let sr = [-16., -16., 320., 160.];
                        let expected =
                            native_filter::decode(&bytes, native_filter::Layout::Sdf264, edr).map(
                                |mut b| {
                                    b.uniforms.displacement_matrix =
                                        [1. / sr[2], 0., 0., -1. / sr[3]];
                                    (b, true)
                                },
                            );
                        let actual = optics(style, scheme, pressed, sr, edr);
                        assert_eq!(format!("{actual:?}"), format!("{expected:?}"));
                    }
                }
            }
        }
    }
}

#[cfg(test)]
#[rustfmt::skip]
mod control_render_predecessor_test {
    // Exact predecessor functions, test-only; source archive verified by JS.
    use super::*;
    pub(super) fn hit_test(l: &ControlLayout, p: Vec2) -> Result<Input> {
        if !p.into_iter().all(f64::is_finite) {
            return Err(Error("invalid hit point"));
        }
        let hit = |b: Rect| p[0] >= b[0] && p[0] <= b[0] + b[2] && p[1] >= b[1] && p[1] <= b[1] + b[3];
        let position = l.thumb.map(|b| {
            let edge = if l.kind.is_toggle() { 0. } else { b[2] / 2. };
            let travel = l.rect[2] - 2. * edge;
            let v = if travel == 0. {
                0.5
            } else {
                (p[0] - l.rect[0] - edge) / travel
            };
            if l.rtl {
                1. - v
            } else {
                v
            }
        });
        if position.is_some_and(|v| !v.is_finite()) {
            return Err(Error("invalid slider travel"));
        }
        Ok(Input {
            inside: if l.kind.is_toggle() {
                p[0] >= l.rect[0]
                    && p[0] < l.rect[0] + l.rect[2]
                    && p[1] >= l.rect[1]
                    && p[1] < l.rect[1] + l.rect[3]
            } else {
                hit(l.rect) || l.popup.is_some_and(hit) || l.thumb.is_some_and(hit)
            },
            index: l
                .items
                .iter()
                .enumerate()
                .find(|(i, b)| {
                    l.menu_clip.is_none_or(|r| {
                        p[0] >= r[0] && p[0] < r[0] + r[2] && p[1] >= r[1] && p[1] < r[1] + r[3]
                    }) && hit(**b)
                        && !l.menu_separators.iter().any(|(j, _)| i == j)
                })
                .map(|(i, _)| i),
            thumb: l.thumb.is_some_and(hit),
            position,
            travel: l.thumb.map(|b| {
                if l.kind.is_toggle() {
                    l.rect[2]
                } else {
                    l.rect[2] - b[2]
                }
            }),
            value: None,
            animate: false,
        })
    }
    pub(super) fn render_frame_impl(
        l: &ControlLayout,
        source: &MipSource,
        source_rect: Rect,
        view: &Viewport,
        binding: Option<&Binding>,
        resolved_button: Option<ButtonAppearance>,
    ) -> Result<Vec<Color>> {
        let rate = view.density * view.magnification;
        let n = view
            .width
            .checked_mul(view.height)
            .ok_or(Error("control size overflow"))?;
        let count = view
            .samples
            .checked_mul(view.samples)
            .ok_or(Error("control size overflow"))?;
        if n == 0
            || n > 16_777_216
            || count == 0
            || view.samples > 16
            || !rate.is_finite()
            || rate <= 0.
            || n.checked_mul(count)
                .and_then(|v| {
                    v.checked_mul(
                        l.solid.len()
                            + 2
                            + usize::from(l.backdrop.is_some())
                            + if l
                                .glass
                                .as_ref()
                                .is_some_and(|g| g.profile == Style::SliderThumb)
                            {
                                7
                            } else {
                                0
                            }
                            + 24 * l.solid.iter().filter(|l| shadow_sigma(l).is_some()).count()
                            + 9 * l.solid.iter().filter(|l| l.id == "menu-highlight").count(),
                    )
                })
                .is_none_or(|v| v > 134217728)
            || l.solid.len() > 512
            || !rect_ok(source_rect)
            || !rect_ok(l.rect)
            || !view.origin.into_iter().all(f64::is_finite)
        {
            return Err(Error("invalid control frame"));
        }
        let world = l
            .rect
            .into_iter()
            .chain(view.origin)
            .map(f64::abs)
            .fold(1., f64::max);
        if world * f64::EPSILON * 16. > 1. / rate / 16. {
            return Err(Error("control coordinate precision exhausted"));
        }
        if let Some(r) = l.menu_clip {
            if !rect_ok(r)
                || l.kind != Kind::Dropdown
                || l.glass.as_ref().is_none_or(|g| {
                    g.profile != Style::Menu
                        || r[0] != g.rect[0]
                        || r[2] != g.rect[2]
                        || r[1] < g.rect[1]
                        || r[1] + r[3] > g.rect[1] + g.rect[3]
                })
            {
                return Err(Error("invalid menu clip"));
            }
        }
        let paint_layers = if l.kind == Kind::Slider {
            Some(l.solid.iter().map(slider_track_paint).collect::<Vec<_>>())
        } else {
            None
        };
        let solid = paint_layers.as_deref().unwrap_or(&l.solid);
        let mut out = vec![[0.; 4]; n];
        let owned = if let Some(g) = &l.glass {
            if binding.is_none() {
                Some(if g.profile == Style::SliderThumb {
                    slider_thumb_optics(l.scheme, [g.rect[2], g.rect[3]], source_rect, 1.)?
                } else if g.profile == Style::Menu {
                    menu_optics(l.scheme, [g.rect[2], g.rect[3]], source_rect, 1.)?
                } else {
                    button_size_optics(
                        g.profile,
                        l.scheme,
                        g.pressed,
                        [g.rect[2], g.rect[3]],
                        source_rect,
                        1.,
                    )?
                    .0
                })
            } else {
                None
            }
        } else {
            None
        };
        let b = binding.or(owned.as_ref());
        if l.wrapper_feedback.is_some()
            && (!matches!(l.kind, Kind::GlassToggle | Kind::GlassSegmented)
                || l.backdrop
                    .as_ref()
                    .is_none_or(|g| g.profile != Style::ControlWrapper))
        {
            return Err(Error(
                "settled wrapper feedback requires ordinary glass wrapper",
            ));
        }
        let wrapper = if let Some(g) = &l.backdrop {
            Some(if let Some(feedback) = l.wrapper_feedback {
                control_wrapper_feedback_optics(
                    l.scheme,
                    ControlWrapperFeedbackContext {
                        size: [g.rect[2], g.rect[3]],
                        source_rect,
                        source_dimensions: source.dimensions().map(|d| d as u32),
                        edr: 1.,
                        selected_surface_scale: 0.25,
                        active: l.window_active,
                        feedback,
                    },
                )?
                .0
            } else if g.profile == Style::ToolbarWrapper {
                toolbar_wrapper_optics([g.rect[2], g.rect[3]], source_rect, 1.)?
            } else {
                let mut b = control_wrapper_optics(l.scheme, [g.rect[2], g.rect[3]], source_rect, 1.)?;
                if !l.window_active {
                    let effect = Effect::new(
                        "control-wrapper",
                        g.rect,
                        Glass::REGULAR.appearance(l.scheme),
                        PublicShape::Rounded([g.radius; 4]),
                    )?;
                    // Shared inactive branch; compact face selection remains a bounded proxy.
                    b.uniforms = crate::window_appearance::inactive_window_uniforms(
                        &effect,
                        Some(&b.uniforms),
                        crate::window_appearance::InactiveOptions::new(source_rect),
                    )?;
                    b.uniforms.blur_word = f64::from(crate::observed_blur_word(2., 1., 0.25)?);
                    b.bleed.opacity = 0.;
                    b.shadow_offset = [0., 0.];
                    b.bytes.clear();
                }
                b
            })
        } else {
            None
        };
        for sy in 0..view.samples {
            for sx in 0..view.samples {
                let origin = [
                    view.origin[0] + ((sx as f64 + 0.5) / view.samples as f64 - 0.5) / rate,
                    view.origin[1] + ((sy as f64 + 0.5) / view.samples as f64 - 0.5) / rate,
                ];
                let v = Viewport {
                    origin,
                    samples: 1,
                    ..*view
                };
                let background = if let (Some(g), Some(b)) = (&l.backdrop, &wrapper) {
                    let effect = Effect::new(
                        "control-wrapper",
                        g.rect,
                        Glass::REGULAR.appearance(l.scheme),
                        PublicShape::Rounded([g.radius; 4]),
                    )?;
                    Some(effect.render_air_background_frame(
                        source,
                        &b.uniforms,
                        &v,
                        source_rect,
                        b.shadow_offset,
                        Some(&b.bleed),
                    )?)
                } else {
                    None
                };
                let mut menu_surface = None;
                let optical = if let (Some(g), Some(b)) = (&l.glass, b) {
                    let glass = if g.profile == Style::Clear {
                        Glass::CLEAR
                    } else {
                        Glass::REGULAR
                    }
                    .appearance(l.scheme);
                    let effect = Effect::new(
                        "control",
                        g.rect,
                        glass,
                        PublicShape::Rounded([g.radius; 4]),
                    )?;
                    if matches!(g.profile, Style::Menu | Style::SliderThumb) {
                        menu_surface = Some(effect.resolve(crate::Interaction::default())?);
                    }
                    Some(effect.render_air_background_frame(
                        source,
                        &b.uniforms,
                        &v,
                        source_rect,
                        b.shadow_offset,
                        Some(&b.bleed),
                    )?)
                } else {
                    None
                };
                let mask = if let Some(g) = &l.glass {
                    Some(Layer::new(
                        "mask",
                        g.rect,
                        g.radius,
                        l.scheme,
                        LayerKind::Solid([1.; 4]),
                        1.,
                    )?)
                } else {
                    None
                };
                for i in 0..n {
                    let p = [
                        origin[0] + (i % view.width) as f64 / rate + 0.5 / rate,
                        origin[1] + (i / view.width) as f64 / rate + 0.5 / rate,
                    ];
                    let mut c = background.as_ref().map_or([0.; 4], |b| {
                        b[i].map(|v| v * l.backdrop.as_ref().unwrap().opacity)
                    });
                    for a in solid
                        .iter()
                        .filter(|a| a.id != "menu-highlight" && !a.id.starts_with("menu-separator-"))
                    {
                        let sample = control_solid_sample(a, p)?;
                        if matches!(l.kind, Kind::GlassSegmented | Kind::GlassToggle) && sample[3] > 0.
                        {
                            if let Some((m, clamp_limit)) =
                                control_layer_matrix(l.kind, l.scheme, &a.id)?
                            {
                                c = native_appearance::vibrant_color_matrix(Vibrant {
                                    source_alpha: a.opacity,
                                    sampled: c,
                                    destination: c,
                                    matrix: native_appearance::matrix_rows(m),
                                    clamp_limit,
                                    preserve_hue: false,
                                })?;
                                continue;
                            }
                        }
                        c = over(c, sample, 1.);
                    }
                    if let (Some(g), Some(f)) = (&l.glass, &optical) {
                        let mut q = f[i];
                        if g.profile == Style::SliderThumb {
                            let s = menu_surface.as_ref().unwrap();
                            let f = s
                                .shape
                                .field([p[0] - s.center[0], p[1] - s.center[1]], s.size)?;
                            let u = slider_thumb_foreground(
                                [g.rect[2], g.rect[3]],
                                source_rect,
                                b.map_or(1., |x| x.uniforms.composite.edr),
                            );
                            if f.distance <= 0. && f.distance >= u.edge_start {
                                let fg = source.evaluate_foreground(
                                    crate::air_foreground::Point {
                                        uv: [
                                            (p[0] - source_rect[0]) / source_rect[2],
                                            (p[1] - source_rect[1]) / source_rect[3],
                                        ],
                                        normal: f.normal,
                                        distance: f.distance,
                                        fwidth: 0.,
                                        field_opacity: 1.,
                                    },
                                    &u,
                                )?;
                                q = over(q, fg, 1.);
                            }
                        }
                        if mask.as_ref().unwrap().solid_sample(p)?[3] > 0. && l.kind == Kind::Button {
                            for role in ["tint", "overlay"] {
                                let matrix = button_matrix(g.profile, l.scheme, g.pressed, role);
                                let matrix = if role == "overlay" {
                                    match resolved_button {
                                        Some(a) => {
                                            a.overlay_matrix.and_then(|m| matrix.map(|(_, c)| (m, c)))
                                        }
                                        None => matrix,
                                    }
                                } else {
                                    matrix
                                };
                                if let Some((m, clamp_limit)) = matrix {
                                    q = native_appearance::vibrant_color_matrix(Vibrant {
                                        source_alpha: 1.,
                                        sampled: source.sample(
                                            [
                                                (p[0] - source_rect[0]) / source_rect[2],
                                                (p[1] - source_rect[1]) / source_rect[3],
                                            ],
                                            0.,
                                        )?,
                                        destination: q,
                                        matrix: native_appearance::matrix_rows(m),
                                        clamp_limit,
                                        preserve_hue: false,
                                    })?;
                                }
                            }
                        }
                        for a in l.solid.iter().filter(|a| a.id == "menu-highlight") {
                            if l.menu_clip.is_none_or(|r| {
                                p[0] >= r[0] && p[0] < r[0] + r[2] && p[1] >= r[1] && p[1] < r[1] + r[3]
                            }) && a.solid_sample(p)?[3] > 0.
                            {
                                if let (Some(s), Some(b), LayerKind::Solid(tint)) =
                                    (&menu_surface, b, &a.kind)
                                {
                                    q = menu_selection_color(s, source, b, source_rect, p, *tint)?;
                                } else {
                                    q = over(q, a.solid_sample(p)?, 1.);
                                }
                            }
                        }
                        for a in l
                            .solid
                            .iter()
                            .filter(|a| a.id.starts_with("menu-separator-"))
                        {
                            q = over(q, a.solid_sample(p)?, 1.);
                        }
                        c = over(c, q, g.opacity);
                    }
                    for k in 0..4 {
                        out[i][k] += c[k] / count as f64;
                    }
                }
            }
        }
        Ok(out)
    }
}
#[cfg(test)]
mod prepared_render_tests {
    use super::*;
    fn source() -> MipSource {
        MipSource::new(vec![(
            2,
            2,
            vec![
                [0.1, 0.2, 0.3, 1.],
                [0.4, 0.2, 0.8, 1.],
                [0.3, 0.7, 0.1, 1.],
                [0.8, 0.5, 0.1, 1.],
            ],
        )])
        .unwrap()
    }
    fn layouts() -> Vec<ControlLayout> {
        let mut out = vec![];
        for scheme in [Scheme::Light, Scheme::Dark] {
            for kind in [
                Kind::Button,
                Kind::Slider,
                Kind::Toggle,
                Kind::Segmented,
                Kind::Dropdown,
                Kind::GlassToggle,
                Kind::GlassSegmented,
                Kind::ToolbarSegmented,
            ] {
                for rtl in [false, true] {
                    let mut s = State::new(kind);
                    s.scheme = scheme;
                    s.count = 5;
                    s.selected = 2;
                    s.value = if kind.is_toggle() { 1. } else { 0.37 };
                    s.from = s.value;
                    s.target = s.value;
                    s.rtl = rtl;
                    s.enabled = scheme == Scheme::Light;
                    let h = if kind == Kind::ToolbarSegmented {
                        36.
                    } else if kind == Kind::Slider {
                        16.
                    } else {
                        24.
                    };
                    let w = if kind.is_toggle() { 54. } else { 120. };
                    out.push(
                        layout_with_window_activity(
                            &s,
                            0.,
                            LayoutOptions::new([-12.5, 8.25, w, h]),
                            None,
                            rtl,
                        )
                        .unwrap(),
                    );
                }
            }
            let mut s = State::new(Kind::Dropdown);
            s.count = 7;
            s.scheme = scheme;
            let s = s.advance(Event::Open, 0., Input::default()).unwrap();
            for (offset, up, down) in [(0., false, true), (48., true, true), (122., true, false)] {
                for index in [0, 2, 4, 6] {
                    let s = s
                        .advance(
                            Event::Move,
                            0.,
                            Input {
                                index: Some(index),
                                ..Default::default()
                            },
                        )
                        .unwrap();
                    let mut o = LayoutOptions::new([0., -30., 90., 24.]);
                    o.menu_width = 90.;
                    out.push(
                        layout_with_appkit_geometry(
                            &s,
                            0.,
                            o,
                            AppKitControlGeometry::MenuViewport {
                                origin: [-7.25, 11.5],
                                height: 80.,
                                offset,
                                up,
                                down,
                            },
                        )
                        .unwrap(),
                    );
                }
            }
        }
        out
    }
    #[test]
    fn exact_frame_predecessor_v6() {
        let src = source();
        let sr = [-100., -100., 400., 400.];
        let mut frames = 0;
        let mut words = 0;
        for l in layouts() {
            let r = l.menu_clip.unwrap_or(l.rect);
            for (origin, density, samples) in [
                ([r[0] - 0.5, r[1] - 0.5], 1., 2),
                ([r[0] + r[2] - 3.125, r[1] + r[3] - 2.75], 1.25, 3),
                ([r[0] + r[2] / 2., r[1] + r[3] / 2.], 1000., 2),
                ([r[0] - 40., r[1] - 40.], 0.2, 1),
            ] {
                let v = Viewport {
                    width: 6,
                    height: 5,
                    origin,
                    density,
                    magnification: 1.,
                    samples,
                };
                let a = control_render_predecessor_test::render_frame_impl(
                    &l, &src, sr, &v, None, None,
                )
                .unwrap();
                let b = render_frame_impl(&l, &src, sr, &v, None, None).unwrap();
                assert_eq!(
                    a.iter().map(|c| c.map(f64::to_bits)).collect::<Vec<_>>(),
                    b.iter().map(|c| c.map(f64::to_bits)).collect::<Vec<_>>(),
                    "{:?} {v:?}",
                    l.kind
                );
                words += a.len() * 4;
                frames += 1;
            }
            for p in [
                [r[0], r[1]],
                [r[0] + r[2], r[1] + r[3]],
                [r[0] + 1., r[1] + 1.],
                [r[0] - 1., r[1] - 1.],
                [r[0] + r[2] / 2., r[1] + r[3] / 2.],
            ] {
                assert_eq!(
                    format!("{:?}", hit_test(&l, p)),
                    format!("{:?}", control_render_predecessor_test::hit_test(&l, p))
                );
            }
        }
        println!("V6_RUST_FRAME_WORDS frames={frames} words={words}");
    }
    #[test]
    fn prepared_render_benchmark_v6() {
        if std::env::var("LP_BENCH").ok().as_deref() != Some("1") {
            return;
        }
        let src = source();
        let sr = [-100., -100., 400., 400.];
        let layouts = layouts();
        for kind in [
            Kind::Button,
            Kind::Slider,
            Kind::GlassSegmented,
            Kind::GlassToggle,
            Kind::Dropdown,
        ] {
            let l = layouts
                .iter()
                .find(|l| l.kind == kind && (kind != Kind::Dropdown || l.menu_clip.is_some()))
                .unwrap();
            let r = l.menu_clip.unwrap_or(l.rect);
            let v = Viewport {
                width: 64,
                height: 32,
                origin: [r[0] + r[2] / 2. - 32., r[1] + r[3] / 2. - 16.],
                density: 1.,
                magnification: 1.,
                samples: 2,
            };
            let mut times = [vec![], vec![]];
            for round in 0..8 {
                for i in if round % 2 == 0 { [0, 1] } else { [1, 0] } {
                    let start = std::time::Instant::now();
                    for _ in 0..4 {
                        let x = if i == 0 {
                            control_render_predecessor_test::render_frame_impl(
                                l, &src, sr, &v, None, None,
                            )
                        } else {
                            render_frame_impl(l, &src, sr, &v, None, None)
                        };
                        std::hint::black_box(x.unwrap());
                    }
                    if round >= 2 {
                        times[i].push(start.elapsed().as_secs_f64() * 1000.);
                    }
                }
            }
            for a in &mut times {
                a.sort_by(f64::total_cmp);
            }
            println!(
                "V6_RUST_BENCH kind={kind:?} frames=4 samples=2 oldMS={} newMS={} pairs=6",
                times[0][3], times[1][3]
            );
        }
    }
}
