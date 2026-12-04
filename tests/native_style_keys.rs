use liquid_plexiglass_26::optics::bindings::{
    resolved_material_style_combine as combine, resolved_material_style_key as key,
    ResolvedMaterialStyleKey,
};
fn hex<const N: usize>(x: &str) -> [u8; N] {
    assert_eq!(x.len(), 2 * N);
    std::array::from_fn(|i| u8::from_str_radix(&x[2 * i..2 * i + 2], 16).unwrap())
}
fn words(x: &[u8]) -> String {
    x.iter().map(|v| format!("{v:02x}")).collect()
}
fn entries(x: &str) -> Vec<(ResolvedMaterialStyleKey, f64)> {
    if x == "-" {
        vec![]
    } else {
        x.split(',')
            .map(|e| {
                let (k, v) = e.split_once(':').unwrap();
                (hex(k), f64::from_bits(u64::from_str_radix(v, 16).unwrap()))
            })
            .collect()
    }
}
fn fmt(x: &[(ResolvedMaterialStyleKey, f64)]) -> String {
    if x.is_empty() {
        "-".into()
    } else {
        x.iter()
            .map(|(k, v)| format!("{}:{:016x}", words(k), v.to_bits()))
            .collect::<Vec<_>>()
            .join(",")
    }
}
#[test]
fn native_style_keys() {
    let mut counts = [0; 2];
    for line in include_str!("../evidence/qualification/native-style-keys/replay.tsv").lines() {
        let a: Vec<_> = line.split_whitespace().collect();
        match a[0] {
            "K" => {
                counts[0] += 1;
                let mut bytes = hex::<49>(a[1]);
                let k = key(&bytes).unwrap();
                assert_eq!(words(&k), a[2]);
                for i in [15, 35, 36, 37, 38, 39] {
                    bytes[i] = 255;
                }
                assert_eq!(key(&bytes).unwrap(), k);
                bytes[48] ^= 1;
                assert_ne!(key(&bytes).unwrap(), k);
                bytes[12] = 0;
                assert!(key(&bytes).is_err());
            }
            "A" => {
                counts[1] += 1;
                assert_eq!(
                    fmt(&combine(&entries(a[2]), &entries(a[3]), a[1] == "1").unwrap()),
                    a[4],
                    "{line}"
                );
            }
            _ => panic!("{line}"),
        }
    }
    assert_eq!(counts, [4, 200]);
}
#[test]
fn guards() {
    let k=key(&hex("010000000000000000000000c00000000040000000000000809105000000000000000100000000007f0306000000000000")).unwrap();
    assert!(combine(&[(k, 1.), (k, 2.)], &[], false).is_err());
    assert!(combine(&[(k, f64::MAX)], &[(k, f64::MAX)], false).is_err());
    assert!(combine(&[([0; 31], 1.)], &[], false).is_err());
    assert!(combine(&[(k, 1.)], &[(k, 1.)], true).unwrap().is_empty());
}
