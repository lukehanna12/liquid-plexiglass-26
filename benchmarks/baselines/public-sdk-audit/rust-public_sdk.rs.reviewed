//! Portable counterparts of the explicit public macOS SDK contract.
//! Host layout, automatic background visibility, colors and event dispatch
//! are explicit; this module does not infer private optical producers.
use crate::public::{Effect, EffectContainer, Glass, PublicShape, Scheme, Style};
use crate::{Color, Error, Result};

/// Native 26.5 public value; the control host resolves the actual bezel geometry.
pub const APPKIT_GLASS_BEZEL_STYLE: u32 = 16;
/// AppKit glass bezel effect with explicit host-resolved layout and color.
pub fn appkit_glass_button_effect(
    rect: [f64; 4],
    radii: [f64; 4],
    scheme: Scheme,
    tint_color: Option<Color>,
) -> Result<Effect> {
    if radii.into_iter().any(|r| !r.is_finite() || r < 0.) {
        return Err(Error("invalid bezel radii"));
    }
    let mut glass = Glass::REGULAR.tint_optional(tint_color)?.interactive(true);
    glass.scheme = scheme;
    Effect::anonymous(rect, glass, PublicShape::Rounded(radii))
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ToolbarVisibility {
    Automatic,
    Visible,
    Hidden,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ToolbarSpacerSizing {
    Fixed,
    Flexible,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum AppKitToolbarStyle {
    Plain,
    Prominent,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct AppKitToolbarItemAppearance {
    pub style: AppKitToolbarStyle,
    pub background_tint_color: Option<Color>,
    pub bordered: bool,
}

impl Default for AppKitToolbarItemAppearance {
    fn default() -> Self {
        Self {
            style: AppKitToolbarStyle::Plain,
            background_tint_color: None,
            bordered: false,
        }
    }
}

fn valid_color(c: Color) -> bool {
    c.into_iter().all(|v| (0. ..=1.).contains(&v))
}

#[derive(Clone, Debug, PartialEq)]
pub struct ToolbarItem {
    pub id: String,
    pub group: String,
    pub visibility: ToolbarVisibility,
    pub eligible: bool,
    pub automatic_visible: bool,
    pub appearance: AppKitToolbarItemAppearance,
}
impl ToolbarItem {
    pub fn shared_background_visibility(mut self, visibility: ToolbarVisibility) -> Self {
        self.visibility = visibility;
        self
    }
}
#[derive(Clone, Debug, PartialEq)]
pub enum ToolbarEntry {
    Item(ToolbarItem),
    Spacer {
        sizing: ToolbarSpacerSizing,
        placement: String,
    },
}
#[derive(Clone, Debug, PartialEq)]
pub struct ToolbarBackgroundGroup {
    pub group: String,
    pub ids: Vec<String>,
    pub visible: bool,
    pub style: AppKitToolbarStyle,
    pub background_tint_color: Option<Color>,
}
pub fn toolbar_background_plan(entries: &[ToolbarEntry]) -> Result<Vec<ToolbarBackgroundGroup>> {
    let mut groups: Vec<ToolbarBackgroundGroup> = Vec::new();
    let mut ids = std::collections::HashSet::new();
    let mut current = false;
    for entry in entries {
        let item = match entry {
            ToolbarEntry::Spacer { placement, .. } => {
                if placement.is_empty() {
                    return Err(Error("empty toolbar placement"));
                }
                current = false;
                continue;
            }
            ToolbarEntry::Item(item) => item,
        };
        if item.id.is_empty()
            || item.group.is_empty()
            || !ids.insert(&item.id)
            || item
                .appearance
                .background_tint_color
                .is_some_and(|c| !valid_color(c))
        {
            return Err(Error("invalid or duplicate toolbar item"));
        }
        let show = item.eligible
            && item.visibility != ToolbarVisibility::Hidden
            && (item.visibility == ToolbarVisibility::Visible || item.automatic_visible);
        let isolated = !show
            || item.visibility == ToolbarVisibility::Hidden
            || item.appearance.style == AppKitToolbarStyle::Prominent;
        if !isolated && current {
            if let Some(g) = groups.last_mut().filter(|g| g.group == item.group) {
                g.ids.push(item.id.clone());
                continue;
            }
        }
        groups.push(ToolbarBackgroundGroup {
            group: item.group.clone(),
            ids: vec![item.id.clone()],
            visible: show,
            style: item.appearance.style,
            background_tint_color: if item.appearance.style == AppKitToolbarStyle::Prominent {
                item.appearance.background_tint_color
            } else {
                None
            },
        });
        current = !isolated;
    }
    Ok(groups)
}
pub fn toolbar_glass_background(
    group: &ToolbarBackgroundGroup,
    rect: [f64; 4],
    radii: [f64; 4],
    scheme: Scheme,
    accent_color: Option<Color>,
) -> Result<Option<Effect>> {
    if !group.visible {
        return Ok(None);
    }
    if radii.into_iter().any(|r| !r.is_finite() || r < 0.) {
        return Err(Error("invalid toolbar corner radii"));
    }
    let tint = if group.style == AppKitToolbarStyle::Prominent {
        Some(
            group
                .background_tint_color
                .or(accent_color)
                .filter(|c| valid_color(*c))
                .ok_or(Error("resolve host accent color"))?,
        )
    } else {
        None
    };
    let mut glass = Glass::REGULAR.tint_optional(tint)?;
    glass.scheme = scheme;
    Ok(Some(Effect::anonymous(
        rect,
        glass,
        PublicShape::Rounded(radii),
    )?))
}

/// Host content ownership and AppKit default values, separately from the
/// existing Effect-returning compatibility function.
#[derive(Clone, Debug)]
pub struct AppKitGlassView<T> {
    pub content_view: Option<T>,
    pub style: Style,
    pub corner_radius: f64,
    pub tint_color: Option<Color>,
    /// Newer Apple-documented option, not exposed by the 26.5 target SDK.
    pub effect_is_interactive: bool,
}
impl<T> Default for AppKitGlassView<T> {
    fn default() -> Self {
        Self {
            content_view: None,
            style: Style::Regular,
            corner_radius: 8.,
            tint_color: None,
            effect_is_interactive: false,
        }
    }
}
impl<T> AppKitGlassView<T> {
    pub fn effect(&self, rect: [f64; 4]) -> Result<Effect> {
        if self.style == Style::Identity
            || !self.corner_radius.is_finite()
            || self.corner_radius < 0.
        {
            return Err(Error("invalid AppKit glass view"));
        }
        let glass = if self.style == Style::Regular {
            Glass::REGULAR
        } else {
            Glass::CLEAR
        };
        Effect::anonymous(
            rect,
            glass
                .tint_optional(self.tint_color)?
                .interactive(self.effect_is_interactive),
            PublicShape::Rounded([self.corner_radius; 4]),
        )
    }
}
pub struct AppKitGlassContainerView<T> {
    pub content_view: Option<T>,
    pub container: EffectContainer,
}
impl<T> Default for AppKitGlassContainerView<T> {
    fn default() -> Self {
        Self {
            content_view: None,
            container: EffectContainer::new(0.).expect("constant spacing"),
        }
    }
}
impl<T> AppKitGlassContainerView<T> {
    pub fn new(spacing: f64, content_view: Option<T>) -> Result<Self> {
        Ok(Self {
            content_view,
            container: EffectContainer::new(spacing)?,
        })
    }
    pub fn add_view<U>(&mut self, view: &AppKitGlassView<U>, rect: [f64; 4]) -> Result<()> {
        self.container.add(view.effect(rect)?)
    }
}
pub fn swiftui_glass_container(spacing: Option<f64>) -> Result<EffectContainer> {
    EffectContainer::new(spacing.unwrap_or(8.))
}
/// The native default SwiftUI shape's public size/role/path semantics.
/// The path is the continuous capsule descriptor, not a native CGPath object.
pub struct DefaultGlassEffectShape;
impl DefaultGlassEffectShape {
    pub const ROLE: &'static str = "fill";
    pub const LAYOUT_DIRECTION_BEHAVIOR: &'static str = "fixed";
    pub fn size_that_fits(proposal: [Option<f64>; 2]) -> Result<[f64; 2]> {
        crate::public::default_glass_shape_size(proposal)
    }
    pub fn path(rect: [f64; 4]) -> Result<Effect> {
        Effect::anonymous(rect, Glass::IDENTITY, PublicShape::Capsule)
    }
}
