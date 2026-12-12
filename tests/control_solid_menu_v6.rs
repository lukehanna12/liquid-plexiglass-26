use liquid_plexiglass_26::{
    air_optics::MipSource, native_controls::*, output_color::decode_srgb, public::Scheme,
    shell::LayerKind, Viewport,
};
fn half(w: u16) -> f64 {
    let e = (w >> 10) & 31;
    let m = f64::from(w & 1023);
    if e == 0 {
        m * 2_f64.powi(-24)
    } else {
        (1024. + m) * 2_f64.powi(i32::from(e) - 25)
    }
}
#[test]
fn all_slider_paint_words() {
    let src = MipSource::new(vec![(1, 1, vec![[0.3, 0.4, 0.5, 1.]])]).unwrap();
    let mut s = State::new(Kind::Slider);
    s.value = 0.5;
    let l = layout(&s, 0., LayoutOptions::new([0., 0., 100., 16.])).unwrap();
    let mut n = 0;
    for row in include_str!("../evidence/qualification/control-solid-menu-v6/paint.tsv").lines() {
        let a: Vec<f64> = row.split_whitespace().map(|x| x.parse().unwrap()).collect();
        let mut l = l.clone();
        let mut track = l.solid.iter().find(|x| x.id == "track").unwrap().clone();
        track.rect = [0., 0., 100., 6.];
        track.radius = 3.;
        track.opacity = a[4];
        track.kind = LayerKind::Solid([
            decode_srgb(a[0].min(1.)).unwrap(),
            decode_srgb(a[1].min(1.)).unwrap(),
            decode_srgb(a[2].min(1.)).unwrap(),
            a[3],
        ]);
        l.solid = vec![track];
        l.glass = None;
        l.backdrop = None;
        let out = render_frame(
            &l,
            &src,
            [0., 0., 100., 100.],
            &Viewport {
                width: 1,
                height: 1,
                origin: [49.5, 2.5],
                density: 1.,
                magnification: 1.,
                samples: 1,
            },
            None,
        )
        .unwrap();
        for j in 0..4 {
            assert!(
                (out[0][j] - half(a[5 + j] as u16)).abs() < 1e-12,
                "{row} {:?}",
                out
            );
        }
        n += 1;
    }
    assert_eq!(n, 458);
}
#[test]
fn all_popup_viewports() {
    let mut n = 0;
    let mut arrows = 0;
    let mut clipped = 0;
    for row in
        include_str!("../evidence/qualification/control-solid-menu-v6/popup-layout.tsv").lines()
    {
        let a: Vec<f64> = row.split_whitespace().map(|x| x.parse().unwrap()).collect();
        let mut s = State::new(Kind::Dropdown);
        s.count = a[0] as usize;
        s.rtl = a[7] == 1.;
        s.scheme = if a[8] == 1. {
            Scheme::Dark
        } else {
            Scheme::Light
        };
        let s = s.advance(Event::Open, 0., Input::default()).unwrap();
        let mut o = LayoutOptions::new([0., -50., 90., 24.]);
        o.menu_width = a[1];
        let l = layout_with_appkit_geometry(
            &s,
            0.,
            o,
            AppKitControlGeometry::MenuViewport {
                origin: [7., 11.],
                height: a[2],
                offset: a[3],
                up: a[4] == 1.,
                down: a[5] == 1.,
            },
        )
        .unwrap();
        let clip = [7., 11. + 24. * a[4], a[1], a[6]];
        assert_eq!(l.menu_clip, Some(clip));
        assert_eq!(l.popup, Some([7., 11., a[1], a[2]]));
        for (i, b) in l.items.iter().enumerate() {
            assert_eq!(
                *b,
                [
                    12.,
                    16. + 24. * a[4] - a[3] + 24. * i as f64,
                    a[1] - 10.,
                    24.
                ]
            );
            let y0 = b[1].max(clip[1]);
            let y1 = (b[1] + 24.).min(clip[1] + clip[3]);
            if y1 > y0 {
                assert_eq!(
                    hit_test(&l, [7. + a[1] / 2., (y0 + y1) / 2.])
                        .unwrap()
                        .index,
                    Some(i)
                );
            }
        }
        for b in &l.menu_scroll_arrows {
            let dy = if b.up { 0. } else { a[2] - 24. };
            assert_eq!(b.rect, [7., 11. + dy, a[1], 24.]);
            assert_eq!(
                b.glyph,
                [7. + ((a[1] - 13.) / 2.).floor(), 19. + dy, 13., 8.]
            );
            assert_eq!(
                hit_test(&l, [7. + a[1] / 2., 23. + dy]).unwrap().index,
                None
            );
        }
        assert_eq!(l.menu_scroll_arrows.len(), (a[4] + a[5]) as usize);
        arrows += l.menu_scroll_arrows.len();
        clipped += usize::from(a[4] + a[5] > 0.);
        n += 1;
    }
    assert_eq!((n, arrows, clipped), (680, 286, 274));
}
#[test]
fn settled_toolbar_graphs() {
    let mut n = 0;
    for row in
        include_str!("../evidence/qualification/control-solid-menu-v6/toolbar-layout.tsv").lines()
    {
        let a: Vec<f64> = row.split_whitespace().map(|x| x.parse().unwrap()).collect();
        let mut s = State::new(Kind::ToolbarSegmented);
        s.count = a[1] as usize;
        s.selected = a[2] as usize;
        s.enabled = a[3] == 1.;
        s.scheme = if a[5] == 1. {
            Scheme::Dark
        } else {
            Scheme::Light
        };
        let l = layout_with_window_activity(
            &s,
            0.,
            LayoutOptions::new([0., 0., a[0], 36.]),
            None,
            a[4] == 1.,
        )
        .unwrap();
        let p = l.solid.iter().find(|x| x.id == "selected").unwrap();
        assert_eq!(p.rect, [a[6], a[7], a[8], a[9]]);
        assert_eq!(p.opacity, 1.);
        let d = l
            .solid
            .iter()
            .filter(|x| x.id.starts_with("divider-"))
            .collect::<Vec<_>>();
        assert_eq!(d.len(), a[10] as usize);
        for (j, b) in d.iter().enumerate() {
            let i = 11 + 4 * j;
            assert_eq!(b.rect, [a[i], a[i + 1], a[i + 2], a[i + 3]]);
            assert_eq!(b.opacity, 1.);
        }
        n += 1;
    }
    assert_eq!(n, 28);
}
#[test]
fn popup_clip_render() {
    let src = MipSource::new(vec![(1, 1, vec![[0.3, 0.4, 0.5, 1.]])]).unwrap();
    let mut s = State::new(Kind::Dropdown);
    s.count = 5;
    let s = s.advance(Event::Open, 0., Input::default()).unwrap();
    let h = s
        .advance(
            Event::Move,
            0.,
            Input {
                index: Some(2),
                ..Default::default()
            },
        )
        .unwrap();
    let mut o = LayoutOptions::new([0., -50., 90., 24.]);
    o.menu_width = 80.;
    let g = AppKitControlGeometry::MenuViewport {
        origin: [0., 0.],
        height: 80.,
        offset: 0.,
        up: false,
        down: true,
    };
    let a = layout_with_appkit_geometry(&s, 0., o, g).unwrap();
    let b = layout_with_appkit_geometry(&h, 0., o, g).unwrap();
    let f = |l: &ControlLayout, y| {
        render_frame(
            l,
            &src,
            [-30., -50., 200., 300.],
            &Viewport {
                width: 1,
                height: 1,
                origin: [39.5, y - 0.5],
                density: 1.,
                magnification: 1.,
                samples: 1,
            },
            None,
        )
        .unwrap()
    };
    assert_eq!(f(&a, 65.), f(&b, 65.));
    assert_ne!(f(&a, 54.), f(&b, 54.));
}
