use liquid_plexiglass_26::{
    native_tint::{
        inactive_resolved_uniform_tint_half, inactive_uniform_tint_bytes,
        inactive_uniform_tint_half_for_shape, ResolvedInactiveFace,
    },
    optics::bindings::ResolvedMaterialHDRColor,
    output_color::decode_srgb,
    public::{Effect, Glass, PublicShape, Scheme, Style},
    Interaction, Scene,
};
fn floats(s: &str) -> Vec<f32> {
    s.split(',')
        .map(|x| f32::from_bits(u32::from_str_radix(x, 16).unwrap()))
        .collect()
}
fn half(s: &str) -> [u16; 4] {
    s.split(',')
        .map(|x| u16::from_str_radix(x, 16).unwrap())
        .collect::<Vec<_>>()
        .try_into()
        .unwrap()
}
#[test]
fn independently_replay_full_source_and_resolved_temporal_state() {
    let mut count = 0;
    for line in include_str!("../evidence/qualification/native-tint-v4/replay.tsv").lines() {
        let p: Vec<_> = line.split_whitespace().collect();
        let style = if p[1] == "regular" {
            Style::Regular
        } else {
            Style::Clear
        };
        let scheme = if p[2] == "light" {
            Scheme::Light
        } else {
            Scheme::Dark
        };
        let shape = match p[3] {
            "capsule" => PublicShape::Capsule,
            "circle" => PublicShape::Circle,
            "rectangle" => PublicShape::Rectangle,
            "rounded-rectangle" => PublicShape::Rounded([12.; 4]),
            _ => panic!(),
        };
        let size = [p[4].parse().unwrap(), p[5].parse().unwrap()];
        let color = if p[6] == "-" {
            None
        } else {
            Some(ResolvedMaterialHDRColor {
                linear_rgba: floats(p[6]).try_into().unwrap(),
                headroom: if p[7] == "nil" {
                    None
                } else {
                    Some(floats(p[7])[0])
                },
            })
        };
        let source = half(p[8]);
        let expected = half(p[9]);
        if p[0] == "byte" {
            let q = inactive_uniform_tint_bytes(
                style,
                scheme,
                false,
                shape,
                size,
                color,
                source.map(|x| x as u8),
            )
            .unwrap();
            assert_eq!(q.map(u16::from), expected, "{line}");
            if count % 11 == 0 {
                if let Some(c) = color {
                    let g = Glass::REGULAR;
                    let g = Glass { style, scheme, ..g }
                        .tint([0.2, 0.5, 0.7, f64::from(c.linear_rgba[3])])
                        .unwrap();
                    let e = Effect::new("qualified", [20., 30., size[0], size[1]], g, shape)
                        .unwrap()
                        .with_window_activity(Some(false))
                        .unwrap();
                    let rgb = source.map(|x| decode_srgb(f64::from(x) / 255.).unwrap());
                    let scene = Scene::new(1, 1, vec![rgb], [0.; 2], [1.; 2]).unwrap();
                    let p = [20. + size[0] / 2., 30. + size[1] / 2.];
                    let wanted = expected.map(|x| decode_srgb(f64::from(x) / 255.).unwrap());
                    assert_eq!(
                        e.sample(&scene, p, Interaction::default()).unwrap(),
                        wanted,
                        "{line}"
                    );
                }
            }
        } else if p.len() == 11 {
            let f = floats(p[10]);
            let face = ResolvedInactiveFace {
                white: f[0],
                black: f[1],
                saturation: f[2],
                premultiplied_fill: f[3..7].try_into().unwrap(),
            };
            assert_eq!(
                inactive_resolved_uniform_tint_half(
                    style, scheme, false, size, color, source, face
                )
                .unwrap(),
                expected,
                "{line}"
            );
        } else {
            assert_eq!(
                inactive_uniform_tint_half_for_shape(
                    style, scheme, false, shape, size, color, source
                )
                .unwrap(),
                expected,
                "{line}"
            );
        }
        count += 1;
    }
    assert!(count > 8000);
}
