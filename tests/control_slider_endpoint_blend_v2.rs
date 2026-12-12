use liquid_plexiglass_26::{native_controls::*, public::Scheme};

#[test]
fn heldout_resting_endpoint_geometry() {
    let mut misses = Vec::new();
    let mut n = 0;
    for line in
        include_str!("../evidence/qualification/control-slider-endpoint-blend-v2/heldout.tsv")
            .lines()
            .skip(1)
    {
        let f: Vec<_> = line.split('\t').collect();
        let h = match f[0] {
            "mini" => 12.,
            "small" => 14.,
            "regular" => 16.,
            "large" => 20.,
            _ => panic!("size"),
        };
        let w: f64 = f[1].parse().unwrap();
        let mut s = State::new(Kind::Slider);
        s.scheme = if f[2] == "1" {
            Scheme::Dark
        } else {
            Scheme::Light
        };
        s.rtl = f[3] == "1";
        s.enabled = f[4] == "1";
        s.value = f[5].parse().unwrap();
        s.from = s.value;
        s.target = s.value;
        let native: f64 = f[6].parse().unwrap();
        let projected: f64 = f[7].parse().unwrap();
        let l =
            layout_with_window_activity(&s, 0., LayoutOptions::new([0., 0., w, h]), None, false)
                .unwrap();
        let fw = l
            .solid
            .iter()
            .find(|x| x.id.starts_with("fill-"))
            .map_or(0., |x| x.rect[2]);
        let pred = if s.rtl {
            w - (2. * (w - fw)).round() / 2.
        } else {
            (2. * fw).round() / 2.
        };
        assert_eq!(pred, projected, "{line}");
        if pred != native {
            misses.push((f[0], w, s.value, pred, native));
        }
        n += 1;
    }
    assert_eq!(n, 1072);
    assert_eq!(misses, vec![("large", 86.5, 0.98, 73.5, 73.)]);
}

#[test]
fn active_endpoint_geometry() {
    let mut n = 0;
    for line in
        include_str!("../evidence/qualification/control-slider-endpoint-blend-v2/active.tsv")
            .lines()
            .skip(1)
    {
        let f: Vec<_> = line.split('\t').collect();
        let i: usize = f[1].parse().unwrap();
        let h = [12., 14., 16., 20.][i];
        let rest = [16., 18., 20., 24.][i];
        let w: f64 = f[2].parse().unwrap();
        let mut s = State::new(Kind::Slider);
        s.scheme = if f[3] == "1" {
            Scheme::Dark
        } else {
            Scheme::Light
        };
        s.rtl = f[4] == "1";
        s.value = f[7].parse().unwrap();
        s.from = s.value;
        s.target = s.value;
        let o = LayoutOptions::new([0., 0., w, h]);
        let mut t = 0.;
        if !f[5].starts_with("baseline") {
            let pos = rest / 2. + (w - rest) * if s.rtl { 1. - s.value } else { s.value };
            let input = hit_test(&layout(&s, 0., o).unwrap(), [pos, h / 2.]).unwrap();
            s = s.advance(Event::Down, 0., input).unwrap();
            let elapsed: f64 = f[6].parse().unwrap();
            if f[5].starts_with("release") {
                s = s.advance(Event::Cancel, 1., Input::default()).unwrap();
                t = 1. + elapsed;
            } else {
                t = if f[0] == "held-slider" { 1. } else { elapsed };
            }
        }
        let l = layout(&s, t, o).unwrap();
        let fw = l
            .solid
            .iter()
            .find(|x| x.id.starts_with("fill-"))
            .map_or(0., |x| x.rect[2]);
        let pred = if s.rtl {
            w - (2. * (w - fw)).round() / 2.
        } else {
            (2. * fw).round() / 2.
        };
        assert_eq!(pred, f[8].parse::<f64>().unwrap(), "{line}");
        assert!(l
            .solid
            .iter()
            .filter(|x| x.id.starts_with("fill-"))
            .all(|x| x.rect[2] == fw));
        n += 1;
    }
    assert_eq!(n, 1208);
}
