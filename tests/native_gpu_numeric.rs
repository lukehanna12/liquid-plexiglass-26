fn half_to_f32(h: u16) -> f32 {
    let sign = u32::from(h >> 15) << 31;
    let e = (h >> 10) & 31;
    let f = u32::from(h & 1023);
    if e == 31 {
        return f32::from_bits(sign | 0x7f800000 | (f << 13));
    }
    if e == 0 {
        return f32::from_bits(sign)
            + (if sign != 0 { -1. } else { 1. }) * (f as f32) * 2f32.powi(-24);
    }
    f32::from_bits(sign | (u32::from(e + 112) << 23) | (f << 13))
}
// Integer round-to-nearest-even, independent of JS's numeric value codec.
fn f32_to_half(x: f32) -> u16 {
    let w = x.to_bits();
    let sign = ((w >> 16) & 0x8000) as u16;
    let exponent = ((w >> 23) & 255) as i32;
    let f = w & 0x7fffff;
    if exponent == 255 {
        return sign | 0x7c00 | if f != 0 { 0x200 } else { 0 };
    }
    if exponent < 102 {
        return sign;
    }
    if exponent > 142 {
        return sign | 0x7c00;
    }
    let exp = exponent - 112;
    let significand = 0x800000 | f;
    let shift = if exp > 0 { 13 } else { (14 - exp) as u32 };
    let mask = (1u32 << shift) - 1;
    let q = significand >> shift;
    let remainder = significand & mask;
    let midpoint = 1 << (shift - 1);
    let rounded = q + u32::from(remainder > midpoint || remainder == midpoint && q & 1 != 0);
    if exp > 0 {
        sign | (((exp - 1) as u32 * 1024 + rounded) as u16)
    } else {
        sign | rounded as u16
    }
}
fn cmp(a: f32, b: f32) -> u32 {
    u32::from(a < b) | (u32::from(a == b) << 1) | (u32::from(a > b) << 2) | (u32::from(a != b) << 3)
}
#[test]
fn ordinary_native_gpu_reference_words() {
    let text = include_str!("../evidence/qualification/native-gpu-numeric-v1/ordinary-replay.tsv");
    let h = |x: f32| u32::from(f32_to_half(x));
    let f = f32::from_bits;
    let w = f32::to_bits;
    let d = |x| half_to_f32(x as u16);
    for line in text.lines() {
        let a: Vec<_> = line
            .split_whitespace()
            .map(|x| u32::from_str_radix(x, 16).unwrap())
            .collect();
        let (x, y, z, u, v) = (f(a[0]), f(a[1]), f(a[2]), f(a[3]), f(a[4]));
        let (p, q, r) = (d(a[5]), d(a[6]), d(a[7]));
        let out = [
            a[0],
            w(x + y),
            w(x - y),
            w(x * y),
            w(x.mul_add(y, z)),
            w(x * y + z),
            w(x.min(y)),
            w(x.max(y)),
            w(x.abs()),
            w(x.clamp(0., 1.)),
            cmp(x, y),
            h(x),
            w(x.floor()),
            w(x.ceil()),
            w(x.trunc()),
            w(x.round_ties_even()),
            w(p),
            h(p + q),
            h(p - q),
            h(p * q),
            h(p / q),
            h(p.mul_add(q, r)),
            h(d(h(p * q)) + r),
            h(p.min(q)),
            h(p.max(q)),
            cmp(p, q),
            a[5] ^ 0x8000,
            a[0] ^ 0x80000000,
            (v as i32) as u32,
            w(v - v.floor()),
            w(v.abs()),
            w(x / y),
            w(u.sqrt()),
            w((1.0 / (f64::from(u).sqrt())) as f32),
        ];
        assert_eq!(&out, &a[8..], "{line}");
    }
    assert_eq!(text.lines().count(), 2048);
}
#[test]
fn physical_binary16_conversion_boundary() {
    let out = include_bytes!("../evidence/qualification/native-gpu-numeric-v1/narrow.bin");
    let mut n = 0;
    let mut check = |x: u32| {
        let h = u32::from_le_bytes(out[8 * n..8 * n + 4].try_into().unwrap()) as u16;
        let f = u32::from_le_bytes(out[8 * n + 4..8 * n + 8].try_into().unwrap());
        n += 1;
        let x = f32::from_bits(x);
        if x.is_nan() {
            assert!(half_to_f32(h).is_nan() && f32::from_bits(f).is_nan());
        } else {
            assert_eq!(f32_to_half(x), h, "{:08x}", x.to_bits());
            let widened = if h == 0x8000 { -0.0 } else { half_to_f32(h) };
            assert_eq!(widened.to_bits(), f);
        }
    };
    for i in 0..0x7bff {
        let m = ((half_to_f32(i) + half_to_f32(i + 1)) * 0.5).to_bits();
        for x in [m - 1, m, m + 1] {
            check(x);
            check(x | 0x80000000);
        }
    }
    let mid = 65520.0f32.to_bits();
    for x in [
        mid - 1,
        mid,
        mid + 1,
        0,
        0x80000000,
        1,
        0x80000001,
        0x007fffff,
        0x807fffff,
        0x00800000,
        0x80800000,
        0x00800001,
        0x3f000000,
        0x3f7fffff,
        0x3f800000,
        0x3f800001,
        0xbf800000,
        0x40000000,
        0xc0000000,
        0x7f7fffff,
        0xff7fffff,
        0x477fe000,
        0x47800000,
        0x33000000,
        0x33800000,
        0x38800000,
        0x387fffff,
        0x3fc00000,
        0xbfc00000,
        0x7f800000,
        0xff800000,
        0x7fc12345,
        0x7f812345,
        0xffc12345,
    ] {
        check(x);
        check(x | 0x80000000);
    }
    assert_eq!(n, 190526);
    assert_eq!(out.len(), n * 8);
}
