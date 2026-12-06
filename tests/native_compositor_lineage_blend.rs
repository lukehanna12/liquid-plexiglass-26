use liquid_plexiglass_26::compositor::{finite_blend, FiniteBlendMode};
#[test]
fn ordered_native_blend() {
    let mut name = "";
    let mut stage = usize::MAX;
    let mut dst = Vec::new();
    let mut secondary = Vec::new();
    let mut words = 0;
    for line in
        include_str!("../evidence/qualification/native-compositor-lineage-v1/blend-runtime.tsv")
            .lines()
            .chain(
                include_str!(
                    "../evidence/qualification/native-compositor-lineage-v1/optical-runtime.tsv"
                )
                .lines(),
            )
    {
        let r: Vec<_> = line.split('\t').collect();
        if r[0] != name {
            name = r[0];
            stage = usize::MAX;
            dst.clear();
            secondary.clear();
        }
        let i = r[1].parse::<usize>().unwrap();
        let p = r[2].parse::<usize>().unwrap();
        if i != stage {
            assert!(stage == usize::MAX || stage + 1 == i);
            stage = i;
        }
        let c = |j: usize| std::array::from_fn(|k| r[j + k].parse::<u16>().unwrap());
        let source = c(5);
        let expected_dest = c(9);
        let expected_secondary = c(13);
        let expected = c(17);
        if i == 0 {
            assert_eq!(dst.len(), p);
            dst.push(expected_dest);
            secondary.push(expected_secondary);
        }
        assert_eq!(dst[p], expected_dest);
        let mode = if r[3] == "over" {
            FiniteBlendMode::SourceOver
        } else {
            FiniteBlendMode::DestinationIn
        };
        let got = finite_blend(mode, source, dst[p], secondary[p], r[4] == "1").unwrap();
        assert_eq!(got.0, expected, "{name} {i} {p}");
        assert_eq!(got.1, expected_secondary);
        dst[p] = got.0;
        words += 8;
    }
    assert_eq!(words, 287744);
}
