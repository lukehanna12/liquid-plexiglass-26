use liquid_plexiglass_26::{
    components::controls::{
        appkit_glass_button_effect, toolbar_background_plan, toolbar_glass_background,
        AppKitToolbarItemAppearance, AppKitToolbarStyle, ToolbarEntry, ToolbarItem,
        ToolbarSpacerSizing, ToolbarVisibility, APPKIT_GLASS_BEZEL_STYLE,
    },
    glass::{
        container::{swiftui_glass_container, AppKitGlassContainerView},
        effect::{AppKitGlassView, DefaultGlassEffectShape},
        material::{Glass, Scheme, Style},
    },
};

#[test]
fn appkit_values_and_swiftui_default_shape() {
    let view = AppKitGlassView::<String>::default();
    let rect = [0., 0., 120., 40.];
    assert_eq!(view.style, Style::Regular);
    assert_eq!(view.corner_radius, 8.);
    assert!(
        view.tint_color.is_none() && view.content_view.is_none() && !view.effect_is_interactive
    );
    let mut active = view;
    active.style = Style::Clear;
    active.corner_radius = 7.25;
    active.tint_color = Some([1., 0., 0., 1.]);
    active.content_view = Some("host".to_string());
    active.effect_is_interactive = true;
    let e = active.effect(rect).unwrap();
    assert!(e.glass().interactive);
    assert_eq!(e.glass().style, Style::Clear);
    assert_eq!(e.glass().rgba, [1., 0., 0., 1.]);
    let mut c = AppKitGlassContainerView::<String>::default();
    assert_eq!(c.container.spacing(), 0.);
    c.add_view(&active, rect).unwrap();
    assert_eq!(c.container.groups().len(), 1);
    assert_eq!(swiftui_glass_container(None).unwrap().spacing(), 8.);
    assert_eq!(DefaultGlassEffectShape::ROLE, "fill");
    assert_eq!(DefaultGlassEffectShape::LAYOUT_DIRECTION_BEHAVIOR, "fixed");
    assert_eq!(
        DefaultGlassEffectShape::size_that_fits([None, Some(60.)]).unwrap(),
        [10., 60.]
    );
    assert_eq!(
        DefaultGlassEffectShape::path(rect).unwrap().glass(),
        Glass::IDENTITY
    );
    assert_eq!(APPKIT_GLASS_BEZEL_STYLE, 16);
    assert!(
        appkit_glass_button_effect(rect, [8.; 4], Scheme::Dark, None)
            .unwrap()
            .glass()
            .interactive
    );
    active.style = Style::Identity;
    assert!(active.effect(rect).is_err());
}

fn item(id: &str) -> ToolbarItem {
    ToolbarItem {
        id: id.into(),
        group: "a".into(),
        visibility: ToolbarVisibility::Automatic,
        eligible: true,
        automatic_visible: true,
        appearance: AppKitToolbarItemAppearance::default(),
    }
}
#[test]
fn shared_toolbar_plan_and_renderable_effects() {
    let blue = [0., 0., 1., 1.];
    let mut prominent = item("p");
    prominent.appearance = AppKitToolbarItemAppearance {
        style: AppKitToolbarStyle::Prominent,
        background_tint_color: Some(blue),
        bordered: true,
    };
    let mut f = item("f");
    f.automatic_visible = false;
    let mut v = item("v");
    v.automatic_visible = false;
    v.visibility = ToolbarVisibility::Visible;
    let mut n = item("ineligible");
    n.eligible = false;
    n.visibility = ToolbarVisibility::Visible;
    let entries = vec![
        ToolbarEntry::Item(item("a")),
        ToolbarEntry::Item(item("b")),
        ToolbarEntry::Item(item("h").shared_background_visibility(ToolbarVisibility::Hidden)),
        ToolbarEntry::Item(item("c")),
        ToolbarEntry::Item(prominent),
        ToolbarEntry::Item(item("d")),
        ToolbarEntry::Spacer {
            sizing: ToolbarSpacerSizing::Fixed,
            placement: "automatic".into(),
        },
        ToolbarEntry::Item(item("e")),
        ToolbarEntry::Item(f),
        ToolbarEntry::Item(v),
        ToolbarEntry::Item(n),
    ];
    let groups = toolbar_background_plan(&entries).unwrap();
    let ids: Vec<Vec<&str>> = groups
        .iter()
        .map(|g| g.ids.iter().map(String::as_str).collect())
        .collect();
    assert_eq!(
        ids,
        vec![
            vec!["a", "b"],
            vec!["h"],
            vec!["c"],
            vec!["p"],
            vec!["d"],
            vec!["e"],
            vec!["f"],
            vec!["v"],
            vec!["ineligible"]
        ]
    );
    assert_eq!(
        groups.iter().map(|g| g.visible).collect::<Vec<_>>(),
        [true, false, true, true, true, true, false, true, false]
    );
    let rect = [0., 0., 60., 30.];
    assert!(
        toolbar_glass_background(&groups[1], rect, [8.; 4], Scheme::Light, None)
            .unwrap()
            .is_none()
    );
    let e = toolbar_glass_background(&groups[3], rect, [8.; 4], Scheme::Light, None)
        .unwrap()
        .unwrap();
    assert_eq!(e.glass().rgba, blue);
    assert_eq!(e.glass().scheme, Scheme::Light);
    let mut a = groups[3].clone();
    a.background_tint_color = None;
    assert!(toolbar_glass_background(&a, rect, [8.; 4], Scheme::Light, None).is_err());
    assert_eq!(
        toolbar_glass_background(&a, rect, [8.; 4], Scheme::Light, Some(blue))
            .unwrap()
            .unwrap()
            .glass()
            .rgba,
        blue
    );
    assert!(toolbar_background_plan(&[
        ToolbarEntry::Item(item("x")),
        ToolbarEntry::Item(item("x"))
    ])
    .is_err());
}
