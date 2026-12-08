use liquid_plexiglass_26::{native_controls::*, public::Scheme};
const FIXTURE: &str =
    include_str!("../evidence/qualification/native-control-declarations-v1/fixtures.txt");

fn num(s: &str) -> f64 {
    s.parse().unwrap()
}
fn int(s: &str) -> usize {
    s.parse().unwrap()
}
fn bit(s: &str) -> bool {
    s == "1"
}
fn rect(x: &[&str]) -> [f64; 4] {
    [num(x[0]), num(x[1]), num(x[2]), num(x[3])]
}
fn state(kind: Kind, x: &[&str]) -> State {
    let mut s = State::new(kind);
    s.scheme = if x[1] == "dark" {
        Scheme::Dark
    } else {
        Scheme::Light
    };
    s.rtl = bit(x[2]);
    s
}
#[test]
fn replay_owned_declarations() {
    let mut counts = [0; 7];
    for line in FIXTURE.lines() {
        let x: Vec<_> = line.split_whitespace().collect();
        match x[0] {
            "set" | "choose" => {
                let mut s = state(
                    if x[3] == "menu" {
                        Kind::Dropdown
                    } else {
                        Kind::Segmented
                    },
                    &x,
                );
                s.count = int(x[4]);
                s.enabled = bit(x[5]);
                let previous = x[7].parse::<isize>().unwrap();
                s.selected = previous.max(0) as usize;
                if s.count > 1 {
                    s.disabled_items = vec![1];
                }
                let n = s
                    .advance(
                        if x[0] == "set" {
                            Event::Set
                        } else {
                            Event::Choose
                        },
                        0.,
                        Input {
                            index: Some(int(x[8])),
                            ..Default::default()
                        },
                    )
                    .unwrap();
                if x[0] == "set" {
                    assert_eq!(n.selected, int(x[9]), "{line}");
                    assert!(!n.activate);
                    if previous >= 0 {
                        assert_eq!(n.changed, s.selected != n.selected);
                    } else {
                        counts[6] += 1;
                    }
                    counts[0] += 1;
                } else if s.enabled {
                    assert_eq!(n.selected, int(x[9]), "{line}");
                    assert_eq!(n.activate, bit(x[10]));
                    counts[1] += 1;
                } else {
                    assert_eq!(n.selected, s.selected);
                    assert!(!n.activate);
                    counts[2] += 1;
                }
            }
            "segment-layout" => {
                let mut s = state(Kind::Segmented, &x);
                s.selected = int(x[3]);
                s.count = int(x[4]);
                let widths: Vec<_> = x[9..9 + s.count].iter().map(|v| num(v)).collect();
                let l = layout_with_appkit_geometry(
                    &s,
                    0.,
                    LayoutOptions::new(rect(&x[5..9])),
                    AppKitControlGeometry::SegmentWidths(&widths),
                )
                .unwrap();
                let items: Vec<_> = x[9 + s.count..].chunks_exact(4).map(rect).collect();
                assert_eq!(l.items, items, "{line}");
                for (i, r) in items.iter().enumerate() {
                    assert_eq!(
                        hit_test(&l, [r[0] + r[2] / 2., r[1] + r[3] / 2.])
                            .unwrap()
                            .index,
                        Some(i)
                    );
                }
                counts[3] += 1;
            }
            "slider-layout" => {
                let mut s = state(Kind::Slider, &x);
                s.value = num(x[3]);
                s.from = s.value;
                s.target = s.value;
                let l = layout_with_appkit_geometry(
                    &s,
                    0.,
                    LayoutOptions::new(rect(&x[4..8])),
                    AppKitControlGeometry::RestingSlider { display_scale: 2. },
                )
                .unwrap();
                assert_eq!(l.thumb, Some(rect(&x[8..12])), "{line}");
                assert_eq!(l.track, Some(rect(&x[12..16])), "{line}");
                counts[4] += 1;
            }
            "button-key" => {
                let mut s = state(Kind::Button, &x);
                s.enabled = bit(x[3]);
                assert_eq!(
                    s.advance(Event::Key(Key::Enter), 0., Input::default())
                        .unwrap()
                        .activate,
                    bit(x[4])
                );
                counts[5] += 1;
            }
            "switch-set" => {
                let mut s = state(Kind::Toggle, &x);
                s.enabled = bit(x[3]);
                let n = s
                    .advance(
                        Event::Set,
                        0.,
                        Input {
                            value: Some(num(x[4])),
                            ..Default::default()
                        },
                    )
                    .unwrap();
                assert_eq!(n.value, num(x[5]));
                assert!(!n.activate);
            }
            _ => panic!("{line}"),
        }
    }
    assert_eq!(counts, [256, 88, 88, 80, 608, 128, 16]);
}
#[test]
fn appkit_geometry_guards() {
    let s = State::new(Kind::Slider);
    let o = LayoutOptions::new([0., 0., 240., 16.]);
    assert!(layout_with_appkit_geometry(
        &s,
        0.,
        o,
        AppKitControlGeometry::RestingSlider { display_scale: 1. }
    )
    .is_err());
    let s = s
        .advance(
            Event::Down,
            0.,
            Input {
                position: Some(0.5),
                ..Default::default()
            },
        )
        .unwrap();
    assert!(layout_with_appkit_geometry(
        &s,
        0.,
        o,
        AppKitControlGeometry::RestingSlider { display_scale: 2. }
    )
    .is_err());
    let s = State::new(Kind::Segmented);
    assert!(layout_with_appkit_geometry(
        &s,
        0.,
        o,
        AppKitControlGeometry::SegmentWidths(&[80., 80., 80.])
    )
    .is_err());
}

