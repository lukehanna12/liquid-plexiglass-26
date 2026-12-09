use liquid_plexiglass_26::{
    hidden_control_material::{
        construct_hidden_sampled_control_binding_v1 as bind,
        plan_hidden_control_material_v1 as plan,
    },
    native_filter::{Inputs, Matrix},
    public::{Scheme, Style},
};
#[test]
fn native_hidden_appearance_challenges() {
    let mut n = 0;
    for row in include_str!("../evidence/qualification/control-graph-scale-v1/held.tsv").lines() {
        let a: Vec<_> = row.split('\t').collect();
        let style = if a[0] == "regular" {
            Style::Regular
        } else {
            Style::Clear
        };
        let scheme = if a[1] == "light" {
            Scheme::Light
        } else {
            Scheme::Dark
        };
        let p = plan(
            style,
            scheme,
            [a[2].parse().unwrap(), a[3].parse().unwrap()],
            a[4].parse().unwrap(),
        )
        .unwrap();
        for (i, m) in [p.face, p.bleed, p.shadow].iter().enumerate() {
            let v = [
                m.white,
                m.black,
                m.saturation,
                m.premultiplied_fill[0],
                m.premultiplied_fill[1],
                m.premultiplied_fill[2],
                m.premultiplied_fill[3],
            ];
            for (j, x) in v.into_iter().enumerate() {
                assert_eq!(
                    x.to_bits(),
                    a[5 + i * 7 + j].parse::<f32>().unwrap().to_bits()
                );
            }
        }
        assert_eq!(p.bleed_darken, a[26] == "1");
        n += 1;
    }
    assert_eq!(n, 48);
    let m = Matrix {
        white: 1.,
        black: 0.,
        saturation: 1.,
        premultiplied_fill: [0.; 4],
    };
    let q = Inputs {
        source_dimensions: [64, 64],
        transform_scale: 1.,
        selected_surface_scale: 0.25,
        blur_radius: 0.,
        bleed_opacity: 0.,
        bleed_blur_radius: 0.,
        shadow_opacity: 0.,
        shadow_blur_radius: 0.,
        shadow_offset: [0., 0.],
        face: m,
        bleed: m,
        shadow: m,
        bleed_darken: false,
        holding_tone_enabled: false,
        clamp: 1.,
        gamma: 1.,
        debug_clamp_override: 0.,
        resolved_auxiliary_blur_words: None,
    };
    let b = bind(1., q, Style::Regular, Scheme::Light, [74.5, 24.], 2., 0.).unwrap();
    assert_eq!(b.bytes.len(), 224);
    assert_eq!(
        f32::from_le_bytes(b.bytes[16..20].try_into().unwrap()),
        -19.2
    );
    assert!(b.bytes[210..].iter().all(|v| *v == 0));
}
