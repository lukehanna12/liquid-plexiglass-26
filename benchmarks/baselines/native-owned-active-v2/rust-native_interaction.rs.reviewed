//! Measured stable button appearance; host hit testing and cancellation are explicit.
use crate::public::Scheme;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ButtonAppearance {
    pub text_matrix: [f32; 20],
    pub overlay_matrix: Option<[f32; 20]>,
    /// Native measurements include both invariant and changing backdrop scalars.
    pub backdrop_scalars_unchanged: Option<bool>,
}

fn matrix(scheme: Scheme, a: f32) -> [f32; 20] {
    matrix_with_bias(if scheme == Scheme::Dark { 1. } else { -1. }, a)
}

fn matrix_with_bias(s: f32, a: f32) -> [f32; 20] {
    [
        1., 0., 0., 0., s, 0., 1., 0., 0., s, 0., 0., 1., 0., s, 0., 0., 0., a, 0.,
    ]
}

pub fn appearance(scheme: Scheme, pressed: bool) -> ButtonAppearance {
    let a = match (scheme, pressed) {
        (Scheme::Dark, false) => 0.28,
        (Scheme::Light, false) => 0.3,
        (Scheme::Dark, true) => 0.95,
        (Scheme::Light, true) => 1.,
    };
    ButtonAppearance {
        text_matrix: matrix(scheme, a),
        overlay_matrix: pressed.then(|| matrix(scheme, 0.08)),
        backdrop_scalars_unchanged: None,
    }
}

/// Caller-resolved native matrix operands; not an automatic focus/feedback law.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ResolvedButtonAppearance {
    pub bias: f32,
    /// Idle alpha is required. Pressed alpha may use the observed endpoint law.
    pub text_alpha: Option<f32>,
}

