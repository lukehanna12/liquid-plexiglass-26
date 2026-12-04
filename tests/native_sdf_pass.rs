use liquid_plexiglass_26::{
    native_public_blur_radius, native_sdf_bind_prefix, native_sdf_pass_prefix, NativeSdfPrefix,
};

#[test]
fn retained_causal_joins_and_public_radius_transfer() {
    let Ok(file) = std::env::var("LP_SDF_PASS_CASES") else {
        return;
    };
    let text = std::fs::read_to_string(file).unwrap();
    let mut counts = [0; 3];
    for line in text.lines() {
        let (site, hex) = line.split_once(' ').unwrap();
        let index = match site {
            "1996" => 0,
            "2376" => 1,
            "2584" => 2,
            _ => panic!("unexpected site"),
        };
        counts[index] += 1;
        let p: [u8; 48] =
            std::array::from_fn(|i| u8::from_str_radix(&hex[2 * i..2 * i + 2], 16).unwrap());
        assert_eq!(NativeSdfPrefix::decode(&p).unwrap().mode(), 4);
        assert_eq!(native_sdf_pass_prefix(&p, 4).unwrap(), p);
        let negative = native_sdf_pass_prefix(&p, -4).unwrap();
        assert_eq!(native_sdf_pass_prefix(&negative, 4).unwrap(), p);
        let template = [0xa5; 264];
        let binding = native_sdf_bind_prefix(&template, &p).unwrap();
        assert_eq!(&binding[..48], &p);
        assert_eq!(&binding[48..], &template[48..]);
    }
    assert_eq!(counts, [90, 8, 2]);
    let text =
        std::fs::read_to_string(std::env::var("LP_SDF_PUBLIC_RADIUS_CASES").unwrap()).unwrap();
    let mut n = 0;
    for line in text.lines() {
        let a = line.split_whitespace().collect::<Vec<_>>();
        let d = a[1].parse::<f64>().unwrap();
        let expected: [u8; 8] =
            std::array::from_fn(|i| u8::from_str_radix(&a[2][2 * i..2 * i + 2], 16).unwrap());
        assert_eq!(
            native_public_blur_radius(a[0] == "regular", [d, d])
                .unwrap()
                .to_le_bytes(),
            expected
        );
        n += 1;
    }
    assert_eq!(n, 12);
}

#[test]
fn selected_native_radius_and_blur_word() {
    let Ok(file) = std::env::var("LP_NATIVE_RADIUS_CASES") else {
        return;
    };
    let text = std::fs::read_to_string(file).unwrap();
    let mut n = 0;
    for line in text.lines() {
        let a = line.split_whitespace().collect::<Vec<_>>();
        let m = a[1].parse::<f64>().unwrap();
        let radius = native_public_blur_radius(a[0] == "regular", [m, 220.]).unwrap();
        let raw: [u8; 8] =
            std::array::from_fn(|i| u8::from_str_radix(&a[4][2 * i..2 * i + 2], 16).unwrap());
        assert_eq!(radius.to_le_bytes(), raw);
        let scale = a[2].parse::<f32>().unwrap();
        let flags = a[3].parse::<u16>().unwrap();
        let selected = if flags & 128 == 0 {
            scale
        } else {
            scale * 0.5
        };
        assert_eq!(selected, 0.25);
        let product = liquid_plexiglass_26::observed_blur_word(radius as f32, 1., selected)
            .unwrap();
        let raw: [u8; 4] =
            std::array::from_fn(|i| u8::from_str_radix(&a[5][2 * i..2 * i + 2], 16).unwrap());
        assert_eq!(product.to_le_bytes(), raw);
        n += 1;
    }
    assert_eq!(n, 20);
}
