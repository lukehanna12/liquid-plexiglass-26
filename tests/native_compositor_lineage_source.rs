use liquid_plexiglass_26::{
    compositor::finite_capture_mips,
    half_sampler::{MipTexture, Texture},
};
const RAW: &[u8] = include_bytes!(
    "../evidence/qualification/native-compositor-lineage-v1/runtime-source-words.bin"
);
fn words(s: &[u8]) -> Vec<u16> {
    s.chunks_exact(2)
        .map(|p| u16::from_le_bytes([p[0], p[1]]))
        .collect()
}
fn source(key: &str) -> Vec<u16> {
    for line in include_str!(
        "../evidence/qualification/native-compositor-lineage-v1/runtime-source-index.tsv"
    )
    .lines()
    {
        let r: Vec<_> = line.split('\t').collect();
        if r[0] == key {
            let o = r[1].parse::<usize>().unwrap();
            let n = r[2].parse::<usize>().unwrap();
            return words(&RAW[o..o + n]);
        }
    }
    panic!("unknown source")
}
#[test]
fn captured_mip_sampling() {
    let mut tex = None;
    let mut count = 0;
    let mut cases = 0;
    for line in
        include_str!("../evidence/qualification/native-compositor-lineage-v1/sample-runtime.tsv")
            .lines()
    {
        let r: Vec<_> = line.split('\t').collect();
        if r[0] == "C" {
            let w = r[2].parse::<usize>().unwrap();
            let h = r[3].parse::<usize>().unwrap();
            tex = Some(
                MipTexture::new(
                    r[4].split(',')
                        .enumerate()
                        .map(|(i, k)| {
                            Texture::new((w >> i).max(1), (h >> i).max(1), source(k)).unwrap()
                        })
                        .collect(),
                )
                .unwrap(),
            );
            cases += 1;
        } else {
            let p = |i: usize| r[i].parse::<f64>().unwrap();
            for c in 0..4 {
                assert_eq!(
                    tex.as_ref()
                        .unwrap()
                        .sample_bits(p(1), p(2), p(3), c)
                        .unwrap(),
                    r[4 + c].parse::<u16>().unwrap()
                );
                count += 1;
            }
        }
    }
    assert_eq!((cases, count), (108, 41472));
}
#[test]
fn capture_copy_and_downsample() {
    let mut levels = Vec::new();
    let mut count = 0;
    let mut cases = 0;
    for line in
        include_str!("../evidence/qualification/native-compositor-lineage-v1/mip-runtime.tsv")
            .lines()
    {
        let r: Vec<_> = line.split('\t').collect();
        if r[0] == "C" {
            assert!(levels.is_empty());
            let u = |i: usize| r[i].parse::<usize>().unwrap();
            let s = |i: usize| r[i].parse::<i32>().unwrap();
            levels = finite_capture_mips(
                &source(r[9]),
                [u(2), u(3)],
                [s(4), s(5)],
                [u(6), u(7)],
                r[8] == "1",
            )
            .unwrap();
            cases += 1;
        } else {
            let h = r[3].as_bytes();
            let b: Vec<_> = h
                .chunks_exact(2)
                .map(|x| u8::from_str_radix(std::str::from_utf8(x).unwrap(), 16).unwrap())
                .collect();
            let want = words(&b);
            assert_eq!(levels.remove(0), want);
            count += want.len();
        }
    }
    assert!(levels.is_empty());
    assert_eq!((cases, count), (36, 142848));
}
