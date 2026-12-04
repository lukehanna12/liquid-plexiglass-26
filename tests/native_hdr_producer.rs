use liquid_plexiglass_26::optics::bindings::{
    resolved_material_hdr_combine as combine, resolved_material_hdr_decode as decode,
    resolved_material_hdr_encode as encode, resolved_material_hdr_norm as norm,
    resolved_material_hdr_scale as scale,
};
fn d(x: &str) -> f64 {
    f64::from_bits(u64::from_str_radix(x, 16).unwrap())
}
fn w(x: f64) -> String {
    format!("{:016x}", x.to_bits())
}
fn color(x: &str) -> [f32; 5] {
    x.split(',')
        .map(|v| d(v) as f32)
        .collect::<Vec<_>>()
        .try_into()
        .unwrap()
}
fn words(x: [f32; 5]) -> String {
    x.map(|v| w(f64::from(v))).join(",")
}
#[test]
fn native_hdr_producer() {
    let mut counts = [0usize; 5];
    for line in include_str!("../evidence/qualification/native-hdr-producer/replay.tsv").lines() {
        let a: Vec<_> = line.split_whitespace().collect();
        match a[0] {
            "E" => {
                counts[0] += 1;
                let v: Vec<_> = a[1].split(',').collect();
                let rgba = std::array::from_fn(|i| d(v[i]) as f32);
                let head = (v[4] != "-").then(|| d(v[4]) as f32);
                let actual = encode(rgba, head).unwrap();
                let expected = color(a[2]);
                for i in 0..5 {
                    if i >= 3 {
                        assert_eq!(actual[i].to_bits(), expected[i].to_bits(), "{line}");
                    } else {
                        let x = f64::from(actual[i]);
                        let y = f64::from(expected[i]);
                        assert!(
                            (x - y).abs() <= 2e-7 * y.abs().max(1.),
                            "{line}: {x} != {y}"
                        );
                    }
                }
            }
            "D" => {
                counts[1] += 1;
                let v = decode(color(a[1])).unwrap();
                let mut out = v.linear_rgba.map(|x| w(f64::from(x))).join(",");
                out.push(',');
                out.push_str(
                    &v.headroom
                        .map(|x| w(f64::from(x)))
                        .unwrap_or_else(|| "-".into()),
                );
                assert_eq!(out, a[2], "{line}");
            }
            "A" => {
                counts[2] += 1;
                assert_eq!(
                    words(combine(color(a[2]), color(a[3]), a[1] == "1").unwrap()),
                    a[4],
                    "{line}"
                );
            }
            "S" => {
                counts[3] += 1;
                assert_eq!(words(scale(color(a[1]), d(a[2])).unwrap()), a[3], "{line}");
            }
            "N" => {
                counts[4] += 1;
                assert_eq!(w(norm(&[color(a[1])]).unwrap()), a[2], "{line}");
            }
            _ => panic!("{line}"),
        }
    }
    assert_eq!(counts, [10281, 20513, 10240, 5120, 5120]);
}
#[test]
fn boundaries() {
    assert_eq!(encode([1., 2., 3., 0.], None).unwrap(), [0.; 5]);
    assert_eq!(decode([0., 0., 0., 0., -1.]).unwrap().headroom, None);
    assert_eq!(decode([0., 0., 0., 0., 2.]).unwrap().headroom, Some(2.));
    assert!(encode([1., 2., 3., 1.], Some(f32::INFINITY)).is_err());
    assert!(decode([1., 2., 3., 1e-40, 1.]).is_err());
}
