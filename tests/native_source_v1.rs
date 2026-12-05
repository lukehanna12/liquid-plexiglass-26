use liquid_plexiglass_26::{
    air_optics::{public_blit_bgra8_downsample, MipSource},
    half_sampler::{public_blit_half_downsample, MipTexture, Texture},
};
fn bytes(s: &str) -> Vec<u8> {
    s.as_bytes()
        .chunks_exact(2)
        .map(|b| u8::from_str_radix(std::str::from_utf8(b).unwrap(), 16).unwrap())
        .collect()
}
fn words(b: &[u8]) -> Vec<u16> {
    b.chunks_exact(2)
        .map(|v| u16::from_le_bytes(v.try_into().unwrap()))
        .collect()
}
fn floats(b: &[u8]) -> Vec<f32> {
    b.chunks_exact(4)
        .map(|v| f32::from_le_bytes(v.try_into().unwrap()))
        .collect()
}
fn half(w: u16) -> f32 {
    let e = (w >> 10) & 31;
    let m = w & 1023;
    let v = if e == 0 {
        f32::from(m) * 2f32.powi(-24)
    } else {
        f32::from(m + 1024) * 2f32.powi(i32::from(e) - 25)
    };
    if w & 0x8000 != 0 {
        -v
    } else {
        v
    }
}
// Independent nearest-even half return for native BGRA8 values in [0,1].
fn reference_nonnegative_half(x: f32) -> f32 {
    let x = f64::from(x);
    if x == 0. {
        return 0.;
    }
    let scale = 2f64.powi((x.log2().floor() as i32).max(-14) - 10);
    ((x / scale).round_ties_even() * scale) as f32
}
#[test]
fn exact_owned_native_source_operands() {
    let (mut blit, mut samples, mut zero) = (0, 0, 0);
    for row in include_str!("../evidence/qualification/native-source-v1/vectors.txt").lines() {
        let v: Vec<_> = row.split(' ').collect();
        let f = v[2] == "115";
        let w: usize = v[3].parse().unwrap();
        let h: usize = v[4].parse().unwrap();
        if v[0] == "B" {
            let src = bytes(v[5]);
            let dst = bytes(v[6]);
            if f {
                let (a, b, q) = public_blit_half_downsample(&words(&src), w, h).unwrap();
                assert_eq!([a, b], [(w / 2).max(1), (h / 2).max(1)]);
                assert_eq!(q, words(&dst), "half single stage {w}x{h}");
                blit += q.len();
            } else {
                let (a, b, q) = public_blit_bgra8_downsample(&src, w, h).unwrap();
                assert_eq!([a, b], [(w / 2).max(1), (h / 2).max(1)]);
                assert_eq!(q, dst, "BGRA8 single stage {w}x{h}");
                blit += q.len();
            }
        } else {
            let n: usize = v[5].parse().unwrap();
            let levels: Vec<_> = (0..n)
                .map(|i| ((w >> i).max(1), (h >> i).max(1), bytes(v[6 + i])))
                .collect();
            let p = floats(&bytes(v[6 + n]));
            let expected = floats(&bytes(v[7 + n]));
            let (half_src, bgra_src) = if f {
                (
                    Some(
                        MipTexture::new(
                            levels
                                .into_iter()
                                .map(|(w, h, b)| Texture::new(w, h, words(&b)).unwrap())
                                .collect(),
                        )
                        .unwrap(),
                    ),
                    None,
                )
            } else {
                (None, Some(MipSource::from_bgra8_bytes(levels).unwrap()))
            };
            for (j, pt) in p.chunks_exact(4).enumerate() {
                let u = f64::from(pt[0]);
                let v = f64::from(pt[1]);
                let z = f64::from(pt[2]);
                let actual = if let Some(tex) = &half_src {
                    std::array::from_fn(|c| half(tex.sample_bits(u, v, z, c).unwrap()))
                } else {
                    bgra_src
                        .as_ref()
                        .unwrap()
                        .sample_bgra8_float32([u, v], z)
                        .unwrap()
                };
                let narrow = bgra_src.as_ref().map(|tex| tex.sample([u, v], z).unwrap());
                for c in 0..4 {
                    let e = expected[j * 4 + c];
                    assert_eq!(actual[c], e, "sample {w}x{h} {j}/{c}");
                    if actual[c].to_bits() != e.to_bits() {
                        zero += 1;
                    }
                    if let Some(h) = narrow {
                        assert_eq!(h[c] as f32, reference_nonnegative_half(e));
                    }
                    samples += 1;
                }
            }
        }
    }
    assert_eq!(blit, 63408);
    assert_eq!(samples, 122880);
    eprintln!("nativeSingleStageChannels={blit}, nativeExplicitLodChannels={samples}, halfZeroResiduals={zero}");
}

