use liquid_plexiglass_26::geometry::field::{
    native_mounted_shape_bounds as bounds, native_mounted_shape_element as element,
    MountedCornerCurve as Curve, MountedElementMode as Mode, MountedShape as Shape,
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
fn mounted_shape() {
    let mut n = 0;
    for l in include_str!("../evidence/qualification/native-mounted-shape/replay.tsv").lines() {
        let a: Vec<_> = l.split_whitespace().collect();
        let shape = match a[0] {
            "rectangle" => Shape::Rectangle,
            "capsule" => Shape::Capsule,
            "circle" => Shape::Circle,
            "continuous" => Shape::Continuous,
            "circular" => Shape::Circular,
            "uneven" => Shape::Uneven,
            "triangle" => Shape::Triangle,
            _ => panic!(),
        };
        let expected = v::<4>(a[5]);
        if a[4] != "-" {
            let actual = bounds(shape, v(a[4])).unwrap();
            for i in 0..4 {
                assert!((actual[i] - expected[i]).abs() <= 1e-12, "{l}");
            }
            for i in 2..4 {
                assert_eq!((actual[i] as f32).to_bits(), (expected[i] as f32).to_bits());
            }
            if a[11] == "contents" {
                assert_eq!(words(actual), a[5]);
            }
        }
        let e = element(shape, a[1] == "regular", expected, d(a[2]), d(a[3])).unwrap();
        let q = e.scalars;
        assert_eq!(
            e.mode,
            if a[11] == "contents" {
                Mode::Contents
            } else {
                Mode::Bounds
            }
        );
        assert_eq!(
            e.corner_curve,
            if a[12] == "continuous" {
                Curve::Continuous
            } else {
                Curve::Circular
            }
        );
        assert_eq!(words(e.element_bounds), a[6]);
        assert_eq!(words(e.element_position), a[7]);
        assert_eq!(w(e.corner_radius), a[8]);
        assert_eq!(w(e.contents_one_value_distance), a[9]);
        assert_eq!(w(e.contents_zero_value_distance), a[10]);
        assert_eq!(
            words([
                q.inner_amount,
                q.inner_height,
                q.bleed_amount,
                q.bleed_height,
                q.shadow_amount,
                q.shadow_height,
                q.radius,
                q.refraction_distance0,
                q.refraction_distance1
            ]),
            a[13]
        );
        n += 1;
    }
    assert_eq!(n, 663);
}
#[test]
fn guards() {
    assert!(bounds(Shape::Circle, [0., 20.]).is_err());
    assert!(bounds(Shape::Uneven, [f64::MAX, 20.]).is_err());
    assert!(element(Shape::Uneven, true, [0., 0., 40.1, 20.], 0., 1.).is_err());
    assert!(element(Shape::Triangle, true, [1.1, 0., 40., 20.], 0., 1.).is_err());
    assert!(element(Shape::Circle, true, [0., 0., 40., 20.], -1., 1.).is_err());
    assert!(element(Shape::Circle, true, [0., 0., 40., 20.], 0., 0.).is_err());
    assert_eq!(
        bounds(Shape::Circle, [60., 20.]).unwrap(),
        [20., 0., 20., 20.]
    );
}

use liquid_plexiglass_26::geometry::field::{
    native_mounted_affine as affine, native_observed_sdf_content_image as image,
};
#[test]
fn paired_affine_and_image() {
    let mut n = 0;
    for l in include_str!("../evidence/qualification/native-mounted-shape/affine.tsv").lines() {
        let a: Vec<_> = l.split_whitespace().collect();
        let q = affine(v(a[1]), v(a[2]), d(a[3]), a[0] == "1").unwrap();
        assert_eq!(words(q.lanes), a[4]);
        assert_eq!(words(q.position), a[5]);
        n += 1;
    }
    assert_eq!(n, 172);
    n = 0;
    for l in include_str!("../evidence/qualification/native-mounted-shape/content.tsv").lines() {
        let a: Vec<_> = l.split_whitespace().collect();
        let q = image(v(a[0])).unwrap();
        assert_eq!(q.width, a[1].parse::<u32>().unwrap());
        assert_eq!(q.height, a[2].parse::<u32>().unwrap());
        assert_eq!(q.bytes_per_row, a[3].parse::<u32>().unwrap());
        assert_eq!(
            (
                q.bits_per_component,
                q.bits_per_pixel,
                q.alpha_info,
                q.color_space
            ),
            (10, 32, 6, "kCGColorSpaceSRGB")
        );
        n += 1;
    }
    assert_eq!(n, 20);
    assert!(image([1.5, 2.]).is_err());
    assert!(image([2147483648., 1.]).is_err());
    assert!(affine([1., 0., 0., 1., 0., 0.], [0., 0.], 0., false).is_err());
}

use liquid_plexiglass_26::geometry::field::native_mounted_transformed_shape_bounds as project;
#[test]
fn transformed_bounds() {
    let mut n = 0;
    let mut residual = 0;
    for l in include_str!("../evidence/qualification/native-mounted-shape/projection.tsv").lines() {
        let a: Vec<_> = l.split_whitespace().collect();
        let shape = match a[0] {
            "rectangle" => Shape::Rectangle,
            "capsule" => Shape::Capsule,
            "circle" => Shape::Circle,
            "continuous" => Shape::Continuous,
            "circular" => Shape::Circular,
            "uneven" => Shape::Uneven,
            "triangle" => Shape::Triangle,
            _ => panic!(),
        };
        let z = project(shape, v(a[1]), v(a[2]), d(a[3])).unwrap();
        let e = v::<4>(a[4]);
        match shape {
            Shape::Uneven => assert_eq!(words(z), a[4], "{l}"),
            Shape::Triangle => {
                assert_eq!(z[..2], e[..2]);
                for i in 2..4 {
                    assert!(
                        (z[i] as f32).to_bits().abs_diff((e[i] as f32).to_bits()) <= 1,
                        "{l}"
                    );
                }
                if words(z) != a[4] {
                    residual += 1;
                }
            }
            _ => {
                for i in 0..4 {
                    assert!((z[i] - e[i]).abs() <= 1e-10, "{l}");
                }
            }
        }
        n += 1;
    }
    assert_eq!((n, residual), (256, 7));
    assert!(project(Shape::Circle, [10., 10.], [0.; 6], 1.).is_err());
    assert!(project(Shape::Triangle, [10., 10.], [1., 0., 0., 1., 0., 0.], 0.).is_err());
}
