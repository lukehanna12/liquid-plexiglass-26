use liquid_plexiglass_26::{air_optics::MipSource, native_controls::*, public::Scheme, Viewport};
const FIX: &str = include_str!("../evidence/qualification/control-menu-v5/layout.tsv");
fn ids(s: &str) -> Vec<usize> {
    if s == "-" {
        vec![]
    } else {
        s.split(',').map(|x| x.parse().unwrap()).collect()
    }
}
#[test]
fn menu_layout_and_frames() {
    let source = MipSource::new(vec![(1, 1, vec![[0.3, 0.4, 0.5, 1.]])]).unwrap();
    let mut count = 0;
    let mut rows = 0;
    let mut lines = 0;
    let mut placements = 0;
    for (i, line) in FIX.lines().enumerate() {
        let a: Vec<_> = line.split_whitespace().collect();
        let f = |j: usize| a[j].parse::<f64>().unwrap();
        let n = |j: usize| a[j].parse::<usize>().unwrap();
        let r = |j: usize| [f(j), f(j + 1), f(j + 2), f(j + 3)];
        let mut s = State::new(Kind::Dropdown);
        s.rtl = n(1) == 1;
        s.scheme = if n(2) == 1 {
            Scheme::Dark
        } else {
            Scheme::Light
        };
        let w = f(3);
        let h = f(4);
        let hi = a[5].parse::<i32>().unwrap();
        s.count = n(6);
        s.disabled_items = ids(a[7]);
        let sep = ids(a[8]);
        let mut opts = LayoutOptions::new([-30., -40., f(11), f(12)]);
        opts.menu_width = w;
        let geometry = AppKitControlGeometry::MenuRows {
            separators: &sep,
            origin: Some([0., 0.]),
            separator_color: Some([0.1, 0.2, 0.3, 0.5]),
        };
        let mut s = s.advance(Event::Open, 0., Input::default()).unwrap();
        if hi >= 0 {
            s = s
                .advance(
                    Event::Move,
                    0.,
                    Input {
                        index: Some(hi as usize),
                        ..Default::default()
                    },
                )
                .unwrap();
        }
        let l = layout_with_appkit_geometry(&s, 0., opts, geometry).unwrap();
        assert_eq!(l.popup, Some([0., 0., w, h]));
        let expected: Vec<_> = (0..s.count).map(|j| r(19 + j * 4)).collect();
        assert_eq!(l.items, expected);
        for (&j, (k, line)) in sep.iter().zip(&l.menu_separators) {
            assert_eq!(j, *k);
            assert_eq!(*line, [16., expected[j][1] + 5., w - 32., 1.]);
            let p = hit_test(&l, [line[0] + line[2] / 2., line[1] + 0.5]).unwrap();
            assert_eq!(p.index, None);
            assert!(
                !s.advance(
                    Event::Choose,
                    0.,
                    Input {
                        index: Some(j),
                        ..Default::default()
                    }
                )
                .unwrap()
                .activate
            );
            assert_eq!(
                l.solid
                    .iter()
                    .find(|x| x.id == format!("menu-separator-{j}"))
                    .unwrap()
                    .rect,
                *line
            );
            lines += 1;
        }
        assert_eq!(l.menu_separators.len(), sep.len());
        let highlight = l.solid.iter().find(|x| x.id == "menu-highlight");
        assert_eq!(
            highlight.map(|x| x.rect),
            if hi >= 0 {
                Some(expected[hi as usize])
            } else {
                None
            }
        );
        if a[0] == "command" {
            let mut c = CommandMenuState::new(s.count).unwrap();
            c.scheme = s.scheme;
            c.rtl = s.rtl;
            c.disabled_items = s.disabled_items.clone();
            let c = c.advance(Event::Open, 0., Input::default()).unwrap();
            let l2 = c.layout_with_geometry(opts, Some(geometry)).unwrap();
            assert_eq!(l2.items, l.items);
            assert_eq!(l2.menu_separators, l.menu_separators);
        }
        if a[18] != "-" {
            let v: Vec<f64> = a[18].split(',').map(|x| x.parse().unwrap()).collect();
            let screen = v.try_into().unwrap();
            let top = if a[17] == "-" { None } else { Some(f(17)) };
            assert_eq!(
                appkit_centered_menu_placement(r(9), [w, h], screen, s.rtl, top).unwrap(),
                r(13)
            );
            placements += 1;
        }
        let origin = if let Some((_, line)) = l.menu_separators.first() {
            [line[0] + 1., line[1] - 1.]
        } else {
            [6., 6.]
        };
        let view = Viewport {
            origin,
            width: 4,
            height: 3,
            density: 1.,
            magnification: 1.,
            samples: 2,
        };
        let frame = render_frame(&l, &source, [-30., -40., 300., 300.], &view, None).unwrap();
        println!(
            "MENU_FRAME {i} {}",
            frame
                .into_iter()
                .flatten()
                .map(|v| format!("{v:.17}"))
                .collect::<Vec<_>>()
                .join(" ")
        );
        rows += s.count;
        count += 1;
    }
    assert_eq!((count, rows, lines, placements), (48, 256, 28, 16));
}
#[test]
fn guards() {
    let s = State::new(Kind::Dropdown);
    assert!(layout_with_appkit_geometry(
        &s,
        0.,
        LayoutOptions::new([0., 0., 94., 24.]),
        AppKitControlGeometry::MenuRows {
            separators: &[1],
            origin: None,
            separator_color: None
        }
    )
    .is_err());
    assert!(appkit_centered_menu_placement(
        [0., 0., 80., 24.],
        [80., 82.],
        [0., 0., 300., 300.],
        true,
        Some(5.)
    )
    .is_err());
}
