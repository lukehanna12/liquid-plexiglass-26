use liquid_plexiglass_26::half_sampler::public_blit_half_downsample;
fn words(s: &str) -> Vec<u16> {
    s.as_bytes()
        .chunks_exact(4)
        .map(|b| {
            let h = |a: &[u8]| u8::from_str_radix(std::str::from_utf8(a).unwrap(), 16).unwrap();
            u16::from_le_bytes([h(&b[..2]), h(&b[2..])])
        })
        .collect()
}
#[test]
fn native_public_blit_levels() {
    let mut count = 0;
    for line in include_str!("../evidence/public-blit-half-fixtures.txt").lines() {
        let mut p = line.split_whitespace();
        let mut w: usize = p.next().unwrap().parse().unwrap();
        let mut h: usize = p.next().unwrap().parse().unwrap();
        let mut src = words(p.next().unwrap());
        for l in p {
            let (dw, dh, out) = public_blit_half_downsample(&src, w, h).unwrap();
            let expected = words(l);
            assert_eq!(out.len(), expected.len());
            for (a, b) in out.iter().zip(expected) {
                assert!(*a == b || (*a & 0x7fff == 0 && b & 0x7fff == 0));
                count += 1;
            }
            w = dw;
            h = dh;
            src = out;
        }
    }
    assert_eq!(count, 252);
}
