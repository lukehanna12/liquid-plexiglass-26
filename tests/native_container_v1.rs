use liquid_plexiglass_26::{public::*, Interaction, Shape};
fn n<'a>(it: &mut impl Iterator<Item = &'a str>) -> f64 {
    it.next().unwrap().parse().unwrap()
}
fn v<'a, const N: usize>(it: &mut impl Iterator<Item = &'a str>) -> [f64; N] {
    std::array::from_fn(|_| n(it))
}
fn style(i: usize) -> Style {
    [Style::Regular, Style::Clear, Style::Identity][i]
}
fn scheme(s: &str) -> Scheme {
    if s == "dark" {
        Scheme::Dark
    } else {
        Scheme::Light
    }
}
fn glass(s: Style, t: usize, scheme: Scheme) -> Glass {
    let g = match s {
        Style::Regular => Glass::REGULAR,
        Style::Clear => Glass::CLEAR,
        Style::Identity => Glass::IDENTITY,
    }
    .appearance(scheme);
    if t == 0 {
        g
    } else {
        g.tint([[1., 0., 0., 1.], [0., 0., 1., 1.], [1., 0., 0., 0.]][t - 1])
            .unwrap()
    }
}
fn close(a: f64, b: f64) {
    assert!((a - b).abs() < 1e-6, "{a} != {b}");
}
fn vector(a: &[f64], b: &[f64]) {
    assert_eq!(a.len(), b.len());
    for (x, y) in a.iter().zip(b) {
        close(*x, *y);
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
#[test]
fn resolved_model_geometry_and_explicit_material() {
    let (mut groups, mut elements, mut empty, mut qualified, mut residual, mut matching) =
        (0, 0, 0, 0, 0, 0);
    for line in include_str!("../evidence/qualification/native-container-v1/groups.tsv").lines() {
        let mut it = line.split_whitespace();
        let file = it.next().unwrap();
        let stage = n(&mut it);
        let frame = n(&mut it);
        let sc = scheme(it.next().unwrap());
        let group_id = it.next().unwrap();
        let source_id = it.next().unwrap();
        let spacing = n(&mut it);
        let expected = v::<4>(&mut it);
        let count = n(&mut it) as usize;
        let es: Vec<_> = (0..count)
            .map(|_| ResolvedContainerElement {
                id: it.next().unwrap().to_string(),
                rect: v(&mut it),
            })
            .collect();
        let status = n(&mut it) as usize;
        let material = if status > 0 {
            Some(ResolvedContainerMaterial {
                style: style(n(&mut it) as usize),
                scheme: sc,
                profile: ContainerMaterialProfile::Inactive,
                min_dimension: n(&mut it),
                max_dimension: n(&mut it),
                progress: n(&mut it),
            })
        } else {
            None
        };
        let d =
            native_resolved_container_group(group_id, source_id, spacing, &es, material).unwrap();
        assert_eq!(d.group_id, group_id);
        assert_eq!(d.source_id, source_id);
        assert_eq!(d.spacing, spacing);
        assert_eq!(d.elements, es);
        assert_eq!(d.material, material);
        vector(&d.bounds, &expected);
        if es.is_empty() {
            empty += 1;
            assert_eq!(d.geometry_dimensions, None);
        } else {
            let ds = es.iter().map(|e| e.rect[2].min(e.rect[3]));
            vector(
                &d.geometry_dimensions.unwrap(),
                &[
                    ds.clone().fold(f64::INFINITY, f64::min),
                    ds.fold(0., f64::max),
                ],
            );
        }
        if let Some(f) = d.filter {
            let values = v::<18>(&mut it);
            let errors = fields(f)
                .iter()
                .zip(values)
                .filter(|(a, b)| (*a - *b).abs() >= 1e-6)
                .count();
            assert_eq!(errors == 0, status == 1, "{file} {stage} {frame}");
            if status == 1 {
                qualified += 1;
            }
            residual += errors;
            matching += 18 - errors;
        } else {
            assert_eq!(status, 0);
        }
        assert!(it.next().is_none());
        groups += 1;
        elements += count;
    }
    assert_eq!(
        (groups, elements, empty, qualified, residual, matching),
        (956, 1918, 8, 874, 90, 16110)
    );
}
#[test]
fn static_public_membership_and_native_ordered_geometry() {
    let (mut frames, mut elements) = (0, 0);
    for line in include_str!("../evidence/qualification/native-container-v1/plans.tsv").lines() {
        let mut it = line.split_whitespace();
        let file = it.next().unwrap();
        let stage = n(&mut it);
        let frame = n(&mut it);
        let sc = scheme(it.next().unwrap());
        let spacing = n(&mut it);
        let count = n(&mut it) as usize;
        let mut c = EffectContainer::new(spacing).unwrap();
        let mut ids = vec![];
        let mut materials = vec![];
        let mut unions = vec![];
        for _ in 0..count {
            let id = it.next().unwrap();
            let rect = v::<4>(&mut it);
            let st = style(n(&mut it) as usize);
            let tint = n(&mut it) as usize;
            let union = n(&mut it);
            let shape = [
                PublicShape::Capsule,
                PublicShape::Rounded([7.; 4]),
                PublicShape::Circle,
            ][n(&mut it) as usize];
            let g = glass(st, tint, sc);
            let mut e = Effect::new(id, rect, g, shape)
                .unwrap()
                .with_identity(id, "test")
                .unwrap();
            let u = (union >= 0.).then(|| format!("{union}"));
            if let Some(ref k) = u {
                e = e.with_union_namespace(Some(k.clone()), "test").unwrap();
            }
            ids.push(id);
            materials.push(g);
            unions.push(u);
            c.add(e).unwrap();
        }
        let ds = c.backdrop_descriptors().unwrap();
        let legacy = c.backdrop_batches();
        let ng = n(&mut it) as usize;
        assert_eq!(ds.len(), ng, "{file} {stage} {frame}");
        assert_eq!(legacy.len(), ng);
        for (j, d) in ds.iter().enumerate() {
            let st = style(n(&mut it) as usize);
            let bound = v::<4>(&mut it);
            let ne = n(&mut it) as usize;
            assert_eq!(d.style, st);
            assert_eq!(d.scheme, sc);
            assert_eq!(d.spacing, spacing);
            vector(&d.bounds, &bound);
            assert_eq!(d.elements.len(), ne);
            for (k, e) in d.elements.iter().enumerate() {
                let rect = v::<4>(&mut it);
                let radius = n(&mut it);
                let nc = n(&mut it) as usize;
                let indices: Vec<_> = (0..nc).map(|_| n(&mut it) as usize).collect();
                let resolved = e.surface.resolve(Interaction::default()).unwrap();
                let actual = match resolved.shape {
                    Shape::Mode4 { radius } | Shape::Rounded { radius } => radius,
                    Shape::Mode5 { radii } => radii[0],
                };
                vector(&e.surface.rect(), &rect);
                close(actual, radius);
                assert_eq!(
                    e.members.iter().map(|m| m.index).collect::<Vec<_>>(),
                    indices
                );
                for m in &e.members {
                    assert_eq!(m.id, Some(ids[m.index]));
                    assert_eq!(m.namespace, "test");
                }
                assert_eq!(e.material_owner, e.members[0]);
                assert_eq!(e.surface.glass(), materials[indices[0]]);
                assert_eq!(
                    e.union_identity,
                    unions[indices[0]].as_deref().map(|id| (id, "test"))
                );
                assert_eq!(e.surface.rect(), legacy[j][k].rect());
                assert_eq!(e.surface.glass(), legacy[j][k].glass());
                elements += 1;
            }
        }
        assert!(it.next().is_none());
        frames += 1;
    }
    assert_eq!((frames, elements), (286, 618));
}
#[test]
fn history_retained_order_and_current_union_owner() {
    let mut containers = Vec::new();
    let mut fixtures = Vec::new();
    for line in
        include_str!("../evidence/qualification/native-container-v1/history-plans.tsv").lines()
    {
        let mut it = line.split_whitespace();
        let file = it.next().unwrap();
        let stage = n(&mut it);
        let _frame = n(&mut it);
        let sc = scheme(it.next().unwrap());
        let spacing = n(&mut it);
        let count = n(&mut it) as usize;
        let mut c = EffectContainer::new(spacing).unwrap();
        for _ in 0..count {
            let _view_id = it.next().unwrap();
            let rect = v::<4>(&mut it);
            let st = style(n(&mut it) as usize);
            let tint = n(&mut it) as usize;
            let union = it.next().unwrap();
            let shape = [
                PublicShape::Capsule,
                PublicShape::Rounded([7.; 4]),
                PublicShape::Circle,
            ][n(&mut it) as usize];
            let id = it.next().unwrap();
            let ns = it.next().unwrap();
            let union_ns = it.next().unwrap();
            let interactive = n(&mut it) != 0.;
            let mut e = Effect::new(
                id,
                rect,
                glass(st, tint, sc).interactive(interactive),
                shape,
            )
            .unwrap()
            .with_identity(id, ns)
            .unwrap();
            if union != "-1" {
                e = e
                    .with_union_namespace(Some(union.to_string()), union_ns)
                    .unwrap();
            }
            c.add(e).unwrap();
        }
        containers.push(c);
        fixtures.push((file, stage, sc, spacing, it));
    }
    let mut previous = Vec::new();
    let mut last_file = "";
    let (mut frames, mut elements) = (0, 0);
    for (c, (file, stage, sc, spacing, mut it)) in containers.iter().zip(fixtures) {
        if file != last_file {
            previous.clear();
        }
        last_file = file;
        let ds = c
            .backdrop_descriptors_after_with_replacement(
                &previous,
                if file.starts_with("group-order-") && (stage == 9. || stage == 10.) {
                    ContainerReplacementOrder::RemoveAppend
                } else {
                    ContainerReplacementOrder::Reject
                },
            )
            .unwrap();
        assert_eq!(ds.len(), n(&mut it) as usize, "{file} {stage}");
        for d in &ds {
            assert_eq!(d.style, style(n(&mut it) as usize));
            assert_eq!(d.scheme, sc);
            assert_eq!(d.spacing, spacing);
            vector(&d.bounds, &v::<4>(&mut it));
            assert_eq!(d.elements.len(), n(&mut it) as usize);
            for e in &d.elements {
                vector(&e.surface.rect(), &v::<4>(&mut it));
                let radius = n(&mut it);
                let r = e.surface.resolve(Interaction::default()).unwrap();
                close(
                    radius,
                    match r.shape {
                        Shape::Mode4 { radius } | Shape::Rounded { radius } => radius,
                        Shape::Mode5 { radii } => radii[0],
                    },
                );
                let nc = n(&mut it) as usize;
                let indices: Vec<_> = (0..nc).map(|_| n(&mut it) as usize).collect();
                assert_eq!(
                    e.members.iter().map(|m| m.index).collect::<Vec<_>>(),
                    indices
                );
                assert_eq!(e.material_owner, e.members[0]);
                elements += 1;
            }
        }
        assert!(it.next().is_none());
        frames += 1;
        previous = ds;
    }
    assert_eq!((frames, elements), (146, 434));
}

#[test]
fn resolved_ownership_replays_every_frame() {
    use std::collections::HashMap;
    let mut frames: HashMap<(&str, usize, usize), Vec<ResolvedContainerGroup>> = HashMap::new();
    for line in include_str!("../evidence/qualification/native-container-v1/groups.tsv").lines() {
        let mut it = line.split_whitespace();
        let file = it.next().unwrap();
        let stage = n(&mut it) as usize;
        let frame = n(&mut it) as usize;
        it.next();
        let group_id = it.next().unwrap();
        let source_id = it.next().unwrap();
        let spacing = n(&mut it);
        v::<4>(&mut it);
        let count = n(&mut it) as usize;
        let es: Vec<_> = (0..count)
            .map(|_| ResolvedContainerElement {
                id: it.next().unwrap().into(),
                rect: v(&mut it),
            })
            .collect();
        frames.entry((file, stage, frame)).or_default().push(
            native_resolved_container_group(group_id, source_id, spacing, &es, None).unwrap(),
        );
    }
    let mut last = "";
    let mut previous: &[ResolvedContainerGroup] = &[];
    let mut count = 0;
    for line in include_str!("../evidence/qualification/native-container-v1/ownership.tsv").lines()
    {
        let mut it = line.split_whitespace();
        let file = it.next().unwrap();
        let stage = n(&mut it) as usize;
        let frame = n(&mut it) as usize;
        if file != last {
            previous = &[];
        }
        last = file;
        let current = frames
            .get(&(file, stage, frame))
            .map(Vec::as_slice)
            .unwrap_or(&[]);
        let actual = native_resolved_container_ownership(previous, current).unwrap();
        assert_eq!(actual.groups.len(), n(&mut it) as usize);
        for c in actual.groups {
            assert_eq!(c.id, it.next().unwrap());
            for o in [c.previous, c.current] {
                let source_id = it.next().unwrap();
                let index = n(&mut it);
                if source_id == "-1" {
                    assert!(o.is_none());
                } else {
                    let o = o.unwrap();
                    assert_eq!(o.source_id, source_id);
                    assert_eq!(o.index, index as usize);
                }
            }
        }
        assert_eq!(actual.elements.len(), n(&mut it) as usize);
        for c in actual.elements {
            assert_eq!(c.id, it.next().unwrap());
            for o in [c.previous, c.current] {
                let group_id = it.next().unwrap();
                let source_id = it.next().unwrap();
                let index = n(&mut it);
                if group_id == "-1" {
                    assert!(o.is_none());
                } else {
                    let o = o.unwrap();
                    assert_eq!(o.group_id, group_id);
                    assert_eq!(o.source_id, source_id);
                    assert_eq!(o.index, index as usize);
                }
            }
        }
        assert!(it.next().is_none());
        previous = current;
        count += 1;
    }
    assert_eq!(count, 728);
}
#[test]
fn explicit_dimensions_and_validation() {
    let es = [
        ResolvedContainerElement {
            id: "a".into(),
            rect: [0., 0., 40., 32.],
        },
        ResolvedContainerElement {
            id: "b".into(),
            rect: [90., 0., 64., 24.],
        },
    ];
    let d = native_resolved_container_group(
        "generation-2",
        "sdf-2",
        16.,
        &es,
        Some(ResolvedContainerMaterial {
            style: Style::Regular,
            scheme: Scheme::Dark,
            profile: ContainerMaterialProfile::Inactive,
            min_dimension: 24.,
            max_dimension: 24.,
            progress: 1.,
        }),
    )
    .unwrap();
    assert_eq!(d.geometry_dimensions, Some([24., 32.]));
    assert_eq!(d.filter.unwrap().max_dimension, 24.);
    assert!(
        native_resolved_container_group("g", "s", 0., &[es[0].clone(), es[0].clone()], None)
            .is_err()
    );
    assert!(native_resolved_container_group(
        "g",
        "s",
        0.,
        &[ResolvedContainerElement {
            id: "bad".into(),
            rect: [0., 0., 0., 2.]
        }],
        None
    )
    .is_err());
    assert!(
        native_inactive_container_filter_scalars(Style::Regular, Scheme::Dark, 8., 201.).is_err()
    );
}
