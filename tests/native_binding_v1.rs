use liquid_plexiglass_26::native_filter::{
    binding_fields_v1, binding_program_v1, envelope_half_v1, BindingLayoutV1, BindingWordsV1,
};
fn bytes(s: &str) -> Vec<u8> {
    s.as_bytes()
        .chunks_exact(2)
        .map(|x| u8::from_str_radix(std::str::from_utf8(x).unwrap(), 16).unwrap())
        .collect()
}
fn layout(s: &str) -> BindingLayoutV1 {
    match s {
        "base224" => BindingLayoutV1::Base224,
        "sdf264" => BindingLayoutV1::Sdf264,
        "sdf272" => BindingLayoutV1::Sdf272,
        "base80" => BindingLayoutV1::Base80,
        "sdf128" => BindingLayoutV1::Sdf128,
        _ => panic!("layout"),
    }
}
#[test]
fn exact_independent_binding_words() {
    for l in include_str!("../evidence/qualification/native-binding-v1/transport.tsv").lines() {
        let a: Vec<_> = l.split_whitespace().collect();
        let layout = layout(a[0]);
        let expected = bytes(a[1]);
        let padding = bytes(a[2]);
        let fields = a[3]
            .split(';')
            .map(|v| {
                v.split(',')
                    .map(|x| u32::from_str_radix(x, 16).unwrap())
                    .collect()
            })
            .collect();
        let b = BindingWordsV1 {
            layout,
            fields,
            padding,
        };
        assert_eq!(b.pack().unwrap(), expected);
        assert_eq!(BindingWordsV1::unpack(&expected, layout).unwrap(), b);
        assert_eq!(binding_fields_v1(layout).len(), b.fields.len());
    }
}
#[test]
fn all_selector_variants_and_invalid_fields() {
    let variants = [
        (BindingLayoutV1::Base224, Some(true)),
        (BindingLayoutV1::Sdf264, Some(true)),
        (BindingLayoutV1::Base224, Some(false)),
        (BindingLayoutV1::Sdf272, Some(false)),
        (BindingLayoutV1::Base80, None),
        (BindingLayoutV1::Sdf128, None),
    ];
    for (i, (l, b)) in variants.into_iter().enumerate() {
        let p = binding_program_v1(l, b, 0x3c00).unwrap();
        assert_eq!(p.program_id, 0x44 + i as u32);
        assert_eq!(p.type_info_index, 25 + i as u32);
        assert_eq!(p.record_flags, 6 + (i % 2) as u32);
        assert_eq!(p.edr_index, 6);
        assert_eq!(p.source_texture_index, 3);
        assert_eq!(
            p.sampled_sdf_texture_index,
            if i % 2 == 0 { Some(4) } else { None }
        );
    }
    assert!(binding_program_v1(BindingLayoutV1::Base224, None, 0x3c00).is_err());
    assert!(binding_program_v1(BindingLayoutV1::Sdf128, Some(false), 0x3c00).is_err());
    let mut v = BindingWordsV1::unpack(&[0; 264], BindingLayoutV1::Sdf264).unwrap();
    v.fields.pop();
    assert!(v.pack().is_err());
}
#[test]
fn envelope_exact_reference_words() {
    for l in include_str!("../evidence/qualification/native-binding-v1/envelope.tsv").lines() {
        let v: Vec<u16> = l.split_whitespace().map(|x| x.parse().unwrap()).collect();
        assert_eq!(envelope_half_v1(v[0], v[1], v[2]).unwrap(), v[3..8], "{l}");
    }
}
#[test]
fn actual_draw_resolved_producers() {
    use liquid_plexiglass_26::native_filter::{
        binding_displacement_v1, resolve_background_binding_v1, BackgroundScalarsV1, Inputs, Matrix,
    };
    for line in include_str!("../evidence/qualification/native-binding-v1/displacement.tsv").lines()
    {
        let p: Vec<_> = line.split_whitespace().collect();
        let a = std::array::from_fn(|i| p[i + 2].parse().unwrap());
        let d = std::array::from_fn(|i| p[i + 6].parse().unwrap());
        assert_eq!(
            binding_displacement_v1(a, d).unwrap().to_vec(),
            bytes(p[1]),
            "{}",
            p[0]
        );
    }
    for line in include_str!("../evidence/qualification/native-binding-v1/producer.tsv").lines() {
        let p: Vec<_> = line.split_whitespace().collect();
        let mut v = p[3..].iter().map(|x| x.parse::<f64>().unwrap());
        let mut next = || v.next().unwrap();
        let dims = [next() as u32, next() as u32];
        let transform_scale = next();
        let selected_surface_scale = next();
        let blur_radius = next();
        let bleed_opacity = next();
        let bleed_blur_radius = next();
        let shadow_opacity = next();
        let shadow_blur_radius = next();
        let shadow_offset = [next(), next()];
        let mut matrix = || Matrix {
            white: next() as f32,
            black: next() as f32,
            saturation: next() as f32,
            premultiplied_fill: std::array::from_fn(|_| next() as f32),
        };
        let face = matrix();
        let bleed = matrix();
        let shadow = matrix();
        let q = Inputs {
            source_dimensions: dims,
            transform_scale,
            selected_surface_scale,
            blur_radius,
            bleed_opacity,
            bleed_blur_radius,
            shadow_opacity,
            shadow_blur_radius,
            shadow_offset,
            face,
            bleed,
            shadow,
            bleed_darken: next() != 0.,
            holding_tone_enabled: next() != 0.,
            clamp: next(),
            gamma: next(),
            debug_clamp_override: next(),
            resolved_auxiliary_blur_words: None,
        };
        let s = BackgroundScalarsV1 {
            inner_amount: next(),
            inner_height: next(),
            outer_amount: next(),
            outer_height: next(),
            thresholds: [next(), next()],
            bleed_amount: next(),
            bleed_height: next(),
            shadow_amount: next(),
            shadow_height: next(),
            shadow_radius: next(),
            shadow_contribution: next(),
            blur_alphas: std::array::from_fn(|_| next()),
            blur_distances: std::array::from_fn(|_| next()),
            bleed_distances: [next(), next()],
            face_opacity: next(),
            shadow_distance_offset: next(),
            refraction_opacity: next(),
            holding_distances: [next(), next()],
            holding_white: next(),
            preserve_hue: next() != 0.,
        };
        assert!(v.next().is_none());
        let b = BindingWordsV1::unpack(&bytes(p[1]), BindingLayoutV1::Base224).unwrap();
        assert_eq!(
            resolve_background_binding_v1(&b, 1., q, s).unwrap().bytes,
            bytes(p[2]),
            "{}",
            p[0]
        );
    }
}
