use liquid_plexiglass_26::{
    air_optics::MipSource, native_controls::*, public::Scheme, shell::LayerKind, Viewport,
};

fn cases() -> Vec<(Kind, Scheme, bool, bool, bool, f64)> {
    let mut out = vec![];
    for kind in [
        Kind::Slider,
        Kind::Toggle,
        Kind::GlassToggle,
        Kind::Segmented,
        Kind::GlassSegmented,
    ] {
        for scheme in [Scheme::Light, Scheme::Dark] {
            for active in [false, true] {
                for enabled in [false, true] {
                    for rtl in [false, true] {
                        let values: &[f64] = if kind == Kind::Slider {
                            &[0., 0.002, 0.37, 0.998, 1.]
                        } else {
                            &[0., 1.]
                        };
                        for &value in values {
                            out.push((kind, scheme, active, enabled, rtl, value));
                        }
                    }
                }
            }
        }
    }
    out
}
#[test]
fn constituent_parity_cases() {
    let source = MipSource::new(vec![(1, 1, vec![[0.3, 0.4, 0.5, 1.]])]).unwrap();
    for (kind, scheme, active, enabled, rtl, value) in cases() {
        let mut s = State::new(kind);
        s.scheme = scheme;
        s.enabled = enabled;
        s.rtl = rtl;
        s.value = value;
        s.from = value;
        s.target = value;
        s.selected = value as usize;
        let rect = match kind {
            Kind::Slider => [0., 0., 240., 16.],
            Kind::Toggle | Kind::GlassToggle => [0., 0., 54., 24.],
            _ => [0., 0., 90., 24.],
        };
        let l =
            layout_with_window_activity(&s, 0., LayoutOptions::new(rect), None, active).unwrap();
        let layers = l.solid.iter().filter(|x| {
            x.id == "track"
                || x.id.starts_with("fill-")
                || x.id == "toggle-off"
                || x.id.starts_with("toggle-on-")
                || x.id == "toggle-inactive-1"
                || x.id.starts_with("selected-")
        });
        let mut line = String::new();
        for x in layers {
            let LayerKind::Solid(c) = x.kind else {
                panic!("solid")
            };
            line.push_str(&format!(
                " {}:{}:{}:{}",
                x.id,
                x.rect[2],
                (c[3] as f32).to_bits(),
                x.opacity
            ));
        }
        println!("CONSTITUENT_LAYOUT{line}");
        let origin = match kind {
            Kind::Slider => [29., 6.],
            Kind::Toggle | Kind::GlassToggle => [4., 11.],
            _ => [40., 11.],
        };
        let viewport = Viewport {
            width: 3,
            height: 2,
            origin,
            density: 1.,
            magnification: 1.,
            samples: 2,
        };
        let pixels = render_frame(&l, &source, [-16., -16., 320., 160.], &viewport, None).unwrap();
        print!("CONSTITUENT_FRAME");
        for c in pixels.into_iter().flatten() {
            print!(" {c}");
        }
        println!();
    }
}
