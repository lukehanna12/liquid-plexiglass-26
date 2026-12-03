# Public Liquid Glass SDK coverage | macOS 26.5

The target is macOS 26.5 SDK, macOS build 25F80 on Apple M2.
This audit is for the explicitly Liquid Glass-specific public interface,
including properties on general toolbar/button types, not the entire
SwiftUI/AppKit framework or the newer macOS 27 SDK.

## Declaration inventory

The reproducible scan in `native/audit_public_sdk.py` reviewed 300 public
SDK source files: the arm64e public SwiftUI, SwiftUICore and AppKit
Swift interfaces and 297 public AppKit Objective-C headers. The receipt
pins their SHA-256 hashes, 75 keyword candidate lines and seven owned
native value/availability observations. Companion declarations in each
relevant type (including names not containing "glass") were reviewed.
`evidence/qualification/public-sdk-audit/inventory.json` maps each of
67 entries to its owner, SDK source/line, availability, canonical
namespace and JS/Rust counterpart or explicit framework boundary.
59 are portable target declaration entries, seven are framework
witnesses/type aliases, and one is a newer documented compatibility
property. These counts include types and individual enum/property
members; they are not counts of independent optical effects.

| Family | Canonical namespace |
|---|---|
| Glass values, tint, interactive, equality | glass/material |
| glassEffect, default shape path/role/layout/size, identity | glass/effect |
| glassEffectUnion, GlassEffectContainer | glass/container |
| GlassEffectTransition and transition modifier | glass/transition |
| GlassButtonStyle, GlassProminentButtonStyle, primitive-style accessors | components/controls |
| ToolbarContent and CustomizableToolbarContent sharedBackgroundVisibility | components/controls |
| ToolbarSpacer and SpacerSizing | components/controls |
| NSGlassEffectView / Style / contentView / cornerRadius / tintColor | glass/effect |
| NSGlassEffectContainerView / contentView / spacing | glass/container |
| NSButton.BezelStyle.glass | components/controls |
| NSToolbarItem.Style / backgroundTintColor / bordered | components/controls |

Use `defaultGlassEffect` for the SwiftUI default capsule rather than
changing the pre-existing `glassEffect` rounded-rectangle default.
`GlassEffectContainer({spacing:null})` now maps nil to the established
8-point SwiftUI default. AppKit spacing defaults to zero.

The fresh native AppKit probe establishes Regular raw style 0,
Clear 1, default cornerRadius 8 points, nil tint and content, and
container spacing zero. It verifies property assignment, content
identity, toolbar plain style 0, nil background tint, unbordered,
prominent style 1, and glass bezel raw value 16. The compile controls
exercise both toolbar visibility modifiers, glass styles/overloads,
default and supplied shapes, identity, union and transition values.
JS `glassEffectView` now uses the observed 8-point default (previously
0; explicit caller radii still take precedence). Rust adds
`AppKitGlassView<T>` and `AppKitGlassContainerView<T>` with host-owned
content and renderable Effect/EffectContainer counterparts. Rust also
adds `DefaultGlassEffectShape` for public path, role, layout and sizing.

Apple's current online documentation describes
`NSGlassEffectView.effectIsInteractive`, with default false. That member
is **absent** from the installed 26.5 public header, and the actual owned
26.5 view does not respond to that selector. It is therefore an explicit
portable forward-compatibility option, not a recovered native 26.5
declaration or native interaction law. The existing interactive material
path implements it when opted into. See
https://developer.apple.com/documentation/appkit/nsglasseffectview/effectisinteractive.

## Public toolbar semantics

`sharedBackgroundVisibility(item, visibility)` and
`ToolbarItem::shared_background_visibility` represent both public
modifier overloads. `toolbarBackgroundPlan` / `toolbar_background_plan`
consume host-supplied item order, group membership, eligibility and
automatic visibility decisions. Hidden items are isolated without a
shared backdrop; explicit spacers break adjacent groups. Prominent
AppKit items isolate and tint their background; plain items ignore
background tint. `toolbarGlassBackground` / `toolbar_glass_background`
construct ordinary renderable surfaces with explicit host geometry and
resolved accent color, returning no surface for hidden backgrounds.
`appKitGlassButtonEffect` / `appkit_glass_button_effect` select the
interactive Regular material for the public glass bezel with explicit
host layout/color. This is a portable material counterpart, not a
claim that AppKit's private bezel geometry or toolbar renderer is known.
See the documented shared background contract at
https://developer.apple.com/documentation/swiftui/toolbarcontent/sharedbackgroundvisibility(_:)
and https://developer.apple.com/documentation/appkit/nstoolbaritem/style-swift.property.

Host-resolved inputs are explicit and preserve the core rendering
pipeline. The code does not claim native toolbar placement, system
accent/color resolution, arbitrary SwiftUI Shape generation, actual
native display output, or unrestricted native dynamic feedback.
The general background extension and scroll-edge effects are separately
defined effects, not glass material declarations; generic SwiftUI
View/Body/ViewBuilder, AppKit NSView/layout/event/accessibility APIs,
toolbar customization, and dialog/control metric policy stay host-owned.
New macOS SDKs require a fresh audit.

## Qualification

The inventory test checks every mapped JS symbol and candidate receipt;
Rust integration tests compile the added counterpart types and exercise
the same semantic fixtures. The target SDK receipt is reproducible by
the new native qualification check. The public descriptor WebGPU test
compares five newly exposed render routes to CPU, including AppKit
default/interactivity, glass bezel and ordinary/prominent toolbar
backgrounds. Existing evidence gates remain unchanged. Mosaic is an
authored extension and not part of the native SDK audit.
