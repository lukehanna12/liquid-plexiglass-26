use liquid_plexiglass_26::{air_optics::MipSource, native_controls::*, public::Scheme, Viewport};
const FIX: &str = include_str!("../evidence/qualification/control-segment-motion-v4/layout.tsv");
#[test]
fn committed_segment_geometry() {
    let mut exact = 0;
    let mut rejected = 0;
    let source = MipSource::new(vec![(1, 1, vec![[0.3, 0.4, 0.5, 1.]])]).unwrap();
    for (i, line) in FIX.lines().enumerate() {
        let x: Vec<_> = line.split_whitespace().collect();
        let f = |j: usize| x[j].parse::<f64>().unwrap();
        let n = |j: usize| x[j].parse::<usize>().unwrap();
        let r = |j: usize| [f(j), f(j + 1), f(j + 2), f(j + 3)];
        let mut s = State::new(if x[0] == "segmented" {
            Kind::Segmented
        } else {
            Kind::GlassSegmented
        });
        s.rtl = n(1) == 1;
        s.scheme = if n(2) == 1 {
            Scheme::Dark
        } else {
            Scheme::Light
        };
        s.enabled = n(3) == 1;
        s.count = 4;
        let state = s
            .advance(
                Event::Set,
                0.03,
                Input {
                    index: Some(n(5)),
                    animate: true,
                    ..Default::default()
                },
            )
            .unwrap();
        assert_eq!(state.selected, n(5));
        assert!(!state.activate);
        assert_eq!(state.motion, Motion::None);
        let widths = r(10);
        let opts = LayoutOptions::new(r(6));
        let res = layout_with_appkit_geometry(
            &state,
            0.03,
            opts,
            AppKitControlGeometry::SegmentWidths(&widths),
        );
        if n(4) == 0 {
            assert!(res.is_err());
            rejected += 1;
            continue;
        }
        let l = res.unwrap();
        let selected: Vec<_> = l
            .solid
            .iter()
            .filter(|x| x.id.starts_with("selected-"))
            .collect();
        assert_eq!(selected.len(), 4);
        for a in selected {
            assert_eq!(a.rect, r(14));
            assert_eq!(a.radius, f(18));
            assert_eq!(a.opacity, if s.enabled { 1. } else { 0.25 });
        }
        let mut divs: Vec<_> = l
            .solid
            .iter()
            .filter(|x| x.id.starts_with("divider-"))
            .collect();
        divs.sort_by(|a, b| a.rect[0].total_cmp(&b.rect[0]));
        assert_eq!(divs.len(), n(19));
        for (j, a) in divs.iter().enumerate() {
            assert_eq!(a.rect, r(20 + j * 4));
            assert_eq!(a.radius, 0.5);
            assert_eq!(a.opacity, 1.);
        }
        for (j, a) in l.items.iter().enumerate() {
            assert_eq!(
                hit_test(&l, [a[0] + a[2] / 2., a[1] + a[3] / 2.])
                    .unwrap()
                    .index,
                Some(j)
            );
        }
        let view = Viewport {
            origin: [divs[0].rect[0] - 1., f(9) / 2. - 1.5],
            width: 4,
            height: 3,
            density: 1.,
            magnification: 1.,
            samples: 2,
        };
        let frame = render_frame(&l, &source, [-12., -8., 380., 80.], &view, None).unwrap();
        println!(
            "SEGMENT_FRAME {i} {}",
            frame
                .into_iter()
                .flatten()
                .map(|v| format!("{v:.17}"))
                .collect::<Vec<_>>()
                .join(" ")
        );
        exact += 1;
    }
    assert_eq!((exact, rejected), (32, 8));
}
#[test]
fn intrinsic_divider_dimensions() {
    for kind in [Kind::Segmented, Kind::GlassSegmented] {
        let mut s = State::new(kind);
        s.count = 4;
        for (h, dy, dh) in [
            (16., 3., 10.),
            (20., 4., 12.),
            (24., 5., 14.),
            (28., 5., 18.),
        ] {
            let l = layout(&s, 0., LayoutOptions::new([0., 0., 160., h])).unwrap();
            let ds: Vec<_> = l
                .solid
                .iter()
                .filter(|x| x.id.starts_with("divider-"))
                .collect();
            assert_eq!(
                ds.iter().map(|a| a.rect).collect::<Vec<_>>(),
                vec![[80., dy, 1., dh], [120., dy, 1., dh]]
            );
            assert!(ds.iter().all(|a| a.radius == 0.5));
        }
    }
}
