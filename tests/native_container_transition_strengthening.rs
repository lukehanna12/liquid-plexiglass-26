use liquid_plexiglass_26::{
    air_optics::{MipSource, Point},
    native_filter::{BindingLayoutV1, BindingWordsV1, Inputs, Matrix},
    public::*,
};
const ROOT: &str = "native-container-transition-strengthening-v1";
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
fn registration<'a>(it: &mut impl Iterator<Item = &'a str>) -> ContainerRegistration {
    ContainerRegistration {
        view_id: s(it),
        effect_id: s(it),
        namespace: s(it),
    }
}
fn scheme<'a>(it: &mut impl Iterator<Item = &'a str>) -> Scheme {
    if s(it) == "dark" {
        Scheme::Dark
    } else {
        Scheme::Light
    }
}
fn style<'a>(it: &mut impl Iterator<Item = &'a str>) -> Style {
    if n(it) == 0. {
        Style::Regular
    } else {
        Style::Clear
    }
}
fn vec(a: &[f64], b: &[f64]) {
    assert_eq!(a.len(), b.len());
    for (x, y) in a.iter().zip(b) {
        assert!((x - y).abs() < 1e-6, "{x} != {y}");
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
fn template() -> BindingWordsV1 {
    BindingWordsV1::unpack(
        include_bytes!(
            "../evidence/oracle/model/primary_evidence/target_gpu/direct_samples/base_uniform.bin"
        ),
        BindingLayoutV1::Sdf272,
    )
    .unwrap()
}
#[test]
fn native_area_selector_and_blur_alpha() {
    assert!(!ROOT.is_empty());
    let (mut groups, mut correct, mut residuals) = (0, 0, 0);
    for line in include_str!(
        "../evidence/qualification/native-container-transition-strengthening-v1/material.tsv"
    )
    .lines()
    {
        let mut it = line.split_whitespace();
        let name = s(&mut it);
        let style = style(&mut it);
        let phase = n(&mut it);
        let count = n(&mut it) as usize;
        let rs: Vec<_> = (0..count).map(|_| v::<4>(&mut it)).collect();
        let dims = v::<2>(&mut it);
        let obs = v::<18>(&mut it);
        let expected = n(&mut it) as usize;
        let actual = native_inactive_container_material_dimensions(&rs).unwrap();
        vec(&actual, &dims);
        let f = fields(
            native_inactive_container_filter_scalars(style, Scheme::Dark, actual[0], actual[1])
                .unwrap(),
        );
        let r = f
            .iter()
            .zip(obs)
            .filter(|(x, y)| (*x * phase - y).abs() >= 1e-6)
            .count();
        assert_eq!(r, expected, "{name}");
        groups += 1;
        correct += usize::from(r == 0);
        residuals += r;
        assert!(it.next().is_none());
    }
    assert_eq!([groups, correct, residuals], [1197, 1191, 10]);
    assert_eq!(
        native_inactive_container_material_dimensions(&[[0., 0., 100., 25.], [0., 0., 50., 50.]])
            .unwrap(),
        [25., 25.]
    );
    assert_eq!(
        native_inactive_container_material_dimensions(&[[0., 0., 50., 50.], [0., 0., 100., 25.]])
            .unwrap(),
        [25., 50.]
    );
    assert!(native_inactive_container_material_dimensions(&[[0., 0., 1e308, 1e308]]).is_err());
    let mut words = 0;
    for line in include_str!(
        "../evidence/qualification/native-container-transition-strengthening-v1/alpha.tsv"
    )
    .lines()
    {
        let mut it = line.split_whitespace();
        let name = s(&mut it);
        let p = n(&mut it);
        let want = v::<4>(&mut it);
        assert_eq!(
            native_inactive_container_blur_alphas(p).unwrap(),
            want,
            "{name}"
        );
        words += 4;
        assert!(it.next().is_none());
    }
    assert_eq!(words, 824);
    assert_eq!(native_inactive_container_blur_alphas(0.).unwrap(), [0.; 4]);
    assert_eq!(native_inactive_container_blur_alphas(1.).unwrap(), [1.; 4]);
    assert!(native_inactive_container_blur_alphas(f64::NAN).is_err());
}
#[test]
fn native_logical_registration_order() {
    for line in include_str!(
        "../evidence/qualification/native-container-transition-strengthening-v1/registration.tsv"
    )
    .lines()
    {
        let mut it = line.split_whitespace();
        let name = s(&mut it);
        let stage = n(&mut it);
        n(&mut it);
        let old: Vec<_> = (0..n(&mut it) as usize)
            .map(|_| registration(&mut it))
            .collect();
        let current: Vec<_> = (0..n(&mut it) as usize)
            .map(|_| registration(&mut it))
            .collect();
        let want: Vec<_> = (0..current.len()).map(|_| registration(&mut it)).collect();
        let p = native_resolved_container_registrations(&old, &current).unwrap();
        assert_eq!(
            p.ordered
                .iter()
                .map(|r| current[r.current_index].clone())
                .collect::<Vec<_>>(),
            want,
            "{name} {stage}"
        );
        for x in p.ordered {
            let a = &current[x.current_index];
            match x.kind {
                ContainerRegistrationKind::Retained => assert_eq!(a, &old[x.prior_index.unwrap()]),
                ContainerRegistrationKind::Replacement => {
                    let b = &old[x.prior_index.unwrap()];
                    assert_eq!((&a.namespace, &a.effect_id), (&b.namespace, &b.effect_id));
                    assert_ne!(a, b);
                }
                ContainerRegistrationKind::New => assert!(x.prior_index.is_none()),
            }
        }
        assert!(it.next().is_none());
    }
}
#[test]
fn actual_old_and_new_callback_geometry_and_morph_binding() {
    let (mut frames, mut elements, mut interrupted) = (0, 0, 0);
    let template = template();
    for line in include_str!(
        "../evidence/qualification/native-container-transition-strengthening-v1/morph.tsv"
    )
    .lines()
    {
        let mut it = line.split_whitespace();
        let name = s(&mut it);
        let stage = n(&mut it);
        n(&mut it);
        let scheme = scheme(&mut it);
        let spacing = n(&mut it);
        let o = owner(&mut it);
        let count = n(&mut it) as usize;
        let (mut old, mut target, mut actual) = (Vec::new(), Vec::new(), Vec::new());
        for _ in 0..count {
            let r = registration(&mut it);
            let id = s(&mut it);
            let rect = v::<4>(&mut it);
            let prior_target = v::<4>(&mut it);
            let prior_phase = n(&mut it);
            let next = v::<4>(&mut it);
            let phase = n(&mut it);
            let radius = n(&mut it);
            old.push(ContainerMorphStart {
                registration: r.clone(),
                rect,
                corner_radius: radius,
            });
            target.push(ContainerMorphTarget {
                registration: r,
                element_id: id.clone(),
                rect: next,
                corner_radius: radius,
                prior_target,
                prior_phase,
                phase,
            });
            actual.push((id, v::<4>(&mut it)));
        }
        let bounds = v::<4>(&mut it);
        let obs = v::<18>(&mut it);
        assert!(it.next().is_none());
        target.reverse();
        let m = native_resolved_container_morph(&o, &old, &target, scheme, spacing, 2.).unwrap();
        assert_eq!(m.owner, o);
        vec(&m.group.bounds, &bounds);
        vec(&fields(m.group.filter.unwrap()), &obs);
        for (i, x) in m.members.iter().enumerate() {
            assert_eq!(x.id, actual[i].0);
            assert_eq!(x.logical_id, old[i].registration.view_id);
            vec(&x.rect, &actual[i].1);
            assert_eq!(x.corner_radius, 7.);
            elements += 1;
        }
        let b = resolve_native_container_morph_binding(&m, &template, 1., inputs()).unwrap();
        let words = &b.raw_bytes[48..];
        assert_eq!(
            u16::from_le_bytes(words[160..162].try_into().unwrap()),
            0x3c00
        );
        for i in 1..4 {
            assert_eq!(
                u16::from_le_bytes(words[160 + i * 2..162 + i * 2].try_into().unwrap()),
                0
            );
        }
        assert!(native_resolved_container_morph(&o, &old, &target, scheme, spacing, 1.).is_err());
        frames += 1;
        if name != "grid-light" && stage == 12. {
            interrupted += count;
        }
    }
    assert_eq!([frames, elements, interrupted], [123, 246, 36]);
}
#[test]
fn independent_transfer_orders_and_automatic_binding() {
    let template = template();
    let (mut branches, mut elements, mut scalars, mut changed) = (0, 0, 0, 0);
    for line in include_str!(
        "../evidence/qualification/native-container-transition-strengthening-v1/transfer.tsv"
    )
    .lines()
    {
        let mut it = line.split_whitespace();
        let _name = s(&mut it);
        n(&mut it);
        let scheme = scheme(&mut it);
        let style = style(&mut it);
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
        let actual: Vec<_> = (0..2)
            .map(|_| {
                (
                    n(&mut it),
                    v::<2>(&mut it),
                    v::<2>(&mut it),
                    v::<4>(&mut it),
                    v::<18>(&mut it),
                    v::<5>(&mut it),
                    (0..count)
                        .map(|_| (s(&mut it), v::<4>(&mut it)))
                        .collect::<Vec<_>>(),
                )
            })
            .collect();
        let target_order: Vec<_> = (0..count).map(|_| s(&mut it)).collect();
        assert!(it.next().is_none());
        let a = native_resolved_container_transfer_ordered(
            &from,
            &to,
            &members,
            style,
            scheme,
            spacing,
            time / duration,
            &target_order,
        )
        .unwrap();
        assert_eq!(a.len(), 2);
        for (j, b) in a.iter().enumerate() {
            let o = if j == 0 { &from } else { &to };
            let (face, refr, bleed, bounds, f, blur, es) = &actual[j];
            assert_eq!(
                b.role,
                if j == 0 {
                    ContainerTransferRole::Outgoing
                } else {
                    ContainerTransferRole::Incoming
                }
            );
            assert_eq!(b.parent_id, o.parent_id);
            assert_eq!(b.group.group_id, o.group_id);
            assert_eq!(b.group.source_id, o.source_id);
            assert_eq!(b.index, o.index);
            assert_eq!(f64::from(b.face_opacity), *face);
            assert_eq!(b.refraction_distances.map(f64::from), *refr);
            assert_eq!(b.bleed_distances.map(f64::from), *bleed);
            vec(&b.group.bounds, bounds);
            vec(&fields(b.group.filter.unwrap()), f);
            scalars += 18;
            for (i, m) in b.members.iter().enumerate() {
                assert_eq!(m.id, es[i].0);
                vec(&m.rect, &es[i].1);
                elements += 1;
            }
            assert_eq!(
                native_inactive_container_blur_alphas(b.phase).unwrap(),
                blur[..4]
            );
            let auto =
                resolve_native_container_transfer_binding_auto(b, &template, 1., inputs()).unwrap();
            let explicit = resolve_native_container_transfer_binding(
                b,
                &template,
                1.,
                inputs(),
                blur[..4].try_into().unwrap(),
            )
            .unwrap();
            assert_eq!(auto.raw_bytes, explicit.raw_bytes);
            assert_eq!(auto.normalized.bytes, explicit.normalized.bytes);
            branches += 1;
        }
        changed += usize::from(
            a[0].members
                .iter()
                .zip(&a[1].members)
                .any(|(x, y)| x.logical_id != y.logical_id),
        );
    }
    assert_eq!([branches, elements, scalars, changed], [158, 414, 2844, 60]);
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
fn exact_native_ordered_transfer_optical_controls() {
    let mut binding = None;
    let mut source = None;
    let mut edr = 0;
    let mut bleed = false;
    let mut name = "";
    let mut words = 0;
    for line in include_str!(
        "../evidence/qualification/native-container-transition-strengthening-v1/optical-replay.tsv"
    )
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
    assert_eq!(words, 55296);
}
