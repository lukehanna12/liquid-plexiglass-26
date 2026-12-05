use liquid_plexiglass_26::{native_sdf_mesh_v1, NativeSdfDrawRoute, NativeSdfGrid};
fn bytes(s: &str) -> Vec<u8> {
    (0..s.len())
        .step_by(2)
        .map(|i| u8::from_str_radix(&s[i..i + 2], 16).unwrap())
        .collect()
}
fn f64s(s: &str) -> Vec<f64> {
    bytes(s)
        .chunks_exact(8)
        .map(|x| f64::from_le_bytes(x.try_into().unwrap()))
        .collect()
}
fn f32s(s: &str) -> Vec<f32> {
    bytes(s)
        .chunks_exact(4)
        .map(|x| f32::from_le_bytes(x.try_into().unwrap()))
        .collect()
}
fn u16s(s: &str) -> Vec<u16> {
    bytes(s)
        .chunks_exact(2)
        .map(|x| u16::from_le_bytes(x.try_into().unwrap()))
        .collect()
}
#[test]
fn retained_mesh_words() {
    let mut vertices = 0;
    let mut indices = 0;
    for line in include_str!("../evidence/qualification/native-sdf-mesh-v1/replay.tsv").lines() {
        let a: Vec<_> = line.split_whitespace().collect();
        let n: usize = a[0].parse().unwrap();
        let mut g = NativeSdfGrid {
            count: n as u8,
            x: [0.; 6],
            y: [0.; 6],
            sdf_x: [0.; 6],
            sdf_y: [0.; 6],
        };
        g.x[..n].copy_from_slice(&f64s(a[1]));
        g.y[..n].copy_from_slice(&f64s(a[2]));
        g.sdf_x[..n].copy_from_slice(&f32s(a[3]));
        g.sdf_y[..n].copy_from_slice(&f32s(a[4]));
        let p: Vec<[f64; 4]> = f64s(a[5])
            .chunks_exact(4)
            .map(|v| v.try_into().unwrap())
            .collect();
        let route = if n == 6 {
            NativeSdfDrawRoute::SplitShifted
        } else {
            NativeSdfDrawRoute::WholeShifted
        };
        let mesh = native_sdf_mesh_v1(
            &g,
            &p,
            f32s(a[6]).try_into().unwrap(),
            f32s(a[7]).try_into().unwrap(),
            f32s(a[8])[0],
            route,
        )
        .unwrap();
        let got: Vec<u8> = mesh
            .vertices
            .iter()
            .flatten()
            .flat_map(|x| x.to_le_bytes())
            .collect();
        assert_eq!(got, bytes(a[9]));
        for (draw, want) in mesh.draws.iter().zip(a[10].split(';')) {
            let (q, i) = want.split_once(',').unwrap();
            assert_eq!(draw.quads, u16s(q));
            assert_eq!(draw.indices, u16s(i));
            indices += draw.indices.len();
        }
        vertices += mesh.vertices.len();
        assert!(native_sdf_mesh_v1(&g, &p, [0., 1.], [0., 0.], 1., route).is_err());
    }
    assert_eq!((vertices, indices), (924, 3774));
}
