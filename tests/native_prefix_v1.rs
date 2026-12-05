use liquid_plexiglass_26::{
    native_sdf_draw_bindings_v1, native_sdf_resolved_grid_v1, native_sdf_resolved_prefix,
    NativeSdfBounds, NativeSdfDrawRoute, NativeSdfMaterializer, NativeSdfResolvedGeometry,
};
fn vec<const N: usize>(s: &str) -> [f64; N] {
    s.split(',')
        .map(|x| x.parse().unwrap())
        .collect::<Vec<_>>()
        .try_into()
        .unwrap()
}
fn bytes(s: &str) -> Vec<u8> {
    (0..s.len())
        .step_by(2)
        .map(|i| u8::from_str_radix(&s[i..i + 2], 16).unwrap())
        .collect()
}
fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}
#[test]
fn native_prefix_grid_and_upload_replay() {
    let mut n = 0;
    let mut uploads = 0;
    for l in include_str!("../evidence/qualification/native-prefix-v1/replay.tsv").lines() {
        let a: Vec<_> = l.split_whitespace().collect();
        let m: i32 = a[0].parse().unwrap();
        let flags = a[1].parse().unwrap();
        let scale: f32 = a[2].parse().unwrap();
        let raw = vec::<4>(a[3]);
        let face = vec::<4>(a[4]);
        let route = match a[8] {
            "split-shifted" => NativeSdfDrawRoute::SplitShifted,
            "whole-shifted" => NativeSdfDrawRoute::WholeShifted,
            _ => panic!(),
        };
        let prefix = native_sdf_resolved_prefix(NativeSdfResolvedGeometry {
            transform: None,
            size: [face[2], face[3]],
            inset: 0.,
            normal_blend: 0.,
            shape_flags: flags,
            face_enabled: true,
            materializer: if m == 4 {
                NativeSdfMaterializer::Mode4 { radius: raw[0] }
            } else {
                NativeSdfMaterializer::Mode5 {
                    normalized: raw.map(|x| x as f32),
                }
            },
        })
        .unwrap();
        assert_eq!(hex(&prefix), a[9], "{l}");
        let g = native_sdf_resolved_grid_v1(
            NativeSdfBounds {
                face_bounds: face,
                shifted_bounds: vec(a[5]),
                union_bounds: vec(a[6]),
            },
            scale,
            [face[2] as f32 * scale * 0.5, face[3] as f32 * scale * 0.5],
            a[7].parse().unwrap(),
            route,
        )
        .unwrap()
        .unwrap();
        let k = g.count as usize;
        for (v, e) in [(&g.x[..k], a[10]), (&g.y[..k], a[11])] {
            assert_eq!(
                hex(&v.iter().flat_map(|x| x.to_le_bytes()).collect::<Vec<_>>()),
                e
            );
        }
        for (v, e) in [(&g.sdf_x[..k], a[12]), (&g.sdf_y[..k], a[13])] {
            assert_eq!(
                hex(&v.iter().flat_map(|x| x.to_le_bytes()).collect::<Vec<_>>()),
                e
            );
        }
        let out = native_sdf_draw_bindings_v1(&bytes(a[14]), &prefix, route, false, None).unwrap();
        let s = out
            .iter()
            .map(|x| {
                format!(
                    "{},{},{},{}",
                    x.mode,
                    x.argument3,
                    x.argument4,
                    hex(&x.binding)
                )
            })
            .collect::<Vec<_>>()
            .join(";");
        assert_eq!(s, a[15]);
        uploads += out.len();
        n += 1;
    }
    assert_eq!((n, uploads), (52, 144));
}
#[test]
fn opaque_suffix_and_resolved_routes() {
    use NativeSdfDrawRoute::*;
    let p = native_sdf_resolved_prefix(NativeSdfResolvedGeometry {
        transform: None,
        size: [40., 32.],
        inset: 0.,
        normal_blend: 0.25,
        shape_flags: 1,
        face_enabled: true,
        materializer: NativeSdfMaterializer::Mode5 {
            normalized: [1., 2., 3., 4.],
        },
    })
    .unwrap();
    let t: Vec<u8> = (0..272).map(|i| (i % 251) as u8).collect();
    for (r, c, e) in [
        (SplitFace, Some([4., 4.]), vec![(5, 16, 16), (0, 16, 16)]),
        (SplitFace, Some([4., 4.01]), vec![(5, 16, 16), (0, 20, 16)]),
        (WholeFace, None, vec![(5, 4, 4)]),
        (Direct, None, vec![(5, 0, 0)]),
        (
            SplitShifted,
            None,
            vec![(5, 16, 36), (-5, 64, 36), (1, 20, 36)],
        ),
    ] {
        let out = native_sdf_draw_bindings_v1(&t, &p, r, false, c).unwrap();
        assert_eq!(
            out.iter()
                .map(|x| (x.mode, x.argument3, x.argument4))
                .collect::<Vec<_>>(),
            e
        );
        for x in out {
            assert_eq!(x.binding[48..], t[48..]);
        }
    }
    assert!(native_sdf_draw_bindings_v1(&t, &p, Direct, true, None).is_err());
    assert!(native_sdf_draw_bindings_v1(&t, &p, SplitFace, false, None).is_err());
}