pub fn resolved_appearance(
    pressed: bool,
    resolved: ResolvedButtonAppearance,
) -> Result<ButtonAppearance, crate::Error> {
    if !resolved.bias.is_finite() || resolved.bias.abs() > 1. {
        return Err(crate::Error("invalid resolved button bias"));
    }
    let alpha = match resolved.text_alpha {
        Some(a) => a,
        None if pressed => (1. - 0.025 * (f64::from(resolved.bias) + 1.)) as f32,
        None => return Err(crate::Error("explicit idle alpha required")),
    };
    if !alpha.is_finite() || !(0. ..=1.).contains(&alpha) {
        return Err(crate::Error("invalid resolved button alpha"));
    }
    Ok(ButtonAppearance {
        text_matrix: matrix_with_bias(resolved.bias, alpha),
        overlay_matrix: pressed.then(|| matrix_with_bias(resolved.bias, 0.08)),
        backdrop_scalars_unchanged: None,
    })
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct ButtonState {
    pub(crate) tracking: bool,
    pub pressed: bool,
    pub activate: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ButtonEvent {
    Down,
    Move,
    Up,
    Cancel,
}

impl ButtonState {
    pub fn advance(self, event: ButtonEvent, inside: bool) -> Self {
        match event {
            ButtonEvent::Down => Self {
                tracking: inside,
                pressed: inside,
                activate: false,
            },
            ButtonEvent::Move => Self {
                tracking: self.tracking,
                pressed: self.tracking && inside,
                activate: false,
            },
            ButtonEvent::Up | ButtonEvent::Cancel => Self {
                tracking: false,
                pressed: false,
                activate: event == ButtonEvent::Up && self.tracking && inside,
            },
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn button_state_and_matrix_words() {
        let s = ButtonState::default().advance(ButtonEvent::Down, true);
        assert!(s.pressed);
        let s = s.advance(ButtonEvent::Move, false);
        assert!(!s.pressed);
        let s = s.advance(ButtonEvent::Move, true);
        assert!(s.pressed);
        assert!(!s.advance(ButtonEvent::Up, false).activate);
        assert!(s.advance(ButtonEvent::Up, true).activate);
        let a = appearance(Scheme::Dark, true);
        assert_eq!(a.text_matrix[18].to_bits(), 0x3f733333);
        assert_eq!(a.overlay_matrix.unwrap()[18].to_bits(), 0x3da3d70a);
        assert_eq!(
            appearance(Scheme::Light, false).text_matrix[18].to_bits(),
            0x3e99999a
        );
    }
}

/// Resolved public axis-aligned view hierarchy. This is a bounded direct
/// hit-test contract, not an event dispatcher or a private Glass producer.
#[derive(Clone, Debug, PartialEq)]
pub struct OwnedHitView {
    pub id: String,
    pub frame: [f64; 4],
    pub bounds: [f64; 4],
    pub flipped: bool,
    pub hidden: bool,
    /// Explicit full-size content wrapper (observed AppKit Glass/container).
    pub content_wrapper: bool,
    /// Back-to-front public child order.
    pub children: Vec<OwnedHitView>,
}

#[derive(Clone, Debug, PartialEq)]
pub struct OwnedViewHit<'a> {
    pub id: &'a str,
    pub local: [f64; 2],
}

/// Geometric ownership in logical points, with parent-axis edge semantics.
/// Disabled state is deliberately not a geometric exclusion. Event delivery,
/// control activation, and private shapes are separate unresolved contracts.
pub fn owned_view_hit_test(
    root: &OwnedHitView,
    point: [f64; 2],
    parent_flipped: bool,
) -> Result<Option<OwnedViewHit<'_>>, crate::Error> {
    use crate::Error;
    use std::collections::HashSet;
    fn valid_rect(r: [f64; 4]) -> bool {
        r.iter().all(|v| v.is_finite())
            && r[2] > 0.
            && r[3] > 0.
            && (r[0] + r[2]).is_finite()
            && (r[1] + r[3]).is_finite()
    }
    if !point.iter().all(|v| v.is_finite()) {
        return Err(Error("invalid owned hit point"));
    }
    let mut seen = HashSet::new();
    let mut pending = vec![root];
    while let Some(n) = pending.pop() {
        if n.id.is_empty()
            || !seen.insert(n.id.as_str())
            || !valid_rect(n.frame)
            || !valid_rect(n.bounds)
        {
            return Err(Error("invalid owned hit hierarchy"));
        }
        if n.content_wrapper
            && (n.children.len() != 1 || n.children[0].hidden || n.children[0].frame != n.bounds)
        {
            return Err(Error("unqualified owned content wrapper"));
        }
        pending.extend(n.children.iter());
    }
    enum Visit<'a> {
        Enter(&'a OwnedHitView, [f64; 2], bool),
        Return(&'a OwnedHitView, [f64; 2]),
    }
    let mut stack = vec![Visit::Enter(root, point, parent_flipped)];
    while let Some(v) = stack.pop() {
        let (n, p, flip) = match v {
            Visit::Return(n, p) => {
                return Ok(Some(OwnedViewHit {
                    id: &n.id,
                    local: p,
                }))
            }
            Visit::Enter(n, p, flip) => (n, p, flip),
        };
        let [x, y, w, h] = n.frame;
        let in_y = if flip {
            p[1] >= y && p[1] < y + h
        } else {
            p[1] > y && p[1] <= y + h
        };
        if n.hidden || p[0] < x || p[0] >= x + w || !in_y {
            continue;
        }
        let [bx, by, bw, bh] = n.bounds;
        let dy = p[1] - y;
        let oriented = if n.flipped == flip { dy } else { h - dy };
        let q = [bx + (p[0] - x) * bw / w, by + oriented * bh / h];
        if !q.iter().all(|v| v.is_finite()) {
            return Err(Error("nonfinite owned hit conversion"));
        }
        if !n.content_wrapper {
            stack.push(Visit::Return(n, q));
        }
        for c in &n.children {
            stack.push(Visit::Enter(c, q, n.flipped));
        }
    }
    Ok(None)
}

/// Explicit enabled public owned SwiftUI control's programmatic target-action
/// value. No pointer/keyboard delivery or disabled-control policy is inferred.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum OwnedControlValue {
    Switch(bool),
    Slider(f64),
    Picker(u8),
}

#[derive(Clone, Debug, PartialEq)]
pub struct OwnedControlAction {
    pub event_id: u64,
    pub value: OwnedControlValue,
    /// The observed binding transaction, not a private control animation.
    pub binding_transaction: Option<crate::backdrop_feedback::ResolvedAnimationTransaction>,
}

/// Bounded serial programmatic action-to-binding handoff. A same-value
/// slider suppresses the binding; a same-value switch/picker does not in
/// the observed host. The caller supplies the observed action identity.
pub fn owned_control_action(
    previous: OwnedControlValue,
    requested: OwnedControlValue,
    event_id: u64,
    enabled: bool,
) -> Result<OwnedControlAction, crate::Error> {
    use OwnedControlValue::*;
    let delivered = match (previous, requested) {
        (Switch(_), Switch(_)) => true,
        (Slider(a), Slider(b))
            if a.is_finite()
                && b.is_finite()
                && (0. ..=1.).contains(&a)
                && (0. ..=1.).contains(&b) =>
        {
            a != b
        }
        (Picker(a), Picker(b)) if a <= 2 && b <= 2 => true,
        _ => return Err(crate::Error("unqualified owned control action")),
    };
    if !enabled || event_id > 9_007_199_254_740_991 {
        return Err(crate::Error("unqualified owned control action"));
    }
    Ok(OwnedControlAction {
        event_id,
        value: if delivered { requested } else { previous },
        binding_transaction: delivered.then(|| {
            crate::backdrop_feedback::ResolvedAnimationTransaction {
                animation: None,
                disables_animations: false,
            }
        }),
    })
}

/// Explicit two-style Regular light-host face from a resolved binary64 dark
/// style weight. Black and premultiplied fill must be supplied; neither has
/// an exact automatic mixed-branch law. The caller selects the observed route.
pub fn resolved_backdrop_style_face(
    luminance: f32,
    dark_weight: f64,
    black: f32,
    premultiplied_fill: [f32; 4],
) -> crate::Result<crate::native_filter::Matrix> {
    if !(0. ..=1.).contains(&luminance)
        || !(0. ..=1.).contains(&dark_weight)
        || !(0. ..=1.).contains(&black)
        || !premultiplied_fill.iter().all(|x| (0. ..=1.).contains(x))
        || premultiplied_fill[..3]
            .iter()
            .any(|x| *x > premultiplied_fill[3])
    {
        return Err(crate::Error("invalid resolved style face"));
    }
    let light = crate::backdrop_feedback::native_backdrop_face(luminance, Scheme::Light)?;
    let dark = crate::backdrop_feedback::native_backdrop_face(luminance, Scheme::Dark)?;
    // Two separately rounded Float32 products and a rounded Float32 sum.
    let white = light.white * (1. - dark_weight) as f32 + dark.white * dark_weight as f32;
    Ok(crate::native_filter::Matrix {
        white,
        black,
        saturation: 1.,
        premultiplied_fill,
    })
}

impl ResolvedButtonAppearance {
    /// Resolved enabled active/key Regular or Clear button text operands.
    /// The caller establishes window state and supplies the native bias.
    pub fn active(bias: f32) -> Result<Self, crate::Error> {
        if !bias.is_finite() || bias.abs() > 1. {
            return Err(crate::Error("invalid active button bias"));
        }
        Ok(Self {
            bias,
            text_alpha: Some((1. - 0.025 * (f64::from(bias) + 1.)) as f32),
        })
    }
}

/// Explicit resolved window-point affine geometry. The frame footprint and
/// delivered local coordinates are independent (e.g. bounds rotation).
#[derive(Clone, Debug, PartialEq)]
pub struct OwnedAffineHitView {
    pub id: String,
    pub hit_rect: [f64; 4],
    pub frame_to_window: [f64; 6],
    pub local_to_window: [f64; 6],
    pub flipped: bool,
    pub hidden: bool,
    pub content_wrapper: bool,
    pub children: Vec<Self>,
}

pub fn owned_affine_hit_test(
    root: &OwnedAffineHitView,
    point: [f64; 2],
) -> Result<Option<OwnedViewHit<'_>>, crate::Error> {
    use crate::Error;
    use std::collections::HashSet;
    fn valid_rect(r: [f64; 4]) -> bool {
        r.iter().all(|x| x.is_finite())
            && r[2] > 0.
            && r[3] > 0.
            && (r[0] + r[2]).is_finite()
            && (r[1] + r[3]).is_finite()
    }
    fn valid_affine(m: [f64; 6]) -> bool {
        let det = m[0] * m[3] - m[1] * m[2];
        m.iter().all(|x| x.is_finite()) && det.is_finite() && det != 0.
    }
    fn inverse(m: [f64; 6], p: [f64; 2]) -> Result<[f64; 2], Error> {
        let [a, b, c, d, x, y] = m;
        let (u, v) = (p[0] - x, p[1] - y);
        let det = a * d - b * c;
        let q = [(d * u - c * v) / det, (a * v - b * u) / det];
        if !q.iter().all(|x| x.is_finite()) {
            return Err(Error("nonfinite affine conversion"));
        }
        Ok(q)
    }
    if !point.iter().all(|x| x.is_finite()) {
        return Err(Error("invalid owned affine point"));
    }
    let mut seen = HashSet::new();
    let mut pending = vec![root];
    while let Some(n) = pending.pop() {
        if n.id.is_empty()
            || !seen.insert(n.id.as_str())
            || !valid_rect(n.hit_rect)
            || !valid_affine(n.frame_to_window)
            || !valid_affine(n.local_to_window)
        {
            return Err(Error("invalid owned affine hierarchy"));
        }
        if n.content_wrapper
            && (n.children.len() != 1
                || n.children[0].hidden
                || n.children[0].flipped != n.flipped
                || n.children[0].hit_rect != n.hit_rect
                || n.children[0].frame_to_window != n.frame_to_window)
        {
            return Err(Error("unqualified owned affine content wrapper"));
        }
        pending.extend(n.children.iter());
    }
    let mut stack = vec![(root, false)];
    while let Some((n, own)) = stack.pop() {
        if own {
            return Ok(Some(OwnedViewHit {
                id: &n.id,
                local: inverse(n.local_to_window, point)?,
            }));
        }
        let [x, y, w, h] = n.hit_rect;
        let [u, v] = inverse(n.frame_to_window, point)?;
        if n.hidden
            || u < x
            || u >= x + w
            || if n.flipped {
                v < y || v >= y + h
            } else {
                v <= y || v > y + h
            }
        {
            continue;
        }
        if !n.content_wrapper {
            stack.push((n, true));
        }
        stack.extend(n.children.iter().map(|c| (c, false)));
    }
    Ok(None)
}

/// Serial direct constructed owned-window events only.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum OwnedDirectEventKind {
    Move,
    Down,
    Drag,
    Up,
    RightDown,
    RightDrag,
    RightUp,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum DirectButton {
    Left,
    Right,
}
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct OwnedDirectEventState {
    capture: Option<String>,
    button: Option<DirectButton>,
    last_left: Option<String>,
    click_count: u8,
}
impl OwnedDirectEventState {
    /// Returns the routed responder, if any. Host supplies geometric hit and
    /// observed first responder. Invalid transitions leave state unchanged.
    pub fn advance(
        &mut self,
        kind: OwnedDirectEventKind,
        click_count: u8,
        hit: Option<&str>,
        first_responder: Option<&str>,
    ) -> Result<Option<String>, crate::Error> {
        use crate::Error;
        use OwnedDirectEventKind::*;
        if hit == Some("") || first_responder == Some("") {
            return Err(Error("invalid owned identity"));
        }
        match kind {
            Move => {
                if self.capture.is_some() || click_count != 0 {
                    return Err(Error("unqualified move"));
                }
                Ok(first_responder.map(str::to_owned))
            }
            Down | RightDown => {
                let left = kind == Down;
                if self.capture.is_some() || !(click_count == 1 || left && click_count == 2) {
                    return Err(Error("unqualified down"));
                }
                let target = if left && click_count == 2 {
                    self.last_left.as_deref()
                } else {
                    hit
                }
                .ok_or(Error("missing owned down target"))?
                .to_owned();
                self.capture = Some(target.clone());
                self.click_count = click_count;
                self.button = Some(if left {
                    DirectButton::Left
                } else {
                    DirectButton::Right
                });
                Ok(Some(target))
            }
            Drag | Up | RightDrag | RightUp => {
                let left = kind == Drag || kind == Up;
                if self.button
                    != Some(if left {
                        DirectButton::Left
                    } else {
                        DirectButton::Right
                    })
                    || click_count != self.click_count
                    || kind == Drag && click_count != 1
                {
                    return Err(Error("unqualified captured event"));
                }
                let target = self.capture.clone().ok_or(Error("missing capture"))?;
                if kind == Up || kind == RightUp {
                    if left {
                        self.last_left = Some(target.clone());
                    }
                    self.capture = None;
                    self.button = None;
                    self.click_count = 0;
                }
                Ok(Some(target))
            }
        }
    }
}
