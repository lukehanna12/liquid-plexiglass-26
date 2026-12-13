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
pub(crate) fn decode_half(bits: u16) -> f64 {
    let sign = if bits & 0x8000 != 0 { -1. } else { 1. };
    let e = (bits >> 10) & 31;
    let m = bits & 1023;
    if e == 31 {
        return if m == 0 {
            sign * f64::INFINITY
        } else {
            f64::NAN
        };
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
// Native Metal XR sRGB positive output-code transition boundaries.
// A scalar render-target quantizer, not an optical lookup texture.
const XR_SRGB_THRESHOLDS: [u16; 639] = [
    1025, 2560, 3840, 4225, 4480, 4737, 5185, 5312, 5441, 5568, 5824, 5953, 6080, 6177, 6305, 6368,
    6433, 6496, 6624, 6689, 6752, 6817, 6945, 7008, 7073, 7185, 7216, 7280, 7313, 7377, 7408, 7472,
    7536, 7600, 7633, 7697, 7761, 7825, 7889, 7953, 8017, 8081, 8145, 8201, 8233, 8280, 8312, 8344,
    8393, 8425, 8457, 8504, 8536, 8585, 8632, 8664, 8713, 8760, 8809, 8841, 8888, 8937, 8984, 9033,
    9080, 9129, 9193, 9228, 9253, 9276, 9308, 9333, 9365, 9388, 9420, 9445, 9477, 9509, 9541, 9564,
    9596, 9628, 9660, 9692, 9724, 9756, 9788, 9829, 9861, 9893, 9932, 9964, 10005, 10037, 10076,
    10108, 10149, 10188, 10220, 10251, 10270, 10291, 10310, 10331, 10350, 10374, 10395, 10414,
    10435, 10459, 10478, 10502, 10523, 10547, 10566, 10590, 10614, 10638, 10662, 10686, 10710,
    10734, 10758, 10782, 10806, 10835, 10859, 10883, 10910, 10934, 10963, 10987, 11014, 11043,
    11070, 11099, 11123, 11150, 11182, 11211, 11238, 11266, 11279, 11295, 11310, 11326, 11339,
    11355, 11370, 11386, 11402, 11418, 11431, 11447, 11463, 11482, 11498, 11514, 11530, 11546,
    11563, 11579, 11598, 11614, 11631, 11650, 11666, 11683, 11702, 11719, 11738, 11755, 11774,
    11794, 11811, 11830, 11850, 11867, 11887, 11906, 11926, 11946, 11963, 11983, 12003, 12023,
    12043, 12063, 12086, 12106, 12126, 12146, 12167, 12187, 12210, 12231, 12251, 12274, 12292,
    12303, 12314, 12325, 12336, 12347, 12359, 12370, 12381, 12393, 12404, 12416, 12428, 12439,
    12451, 12463, 12475, 12487, 12499, 12511, 12523, 12536, 12548, 12560, 12573, 12585, 12598,
    12611, 12624, 12636, 12649, 12662, 12675, 12689, 12702, 12715, 12728, 12742, 12755, 12769,
    12783, 12796, 12810, 12824, 12838, 12852, 12866, 12880, 12894, 12908, 12923, 12937, 12952,
    12966, 12981, 12996, 13010, 13025, 13040, 13055, 13070, 13086, 13101, 13116, 13131, 13147,
    13162, 13178, 13194, 13210, 13225, 13241, 13257, 13273, 13289, 13306, 13317, 13325, 13334,
    13342, 13350, 13358, 13367, 13375, 13384, 13392, 13401, 13409, 13418, 13426, 13435, 13444,
    13453, 13461, 13470, 13479, 13488, 13497, 13506, 13515, 13524, 13533, 13542, 13551, 13561,
    13570, 13579, 13589, 13598, 13607, 13617, 13626, 13636, 13645, 13655, 13665, 13674, 13684,
    13694, 13704, 13714, 13723, 13733, 13743, 13753, 13763, 13773, 13784, 13794, 13804, 13814,
    13824, 13835, 13845, 13856, 13866, 13877, 13887, 13898, 13908, 13919, 13930, 13940, 13951,
    13962, 13973, 13984, 13995, 14006, 14017, 14028, 14039, 14050, 14061, 14072, 14084, 14095,
    14106, 14118, 14129, 14141, 14152, 14164, 14175, 14187, 14199, 14210, 14222, 14234, 14246,
    14258, 14270, 14282, 14294, 14306, 14318, 14330, 14339, 14345, 14352, 14358, 14364, 14370,
    14376, 14383, 14389, 14395, 14401, 14408, 14414, 14421, 14427, 14433, 14440, 14446, 14453,
    14459, 14466, 14472, 14479, 14485, 14492, 14499, 14505, 14512, 14519, 14525, 14532, 14539,
    14546, 14553, 14559, 14566, 14573, 14580, 14587, 14594, 14601, 14608, 14615, 14622, 14629,
    14636, 14643, 14650, 14657, 14664, 14672, 14679, 14686, 14693, 14701, 14708, 14715, 14722,
    14730, 14737, 14745, 14752, 14760, 14767, 14774, 14782, 14790, 14797, 14805, 14812, 14820,
    14828, 14835, 14843, 14851, 14858, 14866, 14874, 14882, 14890, 14897, 14905, 14913, 14921,
    14929, 14937, 14945, 14953, 14961, 14969, 14977, 14985, 14993, 15002, 15010, 15018, 15026,
    15034, 15043, 15051, 15059, 15068, 15076, 15084, 15093, 15101, 15110, 15118, 15127, 15135,
    15144, 15152, 15161, 15170, 15178, 15187, 15196, 15204, 15213, 15222, 15231, 15239, 15248,
    15257, 15266, 15275, 15284, 15293, 15302, 15311, 15320, 15329, 15338, 15347, 15356, 15363,
    15367, 15372, 15377, 15381, 15386, 15390, 15395, 15400, 15404, 15409, 15414, 15419, 15423,
    15428, 15433, 15437, 15442, 15447, 15452, 15457, 15461, 15466, 15471, 15476, 15481, 15486,
    15491, 15496, 15500, 15505, 15510, 15515, 15520, 15525, 15530, 15535, 15540, 15545, 15550,
    15555, 15560, 15565, 15571, 15576, 15581, 15586, 15591, 15596, 15601, 15607, 15612, 15617,
    15622, 15627, 15633, 15638, 15643, 15648, 15654, 15659, 15664, 15670, 15675, 15680, 15686,
    15691, 15696, 15702, 15707, 15713, 15718, 15723, 15729, 15734, 15740, 15745, 15751, 15756,
    15762, 15767, 15773, 15779, 15784, 15790, 15795, 15801, 15807, 15812, 15818, 15824, 15829,
    15835, 15841, 15846, 15852, 15858, 15864, 15869, 15875, 15881, 15887, 15893, 15899, 15904,
    15910, 15916, 15922, 15928, 15934, 15940, 15946, 15952, 15958, 15964, 15970, 15976, 15982,
    15988, 15994, 16000, 16006, 16012, 16018, 16024, 16030, 16036, 16042, 16049,
];
fn native_xr_srgb_code(x: f64) -> u16 {
    let h = half_bits(x);
    let magnitude = h & 0x7fff;
    let count = XR_SRGB_THRESHOLDS.partition_point(|&boundary| boundary <= magnitude) as u16;
    if h & 0x8000 != 0 {
        384u16.saturating_sub(count)
    } else {
        384 + count
    }
}
// Native BGRA8 sRGB positive Float32 code transitions, not an optical field.
const BGRA8_SRGB_THRESHOLDS: [u32; 255] = [
    956303361, 968887297, 979373569, 982518017, 984615681, 986713345, 990382209, 991431041,
    992479873, 993528705, 995626369, 996675201, 997724033, 999033025, 999557441, 1000606273,
    1001655105, 1002179521, 1003228353, 1004277185, 1005326017, 1006374849, 1007028321, 1007814945,
    1008339361, 1009125985, 1009650401, 1010437025, 1010961441, 1011748065, 1012534689, 1013321313,
    1014107937, 1014894561, 1015482481, 1015875793, 1016269105, 1016793521, 1017317937, 1017711249,
    1018235665, 1018760081, 1019284497, 1019940017, 1020464433, 1020988849, 1021644369, 1022168785,
    1022824305, 1023445001, 1023772761, 1024100521, 1024428281, 1024756041, 1025083801, 1025477113,
    1025804873, 1026198185, 1026591497, 1026984809, 1027378121, 1027771433, 1028164745, 1028558057,
    1029016921, 1029410233, 1029869097, 1030327961, 1030786825, 1031245689, 1031704553, 1031981101,
    1032243309, 1032472741, 1032734949, 1032997157, 1033226589, 1033488797, 1033783781, 1034045989,
    1034308197, 1034603181, 1034865389, 1035160373, 1035455357, 1035750341, 1036045325, 1036340309,
    1036668069, 1036963053, 1037290813, 1037618573, 1037946333, 1038274093, 1038601853, 1038929613,
    1039290149, 1039617909, 1039978445, 1040263187, 1040443455, 1040623723, 1040803991, 1041000647,
    1041180915, 1041377571, 1041574227, 1041770883, 1041967539, 1042164195, 1042360851, 1042573895,
    1042770551, 1042983595, 1043196639, 1043409683, 1043622727, 1043852159, 1044065203, 1044294635,
    1044524067, 1044737111, 1044966543, 1045212363, 1045441795, 1045687615, 1045917047, 1046162867,
    1046408687, 1046654507, 1046900327, 1047162535, 1047408355, 1047670563, 1047932771, 1048194979,
    1048457187, 1048647698, 1048778802, 1048918100, 1049057398, 1049196696, 1049335994, 1049475292,
    1049614590, 1049762082, 1049901380, 1050048872, 1050196364, 1050343856, 1050499542, 1050647034,
    1050802720, 1050950212, 1051105898, 1051261584, 1051417270, 1051581150, 1051736836, 1051900716,
    1052064596, 1052228476, 1052392356, 1052556236, 1052728310, 1052900384, 1053064264, 1053236338,
    1053416606, 1053588680, 1053760754, 1053941022, 1054121290, 1054301558, 1054481826, 1054662094,
    1054850556, 1055030824, 1055219286, 1055407748, 1055596210, 1055784672, 1055981328, 1056169790,
    1056366446, 1056563102, 1056759758, 1056964608, 1057062937, 1057165362, 1057263690, 1057366115,
    1057472637, 1057575062, 1057677487, 1057784009, 1057890531, 1057997053, 1058103575, 1058210097,
    1058320716, 1058431335, 1058541954, 1058652573, 1058763192, 1058873811, 1058988527, 1059099146,
    1059213862, 1059332675, 1059447391, 1059562107, 1059680920, 1059799733, 1059918546, 1060037359,
    1060156172, 1060279082, 1060397895, 1060520805, 1060643715, 1060770722, 1060893632, 1061020639,
    1061143549, 1061270556, 1061397563, 1061528667, 1061655674, 1061786778, 1061917882, 1062048986,
    1062180090, 1062315291, 1062446395, 1062581596, 1062716797, 1062851998, 1062987199, 1063126497,
    1063265795, 1063405093, 1063544391, 1063683689, 1063822987, 1063966382, 1064109777, 1064253172,
    1064396567, 1064539962, 1064687454, 1064834946, 1064982438, 1065129930, 1065277422,
];
fn native_bgra8_srgb_code(x: f64) -> u8 {
    let bits = (x as f32).to_bits();
    if bits & 0x80000000 != 0 {
        0
    } else {
        BGRA8_SRGB_THRESHOLDS.partition_point(|&threshold| threshold <= bits) as u8
    }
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
        let mut out = Vec::with_capacity(8);
        for &x in &a[..3] {
            out.extend_from_slice(&(native_xr_srgb_code(x) << 6).to_le_bytes());
        }
        let alpha = even(384. + 510. * decode_half(half_bits(a[3]))) as u16;
        out.extend_from_slice(&(alpha << 6).to_le_bytes());
        return Ok(out);
    } else if format == Format::Bgra8UnormSrgb {
        return Ok(vec![
            native_bgra8_srgb_code(a[0]),
            native_bgra8_srgb_code(a[1]),
            native_bgra8_srgb_code(a[2]),
            even(255. * a[3]).clamp(0., 255.) as u8,
        ]);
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
    fn ieee_half_transport_boundaries() {
        for word in 0..=u16::MAX {
            let v = decode_half(word);
            assert_eq!(half_bits(v), if v.is_nan() { 0x7e00 } else { word });
        }
        for word in 0..0x7bff {
            let a = decode_half(word);
            let b = decode_half(word + 1);
            let mid = (a + b) * 0.5;
            let delta = (b - a) * 2f64.powi(-24);
            assert_eq!(half_bits(mid), word + (word & 1));
            assert_eq!(half_bits(mid - delta), word);
            assert_eq!(half_bits(mid + delta), word + 1);
            assert_eq!(half_bits(-mid), 0x8000 | (word + (word & 1)));
        }
        assert_eq!(half_bits(65520.), 0x7c00);
        assert_eq!(half_bits(-65520.), 0xfc00);
        assert_eq!(half_bits(1. + 2f64.powi(-11) + 2f64.powi(-30)), 0x3c01);
        assert_eq!(
            half_toward_zero_bits(1. + 2f64.powi(-11) + 2f64.powi(-30)).unwrap(),
            0x3c00
        );
        if let Ok(path) = std::env::var("LP_NUMERIC_CASES") {
            for line in std::fs::read_to_string(path).unwrap().lines() {
                let mut p = line.split_whitespace();
                let op: u8 = p.next().unwrap().parse().unwrap();
                if op != 8 && op != 9 {
                    continue;
                }
                let [a, _, _, expected] =
                    std::array::from_fn(|_| u64::from_str_radix(p.next().unwrap(), 16).unwrap());
                let v = if op == 8 {
                    f64::from_bits(a)
                } else {
                    f64::from(f32::from_bits(a as u32))
                };
                assert_eq!(u64::from(half_bits(v)), expected, "{line}");
            }
        }
    }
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

/// Explicit tightly packed little-endian linear RGBA attachment source words.
/// No color-space selection, unpremultiplication, resampling or tone mapping.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum AttachmentSourceFormat {
    Rgba16Float,
    Rgba32Float,
}

/// Encode a host-resolved attachment at the explicit finite output boundary.
/// Nonfinite words and incomplete pixels are rejected before returning output.
pub fn encode_fixed_attachment(
    bytes: &[u8],
    source_format: AttachmentSourceFormat,
    format: Format,
) -> Result<Vec<u8>> {
    let half = source_format == AttachmentSourceFormat::Rgba16Float;
    let stride = if half { 8 } else { 16 };
    if bytes.len() % stride != 0 {
        return Err(Error("incomplete RGBA attachment pixel"));
    }
    let out_stride = if matches!(format, Format::Bgra8Unorm | Format::Bgra8UnormSrgb) {
        4
    } else {
        8
    };
    let length = (bytes.len() / stride)
        .checked_mul(out_stride)
        .ok_or(Error("attachment output extent overflow"))?;
    let mut out = Vec::new();
    out.try_reserve_exact(length)
        .map_err(|_| Error("attachment output allocation failed"))?;
    for pixel in bytes.chunks_exact(stride) {
        let rgba = std::array::from_fn(|i| {
            if half {
                decode_half(u16::from_le_bytes(
                    pixel[2 * i..2 * i + 2].try_into().unwrap(),
                ))
            } else {
                f32::from_le_bytes(pixel[4 * i..4 * i + 4].try_into().unwrap()) as f64
            }
        });
        if !finite(&rgba) {
            return Err(Error("nonfinite attachment word"));
        }
        if half && format == Format::Rgba16Float {
            out.extend_from_slice(pixel);
        } else {
            out.extend_from_slice(&encode_fixed_output(rgba, format)?);
        }
    }
    Ok(out)
}

/// Explicit target request normalization for the owned extended-linear bitmap
/// context; never a physical display selection or implicit default.
pub fn normalize_owned_edr_target(request: f32) -> Result<f32> {
    if !request.is_finite() {
        return Err(Error("nonfinite EDR target"));
    }
    Ok(if request <= 0. { 0. } else { request.max(1.) })
}

/// Reference-white consumer with caller-supplied resolved Float32 state.
/// Order: scale, slope, source peak, target, extension intercept, extension
/// slope, exponent, knee, p0, p1, p2, inverse a/b/c/scale, reciprocal, floor.
/// The independent widened power is exact on the retained controls; no
/// general identity with target libm's exceptional or midpoint paths.
pub fn native_reference_white_tone_map(rgb: [f32; 3], state: [f32; 17]) -> Result<[f32; 3]> {
    let [scale, slope, peak, target, intercept, extension, g, knee, p0, p1, p2, a, b, c, d, inv, floor] =
        state;
    if !rgb.iter().chain(state.iter()).all(|x| x.is_finite())
        || !(scale > 0. && peak >= knee && target > 0. && g > 0. && inv > 0. && floor > 0.)
    {
        return Err(Error("invalid resolved tone-map state"));
    }
    let x = rgb.map(|v| v * scale);
    if !x.iter().all(|v| v.is_finite()) {
        return Err(Error("nonfinite scaled operands"));
    }
    let m = x[0].max(x[1]).max(x[2]).max(floor);
    let mut y = if m <= knee {
        m * slope
    } else if m >= peak {
        extension.mul_add(m, intercept)
    } else {
        let radicand = a.mul_add(m, b);
        if !(radicand >= 0. && radicand.is_finite()) {
            return Err(Error("invalid resolved tone-map radical"));
        }
        let t = (radicand.sqrt() + c) * d;
        let u = 1. - t;
        let z = ((u + u) * t) * p1;
        (t * t).mul_add(p2, (u * u).mul_add(p0, z))
    };
    if g != 1. {
        let z = y * inv;
        if !(z.is_normal() && z.is_sign_positive()) {
            return Err(Error("outside positive-normal power domain"));
        }
        y = (f64::from(z).powf(f64::from(g)) as f32) * target;
    }
    let ratio = y / m;
    let out = x.map(|v| v * ratio);
    if !out.iter().all(|v| v.is_finite()) {
        return Err(Error("nonfinite resolved tone-map output"));
    }
    Ok(out)
}
