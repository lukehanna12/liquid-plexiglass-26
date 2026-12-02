//! Standalone output-stage models; not the runtime native display compositor.
use super::*;
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Format {
    Rgba16Float,
    Bgra8Unorm,
    Bgra8UnormSrgb,
    Bgra10Xr,
    Bgra10XrSrgb,
}
pub fn decode_srgb(x: f64) -> Result<f64> {
    if !x.is_finite() {
        return Err(Error("nonfinite color"));
    }
    let a = x.abs();
    Ok(x.signum()
        * if a <= 0.04045 {
            a / 12.92
        } else {
            ((a + 0.055) / 1.055).powf(2.4)
        })
}
pub fn encode_srgb(x: f64) -> Result<f64> {
    if !x.is_finite() {
        return Err(Error("nonfinite color"));
    }
    let a = x.abs();
    Ok(x.signum()
        * if a <= 0.0031308 {
            12.92 * a
        } else {
            1.055 * a.powf(1. / 2.4) - 0.055
        })
}
fn even(x: f64) -> f64 {
    let n = x.floor();
    let f = x - n;
    n + if f > 0.5 || f == 0.5 && n % 2. != 0. {
        1.
    } else {
        0.
    }
}
pub(crate) fn half_bits(x: f64) -> u16 {
    let sign = if x.is_sign_negative() { 0x8000 } else { 0 };
    let a = x.abs();
    if a >= 65520. {
        return sign | 0x7c00;
    }
    if a < 2f64.powi(-14) {
        return sign | even(a * 2f64.powi(24)) as u16;
    }
    let mut e = a.log2().floor() as i32;
    if a < 2f64.powi(e) {
        e -= 1
    } else if a >= 2f64.powi(e + 1) {
        e += 1
    }
    let mut m = even(a / 2f64.powi(e - 10)) as u16;
    if m == 2048 {
        e += 1;
        m = 1024
    }
    sign | (((e + 15) as u16) << 10) | (m - 1024)
}
fn decode_half(bits: u16) -> f64 {
    let sign = if bits & 0x8000 != 0 { -1. } else { 1. };
    let e = (bits >> 10) & 31;
    let m = bits & 1023;
    if e == 31 {
        return sign * f64::INFINITY;
    }
    if e == 0 {
        sign * (m as f64) * 2f64.powi(-24)
    } else {
        sign * ((1024 + m) as f64) * 2f64.powi(e as i32 - 25)
    }
}
pub fn half_toward_zero_bits(value: f64) -> Result<u16> {
    let x = value as f32 as f64;
    if !x.is_finite() {
        return Err(Error("outside finite f32 domain"));
    }
    let mut bits = half_bits(x);
    if decode_half(bits).abs() > x.abs() {
        bits -= 1
    }
    Ok(bits)
}
pub fn encode_fixed_output(rgba: Color, format: Format) -> Result<Vec<u8>> {
    let src = rgba.map(|v| v as f32 as f64);
    if !finite(&src) {
        return Err(Error("outside finite f32 domain"));
    }
    if format == Format::Rgba16Float {
        let mut out = Vec::with_capacity(8);
        for x in src {
            out.extend_from_slice(&half_toward_zero_bits(x)?.to_le_bytes())
        }
        return Ok(out);
    }
    let mut a = [src[2], src[1], src[0], src[3]];
    if matches!(format, Format::Bgra10Xr | Format::Bgra10XrSrgb) {
        a[3] = a[3].clamp(0., 1.);
    }
    if format == Format::Bgra10XrSrgb {
        for (i, x) in a.iter_mut().enumerate() {
            let h = decode_half(half_bits(*x));
            let v = if h.is_finite() { h } else { *x };
            *x = if i == 3 {
                v
            } else {
                encode_srgb(even(v * 8192.) / 8192.)?
            };
        }
    } else if format == Format::Bgra8UnormSrgb {
        for v in &mut a[..3] {
            *v = encode_srgb(*v)?
        }
    }
    if matches!(format, Format::Bgra10Xr | Format::Bgra10XrSrgb) {
        let mut out = Vec::with_capacity(8);
        for x in a {
            let v = if format == Format::Bgra10Xr {
                decode_half(half_bits(x))
            } else {
                x
            };
            let code = (even(384. + 510. * v).clamp(0., 1023.) as u16) << 6;
            out.extend_from_slice(&code.to_le_bytes());
        }
        return Ok(out);
    }
    Ok(a.into_iter()
        .map(|x| even(255. * x).clamp(0., 255.) as u8)
        .collect())
}
const DECODE: [f64; 7] = [
    2.4000000953674316,
    0.9478672742843628,
    0.05213269963860512,
    0.07739938050508499,
    0.040449999272823334,
    0.,
    0.,
];
const ENCODE: [f64; 7] = [
    0.4166666567325592,
    1.1371190547943115,
    0.,
    12.920000076293945,
    0.003130804980173707,
    -0.054999999701976776,
    0.,
];
const MATRIX: [[f64; 3]; 3] = [
    [
        0.8224260807037354,
        0.17755700647830963,
        0.000016891721315914765,
    ],
    [
        0.0332198292016983,
        0.9667982459068298,
        -0.00001806962609407492,
    ],
    [0.01707417704164982, 0.07237478345632553, 0.9105510711669922],
];
fn curve(v: f64, [g, a, b, c, d, e, f]: [f64; 7]) -> f64 {
    let x = v.abs();
    v.signum()
        * if x >= d {
            (a * x + b).powf(g) + e
        } else {
            c * x + f
        }
}
pub fn standalone_display_conversion(rgba: Color) -> Result<Color> {
    if !finite(&rgba) {
        return Err(Error("nonfinite color"));
    }
    let a = [0, 1, 2].map(|i| curve(rgba[i], DECODE));
    let mut out = rgba;
    for i in 0..3 {
        out[i] = curve(
            MATRIX[i].into_iter().zip(a).map(|(x, y)| x * y).sum(),
            ENCODE,
        )
    }
    if !finite(&out) {
        return Err(Error("nonfinite color conversion"));
    }
    Ok(out)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn explicit_encodings() {
        assert_eq!(half_toward_zero_bits(0.18).unwrap(), 0x31c2);
        assert_eq!(
            encode_fixed_output([1., 0., 0., 1.], Format::Bgra8Unorm).unwrap(),
            [0, 0, 255, 255]
        );
        assert!(encode_fixed_output([f64::NAN; 4], Format::Bgra10Xr).is_err());
    }
}
