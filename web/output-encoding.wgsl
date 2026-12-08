// Explicit finite source words -> five measured fixed Metal target formats.
// Integer rounding prevents f32 multiply/add contraction or double rounding.
// Threshold storage carries the retained scalar XR and BGRA8 sRGB transitions.
@group(0) @binding(0) var<storage, read> source: array<u32>;
@group(0) @binding(1) var<storage, read_write> result: array<u32>;
@group(0) @binding(2) var<storage, read> thresholds: array<u32>;

fn roundShift(n: u32, shift: u32) -> u32 {
    if (shift == 0u) { return n; }
    if (shift > 32u) { return 0u; }
    if (shift == 32u) { return select(0u, 1u, n > 0x80000000u); }
    let q = n >> shift;
    let rem = n & ((1u << shift) - 1u);
    let mid = 1u << (shift - 1u);
    return q + select(0u, 1u, rem > mid || (rem == mid && (q & 1u) != 0u));
}

fn halfWord(w: u32, nearest: bool) -> u32 {
    let sign = (w >> 16u) & 0x8000u;
    let e = (w >> 23u) & 255u;
    let m = w & 0x7fffffu;
    if (e < 102u) { return sign; }
    if (e >= 143u) { return sign | select(0x7bffu, 0x7c00u, nearest); }
    if (e < 113u) {
        let shift = 126u - e;
        let n = 0x800000u | m;
        return sign | select(n >> shift, roundShift(n, shift), nearest);
    }
    let exp = (e - 112u) << 10u;
    let mantissa = select(m >> 13u, roundShift(m, 13u), nearest);
    return sign | (exp + mantissa);
}

fn floatWord(h: u32) -> u32 {
    let sign = (h & 0x8000u) << 16u;
    let e = (h >> 10u) & 31u;
    let m = h & 1023u;
    if (e != 0u) { return sign | ((e + 112u) << 23u) | (m << 13u); }
    if (m == 0u) { return sign; }
    let b = firstLeadingBit(m);
    return sign | ((b + 103u) << 23u) | ((m << (23u-b)) & 0x7fffffu);
}

fn linear8(w: u32) -> u32 {
    if ((w & 0x80000000u) != 0u) { return 0u; }
    if (w >= 0x3f800000u) { return 255u; }
    let e = (w >> 23u) & 255u;
    if (e == 0u) { return 0u; }
    return roundShift((0x800000u | (w & 0x7fffffu))*255u,150u-e);
}

fn upperBound(w: u32, offset: u32, count: u32) -> u32 {
    var lo = 0u;
    var hi = count;
    while (lo < hi) {
        let mid = (lo + hi) >> 1u;
        if (thresholds[offset + mid] <= w) { lo = mid + 1u; }
        else { hi = mid; }
    }
    return lo;
}

fn srgb8(w: u32) -> u32 {
    if ((w & 0x80000000u) != 0u) { return 0u; }
    return upperBound(w,639u,255u);
}

fn signedXR(h: u32, magnitudeCode: u32) -> u32 {
    if ((h & 0x8000u) != 0u) { return 384u-min(384u,magnitudeCode); }
    return 384u+min(639u,magnitudeCode);
}
fn linearXR(h: u32) -> u32 {
    let a = h & 0x7fffu;
    if (a >= 0x4000u) { return signedXR(h,639u)*64u; }
    let e = a >> 10u;
    let m = a & 1023u;
    let n = select(1024u+m,m,e==0u);
    let shift = select(25u-e,24u,e==0u);
    return signedXR(h,roundShift(n*510u,shift))*64u;
}
fn srgbXR(h: u32) -> u32 {
    return signedXR(h,upperBound(h&0x7fffu,0u,639u))*64u;
}
fn alphaHalf(w: u32) -> u32 {
    if ((w & 0x80000000u) != 0u) { return 0u; }
    if (w >= 0x3f800000u) { return 0x3c00u; }
    return halfWord(w,true);
}

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
    let i = id.x;
    if (i >= arrayLength(&source)/6u) { return; }
    let base = i*6u;
    let half = source[base+4u] == 0u;
    let mode = source[base+5u];
    for (var k=0u;k<4u;k++) {
        var j=k;
        if (mode!=0u && k<3u) { j=2u-k; }
        let raw=source[base+j];
        var w=raw;
        if (half) { w=floatWord(raw); }
        var code=0u;
        if (mode==0u) {
            code=select(halfWord(w,false),raw,half);
        } else if (mode==1u || mode==2u) {
            code=linear8(w);
            if (mode==2u && k<3u) { code=srgb8(w); }
        } else {
            var h=select(halfWord(w,true),raw,half);
            if (k==3u) { h=alphaHalf(w); }
            code=linearXR(h);
            if (mode==4u && k<3u) { code=srgbXR(h); }
        }
        result[i*4u+k]=code;
    }
}
