use liquid_plexiglass_26::{
    output_color::{decode_srgb, encode_srgb},
    public::{Effect, Glass, PublicShape, Scheme},
    Interaction, Scene,
};
#[test]
fn measured_native_clear_center_codes() {
    let mut count = 0;
    for line in
        include_str!("../evidence/qualification/native-clear-half-face/center-rows.txt").lines()
    {
        let p: Vec<_> = line.split_whitespace().collect();
        let scheme = if p[0] == "dark" {
            Scheme::Dark
        } else {
            Scheme::Light
        };
        let shape = match p[1] {
            "capsule" => PublicShape::Capsule,
            "rectangle" => PublicShape::Rectangle,
            "circle" => PublicShape::Circle,
            "rounded" => PublicShape::Rounded([12.; 4]),
            _ => panic!("shape"),
        };
        let w: f64 = p[2].parse().unwrap();
        let h: f64 = p[3].parse().unwrap();
        let input = [4, 5, 6].map(|i| decode_srgb(p[i].parse::<f64>().unwrap() / 255.).unwrap());
        let expected = [7, 8, 9].map(|i| p[i].parse::<u8>().unwrap());
        let e = Effect::new(
            "clear",
            [0., 0., w, h],
            Glass::CLEAR.appearance(scheme),
            shape,
        )
        .unwrap();
        for rgb in [input, input.map(|v| f64::from(v as f32))] {
            let scene =
                Scene::new(1, 1, vec![[rgb[0], rgb[1], rgb[2], 1.]], [0., 0.], [1., 1.]).unwrap();
            assert!(e.resolve_scene_material(&scene).unwrap().is_some());
            let v = e
                .sample(&scene, [w / 2., h / 2.], Interaction::default())
                .unwrap();
            let codes = [0, 1, 2].map(|i| (255. * encode_srgb(v[i]).unwrap()).round() as u8);
            assert_eq!(codes, expected, "{line}");
        }
        count += 1;
    }
    assert_eq!(count, 1568);
}

#[test]
fn measured_native_clear_grayscale_source_codes() {
    let mut count = 0;
    for line in
        include_str!("../evidence/qualification/native-clear-half-face/gray-center-rows.txt")
            .lines()
    {
        let p: Vec<_> = line.split_whitespace().collect();
        let scheme = if p[0] == "dark" {
            Scheme::Dark
        } else {
            Scheme::Light
        };
        let v = decode_srgb(p[1].parse().unwrap()).unwrap();
        let expected = [3, 4, 5].map(|i| p[i].parse::<u8>().unwrap());
        let effect = Effect::new(
            "clear",
            [0., 0., 48., 20.],
            Glass::CLEAR.appearance(scheme),
            PublicShape::Capsule,
        )
        .unwrap();
        for v in [v, f64::from(v as f32)] {
            let scene = Scene::new(1, 1, vec![[v, v, v, 1.]], [0., 0.], [1., 1.]).unwrap();
            assert!(effect.resolve_scene_material(&scene).unwrap().is_some());
            let got = effect
                .sample(&scene, [24., 10.], Interaction::default())
                .unwrap();
            assert_eq!(
                [0, 1, 2].map(|i| (255. * encode_srgb(got[i]).unwrap()).round() as u8),
                expected,
                "{line}"
            );
        }
        count += 1;
    }
    assert_eq!(count, 168);
}

#[test]
fn measured_native_clear_geometry_frontier() {
    let mut count = 0;
    for line in
        include_str!("../evidence/qualification/native-clear-geometry-frontier/center-rows.txt")
            .lines()
    {
        let p: Vec<_> = line.split_whitespace().collect();
        let scheme = if p[0] == "dark" {
            Scheme::Dark
        } else {
            Scheme::Light
        };
        let shape = match p[1] {
            "capsule" => PublicShape::Capsule,
            "rectangle" => PublicShape::Rectangle,
            "circle" => PublicShape::Circle,
            "rounded" => PublicShape::Rounded([12.; 4]),
            _ => panic!("shape"),
        };
        let w: f64 = p[2].parse().unwrap();
        let h: f64 = p[3].parse().unwrap();
        let input = [4, 5, 6].map(|i| decode_srgb(p[i].parse::<f64>().unwrap() / 255.).unwrap());
        let expected = [7, 8, 9].map(|i| p[i].parse::<u8>().unwrap());
        let e = Effect::new(
            "clear",
            [0., 0., w, h],
            Glass::CLEAR.appearance(scheme),
            shape,
        )
        .unwrap();
        for rgb in [input, input.map(|v| f64::from(v as f32))] {
            let scene =
                Scene::new(1, 1, vec![[rgb[0], rgb[1], rgb[2], 1.]], [0., 0.], [1., 1.]).unwrap();
            assert!(e.resolve_scene_material(&scene).unwrap().is_some());
            let v = e
                .sample(&scene, [w / 2., h / 2.], Interaction::default())
                .unwrap();
            let codes = [0, 1, 2].map(|i| (255. * encode_srgb(v[i]).unwrap()).round() as u8);
            assert_eq!(codes, expected, "{line}");
        }
        count += 1;
    }
    assert_eq!(count, 288);
}

