use liquid_plexiglass_26::{
    native_sdf_bind_prefix, native_sdf_prepare, NativeSdfDescriptorInput, NativeSdfDrawRoute,
    NativeSdfPrefix, NativeSdfPrepared,
};

fn input() -> NativeSdfDescriptorInput {
    NativeSdfDescriptorInput {
        layer_flags_high: 0,
        layer_flags_byte: 0,
        shape_flags_word: 1,
        descriptor_bounds: [0., 0., 260., 140.],
        layer_bounds: None,
        transform: None,
        offset: [0., 0.],
        face_outset: 0.,
        shifted_outset: 0.,
        clip_accepted: true,
        clipped_bounds: Some([0., 0., 300., 180.]),
        surface_present: true,
        radius_bits: Some(0x41a00000),
        cached_radii: None,
        indirect_radii: None,
        normal_blend: 0.,
    }
}

#[test]
fn flag_dispatch_and_handoff() {
    let q = input();
    let NativeSdfPrepared::Ready(r) = native_sdf_prepare(q).unwrap() else {
        panic!("expected ready");
    };
    assert_eq!(r.route, NativeSdfDrawRoute::SplitFace);
    let mut template = [0xa5; 264];
    let bound = native_sdf_bind_prefix(&template, &r.prefix).unwrap();
    assert_eq!(&bound[..48], &r.prefix);
    assert_eq!(&bound[48..], &template[48..]);
    assert_eq!(template, [0xa5; 264]);
    template[..48].copy_from_slice(&r.prefix);
    assert_eq!(bound, template);
    assert_eq!(
        native_sdf_prepare(NativeSdfDescriptorInput {
            layer_flags_high: 256,
            ..q
        })
        .unwrap(),
        NativeSdfPrepared::Alternate
    );
    assert!(matches!(
        native_sdf_prepare(NativeSdfDescriptorInput {
            clip_accepted: false,
            ..q
        })
        .unwrap(),
        NativeSdfPrepared::Culled(_)
    ));
}

#[test]
fn independent_descriptor_witness() {
    let Ok(file) = std::env::var("LP_SDF_DESCRIPTOR_CASES") else {
        return;
    };
    let text = std::fs::read_to_string(file).unwrap();
    let mut n = 0;
    let mut routes = [false; 5];
    for line in text.lines() {
        let a = line.split_whitespace().collect::<Vec<_>>();
        let lanes = std::array::from_fn(|i| a[19 + i].parse::<f64>().unwrap());
        let scale = a[23].parse::<f64>().unwrap();
        let q = NativeSdfDescriptorInput {
            transform: Some([scale, 0., 0., scale]),
            layer_flags_high: a[0].parse().unwrap(),
            layer_flags_byte: a[1].parse().unwrap(),
            shape_flags_word: a[2].parse().unwrap(),
            surface_present: a[3] == "1",
            clip_accepted: a[4] == "1",
            descriptor_bounds: std::array::from_fn(|i| a[5 + i].parse().unwrap()),
            layer_bounds: Some(std::array::from_fn(|i| a[9 + i].parse().unwrap())),
            offset: std::array::from_fn(|i| a[13 + i].parse().unwrap()),
            face_outset: a[15].parse().unwrap(),
            shifted_outset: a[16].parse().unwrap(),
            radius_bits: Some(u32::from_str_radix(a[17], 16).unwrap()),
            cached_radii: Some(lanes),
            indirect_radii: (a[18] == "1").then_some(lanes),
            ..input()
        };
        let r = native_sdf_prepare(q).unwrap();
        n += 1;
        match r {
            NativeSdfPrepared::Alternate => assert_eq!(a[24], "alternate"),
            NativeSdfPrepared::Culled(_) => assert_eq!(a[24], "culled"),
            NativeSdfPrepared::Ready(r) => {
                assert_eq!(a[24], "ready");
                use NativeSdfDrawRoute::*;
                let (name, i) = match r.route {
                    SplitShifted => ("split-shifted", 0),
                    SplitFace => ("split-face", 1),
                    WholeShifted => ("whole-shifted", 2),
                    WholeFace => ("whole-face", 3),
                    Direct => ("direct", 4),
                };
                routes[i] = true;
                assert_eq!(name, a[25], "{line}");
                assert_eq!(r.grid_size, a[26].parse::<u8>().unwrap());
                assert_eq!(
                    NativeSdfPrefix::decode(&r.prefix).unwrap().mode(),
                    a[27].parse::<i32>().unwrap()
                );
                for (v, e) in r
                    .half_extents
                    .into_iter()
                    .chain(r.un_inset_half_extents)
                    .zip(&a[28..32])
                {
                    assert_eq!(v.to_bits(), u32::from_str_radix(e, 16).unwrap());
                }
                assert_eq!(r.material_extent, a[32].parse::<f64>().unwrap());
                assert_eq!(r.threshold, a[33].parse::<f64>().unwrap());
                if let Some(grid) = r.grid {
                    let n = usize::from(grid.count);
                    assert_eq!(grid.count, r.grid_size);
                    for j in 0..n {
                        assert_eq!(grid.x[j], a[34 + j].parse::<f64>().unwrap());
                        assert_eq!(grid.y[j], a[34 + 2 * n + j].parse::<f64>().unwrap());
                        assert_eq!(
                            grid.sdf_x[j],
                            f32::from_bits(u32::from_str_radix(a[34 + n + j], 16).unwrap())
                        );
                        assert_eq!(
                            grid.sdf_y[j],
                            f32::from_bits(u32::from_str_radix(a[34 + 3 * n + j], 16).unwrap())
                        );
                    }
                } else {
                    assert_eq!(r.grid_size, 0);
                }
            }
        }
    }
    assert_eq!(n, 60000);
    assert!(routes.into_iter().all(|v| v));
}

#[test]
fn retained_private_corner_payloads() {
    let Ok(file) = std::env::var("LP_SDF_PRIVATE_CASES") else {
        return;
    };
    let text = std::fs::read_to_string(file).unwrap();
    let mut n = 0;
    for line in text.lines() {
        let a = line.split_whitespace().collect::<Vec<_>>();
        let q = NativeSdfDescriptorInput {
            descriptor_bounds: [0., 0., a[0].parse().unwrap(), a[1].parse().unwrap()],
            indirect_radii: Some(std::array::from_fn(|i| a[i + 2].parse().unwrap())),
            ..input()
        };
        let NativeSdfPrepared::Ready(r) = native_sdf_prepare(q).unwrap() else {
            panic!("expected ready");
        };
        let expected = (0..48)
            .map(|i| u8::from_str_radix(&a[6][2 * i..2 * i + 2], 16).unwrap())
            .collect::<Vec<_>>();
        assert_eq!(&r.prefix[..], &expected);
        n += 1;
    }
    assert_eq!(n, 6);
}
