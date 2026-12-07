use liquid_plexiglass_26::{
    air_optics::{MipSource, Point},
    native_filter::{BindingLayoutV1, BindingWordsV1, Inputs, Matrix},
    public::*,
    Viewport,
};
fn n<'a>(it: &mut impl Iterator<Item = &'a str>) -> f64 {
    it.next().unwrap().parse().unwrap()
}
fn v<'a, const N: usize>(it: &mut impl Iterator<Item = &'a str>) -> [f64; N] {
    std::array::from_fn(|_| n(it))
}
fn s<'a>(it: &mut impl Iterator<Item = &'a str>) -> String {
    it.next().unwrap().to_owned()
}
fn owner<'a>(it: &mut impl Iterator<Item = &'a str>) -> ContainerTransferOwner {
    ContainerTransferOwner {
        parent_id: s(it),
        group_id: s(it),
        source_id: s(it),
        index: n(it) as usize,
    }
}
fn eq(a: f64, b: f64) {
    assert!((a - b).abs() < 1e-12, "{a} != {b}");
}
fn vec(a: &[f64], b: &[f64]) {
    assert_eq!(a.len(), b.len());
    for (x, y) in a.iter().zip(b) {
        eq(*x, *y)
    }
}
fn fields(f: ContainerFilterScalars) -> [f64; 18] {
    [
        f.blur_radius,
        f.inner_amount,
        f.inner_height,
        f.outer_amount,
        f.outer_height,
        f.bleed_amount,
        f.bleed_height,
        f.bleed_blur_radius,
        f.bleed_opacity,
        f.shadow_amount,
        f.shadow_height,
        f.shadow_radius,
        f.shadow_blur_radius,
        f.shadow_opacity,
        f.shadow_vibrancy_contribution,
        f.sdr_shadow_opacity,
        f.blur_distance0,
        f.blur_distance4,
    ]
}
fn inputs() -> Inputs {
    Inputs {
        source_dimensions: [64, 64],
        transform_scale: 1.,
        selected_surface_scale: 0.25,
        blur_radius: 4.,
        bleed_opacity: 1.,
        bleed_blur_radius: 13.,
        shadow_opacity: 0.65,
        shadow_blur_radius: 21.,
        shadow_offset: [12., 4.],
        face: Matrix {
            white: 0.7,
            black: 0.1,
            saturation: 1.,
            premultiplied_fill: [0., 0., 0., 0.35],
        },
        bleed: Matrix {
            white: 0.6,
            black: 0.2,
            saturation: 0.8,
            premultiplied_fill: [0.1, 0.15, 0.05, 0.4],
        },
        shadow: Matrix {
            white: 0.9,
            black: 0.3,
            saturation: 0.7,
            premultiplied_fill: [0., 0., 0., 0.5],
        },
        bleed_darken: false,
        holding_tone_enabled: false,
        clamp: 1.75,
        gamma: 2.2,
        debug_clamp_override: 0.,
        resolved_auxiliary_blur_words: None,
    }
}
#[test]
fn callback_to_transfer_geometry_and_material_binding() {
    let raw = include_bytes!(
        "../evidence/oracle/model/primary_evidence/target_gpu/direct_samples/base_uniform.bin"
    );
    let template = BindingWordsV1::unpack(raw, BindingLayoutV1::Sdf272).unwrap();
    let source = MipSource::from_half_words(vec![(
        64,
        64,
        [0x3000, 0x3800, 0x3a00, 0x3c00].repeat(4096),
    )])
    .unwrap();
    let (mut elements, mut scalars, mut bindings) = (0, 0, 0);
    for line in
        include_str!("../evidence/qualification/native-container-transfer-v1/transfer.tsv").lines()
    {
        let mut it = line.split_whitespace();
        let _name = s(&mut it);
        let frame = n(&mut it);
        let scheme = if s(&mut it) == "dark" {
            Scheme::Dark
        } else {
            Scheme::Light
        };
        let style = if n(&mut it) == 0. {
            Style::Regular
        } else {
            Style::Clear
        };
        let spacing = n(&mut it);
        let time = n(&mut it);
        let duration = n(&mut it);
        let from = owner(&mut it);
        let to = owner(&mut it);
        let count = n(&mut it) as usize;
        let members: Vec<_> = (0..count)
            .map(|_| ContainerTransferMember {
                id: s(&mut it),
                from_id: s(&mut it),
                to_id: s(&mut it),
                rect: v(&mut it),
                corner_radius: n(&mut it),
            })
            .collect();
        let a = native_resolved_container_transfer(
            &from,
            &to,
            &members,
            style,
            scheme,
            spacing,
            (time / duration).min(1.),
        )
        .unwrap();
        assert_eq!(a.len(), 2);
        for (j, b) in a.iter().enumerate() {
            let o = if j == 0 { &to } else { &from };
            assert_eq!(
                b.role,
                if j == 0 {
                    ContainerTransferRole::Incoming
                } else {
                    ContainerTransferRole::Outgoing
                }
            );
            assert_eq!(b.parent_id, o.parent_id);
            assert_eq!(b.index, o.index);
            assert_eq!(b.group.group_id, o.group_id);
            assert_eq!(b.group.source_id, o.source_id);
            let face = n(&mut it);
            let refraction = v::<2>(&mut it);
            let bleed = v::<2>(&mut it);
            let bounds = v::<4>(&mut it);
            let f = v::<18>(&mut it);
            let blur = v::<5>(&mut it);
            assert_eq!(f64::from(b.face_opacity), face);
            assert_eq!(b.refraction_distances.map(f64::from), refraction);
            assert_eq!(b.bleed_distances.map(f64::from), bleed);
            vec(&b.group.bounds, &bounds);
            vec(&fields(b.group.filter.unwrap()), &f);
            scalars += 18;
            for (i, m) in b.members.iter().enumerate() {
                assert_eq!(m.id, s(&mut it));
                assert_eq!(m.logical_id, members[i].id);
                vec(&m.rect, &v::<4>(&mut it));
                assert_eq!(m.corner_radius, 7.);
                elements += 1;
            }
            let q = resolve_native_container_transfer_binding(
                b,
                &template,
                1.,
                inputs(),
                blur[..4].try_into().unwrap(),
            )
            .unwrap();
            let bytes = &q.raw_bytes[48..];
            let get = |o: usize| f32::from_le_bytes(bytes[o..o + 4].try_into().unwrap());
            for (off, value) in [
                (16, f[1]),
                (20, 1. / f[2]),
                (24, f[3]),
                (28, 1. / f[4]),
                (32, refraction[0]),
                (36, refraction[1]),
                (48, f[5]),
                (52, 1. / f[6]),
                (56, f[9]),
                (60, 1. / f[10]),
                (76, 1. / f[11]),
                (152, f[14]),
            ] {
                assert_eq!(get(off), value as f32);
            }
            let h = |o: usize| u16::from_le_bytes(bytes[o..o + 2].try_into().unwrap());
            for (off, value) in [
                (160, blur[0]),
                (162, f64::from((blur[0] - blur[1]) as f32)),
                (164, f64::from((blur[1] - blur[2]) as f32)),
                (166, f64::from((blur[2] - blur[3]) as f32)),
                (176, bleed[0]),
                (178, bleed[1]),
                (182, face),
            ] {
                assert_eq!(h(off), nearest_half(f64::from(value as f32)));
            }
            assert_eq!(
                (0..4).map(|i| h(168 + 2 * i)).collect::<Vec<_>>(),
                vec![0; 4]
            );
            bindings += 1;
            // Independent resolved CPU renderer, owned source not native window.
            if frame == 3. {
                let g = if style == Style::Regular {
                    Glass::REGULAR
                } else {
                    Glass::CLEAR
                }
                .appearance(scheme);
                let es: Vec<_> = b
                    .members
                    .iter()
                    .map(|m| {
                        Effect::new(&m.id, m.rect, g, PublicShape::Rounded([m.corner_radius; 4]))
                            .unwrap()
                    })
                    .collect();
                let vp = Viewport {
                    width: 8,
                    height: 4,
                    origin: [b.members[0].rect[0] - 2., b.members[0].rect[1] + 10.],
                    density: 1.,
                    magnification: 1.,
                    samples: 2,
                };
                let out = render_air_union_frame(
                    &es,
                    spacing,
                    &source,
                    &q.normalized.uniforms,
                    &vp,
                    [0., 0., 480., 320.],
                    q.normalized.shadow_offset,
                    Some(&q.normalized.bleed),
                )
                .unwrap();
                assert!(out.iter().flatten().all(|v| v.is_finite()));
                assert!(out.iter().any(|p| p[3] > 0.));
            }
        }
        assert!(it.next().is_none());
        let a =
            native_resolved_container_transfer(&from, &to, &members, style, scheme, spacing, 0.)
                .unwrap();
        let b =
            native_resolved_container_transfer(&from, &to, &members, style, scheme, spacing, 1.)
                .unwrap();
        assert_eq!(a[0].role, ContainerTransferRole::Outgoing);
        assert_eq!(b[0].role, ContainerTransferRole::Incoming);
        assert_eq!(a[0].members[0].rect, members[0].rect);
        assert_eq!(b[0].members[0].rect, members[0].rect);
        assert!(native_resolved_container_transfer(
            &from, &from, &members, style, scheme, spacing, 0.5
        )
        .is_err());
    }
    assert_eq!([elements, scalars, bindings], [120, 864, 48]);
}

