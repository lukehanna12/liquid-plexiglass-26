use liquid_plexiglass_26::{
    public::{Scheme, Style},
    sampled_control_mesh::{plan_sampled_control_mesh_v1 as plan, SampledCornerCurveV1 as Curve},
};
#[test]
fn explicit_mesh_words_and_draw_topology() {
    let mut n = 0;
    for line in
        include_str!("../evidence/qualification/control-compressed-mesh-v1/mesh.tsv").lines()
    {
        let a: Vec<_> = line.split('\t').collect();
        let rect = std::array::from_fn(|i| a[i].parse::<f64>().unwrap());
        let radius = a[4].parse().unwrap();
        let curve = if a[5] == "circular" {
            Curve::Circular
        } else {
            Curve::Continuous
        };
        let style = if a[6] == "regular" {
            Style::Regular
        } else {
            Style::Clear
        };
        let scheme = if a[7] == "light" {
            Scheme::Light
        } else {
            Scheme::Dark
        };
        let p = plan(rect, radius, curve, style, scheme).unwrap();
        assert_eq!(
            p.assembly.texture_size,
            [a[8].parse::<u32>().unwrap(), a[9].parse::<u32>().unwrap()]
        );
        assert_eq!(p.face_rect[0], a[10].parse::<f64>().unwrap());
        assert_eq!(p.face_rect[1], a[11].parse::<f64>().unwrap());
        let v = a[12]
            .split(',')
            .map(|w| u32::from_str_radix(w, 16).unwrap())
            .collect::<Vec<_>>();
        assert_eq!(p.shape_lanes.map(f32::to_bits).as_slice(), v.as_slice());
        assert_eq!(
            p.corner_extent.to_bits(),
            u64::from_str_radix(a[13], 16).unwrap()
        );
        assert_eq!(
            p.vertices.iter().map(|v| v.to_bits()).collect::<Vec<_>>(),
            a[14]
                .split(',')
                .map(|w| u32::from_str_radix(w, 16).unwrap())
                .collect::<Vec<_>>(),
            "case {n}"
        );
        let draws = a[15]
            .split(';')
            .map(|d| {
                let (op, ix) = d.split_once(':').unwrap();
                (
                    op.parse::<u8>().unwrap(),
                    ix.split(',')
                        .map(|x| x.parse::<u16>().unwrap())
                        .collect::<Vec<_>>(),
                )
            })
            .collect::<Vec<_>>();
        assert_eq!(
            p.draws
                .iter()
                .map(|d| (d.op, d.indices.clone()))
                .collect::<Vec<_>>(),
            draws
        );
        assert!(p.lossy_storage_required);
        n += 1;
    }
    assert_eq!(n, 66);
    assert!(plan(
        [0.001, 0., 44., 24.],
        6.,
        Curve::Continuous,
        Style::Regular,
        Scheme::Light
    )
    .is_err());
}
