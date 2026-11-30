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
            has_tint: true,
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
// Reproduce the independently generated Oracle texture inputs, then consume
// the same production MipSource used by the Rust optical renderer.
fn bgra8_sampler_contract() {
    use liquid_plexiglass_26::air_optics::MipSource;
    fn mix32(mut n: u32) -> u32 {
        n ^= n >> 16;
        n = n.wrapping_mul(0x7feb352d);
        n ^= n >> 15;
        n = n.wrapping_mul(0x846ca68b);
        n ^ (n >> 16)
    }
    let mut source = None;
    for line in io::stdin().lock().lines() {
        let line = line.unwrap();
        let v: Vec<f64> = line
            .split_whitespace()
            .map(|s| s.parse().unwrap())
            .collect();
        if v.len() == 4 {
            let (mut w, mut h, k) = (v[1] as usize, v[2] as usize, v[3] as u32);
            let mut levels = Vec::new();
            let mut l = 0u32;
            loop {
                let bytes = (0..w * h * 4)
                    .map(|j| mix32(j as u32 + 10007 * k + 5011 * l) as u8)
                    .collect();
                levels.push((w, h, bytes));
                if w == 1 && h == 1 {
                    break;
                }
                w = (w / 2).max(1);
                h = (h / 2).max(1);
                l += 1;
            }
            source = Some(MipSource::from_bgra8_bytes(levels).unwrap());
        } else {
            let c = source.as_ref().unwrap().sample([v[0], v[1]], v[2]).unwrap();
            println!("{} {} {} {}", c[0], c[1], c[2], c[3]);
        }
    }
}
fn air_optics_contract() {
    use liquid_plexiglass_26::{
        air_material::Composite,
        air_optics::{MipSource, Point, Uniforms},
        native_tint::static_tint_graph,
        public::{native_blur_caller, BlurCaller, Effect, Glass, PublicShape, Scheme, Style},
        Viewport,
    };
    let levels = [(8, 6), (4, 3), (2, 1), (1, 1)]
        .into_iter()
        .enumerate()
        .map(|(l, (w, h))| {
            let values = (0..w * h)
                .map(|i| {
                    let a = (((i * 13 + l * 7) % 19) + 1) as f64 / 20.;
                    [
                        a * (((i * 29 + l * 11) % 97) as f64 / 96.),
                        a * (((i * 31 + l * 13) % 89) as f64 / 88.),
                        a * (((i * 37 + l * 17) % 83) as f64 / 82.),
                        a,
                    ]
                })
                .collect();
            (w, h, values)
        })
        .collect();
    let source = MipSource::new(levels).unwrap();
    let half_levels = [(8, 6), (4, 3), (2, 1), (1, 1)]
        .into_iter()
        .enumerate()
        .map(|(l, (w, h))| {
            let words = (0..w * h)
                .flat_map(|i| {
                    let a = ((i * 13 + l * 7) % 15 + 1) as f64 / 16.;
                    [
                        a * (((i * 29 + l * 11) % 31) as f64 / 32.),
                        a * (((i * 31 + l * 13) % 29) as f64 / 32.),
                        a * (((i * 37 + l * 17) % 23) as f64 / 32.),
                        a,
                    ]
                    .map(|x| liquid_plexiglass_26::output_color::half_toward_zero_bits(x).unwrap())
                })
                .collect();
            (w, h, words)
        })
        .collect();
    let half_source = MipSource::from_half_words(half_levels).unwrap();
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
            0 | 3 | 4 | 5 | 6 | 7 | 10 | 11 => {
                let source = if [4., 5., 7., 11.].contains(&v[0]) {
                    &half_source
                } else {
                    &source
                };
                let a = &v[1..73];
                assert_eq!(a.len(), 72);
                let p = Point {
                    uv: [a[0], a[1]],
                    normal: [a[2], a[3]],
                    distance: a[4],
                    shadow_distance: a[5],
                    coverage: a[6],
                    shadow_shape_opacity: a[7],
                };
                let u = Uniforms {
                    displacement_matrix: a[8..12].try_into().unwrap(),
                    face_rows: std::array::from_fn(|i| {
                        a[12 + i * 4..16 + i * 4].try_into().unwrap()
                    }),
                    shadow_rows: std::array::from_fn(|i| {
                        a[24 + i * 4..28 + i * 4].try_into().unwrap()
                    }),
                    blur_weights: a[36..40].try_into().unwrap(),
                    blur_distances: a[40..44].try_into().unwrap(),
                    inner_amount: a[44],
                    inner_height: a[45],
                    outer_amount: a[46],
                    outer_height: a[47],
                    blur_word: a[48],
                    shadow_amount: a[49],
                    shadow_height: a[50],
                    shadow_distance_offset: a[51],
                    shadow_coverage_scale: a[52],
                    shadow_blur_word: a[53],
                    face_opacity: a[54],
                    shadow_opacity: a[55],
                    shadow_face_opacity: a[56],
                    shadow_base_alpha: a[57],
                    outer_opacity: a[58],
                    outer_start: a[59],
                    outer_end: a[60],
                    complex: a[61] != 0.,
                    composite: Composite {
                        distance: a[4],
                        holding_opacity: a[62],
                        holding_start: a[63],
                        holding_end: a[64],
                        holding_white: a[65],
                        clamp_limit: a[66],
                        edr: a[67],
                        preserve_hue: a[68] != 0.,
                    },
                };
                let bleed = if [6., 7., 10., 11.].contains(&v[0]) {
                    let b = &v[v.len() - 20..];
                    Some(liquid_plexiglass_26::air_optics::Bleed {
                        rows: std::array::from_fn(|i| b[i * 4..i * 4 + 4].try_into().unwrap()),
                        amount: b[12],
                        height: b[13],
                        blur_word: b[14],
                        opacity: b[15],
                        start: b[16],
                        end: b[17],
                        darken: [b[18], b[19]],
                    })
                } else {
                    None
                };
                if [3., 5., 10., 11.].contains(&v[0]) {
                    let b = &v[73..87];
                    assert_eq!(b.len(), 14);
                    let shape = match b[0] as usize {
                        0 => PublicShape::Capsule,
                        1 => PublicShape::Rectangle,
                        2 => PublicShape::Circle,
                        _ => panic!("AIR frame shape"),
                    };
                    let effect =
                        Effect::new("air", [0., 0., 32., 24.], Glass::REGULAR, shape).unwrap();
                    let view = Viewport {
                        width: b[1] as usize,
                        height: b[2] as usize,
                        origin: [b[3], b[4]],
                        density: b[5],
                        magnification: b[6],
                        samples: b[7] as usize,
                    };
                    let frame = effect
                        .render_air_background_frame(
                            source,
                            &u,
                            &view,
                            b[8..12].try_into().unwrap(),
                            [b[12], b[13]],
                            bleed.as_ref(),
                        )
                        .unwrap();
                    let output = frame
                        .iter()
                        .flatten()
                        .map(|x| format!("{x:.17}"))
                        .collect::<Vec<_>>()
                        .join(" ");
                    println!("{output}");
                    continue;
                }
                let o = source.evaluate_background(p, &u, bleed.as_ref()).unwrap();
                println!(
                    "{:.17} {:.17} {:.17} {:.17} {:.17} {:.17} {:.17} {:.17} {}",
                    o.rgba[0],
                    o.rgba[1],
                    o.rgba[2],
                    o.rgba[3],
                    o.inner_lod.unwrap_or(-1.),
                    o.outer_lod.unwrap_or(-1.),
                    o.shadow_lod.unwrap_or(-1.),
                    o.shadow_weight,
                    u8::from(o.discarded)
                );
            }
            8 | 9 => {
                use liquid_plexiglass_26::air_foreground::{Point, Uniforms};
                let source = if v[0] == 9. { &half_source } else { &source };
                let a = &v[1..];
                assert_eq!(a.len(), 29);
                let p = Point {
                    uv: [a[0], a[1]],
                    normal: [a[2], a[3]],
                    distance: a[4],
                    fwidth: a[5],
                    field_opacity: a[6],
                };
                let u = Uniforms {
                    displacement_matrix: a[8..12].try_into().unwrap(),
                    refraction_amount: a[12],
                    refraction_inv_height: a[13],
                    refraction_offset: a[14],
                    aberration_amount: a[16],
                    aberration_inv_height: a[17],
                    aberration_offset: a[18],
                    refraction_angle: [a[20], a[21]],
                    aberration_angle: [a[22], a[23]],
                    edge_start: a[24],
                    edge_end: a[25],
                    edge_opacity_start: a[26],
                    edge_opacity_end: a[27],
                    edr: a[28],
                };
                let c = source.evaluate_foreground(p, &u).unwrap();
                println!("{:.17} {:.17} {:.17} {:.17}", c[0], c[1], c[2], c[3]);
            }
            1 => {
                let o = native_blur_caller(BlurCaller {
                    helper_width: v[1] as u32,
                    helper_height: v[2] as u32,
                    radius: v[3],
                    other_radius: v[4],
                    capture_scale: v[5],
                    transform_scale: v[6],
                })
                .unwrap();
                println!(
                    "{} {} {} {} {} {} {}",
                    o.radius_operand.to_bits(),
                    o.other_operand.to_bits(),
                    o.mip.available,
                    o.mip.level,
                    o.mip.surface_flags,
                    o.selected_surface_scale,
                    o.blur_word.to_bits()
                );
            }
            2 => {
                let g = static_tint_graph(
                    if v[1] == 0. {
                        Style::Regular
                    } else {
                        Style::Clear
                    },
                    if v[2] == 0. {
                        Scheme::Light
                    } else {
                        Scheme::Dark
                    },
                    if v[3] < 0. { None } else { Some(v[3]) },
                )
                .unwrap();
                let hex = |m: [f32; 20]| {
                    m.into_iter()
                        .flat_map(|v| v.to_le_bytes())
                        .map(|b| format!("{:02x}", b))
                        .collect::<String>()
                };
                println!(
                    "{} {} {} {} {}",
                    g.layer_count,
                    g.filter_count,
                    g.base_scale,
                    g.tint_matrix.map(hex).unwrap_or_else(|| "-".into()),
                    hex(g.vibrancy)
                );
            }
            _ => panic!("air optics mode"),
        }
    }
}
fn half_sampler_contract() {
    use liquid_plexiglass_26::half_sampler::{axis, blend_bits, trilinear_bits};
    for line in io::stdin().lock().lines() {
        let line = line.unwrap();
        if line.trim().is_empty() {
            continue;
        }
        let v: Vec<f64> = line
            .split_whitespace()
            .map(|x| x.parse().unwrap())
            .collect();
        if v[0] == 0. {
            let bits = blend_bits(
                [v[1] as u16, v[2] as u16, v[3] as u16, v[4] as u16],
                v[5] as u32,
                v[6] as u32,
            )
            .unwrap();
            println!("{bits}");
        } else if v[0] == 2. {
            let bits = trilinear_bits(
                [v[1] as u16, v[2] as u16, v[3] as u16, v[4] as u16],
                [v[5] as u16, v[6] as u16, v[7] as u16, v[8] as u16],
                [v[9] as u32, v[10] as u32],
                [v[11] as u32, v[12] as u32],
                v[13] as u32,
            )
            .unwrap();
            println!("{bits}");
        } else {
            let (a, b, k) = axis(v[1], v[2] as usize).unwrap();
            println!("{a} {b} {k}");
        }
    }
}
fn blur_helper_contract() {
    use liquid_plexiglass_26::public::{native_mip_capture_bounds, native_mip_surface_flags};
    for line in io::stdin().lock().lines() {
        let line = line.unwrap();
        if line.trim().is_empty() {
            continue;
        }
        let v: Vec<f64> = line
            .split_whitespace()
            .map(|x| x.parse().unwrap())
            .collect();
        let out = native_mip_capture_bounds(
            v[0] as u32,
            v[1] as u32,
            v[2] as f32,
            v[3] as f32,
            [v[4] as i32, v[5] as i32, v[6] as i32, v[7] as i32],
        )
        .unwrap();
        let m = out.mip;
        let [x, y, w, h] = out.padded_bounds;
        println!(
            "{} {} {} {} {} {} {} {} {} {} {}",
            m.product.to_bits(),
            m.other_product.to_bits(),
            m.level,
            m.available,
            m.alignment,
            m.log_level,
            x,
            y,
            w,
            h,
            native_mip_surface_flags(m.level, v[8] as u8)
        );
    }
}
fn appearance_contract() {
    use liquid_plexiglass_26::native_appearance::{
        key_fill_highlight, vibrant_color_matrix, Highlight, Vibrant,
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
        assert_eq!(v.len(), 40);
        let (rgba, discarded) = if v[0] == 0. {
            (
                vibrant_color_matrix(Vibrant {
                    source_alpha: v[1],
                    clamp_limit: v[2],
                    preserve_hue: v[3] != 0.,
                    sampled: v[4..8].try_into().unwrap(),
                    destination: v[8..12].try_into().unwrap(),
                    matrix: std::array::from_fn(|i| v[12 + i * 5..17 + i * 5].try_into().unwrap()),
                })
                .unwrap(),
                false,
            )
        } else {
            let a = key_fill_highlight(Highlight {
                fwidth: v[1],
                field: v[4..8].try_into().unwrap(),
                key: v[8..12].try_into().unwrap(),
                fill: v[12..16].try_into().unwrap(),
                shaping: v[16..20].try_into().unwrap(),
                key_color: v[20..24].try_into().unwrap(),
                fill_color: v[24..28].try_into().unwrap(),
            })
            .unwrap();
            (a.rgba, a.discarded)
        };
        println!(
            "{:.17} {:.17} {:.17} {:.17} {}",
            rgba[0],
            rgba[1],
            rgba[2],
            rgba[3],
            u8::from(discarded)
        );
    }
}
fn main() {
    if std::env::args().any(|x| x == "--appearance-contract") {
        appearance_contract();
        return;
    }
    if std::env::args().any(|x| x == "--compositor") {
        use liquid_plexiglass_26::compositor::{first_successor, second_successor};
        for line in io::stdin().lock().lines() {
            let line = line.unwrap();
            if line.trim().is_empty() {
                continue;
            }
            let v: Vec<u16> = line
                .split_whitespace()
                .map(|x| x.parse().unwrap())
                .collect();
            let s = v[1..5].try_into().unwrap();
            let d = v[5..9].try_into().unwrap();
            let result = if v[0] == 0 {
                first_successor(s, d).unwrap().to_vec()
            } else {
                let (a, b) =
                    second_successor(s, d, v[9..13].try_into().unwrap(), v[13], v[14] != 0)
                        .unwrap();
                [a, b].concat()
            };
            println!(
                "{}",
                result
                    .iter()
                    .map(u16::to_string)
                    .collect::<Vec<_>>()
                    .join(" ")
            );
        }
        return;
    }
    if std::env::args().any(|x| x == "--blur-helper") {
        blur_helper_contract();
        return;
    }
    if std::env::args().any(|x| x == "--half-sampler") {
        half_sampler_contract();
        return;
    }
    if std::env::args().any(|x| x == "--bgra8-sampler") {
        bgra8_sampler_contract();
        return;
    }
    if std::env::args().any(|x| x == "--air-optics-contract") {
        air_optics_contract();
        return;
    }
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
            assert!(v.len() == 7 || v.len() == 8);
            let c = liquid_plexiglass_26::public::BlurContext {
                helper_width: v[3] as u32,
                helper_height: v[4] as u32,
                other_radius: v[5],
                transform_scale: v[6],
                global_mip_gate: v.get(7).copied().unwrap_or(0.) as u8,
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
