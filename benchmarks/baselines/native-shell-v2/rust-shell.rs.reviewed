//! Logical macOS shell components. AX bounds are finite observations; all
//! captured background optics are native; unmeasured reflow, state timing and resize curves are portable.
use crate::shell_native_material::{source_from_scene, ShellMaterial};
use crate::{
    public::{Effect, Glass, PublicShape, Scheme},
    Color, Error, Interaction, Result, Scene, Vec2, Viewport,
};
pub type Rect = [f64; 4];
fn finite(a: &[f64]) -> bool {
    a.iter().all(|x| x.is_finite())
}
fn positive(x: f64) -> bool {
    x.is_finite() && x > 0.
}
fn unit(x: f64) -> bool {
    (0. ..=1.).contains(&x)
}
fn rect_ok(r: Rect) -> bool {
    finite(&r) && positive(r[2]) && positive(r[3]) && finite(&[r[0] + r[2], r[1] + r[3]])
}
fn tone(scheme: Scheme, light: Color, dark: Color) -> Color {
    if scheme == Scheme::Light {
        light
    } else {
        dark
    }
}
fn frame(r: Rect, q: Rect) -> Rect {
    [r[0] + q[0], r[1] + q[1], q[2], q[3]]
}
pub const WIDGET_CONTENT_SIZE: f64 = 164.;
pub const WIDGET_HOST_SIZE: f64 = 180.;
pub const APPS_SIZE: Vec2 = [844., 577.];
pub const DOCK_TILE_SIZE: f64 = 46.;
pub const DOCK_THICKNESS: f64 = 59.;
pub const DOCK_SEPARATOR_HIT: f64 = 21.;

