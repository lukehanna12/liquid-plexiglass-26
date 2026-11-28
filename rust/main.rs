use liquid_plexiglass_26::{envelope, Shape};
use std::io::{self, BufRead};
fn optical() {
    use liquid_plexiglass_26::{
        public::{Glass, PublicShape, Scheme, Style},
        Interaction, Scene,
    };
    let rgba = (0..576)
        .map(|i| {
            std::array::from_fn(|k| {
                if k == 3 {
                    1.
                } else {
                    (((i * 4 + k) * 29) % 257) as f64 / 256.
                }
            })
        })
        .collect();
    let scene = Scene::new(24, 24, rgba, [0., 0.], [3., 3.]).unwrap();
    for line in io::stdin().lock().lines() {
        let line = line.unwrap();
        if line.trim().is_empty() {
            continue;
        }
        let v: Vec<f64> = line
            .split_whitespace()
            .map(|s| s.parse().unwrap())
            .collect();
        assert_eq!(v.len(), 22);
        let glass = Glass {
            style: match v[0] as u8 {
                0 => Style::Regular,
                1 => Style::Clear,
                2 => Style::Identity,
                _ => panic!("style"),
            },
            scheme: if v[1] == 0. {
                Scheme::Dark
            } else {
                Scheme::Light
            },
            rgba: [v[12], v[13], v[14], v[15]],
            interactive: v[11] != 0.,
        };
        let shape = match v[2] as u8 {
            0 => PublicShape::Rectangle,
            1 => PublicShape::Rounded([v[5], v[6], v[7], v[8]]),
            2 => PublicShape::Capsule,
            3 => PublicShape::Circle,
            _ => panic!("shape"),
        };
        let s = glass
            .surface(
                [8., 10., v[3], v[4]],
                shape,
                Interaction {
                    pointer: [v[16], v[17]],
                    velocity: [v[18], v[19]],
                    hover: v[20],
                    press: v[21],
                },
            )
            .unwrap();
        let c = s.evaluate(&scene, [v[9], v[10]]).unwrap();
        println!("{:.17} {:.17} {:.17} {:.17}", c[0], c[1], c[2], c[3]);
    }
}
fn public_effects() {
    use liquid_plexiglass_26::{
        public::{
            sample_effect_group, transition_effect, Effect, EffectContainer, Glass, PublicShape,
            Scheme, Transition,
        },
        Interaction, Scene,
    };
    let rgba = (0..576)
        .map(|i| {
            std::array::from_fn(|k| {
                if k == 3 {
                    1.
                } else {
                    (((i * 4 + k) * 29) % 257) as f64 / 256.
                }
            })
        })
        .collect();
    let scene = Scene::new(24, 24, rgba, [0., 0.], [3., 3.]).unwrap();
    for line in io::stdin().lock().lines() {
        let line = line.unwrap();
        if line.trim().is_empty() {
            continue;
        }
        let v: Vec<f64> = line
            .split_whitespace()
            .map(|s| s.parse().unwrap())
            .collect();
        assert_eq!(v.len(), 7);
        let glass = if v[1] == 0. {
            Glass::REGULAR
        } else {
            Glass::CLEAR
        };
        let glass = glass.appearance(if v[2] == 0. {
            Scheme::Dark
        } else {
            Scheme::Light
        });
        let a = Effect::new(
            "a",
            [8., 10., 40., 30.],
            glass,
            PublicShape::Rounded([8.; 4]),
        )
        .unwrap();
        let b = Effect::new(
            if v[0] == 0. { "a" } else { "b" },
            [30., 20., 90., 70.],
            glass,
            PublicShape::Rounded([18.; 4]),
        )
        .unwrap();
        let p = [v[4], v[5]];
        let c = if v[0] == 0. {
            transition_effect(&a, &b, v[3], Transition::Matched)
                .unwrap()
                .0
                .sample(&scene, p, Interaction::default())
                .unwrap()
        } else {
            let mut container = EffectContainer::new(v[6]).unwrap();
            container.add(a).unwrap();
            container.add(b).unwrap();
            let groups = container.groups();
            assert_eq!(groups.len(), 1);
            sample_effect_group(&groups[0], &scene, p, v[6], Interaction::default()).unwrap()
        };
        println!("{:.17} {:.17} {:.17} {:.17}", c[0], c[1], c[2], c[3]);
    }
}
fn output_contract() {
    use liquid_plexiglass_26::{
        air_material::{self, Composite},
        output_color::{self, Format},
    };
    for line in io::stdin().lock().lines() {
        let line = line.unwrap();
        if line.trim().is_empty() {
            continue;
        }
        let v: Vec<f64> = line
            .split_whitespace()
            .map(|s| s.parse().unwrap())
            .collect();
        match v[0] as usize {
            0..=4 => {
                let f = [
                    Format::Rgba16Float,
                    Format::Bgra8Unorm,
                    Format::Bgra8UnormSrgb,
                    Format::Bgra10Xr,
                    Format::Bgra10XrSrgb,
                ][v[0] as usize];
                let b = output_color::encode_fixed_output(v[1..5].try_into().unwrap(), f).unwrap();
                println!(
                    "{}",
                    b.iter().map(|x| format!("{:02x}", x)).collect::<String>()
                );
            }
            5 => {
                let c = output_color::standalone_display_conversion(v[1..5].try_into().unwrap())
                    .unwrap();
                println!("{:.17} {:.17} {:.17} {:.17}", c[0], c[1], c[2], c[3]);
            }
            6 => {
                let c = air_material::composite(
                    v[1..5].try_into().unwrap(),
                    v[5..9].try_into().unwrap(),
                    v[9],
                    Composite {
                        distance: v[10],
                        holding_opacity: v[11],
                        holding_start: v[12],
                        holding_end: v[13],
                        holding_white: v[14],
                        clamp_limit: v[15],
                        preserve_hue: v[16] != 0.,
                        edr: v[17],
                    },
                )
                .unwrap();
                println!("{:.17} {:.17} {:.17} {:.17}", c[0], c[1], c[2], c[3]);
            }
            _ => panic!("output contract"),
        }
    }
}
fn main() {
    if std::env::args().any(|x| x == "--output-contract") {
        output_contract();
        return;
    }
    if std::env::args().any(|x| x == "--public-effects") {
        public_effects();
        return;
    }
    if std::env::args().any(|x| x == "--vector") {
        use liquid_plexiglass_26::vector::{FillRule, Path};
        for line in io::stdin().lock().lines() {
            let line = line.unwrap();
            if line.trim().is_empty() {
                continue;
            }
            let v: Vec<f64> = line
                .split_whitespace()
                .map(|s| s.parse().unwrap())
                .collect();
            let mut i = 5;
            let mut contours = vec![];
            for _ in 0..v[4] as usize {
                let n = v[i] as usize;
                i += 1;
                let mut contour = vec![];
                for _ in 0..n {
                    let k = v[i] as usize;
                    i += 1;
                    let mut segment = vec![];
                    for _ in 0..k {
                        segment.push([v[i], v[i + 1]]);
                        i += 2
                    }
                    contour.push(segment)
                }
                contours.push(contour)
            }
            assert_eq!(i, v.len());
            let path = Path::new_with_fill_rule(
                contours,
                v[0],
                if v[1] == 0. {
                    FillRule::EvenOdd
                } else {
                    FillRule::NonZero
                },
            )
            .unwrap();
            let f = path.field([v[2], v[3]]).unwrap();
            println!("{:.17} {:.17} {:.17}", f.distance, f.normal[0], f.normal[1]);
        }
        return;
    }

    if std::env::args().any(|x| x == "--mip") {
        for line in io::stdin().lock().lines() {
            let line = line.unwrap();
            if line.trim().is_empty() {
                continue;
            }
            let v: Vec<f64> = line
                .split_whitespace()
                .map(|s| s.parse().unwrap())
                .collect();
            assert_eq!(v.len(), 7);
            let c = liquid_plexiglass_26::public::BlurContext {
                helper_width: v[3] as u32,
                helper_height: v[4] as u32,
                other_radius: v[5],
                transform_scale: v[6],
            };
            let (m, scale, word) =
                liquid_plexiglass_26::public::native_blur_context(v[0] == 0., [v[1], v[2]], c)
                    .unwrap();
            println!(
                "{} {} {} {} {} {:.17} {}",
                m.available,
                m.maximum,
                m.level,
                m.product.to_bits(),
                m.other_product.to_bits(),
                scale,
                word.to_bits()
            );
        }
        return;
    }

    if std::env::args().any(|x| x == "--air-face") {
        for line in io::stdin().lock().lines() {
            let line = line.unwrap();
            if line.trim().is_empty() {
                continue;
            }
            let v: Vec<f64> = line
                .split_whitespace()
                .map(|s| s.parse().unwrap())
                .collect();
            assert_eq!(v.len(), 16);
            let c = liquid_plexiglass_26::air_material::background(
                v[..4].try_into().unwrap(),
                std::array::from_fn(|i| v[4 + i * 4..8 + i * 4].try_into().unwrap()),
            )
            .unwrap();
            println!("{:.17} {:.17} {:.17} {:.17}", c[0], c[1], c[2], c[3]);
        }
        return;
    }
    if std::env::args().any(|x| x == "--optical") {
        optical();
        return;
    }

    // A simple deterministic line protocol for cross-language numerical fixtures.
    // mode x y w h radius tl tr br bl amount height
    for line in io::stdin().lock().lines() {
        let line = line.expect("stdin");
        if line.trim().is_empty() {
            continue;
        }
        let v: Vec<f64> = line
            .split_whitespace()
            .map(|s| s.parse().expect("numeric fixture"))
            .collect();
        assert_eq!(v.len(), 12);
        let shape = match v[0] as u8 {
            4 => Shape::Mode4 { radius: v[5] },
            5 => Shape::Mode5 {
                radii: [v[6], v[7], v[8], v[9]],
            },
            6 => Shape::Rounded { radius: v[5] },
            _ => panic!("unsupported mode"),
        };
        let f = shape.field([v[1], v[2]], [v[3], v[4]]).expect("field");
        let d = envelope(f.distance, v[10], v[11]).expect("envelope");
        println!(
            "{:.17} {:.17} {:.17} {:.17}",
            f.distance, f.normal[0], f.normal[1], d
        );
    }
}
