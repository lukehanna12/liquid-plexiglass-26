use liquid_plexiglass_26::{axis_weights, Scene};
use std::time::Instant;

fn old_axis(n: usize, lo: f64, hi: f64) -> Vec<f64> {
    let mut w = vec![0.; n];
    if n == 1 {
        w[0] = 1.;
        return w;
    }
    let last = (n - 1) as f64;
    if hi == lo {
        let p = lo.clamp(0., last);
        let i = p.floor() as usize;
        let t = p - i as f64;
        w[i] += 1. - t;
        w[(i + 1).min(n - 1)] += t;
        return w;
    }
    let width = hi - lo;
    w[0] += (hi.min(0.) - lo).max(0.);
    w[n - 1] += (hi - lo.max(last)).max(0.);
    let start = lo.max(0.);
    let end = hi.min(last);
    if start < end {
        for i in (start.floor() as usize)..(end.ceil() as usize) {
            let a = start.max(i as f64) - i as f64;
            let b = end.min((i + 1) as f64) - i as f64;
            let d = b - a;
            if d > 0. {
                let m = (a + b) / 2.;
                w[i] += d * (1. - m);
                w[i + 1] += d * m;
            }
        }
    }
    for v in &mut w {
        *v /= width;
    }
    w
}
fn old_integrate(w: usize, h: usize, data: &[[f64; 4]], p: [f64; 2], r: [f64; 2]) -> [f64; 4] {
    let wx = old_axis(w, p[0] - r[0], p[0] + r[0]);
    let wy = old_axis(h, p[1] - r[1], p[1] + r[1]);
    let mut out = [0.; 4];
    for (j, b) in wy.into_iter().enumerate().filter(|(_, b)| *b != 0.) {
        for (i, a) in wx.iter().enumerate().filter(|(_, a)| **a != 0.) {
            for (k, v) in out.iter_mut().enumerate() {
                *v += data[j * w + i][k] * a * b;
            }
        }
    }
    out
}
fn fixture(w: usize, h: usize) -> Vec<[f64; 4]> {
    (0..w * h)
        .map(|i| {
            [
                i as f64 % 13. / 13.,
                -(i as f64 % 17.) / 17.,
                (i as f64 % 23.) / 23.,
                1.,
            ]
        })
        .collect()
}
#[test]
fn exact_dense_weights_and_sparse_integral() {
    let mut seed = 341u32;
    let mut rand = || {
        seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
        f64::from(seed) / 4294967296.
    };
    for (w, h) in [(1, 1), (1, 101), (137, 1), (17, 23), (128, 129)] {
        let data = fixture(w, h);
        let scene = Scene::new(w, h, data.clone(), [0., 0.], [1., 1.]).unwrap();
        for i in 0..2048 {
            let p = [(rand() * 3. - 1.) * w as f64, (rand() * 3. - 1.) * h as f64];
            let r = [
                if i % 3 == 0 { 0. } else { rand() * w as f64 },
                if i % 3 == 1 { 0. } else { rand() * h as f64 },
            ];
            assert_eq!(
                axis_weights(w, p[0] - r[0], p[0] + r[0])
                    .unwrap()
                    .iter()
                    .map(|v| v.to_bits())
                    .collect::<Vec<_>>(),
                old_axis(w, p[0] - r[0], p[0] + r[0])
                    .iter()
                    .map(|v| v.to_bits())
                    .collect::<Vec<_>>()
            );
            assert_eq!(
                scene.integrate(p, r).unwrap().map(f64::to_bits),
                old_integrate(w, h, &data, p, r).map(f64::to_bits)
            );
        }
        assert!(scene.integrate([f64::MAX, 0.], [f64::MAX, 1.]).is_err());
    }
}
#[test]
#[ignore = "diagnostic paired benchmark; timing is not a release threshold"]
fn sparse_box_benchmark() {
    let (w, h) = (1024, 1024);
    let data = fixture(w, h);
    let scene = Scene::new(w, h, data.clone(), [0., 0.], [1., 1.]).unwrap();
    let points: Vec<_> = (0..8192)
        .map(|i| [f64::from(i % 1000) + 0.125, f64::from(i % 997) + 0.375])
        .collect();
    let r = [1.25, 2.125];
    let old = || {
        points
            .iter()
            .map(|p| old_integrate(w, h, &data, *p, r))
            .collect::<Vec<_>>()
    };
    let new = || {
        points
            .iter()
            .map(|p| scene.integrate(*p, r).unwrap())
            .collect::<Vec<_>>()
    };
    assert_eq!(old(), new());
    let mut a = vec![];
    let mut b = vec![];
    for i in 0..9 {
        if i % 2 == 0 {
            let t = Instant::now();
            std::hint::black_box(old());
            a.push(t.elapsed().as_nanos());
            let t = Instant::now();
            std::hint::black_box(new());
            b.push(t.elapsed().as_nanos());
        } else {
            let t = Instant::now();
            std::hint::black_box(new());
            b.push(t.elapsed().as_nanos());
            let t = Instant::now();
            std::hint::black_box(old());
            a.push(t.elapsed().as_nanos());
        }
    }
    let mut x = a.clone();
    x.sort();
    let mut y = b.clone();
    y.sort();
    println!("SPARSE_BOX {{\"queries\":8192,\"width\":1024,\"height\":1024,\"oldNs\":{:?},\"newNs\":{:?},\"oldMedianNs\":{},\"newMedianNs\":{}}}",a,b,x[4],y[4]);
}