#[derive(Clone, Debug, PartialEq)]
pub enum LayerKind {
    Glass,
    Solid(Color),
}
#[derive(Clone, Debug, PartialEq)]
pub struct Layer {
    pub id: String,
    pub rect: Rect,
    pub radius: f64,
    pub scheme: Scheme,
    pub kind: LayerKind,
    pub opacity: f64,
    pub segment: Option<[Vec2; 2]>,
    pub ring: Option<[f64; 3]>,
    pub native_profile: Option<ShellMaterial>,
}
impl Layer {
    pub fn new(
        id: impl Into<String>,
        rect: Rect,
        radius: f64,
        scheme: Scheme,
        kind: LayerKind,
        opacity: f64,
    ) -> Result<Self> {
        let id = id.into();
        if id.is_empty()
            || !rect_ok(rect)
            || !radius.is_finite()
            || radius < 0.
            || radius > rect[2].min(rect[3]) / 2.
            || !unit(opacity)
            || matches!(&kind, LayerKind::Solid(c) if !c.iter().all(|x| unit(*x)))
        {
            return Err(Error("invalid shell layer"));
        }
        Ok(Self {
            id,
            rect,
            radius,
            scheme,
            kind,
            opacity,
            segment: None,
            ring: None,
            native_profile: None,
        })
    }
    pub fn native_glass(
        id: impl Into<String>,
        rect: Rect,
        radius: f64,
        scheme: Scheme,
        profile: ShellMaterial,
        opacity: f64,
    ) -> Result<Self> {
        let mut l = Self::new(id, rect, radius, scheme, LayerKind::Glass, opacity)?;
        l.native_profile = Some(profile);
        Ok(l)
    }
    pub fn stroke(
        id: impl Into<String>,
        from: Vec2,
        to: Vec2,
        width: f64,
        scheme: Scheme,
        color: Color,
        opacity: f64,
    ) -> Result<Self> {
        if !finite(&from) || !finite(&to) || !positive(width) {
            return Err(Error("invalid stroke"));
        }
        let r = width / 2.;
        let rect = [
            from[0].min(to[0]) - r,
            from[1].min(to[1]) - r,
            (from[0] - to[0]).abs() + width,
            (from[1] - to[1]).abs() + width,
        ];
        let mut layer = Self::new(id, rect, r, scheme, LayerKind::Solid(color), opacity)?;
        layer.segment = Some([from, to]);
        Ok(layer)
    }
    pub fn ring(
        id: impl Into<String>,
        center: Vec2,
        radius: f64,
        width: f64,
        scheme: Scheme,
        color: Color,
        opacity: f64,
    ) -> Result<Self> {
        if !finite(&center) || !positive(radius) || !positive(width) || width >= 2. * radius {
            return Err(Error("invalid ring"));
        }
        let outer = radius + width / 2.;
        let rect = [center[0] - outer, center[1] - outer, 2. * outer, 2. * outer];
        let mut layer = Self::new(
            id,
            rect,
            width / 2.,
            scheme,
            LayerKind::Solid(color),
            opacity,
        )?;
        layer.ring = Some([center[0], center[1], radius]);
        Ok(layer)
    }
    pub fn glass_effect(&self) -> Result<Effect> {
        if self.kind != LayerKind::Glass {
            return Err(Error("glass layer required"));
        }
        Effect::new(
            &self.id,
            self.rect,
            Glass::REGULAR.appearance(self.scheme),
            PublicShape::Rounded([self.radius; 4]),
        )
    }
    fn solid_coverage(&self, p: Vec2) -> Result<bool> {
        let LayerKind::Solid(_) = self.kind else {
            return Err(Error("solid layer required"));
        };
        if !finite(&p) {
            return Err(Error("finite logical point required"));
        }
        let [x, y, w, h] = self.rect;
        let r = self.radius;
        let qx = (p[0] - x - w / 2.).abs() - w / 2. + r;
        let qy = (p[1] - y - h / 2.).abs() - h / 2. + r;
        let d = qx.max(0.).hypot(qy.max(0.)) + qx.max(qy).min(0.) - r;
        let d = if let Some([a, b]) = self.segment {
            let dx = b[0] - a[0];
            let dy = b[1] - a[1];
            let n = dx * dx + dy * dy;
            let t = if n == 0. {
                0.
            } else {
                (((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / n).clamp(0., 1.)
            };
            (p[0] - a[0] - t * dx).hypot(p[1] - a[1] - t * dy) - self.radius
        } else {
            d
        };
        let d = if let Some([x, y, r]) = self.ring {
            ((p[0] - x).hypot(p[1] - y) - r).abs() - self.radius
        } else {
            d
        };
        Ok(d <= 0.)
    }
    pub fn solid_sample(&self, p: Vec2) -> Result<Color> {
        let LayerKind::Solid(c) = self.kind else {
            return Err(Error("solid layer required"));
        };
        let a = if self.solid_coverage(p)? {
            c[3] * self.opacity
        } else {
            0.
        };
        Ok([c[0] * a, c[1] * a, c[2] * a, a])
    }
}
fn solid(id: impl Into<String>, r: Rect, radius: f64, s: Scheme, c: Color) -> Result<Layer> {
    Layer::new(id, r, radius, s, LayerKind::Solid(c), 1.)
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum WidgetStyle {
    Automatic,
    FullColor,
    Monochrome,
}
#[derive(Clone, Debug)]
pub struct WidgetLayout {
    pub content: Rect,
    pub host: Rect,
    pub active: bool,
    pub style: WidgetStyle,
    pub layers: Vec<Layer>,
}
pub fn desktop_widget(
    origin: Vec2,
    size: f64,
    scheme: Scheme,
    active: bool,
    style: WidgetStyle,
    radius: Option<f64>,
) -> Result<WidgetLayout> {
    if !finite(&origin) || !positive(size) {
        return Err(Error("invalid desktop widget"));
    }
    let style = if style == WidgetStyle::Automatic {
        if active {
            WidgetStyle::FullColor
        } else {
            WidgetStyle::Monochrome
        }
    } else {
        style
    };
    let content = [origin[0], origin[1], size, size];
    let inset = size * 8. / 164.;
    Ok(WidgetLayout {
        content,
        host: [
            origin[0] - inset,
            origin[1] - inset,
            size + 2. * inset,
            size + 2. * inset,
        ],
        active,
        style,
        layers: vec![Layer::native_glass(
            "widget-background",
            content,
            radius.unwrap_or(size * 24. / 164.),
            scheme,
            if style == WidgetStyle::FullColor {
                ShellMaterial::Widget
            } else {
                ShellMaterial::WidgetSubdued
            },
            1.,
        )?],
    })
}
#[derive(Clone, Debug)]
pub struct AppSlot {
    pub rect: Rect,
    pub selected: bool,
}
#[derive(Clone, Debug)]
pub struct AppsLayout {
    pub rect: Rect,
    pub search: Rect,
    pub search_button: Rect,
    pub placeholder: Rect,
    pub controls: [&'static str; 4],
    pub leading: Rect,
    pub trailing: Rect,
    pub divider: Rect,
    pub categories: Rect,
    pub gallery: Rect,
    pub tabs: Vec<Rect>,
    pub scroll_track: Rect,
    pub scroll_thumb: Rect,
    pub layers: Vec<Layer>,
}
#[derive(Clone, Debug)]
pub struct AppsOptions {
    pub rect: Rect,
    pub scheme: Scheme,
    pub selected_category: usize,
    pub category_widths: Vec<f64>,
    pub scroll: f64,
    pub scroll_fraction: f64,
    pub slots: Vec<AppSlot>,
    pub radius: f64,
}
impl Default for AppsOptions {
    fn default() -> Self {
        Self {
            rect: [0., 0., 844., 577.],
            scheme: Scheme::Dark,
            selected_category: 0,
            category_widths: vec![98.5, 57.5, 67.5],
            scroll: 0.,
            scroll_fraction: 72.5 / 469.,
            slots: vec![],
            radius: 24.,
        }
    }
}
pub fn apps_gallery(o: &AppsOptions) -> Result<AppsLayout> {
    apps_gallery_mode(o, false)
}
fn apps_gallery_mode(o: &AppsOptions, category_view: bool) -> Result<AppsLayout> {
    let rect = o.rect;
    let [_, _, w, h] = rect;
    let s = o.scheme;
    if !rect_ok(rect)
        || w < 190.
        || h < 130.
        || o.category_widths.len() > 100
        || !o.category_widths.iter().all(|v| positive(*v))
        || !unit(o.scroll)
        || !positive(o.scroll_fraction)
        || o.scroll_fraction > 1.
        || o.slots.len() > 512
    {
        return Err(Error("invalid Apps gallery"));
    }
    let fg = tone(s, [0., 0., 0., 0.09], [1., 1., 1., 0.12]);
    let selected = tone(s, [0., 0., 0., 0.12], [1., 1., 1., 0.18]);
    let search = frame(rect, [59., 11., w - 115., 34.]);
    let search_button = frame(rect, [61., 17., 25., 22.]);
    let leading = frame(rect, [15., 10.5, 34., 34.]);
    let trailing = frame(rect, [w - 44., 10.5, 27., 34.]);
    let divider = frame(rect, [20., 56., w - 40., 1.]);
    let categories = frame(rect, [20., 67., w - 40., 24.]);
    let top = if category_view { 57. } else { 102. };
    let gallery = frame(rect, [0., top, w, h - top]);
    let track = frame(rect, [w - 18., top - 1., 19., h - top + 2.]);
    let track_height = track[3] - 8.;
    let th = track_height.min((track_height * o.scroll_fraction).max(6.));
    let thumb = [
        rect[0] + w - 9.,
        track[1] + 4. + (track_height - th) * o.scroll,
        6.,
        th,
    ];
    let mut layers = vec![
        Layer::native_glass("apps-panel", rect, o.radius, s, ShellMaterial::Apps, 1.)?,
        solid("apps-search", search, 17., s, fg)?,
        solid("apps-leading", leading, 17., s, fg)?,
        solid("apps-trailing", trailing, 13.5, s, fg)?,
        solid("apps-divider", divider, 0.5, s, fg)?,
    ];
    // AX roles and button bounds are observed. The glyphs are portable vector counterparts.
    let mark = tone(s, [0., 0., 0., 0.72], [1., 1., 1., 0.84]);
    let bc = [leading[0] + 17., leading[1] + 17.];
    let sc = [search_button[0] + 11., search_button[1] + 10.];
    let mc = [trailing[0] + 13.5, trailing[1] + 17.];
    layers.push(Layer::stroke(
        "apps-back-upper",
        [bc[0] + 2., bc[1] - 5.],
        [bc[0] - 3., bc[1]],
        1.8,
        s,
        mark,
        1.,
    )?);
    layers.push(Layer::stroke(
        "apps-back-lower",
        [bc[0] - 3., bc[1]],
        [bc[0] + 2., bc[1] + 5.],
        1.8,
        s,
        mark,
        1.,
    )?);
    layers.push(Layer::ring("apps-search-ring", sc, 5., 1.6, s, mark, 1.)?);
    layers.push(Layer::stroke(
        "apps-search-handle",
        [sc[0] + 3.6, sc[1] + 3.6],
        [sc[0] + 7., sc[1] + 7.],
        1.6,
        s,
        mark,
        1.,
    )?);
    for i in -1..=1 {
        layers.push(solid(
            format!("apps-more-{}", i + 1),
            [mc[0] + f64::from(i) * 5. - 1.35, mc[1] - 1.35, 2.7, 2.7],
            1.35,
            s,
            mark,
        )?);
    }
    let mut cursor = categories[0];
    let mut tabs = vec![];
    for (i, v) in o.category_widths.iter().enumerate() {
        let width = v.min(categories[0] + categories[2] - cursor);
        if width <= 0. {
            break;
        }
        let tab = [cursor, categories[1], width, 24.];
        tabs.push(tab);
        if i == o.selected_category {
            layers.push(solid(
                "apps-selected-category",
                tab,
                12f64.min(width / 2.),
                s,
                selected,
            )?);
        }
        cursor += width + 8.;
    }
    for (i, slot) in o.slots.iter().enumerate() {
        if !rect_ok(slot.rect) {
            return Err(Error("invalid app slot"));
        }
        let r = frame(rect, slot.rect);
        if slot.selected
            && r[0] >= gallery[0]
            && r[1] >= gallery[1]
            && r[0] + r[2] <= gallery[0] + gallery[2]
            && r[1] + r[3] <= gallery[1] + gallery[3]
        {
            layers.push(solid(
                format!("apps-slot-{i}"),
                r,
                12f64.min(r[2] / 2.).min(r[3] / 2.),
                s,
                selected,
            )?);
        }
    }
    if o.scroll_fraction < 1. {
        layers.push(solid(
            "apps-scroll-thumb",
            thumb,
            3f64.min(th / 2.),
            s,
            tone(s, [0., 0., 0., 0.28], [1., 1., 1., 0.28]),
        )?);
    }
    Ok(AppsLayout {
        rect,
        search,
        search_button,
        placeholder: frame(rect, [90., 11., w - 146., 34.]),
        controls: ["Back", "Search", "More", "Applications"],
        leading,
        trailing,
        divider,
        categories,
        gallery,
        tabs,
        scroll_track: track,
        scroll_thumb: thumb,
        layers,
    })
}
#[derive(Clone, Debug)]
pub struct AppRecord {
    pub name: String,
    pub category: String,
}
pub fn search_apps<'a>(
    items: &'a [AppRecord],
    query: &str,
    category: Option<&str>,
) -> Result<Vec<&'a AppRecord>> {
    if items.len() > 100_000 {
        return Err(Error("catalog budget exceeded"));
    }
    let q: String = query.chars().flat_map(char::to_lowercase).collect();
    let words: Vec<_> = q.split_whitespace().collect();
    Ok(items
        .iter()
        .filter(|a| {
            category.is_none_or(|c| a.category == c)
                && words.iter().all(|w| {
                    a.name
                        .chars()
                        .flat_map(char::to_lowercase)
                        .collect::<String>()
                        .contains(w)
                })
        })
        .collect())
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum DockOrientation {
    Bottom,
    Left,
    Right,
}
#[derive(Clone, Debug)]
pub struct DockSeparator {
    pub hit: Rect,
    pub line: Rect,
}
#[derive(Clone, Debug)]
pub struct DockLayout {
    pub rect: Rect,
    pub orientation: DockOrientation,
    pub tile_size: f64,
    pub separators: Vec<DockSeparator>,
    pub layers: Vec<Layer>,
}
pub fn dock_layout(
    origin: Vec2,
    orientation: DockOrientation,
    tile_size: f64,
    length: f64,
    scheme: Scheme,
    separator_fractions: &[f64],
    radius: Option<f64>,
) -> Result<DockLayout> {
    if !finite(&origin)
        || !positive(tile_size)
        || !positive(length)
        || separator_fractions.len() > 128
        || !separator_fractions.iter().all(|x| *x > 0. && *x < 1.)
    {
        return Err(Error("invalid Dock layout"));
    }
    let mut fractions = separator_fractions.to_vec();
    fractions.sort_by(f64::total_cmp);
    if fractions.windows(2).any(|p| p[0] == p[1]) {
        return Err(Error("duplicate separator"));
    }
    let scale = tile_size / 46.;
    let t = 59. * scale;
    let hit = 21. * scale;
    let vertical = orientation != DockOrientation::Bottom;
    let rect = if vertical {
        [origin[0], origin[1], t, length]
    } else {
        [origin[0], origin[1], length, t]
    };
    let transform = |r: Rect| {
        frame(
            rect,
            if vertical {
                [r[1], r[0], r[3], r[2]]
            } else {
                r
            },
        )
    };
    let radius = radius.unwrap_or(if length < t { length / 2. } else { t * 0.42 });
    let mut layers = vec![Layer::native_glass(
        "dock-glass",
        rect,
        radius,
        scheme,
        ShellMaterial::Dock,
        1.,
    )?];
    let mut separators = vec![];
    for (i, f) in fractions.iter().enumerate() {
        let at = f * length;
        let half = (hit / 2.).min(at).min(length - at);
        let inset = t * 0.18;
        let zone = transform([at - half, 0., 2. * half, t]);
        let line = transform([at - scale / 2., inset, scale, t - 2. * inset]);
        if line[0] < rect[0]
            || line[1] < rect[1]
            || line[0] + line[2] > rect[0] + rect[2]
            || line[1] + line[3] > rect[1] + rect[3]
        {
            return Err(Error("separator outside Dock"));
        }
        separators.push(DockSeparator { hit: zone, line });
        layers.push(solid(
            format!("dock-separator-{i}"),
            line,
            line[2].min(line[3]) / 2.,
            scheme,
            tone(scheme, [0., 0., 0., 0.24], [1., 1., 1., 0.24]),
        )?);
    }
    Ok(DockLayout {
        rect,
        orientation,
        tile_size,
        separators,
        layers,
    })
}
pub fn dock_resize(
    tile_size: f64,
    delta: Vec2,
    orientation: DockOrientation,
    min: f64,
    max: f64,
) -> Result<f64> {
    if !positive(tile_size) || !finite(&delta) || !positive(min) || !positive(max) || min > max {
        return Err(Error("invalid Dock resize"));
    }
    Ok((tile_size
        + match orientation {
            DockOrientation::Bottom => -delta[1],
            DockOrientation::Left => delta[0],
            DockOrientation::Right => -delta[0],
        })
    .clamp(min, max))
}
pub fn dock_magnification(tile_size: f64, peak: f64, distance: f64, reach: f64) -> Result<f64> {
    if !positive(tile_size)
        || !positive(peak)
        || peak < tile_size
        || !distance.is_finite()
        || !positive(reach)
    {
        return Err(Error("invalid magnification"));
    }
    let t = (distance.abs() / reach).min(1.);
    Ok(tile_size + (peak - tile_size) * (0.5 + 0.5 * (std::f64::consts::PI * t).cos()))
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum NotificationStyle {
    Banner,
    Alert,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum NotificationPhase {
    Hidden,
    Entering,
    Visible,
    Exiting,
    Dismissed,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum NotificationCause {
    Close,
    Timeout,
    Swipe,
    Action,
    Clear,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum NotificationEvent {
    Show,
    Arrive,
    Hover,
    Leave,
    Expand,
    Collapse,
    Press,
    Release,
    Swipe,
    Timeout,
    Close,
    Action,
    Clear,
    Finish,
    Cancel,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct NotificationState {
    pub style: NotificationStyle,
    pub group_count: usize,
    pub phase: NotificationPhase,
    pub hover: bool,
    pub expanded: bool,
    pub pressed: bool,
    pub reason: Option<NotificationCause>,
    pub activate: bool,
}
impl NotificationState {
    pub fn new(style: NotificationStyle, group_count: usize) -> Result<Self> {
        if !(1..=10000).contains(&group_count) {
            return Err(Error("invalid notification count"));
        }
        Ok(Self {
            style,
            group_count,
            phase: NotificationPhase::Hidden,
            hover: false,
            expanded: false,
            pressed: false,
            reason: None,
            activate: false,
        })
    }
    fn exit(&mut self, cause: NotificationCause) {
        self.phase = NotificationPhase::Exiting;
        self.reason = Some(cause);
        self.hover = false;
        self.pressed = false;
        self.activate = cause == NotificationCause::Action;
    }
    pub fn advance(mut self, event: NotificationEvent, inside: bool) -> Result<Self> {
        use NotificationCause as C;
        use NotificationEvent as E;
        use NotificationPhase as P;
        if !(1..=10000).contains(&self.group_count) {
            return Err(Error("invalid notification count"));
        }
        self.activate = false;
        if event == E::Show && matches!(self.phase, P::Hidden | P::Dismissed) {
            self = Self::new(self.style, self.group_count)?;
            self.phase = P::Entering;
        } else if event == E::Arrive && self.phase == P::Entering {
            self.phase = P::Visible;
        } else if event == E::Finish && self.phase == P::Exiting {
            self.phase = P::Dismissed;
            self.expanded = false;
        } else if matches!(self.phase, P::Entering | P::Visible) {
            match event {
                E::Hover => self.hover = true,
                E::Leave => {
                    self.hover = false;
                    self.pressed = false;
                }
                E::Expand => self.expanded = true,
                E::Collapse => self.expanded = false,
                E::Press => self.pressed = inside,
                E::Release => {
                    if self.pressed && inside {
                        if self.group_count > 1 && !self.expanded {
                            self.expanded = true;
                        } else {
                            self.exit(C::Action);
                        }
                    }
                    self.pressed = false;
                }
                E::Cancel => self.pressed = false,
                E::Timeout => {
                    if self.style == NotificationStyle::Banner && !self.hover && !self.pressed {
                        self.exit(C::Timeout);
                    }
                }
                E::Close => self.exit(C::Close),
                E::Swipe => self.exit(C::Swipe),
                E::Action => self.exit(C::Action),
                E::Clear => self.exit(C::Clear),
                _ => {}
            }
        }
        Ok(self)
    }
}
#[derive(Clone, Copy, Debug)]
pub struct NotificationOptions {
    pub screen: Rect,
    pub width: f64,
    pub height: f64,
    pub margin: f64,
    pub top: f64,
    pub gap: f64,
    pub scheme: Scheme,
    pub radius: f64,
    pub subdued: bool,
}
impl Default for NotificationOptions {
    fn default() -> Self {
        Self {
            screen: [0., 0., 1710., 1107.],
            width: 344.,
            height: 57.,
            margin: 16.,
            top: 50.,
            gap: 8.,
            scheme: Scheme::Dark,
            radius: 20.,
            subdued: false,
        }
    }
}
#[derive(Clone, Debug)]
pub struct NotificationLayout {
    pub rect: Rect,
    pub cards: Vec<Rect>,
    pub close: Rect,
    pub action: Rect,
    pub state: NotificationState,
    pub layers: Vec<Layer>,
}
pub fn notification_layout(
    state: NotificationState,
    o: NotificationOptions,
) -> Result<NotificationLayout> {
    use NotificationPhase as P;
    let w = o.width;
    let h = o.height;
    let [sx, sy, sw, sh] = o.screen;
    if !rect_ok(o.screen)
        || !finite(&[w, h, o.margin, o.top, o.gap, o.radius])
        || !positive(w)
        || !positive(h)
        || o.margin < 0.
        || o.top < 0.
        || o.gap < 0.
        || o.radius < 0.
        || o.radius > w.min(h) / 2.
        || w + o.margin > sw
        || h + o.top > sh
        || !(1..=10000).contains(&state.group_count)
    {
        return Err(Error("invalid notification layout"));
    }
    let x = sx + sw - o.margin - w;
    let y = sy + o.top;
    let rect = [x, y, w, h];
    let close = [x - 7., y - 7., 22., 22.];
    let mut layers = vec![];
    let mut cards = vec![];
    if !matches!(state.phase, P::Hidden | P::Dismissed) {
        let count = if state.expanded {
            state
                .group_count
                .min(((sh - o.top + o.gap) / (h + o.gap)).floor().max(1.) as usize)
                .min(32)
        } else {
            state.group_count.min(3)
        };
        for i in (0..count).rev() {
            let n = i as f64;
            let r = if state.expanded {
                [x, y + n * (h + o.gap), w, h]
            } else {
                [x + n * 4., y + n * 5., w - n * 8., h]
            };
            if r[2] <= 0. {
                return Err(Error("invalid stack width"));
            }
            cards.insert(0, r);
            layers.push(Layer::native_glass(
                format!("notification-{i}"),
                r,
                o.radius.min(r[2] / 2.).min(h / 2.),
                o.scheme,
                if o.subdued {
                    ShellMaterial::NotificationSubdued
                } else {
                    ShellMaterial::Notification
                },
                1.,
            )?);
        }
        if state.hover {
            layers.push(solid(
                "notification-close",
                close,
                11.,
                o.scheme,
                tone(o.scheme, [0.95, 0.95, 0.96, 0.96], [0.18, 0.18, 0.19, 0.96]),
            )?);
            let cx = close[0] + 11.;
            let cy = close[1] + 11.;
            let c = tone(o.scheme, [0., 0., 0., 0.9], [1., 1., 1., 0.9]);
            layers.push(Layer::stroke(
                "notification-close-x1",
                [cx - 3., cy - 3.],
                [cx + 3., cy + 3.],
                1.5,
                o.scheme,
                c,
                1.,
            )?);
            layers.push(Layer::stroke(
                "notification-close-x2",
                [cx + 3., cy - 3.],
                [cx - 3., cy + 3.],
                1.5,
                o.scheme,
                c,
                1.,
            )?);
        }
    }
    Ok(NotificationLayout {
        rect,
        cards,
        close,
        action: rect,
        state,
        layers,
    })
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct NotificationPose {
    pub translation: Vec2,
    pub scale: Vec2,
    pub opacity: f64,
}
pub fn notification_duration(reason: Option<NotificationCause>) -> u32 {
    match reason {
        Some(NotificationCause::Close) => 440,
        Some(NotificationCause::Swipe) => 220,
        None => 260,
        _ => 180,
    }
}
pub fn notification_pose(
    state: NotificationState,
    progress: f64,
    width: f64,
    height: f64,
) -> Result<NotificationPose> {
    use NotificationCause as C;
    use NotificationPhase as P;
    if !progress.is_finite() || !positive(width) || !positive(height) {
        return Err(Error("invalid notification pose"));
    }
    let u = progress.clamp(0., 1.);
    let t = u * u * (3. - 2. * u);
    let (translation, scale, opacity) = match state.phase {
        P::Hidden | P::Dismissed => ([0., 0.], [1., 1.], 0.),
        P::Entering => ([(1. - t) * width, 0.], [1., 1.], t),
        P::Exiting => match state.reason {
            Some(C::Close) => ([0., -1.15 * t], [1. + 0.085 * t, 1. + 0.065 * t], 1. - t),
            Some(C::Swipe) => ([width * t, 0.], [1., 1.], 1. - t),
            _ => ([0., -height * 0.08 * t], [1. - 0.02 * t; 2], 1. - t),
        },
        P::Visible => ([0., 0.], [1., 1.], 1.),
    };
    Ok(NotificationPose {
        translation,
        scale,
        opacity,
    })
}
pub fn apply_notification_pose(
    shell: &NotificationLayout,
    pose: NotificationPose,
) -> Result<NotificationLayout> {
    if !finite(&pose.translation) || !pose.scale.iter().all(|x| positive(*x)) || !unit(pose.opacity)
    {
        return Err(Error("invalid notification pose"));
    }
    let [x, y, w, h] = shell.rect;
    let transform = |r: Rect| {
        [
            x + w / 2. + (r[0] - x - w / 2.) * pose.scale[0] + pose.translation[0],
            y + h / 2. + (r[1] - y - h / 2.) * pose.scale[1] + pose.translation[1],
            r[2] * pose.scale[0],
            r[3] * pose.scale[1],
        ]
    };
    let point = |p: Vec2| {
        [
            x + w / 2. + (p[0] - x - w / 2.) * pose.scale[0] + pose.translation[0],
            y + h / 2. + (p[1] - y - h / 2.) * pose.scale[1] + pose.translation[1],
        ]
    };
    let layers = shell
        .layers
        .iter()
        .map(|l| {
            if let (Some([a, b]), LayerKind::Solid(c)) = (l.segment, &l.kind) {
                Layer::stroke(
                    &l.id,
                    point(a),
                    point(b),
                    2. * l.radius * pose.scale[0].min(pose.scale[1]),
                    l.scheme,
                    *c,
                    l.opacity * pose.opacity,
                )
            } else if let Some(profile) = l.native_profile {
                Layer::native_glass(
                    &l.id,
                    transform(l.rect),
                    l.radius * pose.scale[0].min(pose.scale[1]),
                    l.scheme,
                    profile,
                    l.opacity * pose.opacity,
                )
            } else {
                Layer::new(
                    &l.id,
                    transform(l.rect),
                    l.radius * pose.scale[0].min(pose.scale[1]),
                    l.scheme,
                    l.kind.clone(),
                    l.opacity * pose.opacity,
                )
            }
        })
        .collect::<Result<Vec<_>>>()?;
    Ok(NotificationLayout {
        rect: transform(shell.rect),
        cards: shell.cards.iter().map(|r| transform(*r)).collect(),
        close: transform(shell.close),
        action: transform(shell.action),
        state: shell.state,
        layers,
    })
}
// Composition takes place at each final sample. The closure may use a host
// resolved native_filter::Binding and AirMipSource instead of presentation.
/// Explicit host-selected native graph foreground. The original vector mask,
/// sampled source, LOD, opacity and hue policy are supplied, not inferred.
pub struct ShellForegroundBinding<'a> {
    pub id: &'a str,
    pub profile: ShellMaterial,
    pub source: &'a crate::air_optics::MipSource,
    pub source_rect: Rect,
    pub lod: f64,
    pub opacity: f64,
    pub preserve_hue: bool,
    pub path: Option<&'a crate::vector::Path>,
}
pub fn render_layers_with(
    layers: &[Layer],
    view: &Viewport,
    render_glass: impl FnMut(&Layer, &Effect, &Viewport) -> Result<Vec<Color>>,
) -> Result<Vec<Color>> {
    render_layers_with_foreground(layers, view, &[], render_glass)
}
pub fn render_layers_with_foreground(
    layers: &[Layer],
    view: &Viewport,
    foreground: &[ShellForegroundBinding<'_>],
    mut render_glass: impl FnMut(&Layer, &Effect, &Viewport) -> Result<Vec<Color>>,
) -> Result<Vec<Color>> {
    let mut bindings = std::collections::HashMap::new();
    for b in foreground {
        let mut matches = layers.iter().filter(|l| l.id == b.id);
        if !matches
            .next()
            .is_some_and(|l| matches!(l.kind, LayerKind::Solid(_)))
            || matches.next().is_some()
            || !rect_ok(b.source_rect)
            || !b.lod.is_finite()
            || !unit(b.opacity)
            || bindings.insert(b.id, b).is_some()
        {
            return Err(Error("invalid shell foreground binding"));
        }
        if let Some(path) = b.path {
            let layer = layers.iter().find(|l| l.id == b.id).unwrap();
            if !path.within_rect(layer.rect) {
                return Err(Error("foreground path outside layer bounds"));
            }
        }
    }
    let rate = view.density * view.magnification;
    let n = view
        .width
        .checked_mul(view.height)
        .ok_or(Error("shell pixel overflow"))?;
    let count = view
        .samples
        .checked_mul(view.samples)
        .ok_or(Error("shell sample overflow"))?;
    if n == 0
        || layers.len() > 512
        || !(1..=16).contains(&view.samples)
        || !positive(view.density)
        || !positive(view.magnification)
        || !positive(rate)
        || !finite(&view.origin)
        || n.checked_mul(count).is_none_or(|n| n > 16_777_216)
        || n.checked_mul(count)
            .and_then(|n| n.checked_mul(layers.len().max(1)))
            .is_none_or(|n| n > 134_217_728)
    {
        return Err(Error("invalid shell frame"));
    }
    let mut output = vec![[0.; 4]; n];
    for sy in 0..view.samples {
        for sx in 0..view.samples {
            let origin = [
                view.origin[0] + ((sx as f64 + 0.5) / view.samples as f64 - 0.5) / rate,
                view.origin[1] + ((sy as f64 + 0.5) / view.samples as f64 - 0.5) / rate,
            ];
            let sub = Viewport {
                origin,
                samples: 1,
                ..*view
            };
            let mut plane = vec![[0.; 4]; n];
            for l in layers {
                if !rect_ok(l.rect) || !unit(l.opacity) {
                    return Err(Error("invalid shell layer"));
                }
                let world = l
                    .rect
                    .iter()
                    .chain(origin.iter())
                    .map(|x| x.abs())
                    .fold(1., f64::max);
                if world * f64::EPSILON * 16. > 1. / rate / 16. {
                    return Err(Error("shell coordinate precision exhausted"));
                }
                if let Some(b) = bindings.get(l.id.as_str()) {
                    let [rx, ry, rw, rh] = l.rect;
                    let [a, c, w, h] = b.source_rect;
                    let capture = b.profile.vibrancy(l.scheme);
                    for y in 0..view.height {
                        for x in 0..view.width {
                            let p = [
                                origin[0] + (x as f64 + 0.5) / rate,
                                origin[1] + (y as f64 + 0.5) / rate,
                            ];
                            if p[0] < rx
                                || p[0] > rx + rw
                                || p[1] < ry
                                || p[1] > ry + rh
                                || l.opacity == 0.
                                || b.opacity == 0.
                            {
                                continue;
                            }
                            let covered = if let Some(path) = b.path {
                                path.field_with_tolerance(p, 1. / (rate * 16.))?.distance <= 0.
                            } else {
                                l.solid_coverage(p)?
                            };
                            if !covered {
                                continue;
                            }
                            let i = y * view.width + x;
                            plane[i] = crate::native_appearance::vibrant_color_matrix(
                                crate::native_appearance::Vibrant {
                                    source_alpha: l.opacity * b.opacity,
                                    sampled: b
                                        .source
                                        .sample([(p[0] - a) / w, (p[1] - c) / h], b.lod)?,
                                    destination: plane[i],
                                    matrix: capture.matrix,
                                    clamp_limit: capture.clamp_limit,
                                    preserve_hue: b.preserve_hue,
                                },
                            )?;
                        }
                    }
                    continue;
                }
                let values = if l.kind == LayerKind::Glass {
                    Some(render_glass(l, &l.glass_effect()?, &sub)?)
                } else {
                    None
                };
                if values.as_ref().is_some_and(|v| v.len() != n) {
                    return Err(Error("invalid shell plane"));
                }
                for y in 0..view.height {
                    for x in 0..view.width {
                        let i = y * view.width + x;
                        let c = if let Some(v) = &values {
                            v[i].map(|a| a * l.opacity)
                        } else {
                            l.solid_sample([
                                origin[0] + (x as f64 + 0.5) / rate,
                                origin[1] + (y as f64 + 0.5) / rate,
                            ])?
                        };
                        if !finite(&c) || !unit(c[3]) {
                            return Err(Error("invalid shell color"));
                        }
                        for (k, v) in plane[i].iter_mut().enumerate() {
                            *v = c[k] + *v * (1. - c[3]);
                        }
                    }
                }
            }
            for (a, b) in output.iter_mut().zip(plane) {
                for (k, v) in a.iter_mut().enumerate() {
                    *v += b[k] / count as f64;
                }
            }
        }
    }
    Ok(output)
}
pub fn render_layers(layers: &[Layer], scene: &Scene, view: &Viewport) -> Result<Vec<Color>> {
    render_layers_foreground(layers, scene, view, &[])
}
pub fn render_layers_foreground(
    layers: &[Layer],
    scene: &Scene,
    view: &Viewport,
    foreground: &[ShellForegroundBinding<'_>],
) -> Result<Vec<Color>> {
    let native = if layers.iter().any(|l| l.native_profile.is_some()) {
        Some(source_from_scene(scene)?)
    } else {
        None
    };
    render_layers_with_foreground(layers, view, foreground, |l, effect, v| {
        if let (Some(profile), Some((source, rect))) = (l.native_profile, &native) {
            let b = profile.binding(l.scheme, *rect, 1.)?;
            effect.render_air_background_frame(
                source,
                &b.uniforms,
                v,
                *rect,
                b.shadow_offset,
                Some(&b.bleed),
            )
        } else {
            effect.render(scene, v, Interaction::default())
        }
    })
}
/// Explicit immutable native source and host mapping, without inferring the
/// WindowServer capture dimensions or the shell's adaptive control state.
pub fn render_layers_native(
    layers: &[Layer],
    source: &crate::air_optics::MipSource,
    rect: Rect,
    edr: f64,
    view: &Viewport,
) -> Result<Vec<Color>> {
    render_layers_native_foreground(layers, source, rect, edr, view, &[])
}
pub fn render_layers_native_foreground(
    layers: &[Layer],
    source: &crate::air_optics::MipSource,
    rect: Rect,
    edr: f64,
    view: &Viewport,
    foreground: &[ShellForegroundBinding<'_>],
) -> Result<Vec<Color>> {
    render_layers_with_foreground(layers, view, foreground, |l, effect, v| {
        let profile = l
            .native_profile
            .ok_or(Error("native shell material required"))?;
        let b = profile.binding(l.scheme, rect, edr)?;
        effect.render_air_background_frame(
            source,
            &b.uniforms,
            v,
            rect,
            b.shadow_offset,
            Some(&b.bleed),
        )
    })
}

/// Explicit replay of the captured displacement map. The caller supplies a
/// matching native source and UV extent; no private extent inference.
pub fn render_layers_captured(
    layers: &[Layer],
    source: &crate::air_optics::MipSource,
    rect: Rect,
    edr: f64,
    view: &Viewport,
    foreground: &[ShellForegroundBinding<'_>],
) -> Result<Vec<Color>> {
    render_layers_with_foreground(layers, view, foreground, |l, effect, v| {
        let profile = l
            .native_profile
            .ok_or(Error("native shell material required"))?;
        let b = profile.captured_binding(l.scheme, edr)?;
        effect.render_air_background_frame(
            source,
            &b.uniforms,
            v,
            rect,
            b.shadow_offset,
            Some(&b.bleed),
        )
    })
}

pub fn notification_drag_pose(
    offset: f64,
    width: f64,
    threshold: f64,
) -> Result<(NotificationPose, bool)> {
    if !offset.is_finite() || !positive(width) || !positive(threshold) {
        return Err(Error("invalid notification drag"));
    }
    let x = offset.max(0.);
    Ok((
        NotificationPose {
            translation: [x, 0.],
            scale: [1., 1.],
            opacity: 1. - (x / width).clamp(0., 1.),
        },
        x >= threshold,
    ))
}
pub fn notification_hit_test(shell: &NotificationLayout, p: Vec2) -> Result<Option<&'static str>> {
    if !finite(&p) {
        return Err(Error("invalid notification hit"));
    }
    let inside =
        |r: Rect| p[0] >= r[0] && p[0] <= r[0] + r[2] && p[1] >= r[1] && p[1] <= r[1] + r[3];
    Ok(if shell.state.hover && inside(shell.close) {
        Some("close")
    } else if shell.cards.iter().any(|r| inside(*r)) {
        Some("card")
    } else {
        None
    })
}

/// Resolved declaration, not inferred private system shell state.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ResolvedShellKind {
    Notification,
    Apps,
    Widget,
    Dock,
}
#[derive(Clone, Debug)]
pub struct ResolvedShellPanel {
    pub id: String,
    pub rect: Rect,
    pub radius: f64,
    pub opacity: f64,
    pub subdued: bool,
}
#[derive(Clone, Debug)]
pub struct ResolvedShellRegion {
    pub id: String,
    pub rect: Rect,
    pub enabled: bool,
}
#[derive(Clone, Debug)]
pub struct ResolvedShellLayout {
    pub surface: ResolvedShellKind,
    pub rect: Rect,
    pub layers: Vec<Layer>,
    pub regions: Vec<ResolvedShellRegion>,
}
/// Select the retained native declaration profile and reuse the ordinary
/// ordered shell renderer; actual shell state, bounds and masks are host inputs.
pub fn resolved_shell_layout(
    kind: ResolvedShellKind,
    scheme: Scheme,
    rect: Rect,
    panels: &[ResolvedShellPanel],
    regions: &[ResolvedShellRegion],
) -> Result<ResolvedShellLayout> {
    if !rect_ok(rect)
        || panels.is_empty()
        || panels.len()
            > if kind == ResolvedShellKind::Notification {
                32
            } else {
                1
            }
        || regions.len() > 512
    {
        return Err(Error("invalid resolved shell layout"));
    }
    let mut ids = std::collections::HashSet::new();
    let mut layers = Vec::with_capacity(panels.len());
    for panel in panels {
        if panel.id.is_empty() || !ids.insert(panel.id.as_str()) {
            return Err(Error("invalid resolved shell panel"));
        }
        let profile = match (kind, panel.subdued) {
            (ResolvedShellKind::Notification, false) => ShellMaterial::Notification,
            (ResolvedShellKind::Notification, true) => ShellMaterial::NotificationSubdued,
            (ResolvedShellKind::Apps, false) => ShellMaterial::Apps,
            (ResolvedShellKind::Widget, false) => ShellMaterial::Widget,
            (ResolvedShellKind::Widget, true) => ShellMaterial::WidgetSubdued,
            (ResolvedShellKind::Dock, false) => ShellMaterial::Dock,
            _ => return Err(Error("invalid resolved shell panel")),
        };
        layers.push(Layer::native_glass(
            &panel.id,
            panel.rect,
            panel.radius,
            scheme,
            profile,
            panel.opacity,
        )?);
    }
    ids.clear();
    for region in regions {
        if region.id.is_empty() || !rect_ok(region.rect) || !ids.insert(region.id.as_str()) {
            return Err(Error("invalid resolved shell region"));
        }
    }
    Ok(ResolvedShellLayout {
        surface: kind,
        rect,
        layers,
        regions: regions.to_vec(),
    })
}
/// Host-defined rectangular routing; native dispatch and nonrectangular masks
/// remain unqualified. Later enabled regions are foreground owners.
pub fn resolved_shell_hit_test(shell: &ResolvedShellLayout, point: Vec2) -> Result<Option<&str>> {
    if !finite(&point) {
        return Err(Error("invalid resolved shell hit"));
    }
    Ok(shell
        .regions
        .iter()
        .rev()
        .find(|r| {
            let [x, y, w, h] = r.rect;
            r.enabled && point[0] >= x && point[0] < x + w && point[1] >= y && point[1] < y + h
        })
        .map(|r| r.id.as_str()))
}

/// Host-resolved Apps cell layout. Native evidence is limited to the actual
/// 804-point, seven-column, 92-point LTR grid on the pinned target.
#[derive(Clone, Debug)]
pub struct ResolvedAppsGridOptions {
    pub origin: Vec2,
    pub width: f64,
    pub columns: usize,
    pub row_height: f64,
    pub row_gap: f64,
    pub section_gap: f64,
    pub section_counts: Vec<usize>,
    pub selected: Vec<usize>,
    pub rtl: bool,
}
impl Default for ResolvedAppsGridOptions {
    fn default() -> Self {
        Self {
            origin: [20., 113.],
            width: 804.,
            columns: 7,
            row_height: 92.,
            row_gap: 10.,
            section_gap: 25.,
            section_counts: vec![],
            selected: vec![],
            rtl: false,
        }
    }
}
#[derive(Clone, Debug)]
pub struct ResolvedAppsGrid {
    pub sections: Vec<Rect>,
    pub slots: Vec<AppSlot>,
}
/// Pass the resulting slots directly to AppsOptions. Other column counts,
/// widths and RTL order are host-selected projections, not native reflow.
pub fn resolved_apps_grid(o: &ResolvedAppsGridOptions) -> Result<ResolvedAppsGrid> {
    if !finite(&o.origin)
        || !positive(o.width)
        || !(1..=64).contains(&o.columns)
        || !positive(o.row_height)
        || !finite(&[o.row_gap, o.section_gap])
        || o.row_gap < 0.
        || o.section_gap < 0.
        || o.section_counts.is_empty()
        || o.section_counts.len() > 512
        || o.selected.len() > 512
        || o.section_counts.iter().any(|n| !(1..=512).contains(n))
    {
        return Err(Error("invalid resolved Apps grid"));
    }
    let total: usize = o.section_counts.iter().sum();
    let selection: std::collections::HashSet<usize> = o.selected.iter().copied().collect();
    if total > 512 || selection.len() != o.selected.len() || selection.iter().any(|n| *n >= total) {
        return Err(Error("invalid Apps grid selection or budget"));
    }
    let step = o.width / o.columns as f64;
    let snap = |x: f64| (x * 2. + 0.5).floor() / 2.;
    let cell_width = snap(step);
    if !positive(cell_width) {
        return Err(Error("Apps grid precision exhausted"));
    }
    let mut slots = Vec::with_capacity(total);
    let mut sections = Vec::with_capacity(o.section_counts.len());
    let mut y = o.origin[1];
    for &count in &o.section_counts {
        let rows = count.div_ceil(o.columns);
        let height = o.row_height + (rows - 1) as f64 * (o.row_height + o.row_gap);
        let rect = [o.origin[0], y, o.width, height];
        if !rect_ok(rect) {
            return Err(Error("Apps grid coordinate overflow"));
        }
        sections.push(rect);
        for i in 0..count {
            let col = if o.rtl {
                o.columns - 1 - i % o.columns
            } else {
                i % o.columns
            };
            let r = [
                o.origin[0] + snap(col as f64 * step),
                y + (i / o.columns) as f64 * (o.row_height + o.row_gap),
                cell_width,
                o.row_height,
            ];
            if !rect_ok(r) {
                return Err(Error("Apps grid coordinate overflow"));
            }
            slots.push(AppSlot {
                rect: r,
                selected: selection.contains(&slots.len()),
            });
        }
        y += height + o.section_gap;
    }
    Ok(ResolvedAppsGrid { sections, slots })
}

/// Only the measured crowded bottom Dock branch. IDs and separator roles are
/// caller-owned; no private app catalog or compositor state is inferred.
#[derive(Clone, Debug)]
pub struct CrowdedDockItem {
    pub id: String,
    pub separator: bool,
}
#[derive(Clone, Debug)]
pub struct CrowdedDockLayout {
    pub shell: ResolvedShellLayout,
    pub tile_size: f64,
    pub separators: Vec<Rect>,
}
pub fn native_dock_crowded_layout(
    screen: Rect,
    configured_tile: f64,
    orientation: DockOrientation,
    magnification: bool,
    items: &[CrowdedDockItem],
    scheme: Scheme,
    radius: f64,
) -> Result<CrowdedDockLayout> {
    if !rect_ok(screen)
        || screen[2] != 1710.
        || screen[3] != 1107.
        || configured_tile != 46.
        || orientation != DockOrientation::Bottom
        || magnification
        || !(39..=50).contains(&items.len())
        || !radius.is_finite()
        || radius < 0.
    {
        return Err(Error("unsupported native crowded Dock domain"));
    }
    let mut ids = std::collections::HashSet::new();
    if items
        .iter()
        .any(|i| i.id.is_empty() || !ids.insert(i.id.as_str()))
    {
        return Err(Error("invalid Dock item"));
    }
    let separator_count = items.iter().filter(|i| i.separator).count();
    if separator_count != 2 {
        return Err(Error("unsupported Dock separator count"));
    }
    let t = (screen[2] + 12.) / (items.len() as f64 - 0.55 * separator_count as f64 + 2.);
    let h = t + 12.;
    let mut x = screen[0] + t - 6.;
    let y = screen[1] + screen[3] - 10. - h;
    let p = (t - 9. + 0.5).floor();
    let rect = [
        screen[0] + p,
        screen[1] + (screen[3] - 10. - h + 0.5).floor(),
        screen[2] - 2. * p,
        (h + 0.5).floor(),
    ];
    let mut separators = vec![];
    let regions: Vec<_> = items
        .iter()
        .map(|i| {
            let w = t * if i.separator { 0.45 } else { 1. };
            let r = [x, y, w, h];
            x += w;
            if i.separator {
                separators.push(r);
            }
            ResolvedShellRegion {
                id: i.id.clone(),
                rect: r,
                enabled: true,
            }
        })
        .collect();
    let shell = resolved_shell_layout(
        ResolvedShellKind::Dock,
        scheme,
        rect,
        &[ResolvedShellPanel {
            id: "dock-glass".into(),
            rect,
            radius,
            opacity: 1.,
            subdued: false,
        }],
        &regions,
    )?;
    Ok(CrowdedDockLayout {
        shell,
        tile_size: t,
        separators,
    })
}

/// Bounded observed mode-to-viewport transition; the host supplies catalog
/// counts, extent, selection and scrolling. No private indexing or ranking.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum NativeAppsViewMode {
    Catalog,
    Category,
}
#[derive(Clone, Debug)]
pub struct NativeAppsView {
    pub layout: AppsLayout,
    pub grid: ResolvedAppsGrid,
    pub content_height: f64,
    pub category_strip_visible: bool,
    pub scrollbar_visible: bool,
}
pub fn native_apps_view(
    mode: NativeAppsViewMode,
    options: &AppsOptions,
    section_counts: &[usize],
    selected: &[usize],
    content_height: f64,
) -> Result<NativeAppsView> {
    if !rect_ok(options.rect)
        || options.rect[2] != 844.
        || options.rect[3] != 577.
        || !unit(options.scroll)
        || !positive(content_height)
    {
        return Err(Error("unsupported native Apps view"));
    }
    let category = mode == NativeAppsViewMode::Category;
    let viewport_height = if category { 520. } else { 475. };
    let grid = resolved_apps_grid(&ResolvedAppsGridOptions {
        origin: [20., if category { 68. } else { 113. }],
        section_counts: section_counts.to_vec(),
        selected: selected.to_vec(),
        ..Default::default()
    })?;
    let shift = (content_height - viewport_height).max(0.) * options.scroll;
    let mut o = options.clone();
    if category {
        o.category_widths.clear();
    }
    o.scroll_fraction = (viewport_height / content_height).min(1.);
    o.slots = grid
        .slots
        .iter()
        .map(|s| {
            let mut s = s.clone();
            s.rect[1] -= shift;
            s
        })
        .collect();
    Ok(NativeAppsView {
        layout: apps_gallery_mode(&o, category)?,
        grid,
        content_height,
        category_strip_visible: !category,
        scrollbar_visible: content_height > viewport_height,
    })
}

/// CoreText pre-truncation line counts, not final native card geometry.
#[derive(Clone, Copy, Debug)]
pub struct NativeNotificationLineMetrics {
    pub title_lines: usize,
    pub body_lines: usize,
    pub body_prefix_hard_breaks: usize,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct NativeNotificationIntrinsic {
    pub width: f64,
    pub height: f64,
    pub title_height: f64,
    pub body_height: f64,
    pub body_offset: f64,
    pub text_leading: f64,
    pub line_width: f64,
}
pub fn native_notification_intrinsic(
    m: NativeNotificationLineMetrics,
) -> Result<NativeNotificationIntrinsic> {
    if !(1..=4096).contains(&m.title_lines)
        || !(1..=4096).contains(&m.body_lines)
        || (![0, 4].contains(&m.body_prefix_hard_breaks)
            || (m.body_prefix_hard_breaks != 0 && m.body_lines <= 4))
    {
        return Err(Error("invalid native banner line metrics"));
    }
    let title_height = if m.title_lines > 2 {
        31.5
    } else {
        16. * m.title_lines as f64
    };
    let body_height = if m.body_lines > 4 {
        63.5
    } else {
        16. * m.body_lines as f64
    };
    let height = 25.
        + title_height
        + body_height
        + if m.body_lines > 4 && m.body_prefix_hard_breaks == 4 {
            0.5
        } else {
            0.
        };
    Ok(NativeNotificationIntrinsic {
        width: 344.,
        height,
        title_height,
        body_height,
        body_offset: 12. + title_height,
        text_leading: 58.,
        line_width: 274.,
    })
}
pub fn native_notification_layout(
    state: NotificationState,
    m: NativeNotificationLineMetrics,
    mut options: NotificationOptions,
) -> Result<(NotificationLayout, NativeNotificationIntrinsic)> {
    if state.style != NotificationStyle::Banner
        || state.group_count != 1
        || state.expanded
        || options.screen[2] != 1710.
        || options.screen[3] != 1107.
    {
        return Err(Error("unsupported native banner domain"));
    }
    let i = native_notification_intrinsic(m)?;
    options.width = i.width;
    options.height = i.height;
    options.margin = 16.;
    options.top = 50.;
    Ok((notification_layout(state, options)?, i))
}

/// Public square widget host geometry. The fixed inset is retained native
/// evidence; actual visibility and material declaration are explicit inputs.
pub fn native_square_widget_host(
    host: Rect,
    onscreen: bool,
    scheme: Scheme,
    subdued: bool,
    radius: f64,
) -> Result<WidgetLayout> {
    if !rect_ok(host) || host[2] != 180. || host[3] != 180. || !radius.is_finite() || radius < 0. {
        return Err(Error("unsupported native square widget host"));
    }
    let mut q = desktop_widget(
        [host[0] + 8., host[1] + 8.],
        164.,
        scheme,
        false,
        if subdued {
            WidgetStyle::Monochrome
        } else {
            WidgetStyle::FullColor
        },
        Some(radius),
    )?;
    if !onscreen {
        q.layers.clear();
    }
    Ok(q)
}

/// Single associated public AX occurrence. These are sample labels, not
/// private animation states or recovered optical opacity.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum NotificationObservationPhase {
    Unseen,
    BeforeSettlement,
    Settled,
    AfterSettlement,
    Absent,
}
pub fn native_notification_observation(
    previous: NotificationObservationPhase,
    metrics: NativeNotificationLineMetrics,
    sample: Option<Rect>,
    options: NotificationOptions,
    opacity: f64,
) -> Result<(NotificationObservationPhase, NotificationLayout)> {
    use NotificationObservationPhase as P;
    if !unit(opacity) {
        return Err(Error("invalid notification observation opacity"));
    }
    let mut state = NotificationState::new(NotificationStyle::Banner, 1)?;
    if sample.is_some() {
        state = state
            .advance(NotificationEvent::Show, true)?
            .advance(NotificationEvent::Arrive, true)?;
    }
    let (q, _) = native_notification_layout(state, metrics, options)?;
    let Some(r) = sample else {
        return Ok((
            if previous == P::Unseen {
                P::Unseen
            } else {
                P::Absent
            },
            q,
        ));
    };
    if previous == P::Absent
        || !finite(&r)
        || r[1] != q.rect[1]
        || (r[2] - q.rect[2]).abs() > 2f64.powi(-40)
        || r[3] != q.rect[3]
    {
        return Err(Error("unsupported notification observation"));
    }
    let phase = if r[0] == q.rect[0] {
        P::Settled
    } else if matches!(previous, P::Settled | P::AfterSettlement) {
        P::AfterSettlement
    } else {
        P::BeforeSettlement
    };
    Ok((
        phase,
        apply_notification_pose(
            &q,
            NotificationPose {
                translation: [r[0] - q.rect[0], 0.],
                scale: [1., 1.],
                opacity,
            },
        )?,
    ))
}
