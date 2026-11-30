use liquid_plexiglass_26::public::{native_affine_matrix, native_face_matrix};
mod general {
    use liquid_plexiglass_26::Error;
    type Result<T> = std::result::Result<T, Error>;
    include!("../benchmarks/native-face-matrix-rust-general.txt");
}
fn controls() -> Vec<[f32; 7]> {
    let vals = [
        0.,
        -0.,
        1.,
        f32::from_bits(1),
        f32::MIN_POSITIVE,
        2f32.powi(-24),
        0.1,
        0.25,
        0.5,
        0.75,
        1. - 2f32.powi(-24),
    ];
    let mut out = Vec::new();
    for w in vals {
        for b in vals {
            for s in vals.into_iter().chain([2.]) {
                for a in [0., -0., 0.5, 1., f32::from_bits(1)] {
                    out.push([w, b, s, a, a, a, a]);
                }
            }
        }
    }
    let mut state = 0xf1368addu32;
    for i in 0..100000 {
        let mut next = || {
            state = state.wrapping_mul(1664525).wrapping_add(1013904223);
            if i % 2 == 0 {
                f32::from_bits((u64::from(state) * 0x3f800001 >> 32) as u32)
            } else {
                (f64::from(state) / 4294967296.) as f32
            }
        };
        let a = next();
        out.push([
            next(),
            next(),
            2. * next(),
            a * next(),
            a * next(),
            a * next(),
            a,
        ]);
    }
    out
}
#[test]
fn sparse_matches_general_for_all_deterministic_controls() {
    let cases = controls();
    let mut count = 0;
    for c in &cases {
        let [w, b, s, r, g, bl, a] = *c;
        let x = native_face_matrix(w, b, s, [r, g, bl, a]).unwrap();
        let y = general::native_face_matrix(w, b, s, [r, g, bl, a]).unwrap();
        for k in 0..20 {
            assert_eq!(x[k].to_bits(), y[k].to_bits(), "case {c:?}, lane {k}");
            count += 1;
        }
    }
    assert_eq!(count, 2145200);
    assert!(native_affine_matrix(f32::NAN, 0., 1.).is_err());
    assert!(native_affine_matrix(1., 0., 3.).is_err());
}
#[test]
#[ignore = "explicit optimized native CPU benchmark"]
fn matched_cpu_benchmark() {
    use std::{hint::black_box, time::Instant};
    let cases = controls();
    type F = fn(f32, f32, f32, [f32; 4]) -> Result<[f32; 20], liquid_plexiglass_26::Error>;
    let fs: [F; 2] = [general::native_face_matrix, native_face_matrix];
    let measure = |f: F| {
        let t = Instant::now();
        for _ in 0..4 {
            for c in &cases {
                let [w, b, s, r, g, bl, a] = black_box(*c);
                black_box(f(w, b, s, [r, g, bl, a]).unwrap());
            }
        }
        t.elapsed().as_secs_f64() * 1e9 / (4 * cases.len()) as f64
    };
    for f in fs {
        black_box(measure(f));
    }
    let mut times = [Vec::new(), Vec::new()];
    for i in 0..12 {
        for k in if i % 2 == 0 { [0, 1] } else { [1, 0] } {
            times[k].push(measure(fs[k]));
        }
    }
    let med = |v: &[f64]| {
        let mut s = v.to_vec();
        s.sort_by(f64::total_cmp);
        (s[5] + s[6]) / 2.
    };
    println!("RUST_AFFINE {{\"controls\":{},\"callsPerBatch\":{},\"originalNs\":{:?},\"sparseNs\":{:?},\"originalMedianNs\":{},\"sparseMedianNs\":{}}}",cases.len(),4*cases.len(),times[0],times[1],med(&times[0]),med(&times[1]));
}