#[test]
fn exact_encoded_float_and_half_returns() {
    use liquid_plexiglass_26::air_optics::{EncodedFormat, EncodedMipTexture};
    let mut lanes = 0;
    for row in
        include_str!("../evidence/qualification/native-source-v1/encoded-vectors.txt").lines()
    {
        let v: Vec<_> = row.split(' ').collect();
        let fmt = match v[2] {
            "80" => Some(EncodedFormat::Bgra8Unorm),
            "81" => Some(EncodedFormat::Bgra8UnormSrgb),
            "552" => Some(EncodedFormat::Bgra10Xr),
            "553" => Some(EncodedFormat::Bgra10XrSrgb),
            "115" => None,
            _ => panic!("unknown format"),
        };
        let w: usize = v[3].parse().unwrap();
        let h: usize = v[4].parse().unwrap();
        let n: usize = v[5].parse().unwrap();
        let levels: Vec<_> = (0..n)
            .map(|i| ((w >> i).max(1), (h >> i).max(1), bytes(v[6 + i])))
            .collect();
        let p = floats(&bytes(v[6 + n]));
        let expected = floats(&bytes(v[7 + n]));
        let expected_h = words(&bytes(v[8 + n]));
        let (tex, ht) = if let Some(f) = fmt {
            (Some(EncodedMipTexture::new(f, levels).unwrap()), None)
        } else {
            (None, Some(Texture::new(w, h, words(&levels[0].2)).unwrap()))
        };
        for (j, pt) in p.chunks_exact(4).enumerate() {
            let uv = [f64::from(pt[0]), f64::from(pt[1])];
            let z = f64::from(pt[2]);
            let (a, b) = if let Some(t) = &tex {
                (
                    t.sample_float32(uv, z).unwrap(),
                    t.sample_half(uv, z).unwrap().map(|x| x as f32),
                )
            } else {
                let t = ht.as_ref().unwrap();
                let a = std::array::from_fn(|c| half(t.sample_bits(uv[0], uv[1], c).unwrap()));
                (a, a)
            };
            for c in 0..4 {
                assert_eq!(
                    a[c].to_bits(),
                    expected[j * 4 + c].to_bits(),
                    "float format {} {w}x{h} {j}/{c}",
                    v[2]
                );
                assert_eq!(
                    b[c].to_bits(),
                    half(expected_h[j * 4 + c]).to_bits(),
                    "half format {} {w}x{h} {j}/{c}",
                    v[2]
                );
                lanes += 1;
            }
        }
    }
    assert_eq!(lanes, 205096);
}

