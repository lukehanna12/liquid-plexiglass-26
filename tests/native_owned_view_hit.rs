use liquid_plexiglass_26::components::controls::{owned_view_hit_test, OwnedHitView};

fn node(id: &str, frame: [f64; 4], children: Vec<OwnedHitView>) -> OwnedHitView {
    OwnedHitView {
        id: id.into(),
        frame,
        bounds: [0., 0., frame[2], frame[3]],
        flipped: false,
        hidden: false,
        content_wrapper: false,
        children,
    }
}
fn scene(mode: &str, held: bool) -> OwnedHitView {
    let a = node("a", [8., 8., 64., 48.], vec![]);
    let mut b = node("b", [40., 20., 72., 48.], vec![]);
    b.hidden = mode == "hidden";
    let mut children = if mode == "reordered" {
        vec![b, a]
    } else {
        vec![a, b]
    };
    if mode == "disabled" {
        let mut button = node("disabled-button", [40., 20., 72., 48.], vec![]);
        button.flipped = true;
        children.push(button);
    }
    if mode.starts_with("glass") {
        let content = node("glass-content", [0., 0., 72., 48.], vec![]);
        let mut glass = node("glass", [40., 20., 72., 48.], vec![content]);
        glass.content_wrapper = true;
        if mode == "glass-container" {
            let carrier = node("carrier", [0., 0., 128., 88.], vec![glass]);
            let mut container = node("glass-container", [0., 0., 128., 88.], vec![carrier]);
            container.content_wrapper = true;
            children.push(container);
        } else {
            children.push(glass);
        }
    }
    let mut group = node(
        "group",
        [if held { 27.5 } else { 24. }, 24., 128., 88.],
        children,
    );
    group.flipped = mode == "flipped";
    if mode == "scaled" {
        group.bounds = [4., 6., 64., 44.];
    }
    let mut root = node("root", [0., 0., 240., 160.], vec![group]);
    root.flipped = mode == "flipped";
    root
}
#[test]
fn independent_owned_hit_replay() {
    let mut count = 0;
    let mut coords = 0;
    for line in include_str!("../evidence/qualification/native-event-v1/replay.tsv").lines() {
        let fields: Vec<_> = line.split('\t').collect();
        let root = scene(fields[1], fields[0].starts_with("held"));
        let x = fields[3].parse().unwrap();
        let y = fields[4].parse().unwrap();
        let actual = owned_view_hit_test(&root, [x, y], false).unwrap();
        if fields[5] == "none" {
            assert!(actual.is_none(), "{line}");
        } else {
            let hit = actual.unwrap();
            assert_eq!(hit.id, fields[5], "{line}");
            assert_eq!(
                hit.local,
                [
                    fields[6].parse::<f64>().unwrap(),
                    fields[7].parse::<f64>().unwrap()
                ],
                "{line}"
            );
            coords += 2;
        }
        count += 1;
    }
    assert_eq!(count, 8784);
    assert_eq!(coords, 17028);
}
#[test]
fn continuous_geometry_and_validation() {
    let root = scene("plain", false);
    assert_eq!(
        owned_view_hit_test(&root, [64., 44.], false)
            .unwrap()
            .unwrap()
            .id,
        "a"
    );
    assert_eq!(
        owned_view_hit_test(&root, [64., 44.00000001], false)
            .unwrap()
            .unwrap()
            .id,
        "b"
    );
    assert!(owned_view_hit_test(&root, [240., 80.], false)
        .unwrap()
        .is_none());
    assert!(owned_view_hit_test(&root, [f64::NAN, 0.], false).is_err());
    let dup = node(
        "x",
        [0., 0., 1., 1.],
        vec![node("x", [0., 0., 1., 1.], vec![])],
    );
    assert!(owned_view_hit_test(&dup, [0., 1.], false).is_err());
    let mut wrapper = node("w", [0., 0., 1., 1.], vec![]);
    wrapper.content_wrapper = true;
    assert!(owned_view_hit_test(&wrapper, [0., 1.], false).is_err());
}
