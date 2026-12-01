//! Resolution-independent native-evidence control composition. Timing is a measured
//! interpolation, not a recovered private event dispatcher or spring solver.
use crate::{
    air_optics::MipSource,
    control_evidence as evidence,
    native_appearance::{self, Vibrant},
    native_filter::{self, Binding},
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
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Style {
    Regular,
    Clear,
    Prominent,
    Menu,
    SliderThumb,
}
impl Style {
    fn name(self) -> &'static str {
        match self {
            Self::Regular => "regular",
            Self::Clear => "clear",
            Self::Prominent => "prominent",
            Self::Menu => "menu",
            Self::SliderThumb => "slider-thumb",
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
    pub enabled: bool,
    pub focused: bool,
    pub reduce_motion: bool,
    pub rtl: bool,
    pub disabled_items: Vec<usize>,
    pub time: f64,
    pub start: f64,
    pub phase: Phase,
    pub motion: Motion,
    pub tracking: bool,
    pub pressed: bool,
    pub dragging: bool,
    pub drag_offset: f64,
    pub drag_travel: Option<f64>,
    pub thumb_from: Vec2,
    pub thumb_material_from: f64,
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
fn snap(x: f64, n: usize) -> f64 {
    if n == 0 {
        clamp(x)
    } else {
        (clamp(x) * n as f64).round() / n as f64
    }
}
fn knots(m: Motion) -> &'static [[f64; 2]] {
    match m {
        Motion::SliderTap => evidence::SLIDER_TAP,
        Motion::MenuCancel => evidence::MENU_CANCEL,
        Motion::MenuChoose => evidence::MENU_CHOOSE,
        Motion::None => &[[0., 1.]],
    }
}
pub fn timing(m: Motion, t: f64) -> Result<f64> {
    curve(knots(m), t)
}
fn curve(a: &[[f64; 2]], t: f64) -> Result<f64> {
    if !t.is_finite() || t < 0. {
        return Err(Error("invalid control timing"));
    }
    if t >= a.last().unwrap()[0] {
        return Ok(a.last().unwrap()[1]);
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
    Ok(clamp(
        (2. * x * x * x - 3. * x * x + 1.) * y
            + (x * x * x - 2. * x * x + x) * h * slope(i)
            + (-2. * x * x * x + 3. * x * x) * z
            + (x * x * x - x * x) * h * slope(i + 1),
    ))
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
impl State {
    fn thumb_active(&self) -> bool {
        self.kind == Kind::Slider && self.tracking && self.pressed
    }
    fn thumb_progress(&self, t: f64) -> Result<Vec2> {
        let target = if self.thumb_active() { 1. } else { 0. };
        let w = if self.reduce_motion {
            1.
        } else {
            curve(
                if self.thumb_active() {
                    THUMB_PRESS_SHAPE
                } else {
                    THUMB_SHAPE
                },
                t - self.thumb_start,
            )?
        };
        Ok(self.thumb_from.map(|v| v + (target - v) * w))
    }
    fn thumb_material(&self, t: f64) -> Result<f64> {
        let active = self.thumb_active();
        let target = if active { 1. } else { 0. };
        let w = if self.reduce_motion {
            1.
        } else {
            curve(
                if active { THUMB_LIFT } else { THUMB_UNLIFT },
                t - self.thumb_start,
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
            value: 0.25,
            from: 0.25,
            target: 0.25,
            steps: 0,
            enabled: true,
            focused: false,
            reduce_motion: false,
            rtl: false,
            disabled_items: vec![],
            time: 0.,
            start: 0.,
            phase: Phase::Idle,
            motion: Motion::None,
            tracking: false,
            pressed: false,
            dragging: false,
            drag_offset: 0.,
            drag_travel: None,
            thumb_from: [0.; 2],
            thumb_material_from: 0.,
            thumb_start: 0.,
            activate: false,
            changed: false,
        }
    }
    pub fn validate(&self) -> Result<()> {
        if matches!(self.style, Style::Menu | Style::SliderThumb)
            || self.count == 0
            || self.count > 128
            || self.selected >= self.count
            || self.highlight.is_some_and(|i| i >= self.count)
            || ![self.value, self.from, self.target].into_iter().all(unit)
            || self.steps > 1000000
            || !self.time.is_finite()
            || self.time < 0.
            || !self.start.is_finite()
            || self.start < 0.
            || self.start > self.time
            || !self.drag_offset.is_finite()
            || self.drag_travel.is_some_and(|x| !x.is_finite() || x <= 0.)
            || !unit(self.thumb_material_from)
            || !self.thumb_from.into_iter().all(unit)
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
        let value = if self.motion == Motion::SliderTap {
            self.from
                + (self.target - self.from)
                    * if self.reduce_motion {
                        1.
                    } else {
                        timing(self.motion, t - self.start)?
                    }
        } else {
            self.value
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
        if self.kind == Kind::Segmented {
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
        if n.motion == Motion::SliderTap && (n.reduce_motion || t - n.start >= 0.36) {
            n.motion = Motion::None;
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
                    Kind::Segmented | Kind::Dropdown => {
                        if input.index.is_none() {
                            return Err(Error("selection required"));
                        }
                        n.select(input.index)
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
                    } else {
                        0.01
                    };
                    let v = match key {
                        Key::Home => Some(0.),
                        Key::End => Some(1.),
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
                        n.set_value(v, p.value, true)?;
                    }
                }
                Kind::Segmented => {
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
            Kind::Button => match event {
                Event::Down => {
                    n.tracking = input.inside;
                    n.pressed = input.inside;
                    n.phase = if input.inside {
                        Phase::Tracking
                    } else {
                        Phase::Idle
                    };
                }
                Event::Move => n.pressed = n.tracking && input.inside,
                Event::Up => {
                    n.activate = n.tracking && input.inside;
                    n.stop();
                }
                _ => {}
            },
            Kind::Segmented => match event {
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
pub const DEFAULT_ACCENT: Color = [0., 0.4784314036369324, 1., 1.];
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
#[derive(Clone, Debug)]
pub struct ControlLayout {
    pub kind: Kind,
    pub scheme: Scheme,
    pub rtl: bool,
    pub rect: Rect,
    pub items: Vec<Rect>,
    pub thumb: Option<Rect>,
    pub track: Option<Rect>,
    pub popup: Option<Rect>,
    pub solid: Vec<Layer>,
    pub glass: Option<OpticalLayer>,
    pub pose: Pose,
}
fn neutral(s: Scheme, a: f64) -> Color {
    let c = if s == Scheme::Dark { 1. } else { 0. };
    [c, c, c, a]
}
pub fn layout(s: &State, t: f64, o: LayoutOptions) -> Result<ControlLayout> {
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
    let k = h / 24.;
    let mut l = ControlLayout {
        kind: s.kind,
        scheme: s.scheme,
        rtl: s.rtl,
        rect: o.rect,
        items: vec![],
        thumb: None,
        track: None,
        popup: None,
        solid: vec![],
        glass: None,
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
    if matches!(s.kind, Kind::Segmented | Kind::Dropdown) {
        let z = if !s.enabled && s.kind == Kind::Dropdown {
            0.5
        } else {
            1.
        };
        q("base", o.rect, 6. * k, n(0.0470588244497776), z)?;
        q("base-2", o.rect, 6. * k, n(0.03), z)?;
    }
    match s.kind {
        Kind::Segmented => {
            let sw = w / s.count as f64;
            for i in 0..s.count {
                let j = if s.rtl { s.count - 1 - i } else { i };
                l.items.push([x + j as f64 * sw, y, sw, h]);
            }
            let inset_rect = |i: usize| {
                let b = l.items[i];
                let j = if s.rtl { s.count - 1 - i } else { i };
                let v = if j == 0 { 0. } else { k.min(b[2] * 0.1) };
                [b[0] + v, b[1], b[2] - v, b[3]]
            };
            let r = inset_rect(s.selected);
            let z = if s.enabled { 1. } else { 0.25 };
            for (i, c) in [a(1.), n(oa), a(0.5), a(0.5)].into_iter().enumerate() {
                q(&format!("selected-{i}"), r, 6. * k, c, z)?;
            }
            if let Some(i) = s.highlight.filter(|&i| i != s.selected && s.tracking) {
                let r = inset_rect(i);
                q("press", r, 6. * k, n(oa), 1.)?;
                q("press-2", r, 6. * k, n(oa), 1.)?;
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
                    [x + j as f64 * sw, y + 5. * k, k.min(sw * 0.1), 14. * k],
                    k / 2.,
                    n(oa),
                    1.,
                )?;
            }
        }
        Kind::Slider => {
            let k = h / 16.;
            let tw = w.min((20. + 5. * p.thumb_progress[0]) * k);
            let th = (16. + 4. * p.thumb_progress[1]) * k;
            let tk = th / 16.;
            let ty = y + (h - th) / 2.;
            let v = if s.rtl { 1. - p.value } else { p.value };
            let cx = x + tw / 2. + (w - tw) * v;
            let track = [x, y + 5. * k, w, 6. * k];
            let fill = if s.rtl {
                [cx, y + 5. * k, x + w - cx, 6. * k]
            } else {
                [x, y + 5. * k, cx - x, 6. * k]
            };
            let thumb = [cx - tw / 2., ty, tw, th];
            l.track = Some(track);
            l.thumb = Some(thumb);
            q("track", track, 3. * k, n(oa), 1.)?;
            if fill[2] > 0. {
                if s.enabled {
                    for (i, c) in [a(1.), n(oa), a(0.5), a(0.5)].into_iter().enumerate() {
                        q(&format!("fill-{i}"), fill, 3. * k, c, 1.)?;
                    }
                } else {
                    q("fill-disabled", fill, 3. * k, n(oa), 0.25)?;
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
                    [cx - tw / 2., ty + dy * tk, tw, th],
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
                radius: (6. * k).min(w / 2.),
                profile: s.style,
                pressed: s.pressed,
                opacity: 1.,
            });
        }
        Kind::Dropdown => {
            if p.visible {
                let mw = o.menu_width;
                let mh = o.row_height * s.count as f64 + 10.;
                let px = if s.rtl { x + w - mw } else { x };
                let py = y + h + o.menu_gap;
                let r = [px, py, mw, mh];
                l.popup = Some(r);
                l.glass = Some(OpticalLayer {
                    rect: r,
                    radius: 12_f64.min(mw / 2.).min(mh / 2.),
                    profile: Style::Menu,
                    pressed: false,
                    opacity: p.opacity,
                });
                for i in 0..s.count {
                    l.items.push([
                        px + 5.,
                        py + 5. + i as f64 * o.row_height,
                        mw - 10.,
                        o.row_height,
                    ]);
                }
                if let Some(i) = s.highlight {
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
        let v = if l.rect[2] == b[2] {
            0.5
        } else {
            (p[0] - l.rect[0] - b[2] / 2.) / (l.rect[2] - b[2])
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
        inside: hit(l.rect) || l.popup.is_some_and(hit) || l.thumb.is_some_and(hit),
        index: l.items.iter().position(|&b| hit(b)),
        thumb: l.thumb.is_some_and(hit),
        position,
        travel: l.thumb.map(|b| l.rect[2] - b[2]),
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
    let mut bytes = decode_hex(hex)?;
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
    u.blur_word = f64::from(crate::observed_blur_word(2., 1., 0.25)?);
    u.shadow_amount = 0.25 * d;
    u.shadow_height = 1e-6;
    u.shadow_distance_offset = 0.;
    u.shadow_coverage_scale = 1. / 8.;
    u.shadow_blur_word = 0.;
    u.shadow_face_opacity = 0.;
    u.shadow_base_alpha = 1.;
    u.face_opacity = 1.;
    u.outer_opacity = 0.;
    u.blur_weights = [1., 0.5, 0., -0.5];
    u.blur_distances = [-10., -1., 0., 0.];
    u.complex = true;
    let face = crate::public::native_face_words(1., 0.1, 1., [0.; 4])?;
    let shadow = crate::public::native_face_words(
        1.,
        0.,
        1.,
        [0.3374999463558197, 0.4451470971107483, 0.5625, 1.],
    )?;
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
        let mut bytes = decode_hex(hex)?;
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
/// Captured vibrant-color matrices; exact private masks remain host supplied.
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
    let (mut m, c) = button_matrix(state.style, state.scheme, state.pressed, "text")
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
    let mut out = vec![[0.; 4]; n];
    let owned = if let Some(g) = &l.glass {
        if binding.is_none() {
            Some(if g.profile == Style::SliderThumb {
                slider_thumb_optics(l.scheme, [g.rect[2], g.rect[3]], source_rect, 1.)?
            } else if g.profile == Style::Menu {
                menu_optics(l.scheme, [g.rect[2], g.rect[3]], source_rect, 1.)?
            } else {
                optics(g.profile, l.scheme, g.pressed, source_rect, 1.)?.0
            })
        } else {
            None
        }
    } else {
        None
    };
    let b = binding.or(owned.as_ref());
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
                let mut c = [0.; 4];
                for a in l.solid.iter().filter(|a| a.id != "menu-highlight") {
                    c = over(c, control_solid_sample(a, p)?, 1.);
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
                            if let Some((m, clamp_limit)) =
                                button_matrix(g.profile, l.scheme, g.pressed, role)
                            {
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
                        if a.solid_sample(p)?[3] > 0. {
                            if let (Some(s), Some(b), LayerKind::Solid(tint)) =
                                (&menu_surface, b, &a.kind)
                            {
                                q = menu_selection_color(s, source, b, source_rect, p, *tint)?;
                            } else {
                                q = over(q, a.solid_sample(p)?, 1.);
                            }
                        }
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
