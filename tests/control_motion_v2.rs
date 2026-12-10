use liquid_plexiglass_26::{native_controls::*, public::Scheme};
fn near(a: f64, b: f64, tol: f64) {
    assert!((a - b).abs() <= tol, "{a} != {b}, tolerance {tol}");
}
fn state(kind: Kind, scheme: Scheme, rtl: bool, value: f64) -> State {
    let mut s = State::new(kind);
    s.scheme = scheme;
    s.rtl = rtl;
    s.value = value;
    s.from = value;
    s.target = value;
    s
}
#[test]
fn slider_native_drag_operands() {
    let mut count = 0;
    for line in include_str!("../evidence/qualification/control-motion-v2/slider-drag.tsv").lines()
    {
        let a: Vec<_> = line.split('\t').collect();
        let f = |i: usize| a[i].parse::<f64>().unwrap();
        let (w, h, initial, grab, point, v) = (f(1), f(2), f(5), f(6), f(7), f(8));
        let rtl = a[3] == "1";
        let scheme = if a[4] == "1" {
            Scheme::Dark
        } else {
            Scheme::Light
        };
        let rw = match h {
            12. => 16.,
            14. => 18.,
            16. => 20.,
            20. => 24.,
            _ => panic!("size"),
        };
        let o = LayoutOptions::new([0., 0., w, h]);
        let mut s = state(Kind::Slider, scheme, rtl, initial);
        let input = hit_test(&layout(&s, 0., o).unwrap(), [grab, h / 2.]).unwrap();
        assert!(input.thumb);
        s = s.advance(Event::Down, 0., input).unwrap();
        let held = layout(&s, 1., o).unwrap();
        let b = held.thumb.unwrap();
        near(b[2], rw * 1.25, 1e-12);
        near(b[3], h * 1.25, 1e-12);
        let input = hit_test(&held, [point, h / 2.]).unwrap();
        near(input.travel.unwrap(), w - rw * 1.25, 1e-12);
        s = s.advance(Event::Move, 1., input).unwrap();
        near(s.pose(1.).unwrap().value, v, 1e-15);
        let l = layout(&s, 1., o).unwrap();
        let b = l.thumb.unwrap();
        near(
            b[0] + b[2] / 2.,
            rw / 2. + (w - rw) * if rtl { 1. - v } else { v },
            1e-12,
        );
        let fill: Vec<_> = l
            .solid
            .iter()
            .filter(|l| l.id.starts_with("fill-"))
            .collect();
        if v == 0. {
            assert!(fill.is_empty());
        } else {
            assert_eq!(fill.len(), 5);
            let width = if v == 1. { w } else { rw / 2. + (w - rw) * v };
            for l in &fill {
                near(l.rect[2], width, 1e-12);
            }
            assert_eq!(fill.last().unwrap().id, "fill-press");
            assert_eq!(fill.last().unwrap().opacity, 1.);
        }
        count += 1;
    }
    assert_eq!(count, 600);
}
#[test]
fn switch_intrinsic_native_endpoints() {
    let mut count = 0;
    for line in
        include_str!("../evidence/qualification/control-motion-v2/switch-endpoints.tsv").lines()
    {
        let a: Vec<_> = line.split('\t').collect();
        let f = |i: usize| a[i].parse::<f64>().unwrap();
        let (w, h, value, rw, rh, lw, lh, c) = (f(3), f(4), f(5), f(6), f(7), f(8), f(9), f(10));
        let kind = if a[0] == "glass-toggle" {
            Kind::GlassToggle
        } else {
            Kind::Toggle
        };
        let scheme = if a[1] == "1" {
            Scheme::Dark
        } else {
            Scheme::Light
        };
        let o = LayoutOptions::new([0., 0., w, h]);
        let mut s = state(kind, scheme, a[2] == "1", value);
        let l = layout(&s, 0., o).unwrap();
        let b = l.thumb.unwrap();
        near(b[2], rw, 1e-12);
        near(b[3], rh, 1e-12);
        near(b[0] + rw / 2., c, 1e-12);
        s = s
            .advance(Event::Down, 0., hit_test(&l, [c, h / 2.]).unwrap())
            .unwrap();
        let l = layout(&s, 1., o).unwrap();
        let b = l.thumb.unwrap();
        near(b[2], lw, 1e-12);
        near(b[3], lh, 1e-12);
        near(b[0] + lw / 2., c, 1e-12);
        let p = l.solid.iter().find(|l| l.id == "toggle-press").unwrap();
        let liquid_plexiglass_26::shell::LayerKind::Solid(color) = p.kind else {
            panic!("solid")
        };
        near(
            color[3],
            if kind == Kind::GlassToggle {
                0.08
            } else {
                25. / 255.
            },
            1e-8,
        );
        near(p.opacity, 1., 1e-12);
        s = s.advance(Event::Cancel, 1., Input::default()).unwrap();
        let b = layout(&s, 2., o).unwrap().thumb.unwrap();
        near(b[2], rw, 1e-12);
        near(b[3], rh, 1e-12);
        count += 1;
    }
    assert_eq!(count, 16);
}