#[test]
fn projected_frames() {
    use liquid_plexiglass_26::{air_optics::MipSource, Viewport};
    let source = MipSource::new(vec![(1, 1, vec![[0.3, 0.4, 0.5, 1.]])]).unwrap();
    let mut si = 0;
    let mut li = 0;
    for line in FIXTURE.lines() {
        let x: Vec<_> = line.split_whitespace().collect();
        let (l, origin) = match x[0] {
            "segment-layout" => {
                let i = si;
                si += 1;
                if i % 5 != 0 {
                    continue;
                }
                let mut s = state(Kind::Segmented, &x);
                s.selected = int(x[3]);
                s.count = int(x[4]);
                let widths: Vec<_> = x[9..9 + s.count].iter().map(|v| num(v)).collect();
                let l = layout_with_appkit_geometry(
                    &s,
                    0.,
                    LayoutOptions::new(rect(&x[5..9])),
                    AppKitControlGeometry::SegmentWidths(&widths),
                )
                .unwrap();
                let r = l.items[s.selected];
                (l, [r[0] + 0.125, r[3] / 2. - 1.5])
            }
            "slider-layout" => {
                let i = li;
                li += 1;
                if i % 38 != 0 {
                    continue;
                }
                let mut s = state(Kind::Slider, &x);
                s.value = num(x[3]);
                s.from = s.value;
                s.target = s.value;
                let l = layout_with_appkit_geometry(
                    &s,
                    0.,
                    LayoutOptions::new(rect(&x[4..8])),
                    AppKitControlGeometry::RestingSlider { display_scale: 2. },
                )
                .unwrap();
                let r = l.thumb.unwrap();
                (l, [r[0] - 1.125, r[3] / 2. - 1.5])
            }
            _ => continue,
        };
        let view = Viewport {
            width: 4,
            height: 3,
            origin,
            density: 1.,
            magnification: 1.,
            samples: 2,
        };
        let pixels = render_frame(&l, &source, [-16., -16., 320., 160.], &view, None).unwrap();
        println!(
            "DECL_FRAME {}",
            pixels
                .iter()
                .flatten()
                .map(|v| v.to_string())
                .collect::<Vec<_>>()
                .join(" ")
        );
    }
    assert_eq!([si, li], [80, 608]);
}