fn value(w: u16) -> f64 {
    let e = (w >> 10) & 31;
    let m = w & 1023;
    let v = if e == 0 {
        f64::from(m) * 2f64.powi(-24)
    } else {
        f64::from(m + 1024) * 2f64.powi(i32::from(e) - 25)
    };
    if w & 0x8000 != 0 {
        -v
    } else {
        v
    }
}
#[test]
fn exact_native_collapsed_blur_optics() {
    let mut binding = None;
    let mut source = None;
    let mut edr = 0;
    let mut bleed = false;
    let mut name = "";
    let mut words = 0;
    for line in
        include_str!("../evidence/qualification/native-container-transfer-v1/optical-replay.tsv")
            .lines()
    {
        let r: Vec<_> = line.split('\t').collect();
        if r[0] == "C" {
            name = r[1];
            let b: Vec<u8> = (0..r[2].len())
                .step_by(2)
                .map(|i| u8::from_str_radix(&r[2][i..i + 2], 16).unwrap())
                .collect();
            binding = Some(BindingWordsV1::unpack(&b, BindingLayoutV1::Sdf272).unwrap());
            edr = r[3].parse().unwrap();
            bleed = r[4] == "1";
            source = Some(
                MipSource::from_half_words(
                    r[5].split(',')
                        .enumerate()
                        .map(|(i, file)| {
                            let bytes = std::fs::read(
                                std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join(file),
                            )
                            .unwrap();
                            (
                                32 >> i,
                                32 >> i,
                                bytes
                                    .chunks_exact(2)
                                    .map(|x| u16::from_le_bytes(x.try_into().unwrap()))
                                    .collect(),
                            )
                        })
                        .collect(),
                )
                .unwrap(),
            );
        } else {
            let f = |i: usize| r[i].parse::<f64>().unwrap();
            let p = Point {
                uv: [f(1), f(2)],
                normal: [f(3), f(4)],
                distance: f(5),
                coverage: f(6),
                shadow_distance: f(7),
                shadow_shape_opacity: f(8),
            };
            let want = [9, 10, 11, 12].map(|i| value(r[i].parse().unwrap()));
            let got = binding
                .as_ref()
                .unwrap()
                .evaluate_native_background(bleed, edr, p, source.as_ref().unwrap())
                .unwrap()
                .rgba;
            assert_eq!(got, want, "{name} word {words}");
            words += 4;
        }
    }
    assert_eq!(words, 20480);
}

fn nearest_half(x: f64) -> u16 {
    let w = liquid_plexiglass_26::output_color::half_toward_zero_bits(x).unwrap();
    let a = value(w);
    let b = value(w + 1);
    let (da, db) = ((x - a).abs(), (b - x).abs());
    if db < da || db == da && w & 1 != 0 {
        w + 1
    } else {
        w
    }
}
