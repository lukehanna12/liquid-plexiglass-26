use liquid_plexiglass_26::{
    native_tint::{inactive_tint_half, inactive_tint_plan},
    optics::bindings::{
        resolved_material_color, ResolvedMaterialColorSpace, ResolvedMaterialHDRColor,
    },
    public::{Scheme, Style},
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
fn independent_inactive_tint_words() {
    let mut count = [0; 3];
    for line in include_str!("../evidence/qualification/native-tint-v2/replay.tsv").lines() {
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
        let size = [p[3].parse().unwrap(), p[4].parse().unwrap()];
        let headroom = if p[6] == "nil" {
            None
        } else {
            Some(floats(p[6])[0])
        };
        let color = if p[5] == "-" {
            None
        } else {
            Some(ResolvedMaterialHDRColor {
                linear_rgba: floats(p[5]).try_into().unwrap(),
                headroom,
            })
        };
        let b = half(p[7]);
        let expected = half(p[8]);
        let plan = inactive_tint_plan(style, scheme, false, size, color).unwrap();
        assert_eq!(plan.color, color);
        assert_eq!(plan.matrix_half.is_none(), color.is_none());
        assert_eq!(
            inactive_tint_half(style, scheme, false, size, color, b).unwrap(),
            expected,
            "{line}"
        );
        if let Some(c) = color {
            let sp = match p[9] {
                "srgb" => ResolvedMaterialColorSpace::Srgb,
                "p3" => ResolvedMaterialColorSpace::P3,
                "linear" => ResolvedMaterialColorSpace::Linear,
                _ => panic!(),
            };
            let factors = if p[11] == "-" { vec![] } else { floats(p[11]) };
            let r =
                resolved_material_color(sp, floats(p[10]).try_into().unwrap(), &factors, headroom)
                    .unwrap();
            assert_eq!(r.linear_rgba[3], c.linear_rgba[3]);
            assert_eq!(r.headroom, c.headroom);
            assert_eq!(
                inactive_tint_half(style, scheme, false, size, Some(r), b).unwrap(),
                expected,
                "{line}"
            );
        }
        count[match p[0] {
            "discovery" => 0,
            "heldout" => 1,
            "dynamic" => 2,
            _ => panic!(),
        }] += 3;
    }
    assert_eq!(count, [576, 2304, 432]);
}
#[test]
fn reject_unqualified_inactive_tint() {
    let c = Some(ResolvedMaterialHDRColor {
        linear_rgba: [1., 0., 0., 0.],
        headroom: None,
    });
    let b = [0x8000, 0, 0x3c00, 0x3c00];
    assert_eq!(
        inactive_tint_half(Style::Regular, Scheme::Dark, false, [128., 84.], c, b).unwrap(),
        b
    );
    assert!(inactive_tint_plan(Style::Regular, Scheme::Dark, true, [128., 84.], c).is_err());
    assert!(inactive_tint_plan(Style::Regular, Scheme::Dark, false, [129., 84.], c).is_err());
    assert!(inactive_tint_half(
        Style::Regular,
        Scheme::Dark,
        false,
        [128., 84.],
        c,
        [0, 0, 0, 0x3800]
    )
    .is_err());
}
