use liquid_plexiglass_26::{
    air_optics::MipSource,
    compositor::{finite_blend, FiniteBlendMode},
    half_sampler::Texture,
    native_filter::{decode_native_refraction, BindingLayoutV1, BindingWordsV1, Layout},
    sampled_optics::{evaluate_sampled_background_v1 as bg, evaluate_sampled_foreground_v1 as fg},
};
fn half_bits(x: f64) -> u16 {
    // Direct binary64 -> binary16, nearest-even, without a Float32 or
    // host log2 intermediate. NaN is canonical only in this value codec.
    let bits = x.to_bits();
    let sign = ((bits >> 48) & 0x8000) as u16;
    let exp = ((bits >> 52) & 0x7ff) as i32;
    let frac = bits & 0x000f_ffff_ffff_ffff;
    if exp == 0x7ff {
        return if frac == 0 { sign | 0x7c00 } else { 0x7e00 };
    }
    // All binary64 subnormals are strictly below the first half midpoint.
    if exp == 0 {
        return sign;
    }
    let e = exp - 1023;
    if e < -25 {
        return sign;
    }
    if e > 15 {
        return sign | 0x7c00;
    }
    let mantissa = (1u64 << 52) | frac;
    let shift = if e < -14 { 28 - e } else { 42 };
    let q = mantissa >> shift;
    let rem = mantissa & ((1u64 << shift) - 1);
    let midpoint = 1u64 << (shift - 1);
    let rounded = q + u64::from(rem > midpoint || rem == midpoint && q & 1 != 0);
    if e < -14 {
        return sign | rounded as u16;
    }
    // Carry out of the significand increments the exponent, including
    // the exact finite/infinity boundary at 65520.
    sign | ((((e + 14) as u64) << 10) + rounded) as u16
}
fn val(w: u16) -> f64 {
    let e = (w >> 10) & 31;
    let m = w & 1023;
    let v = if e == 0 {
        f64::from(m) * 2f64.powi(-24)
    } else {
        f64::from(1024 + m) * 2f64.powi(i32::from(e) - 25)
    };
    if w & 0x8000 != 0 {
        -v
    } else {
        v
    }
}
struct Reader<'a>(&'a [u8]);
impl<'a> Reader<'a> {
    fn bytes(&mut self, n: usize) -> &'a [u8] {
        let (a, b) = self.0.split_at(n);
        self.0 = b;
        a
    }
    fn u32(&mut self) -> usize {
        u32::from_le_bytes(self.bytes(4).try_into().unwrap()) as usize
    }
    fn f32(&mut self) -> f32 {
        f32::from_le_bytes(self.bytes(4).try_into().unwrap())
    }
    fn words(&mut self, n: usize) -> Vec<u16> {
        self.bytes(n * 2)
            .chunks_exact(2)
            .map(|x| u16::from_le_bytes(x.try_into().unwrap()))
            .collect()
    }
}
#[test]
fn complete_sampled_native_composition() {
    let p = std::env::temp_dir().join(format!("lp26-sampled-{}.bin", std::process::id()));
    let status = std::process::Command::new("python3")
        .arg("native/control-sampled-composition-v1/build_fixture.py")
        .arg(&p)
        .status()
        .unwrap();
    assert!(status.success());
    let bytes = std::fs::read(&p).unwrap();
    std::fs::remove_file(&p).unwrap();
    let mut r = Reader(&bytes);
    assert_eq!(r.bytes(8), b"LPSAMP01");
    let ng = r.u32();
    let ns = r.u32();
    let nc = r.u32();
    let nb = r.u32();
    assert_eq!((ng, ns, nc, nb), (6, 3, 90, 72));
    let mut geoms = Vec::new();
    for _ in 0..ng {
        let w = r.u32();
        let h = r.u32();
        let a = r.words(w * h * 4);
        let uv = (0..w * h)
            .map(|_| {
                let x = r.f32();
                let y = r.f32();
                assert_eq!(r.f32(), x);
                assert_eq!(r.f32(), y);
                [f64::from(x), f64::from(y)]
            })
            .collect::<Vec<_>>();
        let tex = Texture::new(w, h, a.clone()).unwrap();
        geoms.push((w, h, a, uv, tex));
    }
    let mut sources = Vec::new();
    for _ in 0..ns {
        let n = r.u32();
        let mut lv = Vec::new();
        for _ in 0..n {
            let w = r.u32();
            let h = r.u32();
            lv.push((w, h, r.words(w * h * 4)));
        }
        sources.push(MipSource::from_half_words(lv).unwrap());
    }
    let mut outputs = Vec::new();
    let mut dims = Vec::new();
    let mut count = [0, 0];
    for case in 0..nc {
        let g = r.u32();
        let s = r.u32();
        let foreground = r.u32() != 0;
        let bleed = r.u32() != 0;
        let size = r.u32();
        let edr = f64::from(r.f32());
        let uniform = r.bytes(size);
        let (w, h, a, uv, tex) = &geoms[g];
        let (w, h) = (*w, *h);
        let src = &sources[s];
        let expected = r.words(w * h * 4);
        let f = |i: usize| f64::from(f32::from_le_bytes(uniform[i..i + 4].try_into().unwrap()));
        let mut out = Vec::with_capacity(expected.len());
        let ufg = foreground.then(|| {
            BindingWordsV1::unpack(uniform, BindingLayoutV1::Base80)
                .unwrap()
                .decode_foreground(half_bits(edr))
                .unwrap()
        });
        let ubg = (!foreground).then(|| {
            let mut u = uniform.to_vec();
            let holding = val(u16::from_le_bytes(u[194..196].try_into().unwrap()));
            if holding < 0. {
                u[194..196].copy_from_slice(&0u16.to_le_bytes());
            }
            decode_native_refraction(&u, Layout::Base224, edr).unwrap()
        });
        for y in 0..h {
            for x in 0..w {
                let i = y * w + x;
                let point: [u16; 4] = a[i * 4..i * 4 + 4].try_into().unwrap();
                let d = |x, y| val(a[(y * w + x) * 4]);
                let px = x & !1;
                let py = y & !1;
                let dx = d(px + 1, y) - d(px, y);
                let dy = d(x, py + 1) - d(x, py);
                let got = if let Some(u) = &ufg {
                    fg(uv[i], point, (dx.abs() + dy.abs()) as f32, u, src).unwrap()
                } else {
                    let u = ubg.as_ref().unwrap();
                    let sh = [0, 3].map(|k| {
                        tex.sample_bits(
                            f64::from((uv[i][0] + u.shadow_offset[0]) as f32),
                            f64::from((uv[i][1] + u.shadow_offset[1]) as f32),
                            k,
                        )
                        .unwrap()
                    });
                    let inv = [20, 28, 60, 52].map(f);
                    let wide = u16::from_le_bytes(uniform[206..208].try_into().unwrap()) == 0x3c00;
                    let mut b = u.bleed;
                    if !bleed {
                        b.opacity = 0.;
                    }
                    bg(
                        uv[i],
                        point,
                        sh,
                        half_bits(val(half_bits(dx)).abs() + val(half_bits(dy)).abs()),
                        &u.uniforms,
                        src,
                        &b,
                        inv,
                        wide,
                    )
                    .unwrap()
                    .rgba
                }
                .map(half_bits);
                assert_eq!(got, expected[i * 4..i * 4 + 4], "case {case} x {x} y {y}");
                out.extend(got);
                count[usize::from(foreground)] += 4;
            }
        }
        outputs.push(out);
        dims.push((w, h));
    }
    assert_eq!(count, [1474560, 2211840]);
    let mut prior = Vec::new();
    let mut blend_words = 0;
    for _ in 0..nb {
        let c = r.u32();
        let stage = r.u32();
        let n = r.u32();
        let (w, h) = dims[c];
        assert_eq!(n, w * h);
        let expected = r.words(n * 4);
        let mut next = Vec::with_capacity(n * 4);
        for i in 0..n {
            let (x, y) = (i % w, i / w);
            let d = if stage == 0 {
                [
                    (x % 5 + 1) as f64 / 16.,
                    (y % 3 + 1) as f64 / 16.,
                    ((x + y) % 7 + 1) as f64 / 32.,
                    0.75,
                ]
                .map(half_bits)
            } else {
                prior[i * 4..i * 4 + 4].try_into().unwrap()
            };
            let s = outputs[c][i * 4..i * 4 + 4].try_into().unwrap();
            let got = finite_blend(FiniteBlendMode::SourceOver, s, d, [0; 4], true)
                .unwrap()
                .0;
            assert_eq!(
                got,
                expected[i * 4..i * 4 + 4],
                "composed case {c}, stage {stage}, point {i}"
            );
            next.extend(got);
            blend_words += 4;
        }
        prior = next;
    }
    assert_eq!(blend_words, 2949120);
    assert!(r.0.is_empty());
}
