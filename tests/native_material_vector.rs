use liquid_plexiglass_26::optics::bindings::{
    resolved_material_hdr_combine as hdr_combine, resolved_material_hdr_norm as hdr_norm,
    resolved_material_hdr_scale as hdr_scale, resolved_material_norm as norm,
    resolved_material_sparse_combine as combine, resolved_material_sparse_scale as scale,
};
fn d(x: &str) -> f64 {
    f64::from_bits(u64::from_str_radix(x, 16).unwrap())
}
fn w(x: f64) -> String {
    format!("{:016x}", x.to_bits())
}
fn entries(x: &str) -> Vec<(u64, f64)> {
    if x == "-" {
        vec![]
    } else {
        x.split(',')
            .map(|e| {
                let (k, v) = e.split_once(':').unwrap();
                (k.parse().unwrap(), d(v))
            })
            .collect()
    }
}
fn words(xs: &[(u64, f64)]) -> String {
    if xs.is_empty() {
        "-".into()
    } else {
        xs.iter()
            .map(|(k, v)| format!("{k}:{}", w(*v)))
            .collect::<Vec<_>>()
            .join(",")
    }
}
#[test]
fn native_material_vector_words() {
    let mut counts = [0; 6];
    let color = |s: &str| -> [f32; 5] {
        s.split(',')
            .map(|x| d(x) as f32)
            .collect::<Vec<_>>()
            .try_into()
            .unwrap()
    };
    let color_words = |x: [f32; 5]| x.map(|v| w(f64::from(v))).join(",");
    for line in include_str!("../evidence/qualification/native-material-vector/replay.tsv").lines()
    {
        let a: Vec<_> = line.split_whitespace().collect();
        match a[0] {
            "A" => {
                counts[0] += 1;
                assert_eq!(
                    words(&combine(&entries(a[2]), &entries(a[3]), a[1] == "0").unwrap()),
                    a[4],
                    "{line}"
                );
            }
            "S" => {
                counts[1] += 1;
                assert_eq!(
                    words(&scale(&entries(a[2]), d(a[1])).unwrap()),
                    a[3],
                    "{line}"
                );
            }
            "N" => {
                counts[2] += 1;
                let pair: [f64; 2] = a[2]
                    .split(',')
                    .map(d)
                    .collect::<Vec<_>>()
                    .try_into()
                    .unwrap();
                let sparse: Vec<_> = if a[3] == "-" {
                    vec![]
                } else {
                    a[3].split(',').map(d).collect()
                };
                let n = norm(d(a[1]) as f32, pair, &sparse, d(a[4])).unwrap();
                assert_eq!(w(n.partial), a[5], "{line}");
                assert_eq!(w(n.total), a[6], "{line}");
            }
            "H" => {
                counts[3] += 1;
                assert_eq!(w(hdr_norm(&[color(a[1])]).unwrap()), a[2], "{line}");
            }
            "K" => {
                counts[4] += 1;
                assert_eq!(
                    color_words(hdr_scale(color(a[1]), d(a[2])).unwrap()),
                    a[3],
                    "{line}"
                );
            }
            "B" => {
                counts[5] += 1;
                assert_eq!(
                    color_words(hdr_combine(color(a[2]), color(a[3]), a[1] == "1").unwrap()),
                    a[4],
                    "{line}"
                );
            }
            _ => panic!("{line}"),
        }
    }
    assert_eq!(counts, [178, 80, 30, 72, 166, 194]);
}
#[test]
fn sparse_input_boundaries() {
    assert!(combine(&[(0, 1.), (0, 2.)], &[], false).is_err());
    assert!(combine(&[(0, f64::MAX)], &[(0, f64::MAX)], false).is_err());
    assert!(scale(&[(0, 1.)], 0.).is_err());
    assert!(scale(&[(0, f64::from_bits(1))], 0.1).is_err());
    assert!(norm(0., [0.; 2], &[], -1.).is_err());
    assert!(norm(0., [0.; 2], &[0.], 0.).is_err());
}

#[test]
fn hdr_metadata_and_norm_composition() {
    let a = [1., 2., 3., 4., 2.];
    let b = [4., 3., 2., 1., 5.];
    assert_eq!(hdr_combine(a, b, false).unwrap(), [5.; 5]);
    assert_eq!(hdr_combine(a, b, true).unwrap(), [-3., -1., 1., 3., 5.]);
    assert_eq!(hdr_scale(a, 2.).unwrap(), [2., 4., 6., 8., 2.]);
    assert_eq!(
        norm(0., [0.; 2], &[], hdr_norm(&[a, b]).unwrap())
            .unwrap()
            .total,
        60.
    );
    assert!(hdr_norm(&[[f32::MAX, 0., 0., 0., 0.]]).is_err());
}
