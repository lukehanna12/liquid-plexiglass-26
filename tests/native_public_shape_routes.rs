use liquid_plexiglass_26::geometry::field::{
    native_public_mounted_shape_route as route, MountedCornerCurve as Curve,
    MountedElementMode as Mode, PublicMountedShapeRoute as Shape,
};
fn d(x: &str) -> f64 {
    f64::from_bits(u64::from_str_radix(x, 16).unwrap())
}
fn w(x: f64) -> String {
    format!("{:016x}", x.to_bits())
}
fn v<const N: usize>(x: &str) -> [f64; N] {
    x.split(',').map(d).collect::<Vec<_>>().try_into().unwrap()
}
fn words<const N: usize>(x: [f64; N]) -> String {
    x.map(w).join(",")
}
#[test]
fn repeated_public_routes() {
    let mut n = 0;
    for l in include_str!("../evidence/qualification/native-public-shape-routes/replay.tsv").lines()
    {
        let a: Vec<_> = l.split_whitespace().collect();
        let shape = match a[0] {
            "rectangle" => Shape::Rectangle,
            "capsule" => Shape::Capsule,
            "circle" => Shape::Circle,
            "continuous" => Shape::Continuous,
            "circular" => Shape::Circular,
            "uneven" => Shape::Uneven,
            "triangle" => Shape::Triangle,
            "circularCapsule" => Shape::CircularCapsule,
            "equalUneven" => Shape::EqualUneven,
            "circularUneven" => Shape::CircularUneven,
            _ => panic!(),
        };
        let q = route(shape, a[1] == "regular", v(a[2]), d(a[3])).unwrap();
        assert_eq!(
            q.mode,
            if a[4] == "contents" {
                Mode::Contents
            } else {
                Mode::Bounds
            },
            "{l}"
        );
        assert_eq!(
            q.corner_curve,
            if a[5] == "continuous" {
                Curve::Continuous
            } else {
                Curve::Circular
            },
            "{l}"
        );
        assert_eq!(words(q.element_bounds), a[6], "{l}");
        assert_eq!(words(q.element_position), a[7], "{l}");
        assert_eq!(w(q.corner_radius), a[8], "{l}");
        assert_eq!(w(q.contents_one_value_distance), a[9], "{l}");
        assert_eq!(w(q.contents_zero_value_distance), a[10], "{l}");
        assert_eq!(q.contents_scale.to_string(), a[11], "{l}");
        if let Some(im) = q.content_image {
            assert_eq!(
                format!(
                    "{},{},{},{},{},{},{}",
                    im.width,
                    im.height,
                    im.bytes_per_row,
                    im.bits_per_component,
                    im.bits_per_pixel,
                    im.alpha_info,
                    im.color_space
                ),
                a[12],
                "{l}"
            );
        } else {
            assert_eq!(a[12], "-", "{l}");
        }
        n += 1;
    }
    assert_eq!(n, 644);
}
#[test]
fn route_guards() {
    assert!(route(Shape::Circle, false, [0., 0., -1., 48.], 0.).is_err());
    assert!(route(Shape::Triangle, false, [0., 0., 40.1, 20.], 0.).is_err());
    assert!(route(Shape::Triangle, false, [0., 0., 4294967296., 20.], 0.).is_err());
    assert!(route(Shape::Continuous, false, [0., 0., 24., 48.], -1.).is_err());
    assert_eq!(
        route(Shape::Capsule, true, [0., 0., 0., 24.], 20.)
            .unwrap()
            .corner_curve,
        Curve::Circular
    );
    assert_eq!(
        route(Shape::Continuous, true, [0., 0., 0., 24.], 20.)
            .unwrap()
            .corner_curve,
        Curve::Continuous
    );
    assert_eq!(
        route(Shape::EqualUneven, false, [0.; 4], 0.)
            .unwrap()
            .content_image
            .unwrap()
            .width,
        32
    );
}

use liquid_plexiglass_26::{
    native_public_analytic_radius_candidate as candidate, native_sdf_materialize,
    native_sdf_select_shape, NativeSdfMaterializer, NativeSdfPrivateShape,
};
fn f(x: &str) -> f32 {
    f32::from_bits(u32::from_str_radix(x, 16).unwrap())
}
fn fv<const N: usize>(x: &str) -> [f32; N] {
    x.split(',').map(f).collect::<Vec<_>>().try_into().unwrap()
}
fn fw<const N: usize>(x: [f32; N]) -> String {
    x.map(|x| format!("{:08x}", x.to_bits())).join(",")
}
#[test]
fn public_scalar_candidate_and_materializer_joins() {
    let mut n = 0;
    for l in
        include_str!("../evidence/qualification/native-public-radius-producer/replay.tsv").lines()
    {
        let a: Vec<_> = l.split_whitespace().collect();
        let shape = match a[0] {
            "rectangle" => Shape::Rectangle,
            "capsule" => Shape::Capsule,
            "circle" => Shape::Circle,
            "continuous" => Shape::Continuous,
            "circular" => Shape::Circular,
            "circularCapsule" => Shape::CircularCapsule,
            _ => panic!("{l}"),
        };
        let p = candidate(shape, v(a[1]), d(a[2])).unwrap().unwrap();
        assert_eq!(p.radius_bits, u32::from_str_radix(a[3], 16).unwrap(), "{l}");
        assert_eq!(p.masked_shape_word, a[4].parse::<u8>().unwrap(), "{l}");
        let selected = native_sdf_select_shape(NativeSdfPrivateShape {
            radius_bits: Some(p.radius_bits),
            ..Default::default()
        })
        .unwrap();
        let NativeSdfMaterializer::Mode4 { radius } = selected else {
            panic!("{l}");
        };
        assert_eq!(w(radius), a[5], "{l}");
        let (lanes, extent) =
            native_sdf_materialize(selected, p.masked_shape_word, f(a[6]), fv(a[7])).unwrap();
        assert_eq!(fw(lanes), a[8], "{l}");
        assert_eq!(w(extent), a[9], "{l}");
        n += 1;
    }
    assert_eq!(n, 56);
    assert_eq!(
        candidate(Shape::Uneven, [0., 0., 24., 48.], 12.).unwrap(),
        None
    );
    assert_eq!(
        candidate(Shape::Continuous, [0., 0., 0., 48.], 12.).unwrap(),
        None
    );
    assert_eq!(
        candidate(Shape::Capsule, [0., 0., 24., 48.], 0.)
            .unwrap()
            .unwrap()
            .radius_bits,
        0x41400000
    );
    assert_eq!(
        candidate(Shape::Continuous, [0., 0., 24., 48.], 0.001)
            .unwrap()
            .unwrap()
            .radius_bits,
        0x3a83126f
    );
    assert_eq!(
        native_sdf_select_shape(NativeSdfPrivateShape {
            radius_bits: Some(0x7fe00000),
            source_size: Some([24., 48.]),
            ..Default::default()
        })
        .unwrap(),
        NativeSdfMaterializer::Mode4 { radius: 12. }
    );
}