#[test]
fn measured_native_regular_geometry_frontier() {
    let mut count = 0;
    for line in
        include_str!("../evidence/qualification/native-regular-geometry-frontier/center-rows.txt")
            .lines()
    {
        let p: Vec<_> = line.split_whitespace().collect();
        let scheme = if p[0] == "dark" {
            Scheme::Dark
        } else {
            Scheme::Light
        };
        let shape = match p[1] {
            "capsule" => PublicShape::Capsule,
            "rectangle" => PublicShape::Rectangle,
            "circle" => PublicShape::Circle,
            "rounded" => PublicShape::Rounded([12.; 4]),
            _ => panic!("shape"),
        };
        let w: f64 = p[2].parse().unwrap();
        let h: f64 = p[3].parse().unwrap();
        let input = [4, 5, 6].map(|i| decode_srgb(p[i].parse::<f64>().unwrap() / 255.).unwrap());
        let expected = [7, 8, 9].map(|i| p[i].parse::<u8>().unwrap());
        let e = Effect::new(
            "clear",
            [0., 0., w, h],
            Glass::REGULAR.appearance(scheme),
            shape,
        )
        .unwrap();
        for rgb in [input, input.map(|v| f64::from(v as f32))] {
            let scene =
                Scene::new(1, 1, vec![[rgb[0], rgb[1], rgb[2], 1.]], [0., 0.], [1., 1.]).unwrap();
            assert!(e.resolve_scene_material(&scene).unwrap().is_some());
            let v = e
                .sample(&scene, [w / 2., h / 2.], Interaction::default())
                .unwrap();
            let codes = [0, 1, 2].map(|i| (255. * encode_srgb(v[i]).unwrap()).round() as u8);
            assert_eq!(codes, expected, "{line}");
        }
        count += 1;
    }
    assert_eq!(count, 144);
}

#[test]
fn measured_native_clear_geometry_expansion() {
    let mut count = 0;
    for line in
        include_str!("../evidence/qualification/native-clear-geometry-expansion/center-rows.txt")
            .lines()
    {
        let p: Vec<_> = line.split_whitespace().collect();
        let scheme = if p[0] == "dark" {
            Scheme::Dark
        } else {
            Scheme::Light
        };
        let shape = match p[1] {
            "capsule" => PublicShape::Capsule,
            "rectangle" => PublicShape::Rectangle,
            "circle" => PublicShape::Circle,
            "rounded" => PublicShape::Rounded([12.; 4]),
            _ => panic!("shape"),
        };
        let w: f64 = p[2].parse().unwrap();
        let h: f64 = p[3].parse().unwrap();
        let input = [4, 5, 6].map(|i| decode_srgb(p[i].parse::<f64>().unwrap() / 255.).unwrap());
        let expected = [7, 8, 9].map(|i| p[i].parse::<u8>().unwrap());
        let e = Effect::new(
            "clear",
            [0., 0., w, h],
            Glass::CLEAR.appearance(scheme),
            shape,
        )
        .unwrap();
        for rgb in [input, input.map(|v| f64::from(v as f32))] {
            let scene =
                Scene::new(1, 1, vec![[rgb[0], rgb[1], rgb[2], 1.]], [0., 0.], [1., 1.]).unwrap();
            assert!(e.resolve_scene_material(&scene).unwrap().is_some());
            let v = e
                .sample(&scene, [w / 2., h / 2.], Interaction::default())
                .unwrap();
            let codes = [0, 1, 2].map(|i| (255. * encode_srgb(v[i]).unwrap()).round() as u8);
            assert_eq!(codes, expected, "{line}");
        }
        count += 1;
    }
    assert_eq!(count, 144);
}

#[test]
fn measured_native_regular_geometry_expansion() {
    let mut count = 0;
    for line in
        include_str!("../evidence/qualification/native-regular-geometry-expansion/center-rows.txt")
            .lines()
    {
        let p: Vec<_> = line.split_whitespace().collect();
        let scheme = if p[0] == "dark" {
            Scheme::Dark
        } else {
            Scheme::Light
        };
        let shape = match p[1] {
            "capsule" => PublicShape::Capsule,
            "rectangle" => PublicShape::Rectangle,
            "circle" => PublicShape::Circle,
            "rounded" => PublicShape::Rounded([12.; 4]),
            _ => panic!("shape"),
        };
        let w: f64 = p[2].parse().unwrap();
        let h: f64 = p[3].parse().unwrap();
        let input = [4, 5, 6].map(|i| decode_srgb(p[i].parse::<f64>().unwrap() / 255.).unwrap());
        let expected = [7, 8, 9].map(|i| p[i].parse::<u8>().unwrap());
        let e = Effect::new(
            "clear",
            [0., 0., w, h],
            Glass::REGULAR.appearance(scheme),
            shape,
        )
        .unwrap();
        for rgb in [input, input.map(|v| f64::from(v as f32))] {
            let scene =
                Scene::new(1, 1, vec![[rgb[0], rgb[1], rgb[2], 1.]], [0., 0.], [1., 1.]).unwrap();
            assert!(e.resolve_scene_material(&scene).unwrap().is_some());
            let v = e
                .sample(&scene, [w / 2., h / 2.], Interaction::default())
                .unwrap();
            let codes = [0, 1, 2].map(|i| (255. * encode_srgb(v[i]).unwrap()).round() as u8);
            assert_eq!(codes, expected, "{line}");
        }
        count += 1;
    }
    assert_eq!(count, 144);
}
