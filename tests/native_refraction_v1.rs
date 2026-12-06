// Independent finite noncontracted AIR coordinate reference, not native lowering.
use liquid_plexiglass_26::native_filter::envelope_half_v1;
fn value(bits: u16) -> f64 {
    let s = if bits & 0x8000 != 0 { -1. } else { 1. };
    let e = (bits >> 10) & 31;
    let m = bits & 1023;
    if e == 0 {
        s * f64::from(m) * 2f64.powi(-24)
    } else {
        s * f64::from(m + 1024) * 2f64.powi(i32::from(e) - 25)
    }
}
fn word(x: f64) -> u16 {
    let a = x.abs();
    let sign = if x.is_sign_negative() { 0x8000 } else { 0 };
    assert!(a < 65520. && a.is_finite());
    if a == 0. {
        return sign;
    }
    let e = (a.log2().floor() as i32).max(-14);
    let step = 2f64.powi(e - 10);
    let m = (a / step).round_ties_even() as u16;
    if e == -14 && m < 1024 {
        return sign | m;
    }
    sign | (((e + 15) as u16) << 10) + m - 1024
}
fn h(x: f64) -> f64 {
    value(word(x))
}
#[test]
fn independent_noncontracted_coordinate_words() {
    let mut count = 0;
    for line in
        include_str!("../evidence/qualification/native-refraction-v1/coordinates.tsv").lines()
    {
        let r: Vec<f64> = line
            .split_whitespace()
            .map(|x| x.parse().unwrap())
            .collect();
        let d = r[0];
        let n = [5, 7]
            .map(|i| h(((r[i] as f32 * r[3] as f32) + (r[i + 1] as f32 * r[4] as f32)) as f64));
        let coord = |a: f64, inv: f64| {
            let s = value(envelope_half_v1(word(d), word(a), word(inv)).unwrap()[3]);
            [
                word(s),
                word(h(r[1]) + h(n[0] * s)),
                word(h(r[2]) + h(n[1] * s)),
            ]
        };
        let a = coord(r[9], r[10]);
        let b = coord(r[11], r[12]);
        let w = if r[16] > 0. && r[15] > 0. {
            let den = (r[14] - r[13]) as f32;
            let t = (h(d) as f32).mul_add(1. / den, -(r[13] as f32) / den);
            word(r[15] * h(f64::from(t.clamp(0., 1.))))
        } else {
            0
        };
        let got = [a[0], a[1], a[2], b[0], b[1], b[2], w];
        assert_eq!(
            got.as_slice(),
            r[18..]
                .iter()
                .map(|x| *x as u16)
                .collect::<Vec<_>>()
                .as_slice(),
            "{line}"
        );
        count += 7;
    }
    assert_eq!(count, 16128);
}

#[test]
fn material_to_refraction_binding_words() {
    use liquid_plexiglass_26::native_filter::{
        resolve_material_background_binding_v1, BindingLayoutV1, BindingWordsV1, Inputs,
        MaterialBindingContextV1, Matrix,
    };
    use liquid_plexiglass_26::public::{ContainerMaterialProfile, Scheme, Style};
    fn bytes(s: &str) -> Vec<u8> {
        s.as_bytes()
            .chunks_exact(2)
            .map(|a| u8::from_str_radix(std::str::from_utf8(a).unwrap(), 16).unwrap())
            .collect()
    }
    let m = Matrix {
        white: 1.,
        black: 0.,
        saturation: 1.,
        premultiplied_fill: [0.; 4],
    };
    let q = Inputs {
        source_dimensions: [64, 64],
        transform_scale: 1.,
        selected_surface_scale: 0.25,
        blur_radius: 0.,
        bleed_opacity: 0.,
        bleed_blur_radius: 0.,
        shadow_opacity: 0.,
        shadow_blur_radius: 0.,
        shadow_offset: [0., 8.],
        face: m,
        bleed: m,
        shadow: m,
        bleed_darken: false,
        holding_tone_enabled: false,
        clamp: 1.,
        gamma: 1.,
        debug_clamp_override: 0.,
        resolved_auxiliary_blur_words: None,
    };
    let mut n = 0;
    for line in
        include_str!("../evidence/qualification/native-refraction-v1/active-handoff/bindings.tsv")
            .lines()
    {
        let r: Vec<_> = line.split_whitespace().collect();
        let d: f64 = r[3].parse().unwrap();
        let ctx = MaterialBindingContextV1 {
            style: if r[0] == "regular" {
                Style::Regular
            } else {
                Style::Clear
            },
            scheme: if r[1] == "dark" {
                Scheme::Dark
            } else {
                Scheme::Light
            },
            profile: if r[2] == "active" {
                ContainerMaterialProfile::Active
            } else {
                ContainerMaterialProfile::Inactive
            },
            min_dimension: d,
            max_dimension: d,
            display_scale: r[4].parse().unwrap(),
        };
        let b = BindingWordsV1::unpack(&bytes(r[5]), BindingLayoutV1::Sdf264).unwrap();
        let got = resolve_material_background_binding_v1(&b, 1., q, ctx).unwrap();
        assert_eq!(
            [
                &got.bytes[64..88],
                &got.bytes[240..242],
                &got.bytes[256..258]
            ]
            .concat(),
            bytes(r[6]),
            "{line}"
        );
        let mut samples = Vec::new();
        let point = liquid_plexiglass_26::air_optics::Point {
            uv: [0.5, 0.5],
            normal: [0.75, -0.5],
            distance: -0.75,
            shadow_distance: 0.,
            coverage: 1.,
            shadow_shape_opacity: 0.,
        };
        let output = liquid_plexiglass_26::air_optics::evaluate_background(
            point,
            &got.uniforms,
            |uv, lod| {
                samples.push((uv, lod));
                Ok([uv[0].clamp(0., 1.), uv[1].clamp(0., 1.), 0.5, 1.])
            },
            Some(&got.bleed),
        )
        .unwrap();
        let active = got.uniforms.outer_opacity > 0.;
        assert_eq!(samples.len(), if active { 2 } else { 1 });
        if active {
            assert_ne!(samples[0].0, samples[1].0);
        }
        assert!(output.rgba.iter().all(|v| v.is_finite()));
        n += 28;
    }
    assert_eq!(n, 560);
}