#[test]
fn exact_srgb_blit_and_generated_mips() {
    use liquid_plexiglass_26::air_optics::{
        public_blit_bgra8_srgb_downsample, EncodedFormat, EncodedMipTexture,
    };
    let (mut b, mut s) = (0, 0);
    for row in include_str!("../evidence/qualification/native-source-v1/srgb-vectors.txt").lines() {
        let v: Vec<_> = row.split(' ').collect();
        let w: usize = v[3].parse().unwrap();
        let h: usize = v[4].parse().unwrap();
        if v[0] == "B" {
            let (a, d, q) = public_blit_bgra8_srgb_downsample(&bytes(v[5]), w, h).unwrap();
            assert_eq!(q, bytes(v[6]));
            b += q.len();
            let t =
                EncodedMipTexture::new(EncodedFormat::Bgra8UnormSrgb, vec![(w, h, bytes(v[5]))])
                    .unwrap();
            let f = floats(&bytes(v[7]));
            for y in 0..d {
                for x in 0..a {
                    let uv = [
                        f64::from(((x as f64 + 0.5) / a as f64) as f32),
                        f64::from(((y as f64 + 0.5) / d as f64) as f32),
                    ];
                    assert_eq!(
                        t.sample_float32(uv, 0.).unwrap(),
                        f[(y * a + x) * 4..(y * a + x + 1) * 4]
                    );
                }
            }
        } else {
            let n: usize = v[5].parse().unwrap();
            let t = EncodedMipTexture::new(
                EncodedFormat::Bgra8UnormSrgb,
                (0..n)
                    .map(|i| ((w >> i).max(1), (h >> i).max(1), bytes(v[6 + i])))
                    .collect(),
            )
            .unwrap();
            let p = floats(&bytes(v[6 + n]));
            let f = floats(&bytes(v[7 + n]));
            for (j, pt) in p.chunks_exact(4).enumerate() {
                assert_eq!(
                    t.sample_float32([f64::from(pt[0]), f64::from(pt[1])], f64::from(pt[2]))
                        .unwrap(),
                    f[j * 4..(j + 1) * 4]
                );
                s += 4;
            }
        }
    }
    assert_eq!(b, 31704);
    assert_eq!(s, 61440);
}

#[test]
fn exact_xr_blit_and_generated_mips() {
    use liquid_plexiglass_26::air_optics::{
        public_blit_xr_downsample, EncodedFormat, EncodedMipTexture,
    };
    let (mut b, mut s) = (0, 0);
    for row in include_str!("../evidence/qualification/native-source-v1/xr-vectors.txt").lines() {
        let v: Vec<_> = row.split(' ').collect();
        let w: usize = v[3].parse().unwrap();
        let h: usize = v[4].parse().unwrap();
        let fmt = if v[2] == "552" {
            EncodedFormat::Bgra10Xr
        } else {
            EncodedFormat::Bgra10XrSrgb
        };
        if v[0] == "B" {
            let (a, d, q) = public_blit_xr_downsample(&bytes(v[5]), w, h, fmt).unwrap();
            assert_eq!(q, bytes(v[6]));
            b += q.len() / 2;
            let t = EncodedMipTexture::new(fmt, vec![(w, h, bytes(v[5]))]).unwrap();
            let f = floats(&bytes(v[7]));
            for y in 0..d {
                for x in 0..a {
                    let uv = [
                        f64::from(((x as f64 + 0.5) / a as f64) as f32),
                        f64::from(((y as f64 + 0.5) / d as f64) as f32),
                    ];
                    assert_eq!(
                        t.sample_float32(uv, 0.).unwrap(),
                        f[(y * a + x) * 4..(y * a + x + 1) * 4]
                    );
                }
            }
        } else {
            let n: usize = v[5].parse().unwrap();
            let t = EncodedMipTexture::new(
                fmt,
                (0..n)
                    .map(|i| ((w >> i).max(1), (h >> i).max(1), bytes(v[6 + i])))
                    .collect(),
            )
            .unwrap();
            let p = floats(&bytes(v[6 + n]));
            let f = floats(&bytes(v[7 + n]));
            for (j, pt) in p.chunks_exact(4).enumerate() {
                assert_eq!(
                    t.sample_float32([f64::from(pt[0]), f64::from(pt[1])], f64::from(pt[2]))
                        .unwrap(),
                    f[j * 4..(j + 1) * 4]
                );
                s += 4;
            }
        }
    }
    assert_eq!(b, 10184);
    assert_eq!(s, 10240);
}
