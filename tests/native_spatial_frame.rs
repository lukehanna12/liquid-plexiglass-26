use liquid_plexiglass_26::{
    compositor::{FiniteSpatialOperator, FiniteSpatialSource, FiniteSpatialStage},
    native_filter::{BindingLayoutV1, BindingWordsV1},
    public::{Effect, Glass, PublicShape},
    Viewport,
};
fn half_bits(v: f64) -> u16 {
    // Fixture colors are exact finite half values, including signed zero.
    // Find the word directly from exact IEEE exponent/significand.
    if v == 0. {
        return if v.is_sign_negative() { 0x8000 } else { 0 };
    }
    let sign = if v.is_sign_negative() { 0x8000 } else { 0 };
    let a = v.abs();
    let e = a.log2().floor() as i32;
    if e < -14 {
        let m = a * 16777216.;
        assert_eq!(m, m.round());
        return sign | m as u16;
    }
    let m = a * 2f64.powi(10 - e);
    assert_eq!(m, m.round());
    sign | (((e + 15) as u16) << 10) | ((m as u16) - 1024)
}
fn bytes(s: &str) -> Vec<u8> {
    s.as_bytes()
        .chunks_exact(2)
        .map(|x| u8::from_str_radix(std::str::from_utf8(x).unwrap(), 16).unwrap())
        .collect()
}
fn words(s: &str) -> Vec<u16> {
    bytes(s)
        .chunks_exact(2)
        .map(|x| u16::from_le_bytes([x[0], x[1]]))
        .collect()
}
#[test]
fn public_frame_original_source_to_native_attachment() {
    let e = Effect::new(
        "finite-spatial",
        [0., 0., 64., 4.],
        Glass::REGULAR,
        PublicShape::Capsule,
    )
    .unwrap();
    let view = Viewport {
        width: 64,
        height: 4,
        origin: [0., 0.],
        density: 1.,
        magnification: 1.,
        samples: 1,
    };
    let mut sources = Vec::new();
    let mut initial = Vec::new();
    let mut stages = Vec::new();
    let mut name = "";
    let mut count = 0;
    let mut cases = 0;
    for line in
        include_str!("../evidence/qualification/native-spatial-frame-v1/runtime.tsv").lines()
    {
        let r: Vec<_> = line.split('\t').collect();
        if r[0] == "C" {
            name = r[1];
            initial = words(r[2]);
            sources = vec![words(r[3]), words(r[4])];
            stages.clear();
            cases += 1;
            continue;
        }
        let fg = r[2] == "foreground";
        stages.push(FiniteSpatialStage {
            operator: FiniteSpatialOperator::Optical {
                source: FiniteSpatialSource::Original(r[1].parse().unwrap()),
                binding: BindingWordsV1::unpack(
                    &bytes(r[3]),
                    if fg {
                        BindingLayoutV1::Sdf128
                    } else {
                        BindingLayoutV1::Sdf272
                    },
                )
                .unwrap(),
                edr_word: half_bits(r[4].parse().unwrap()),
                bleed_positive: if fg { None } else { Some(r[5] == "1") },
            },
            mapping_rect: [0., 0., 64., 4.],
            sdf_rect: std::array::from_fn(|i| r[6 + i].parse().unwrap()),
            scissor: std::array::from_fn(|i| r[10 + i].parse().unwrap()),
        });
        let src: Vec<_> = sources.iter().map(Vec::as_slice).collect();
        let got = e
            .render_air_finite_spatial_frame(
                &src,
                &stages,
                &view,
                [-96., -14., 256., 32.],
                &initial,
            )
            .unwrap()
            .into_iter()
            .flat_map(|c| c.map(half_bits))
            .collect::<Vec<_>>();
        assert_eq!(got, words(r[14]), "{name} stage {}", stages.len());
        count += got.len();
    }
    assert_eq!((cases, count), (28, 71680));
}
#[test]
fn public_frame_live_recapture_appearance_and_mask() {
    let e = Effect::new(
        "feedback-spatial",
        [0., 0., 64., 4.],
        Glass::REGULAR,
        PublicShape::Capsule,
    )
    .unwrap();
    let mut view = Viewport {
        width: 64,
        height: 4,
        origin: [0., 0.],
        density: 1.,
        magnification: 1.,
        samples: 1,
    };
    let mut source = Vec::new();
    let mut initial = Vec::new();
    let mut stages = Vec::new();
    let mut name = "";
    let mut count = 0;
    let mut cases = 0;
    for line in include_str!("../evidence/qualification/native-spatial-feedback-v1/runtime.tsv")
        .lines()
        .chain(
            include_str!("../evidence/qualification/native-spatial-density-v1/runtime.tsv").lines(),
        )
    {
        let r: Vec<_> = line.split('\t').collect();
        if r[0] == "C" {
            name = r[1];
            initial = words(r[2]);
            source = words(r[3]);
            view.width = r.get(4).map(|v| v.parse().unwrap()).unwrap_or(64);
            view.height = r.get(5).map(|v| v.parse().unwrap()).unwrap_or(4);
            view.density = view.width as f64 / 64.;
            stages.clear();
            cases += 1;
            continue;
        }
        let coverage = r[13].parse().unwrap();
        let operator = match r[1] {
            "vibrant" | "backdrop" => FiniteSpatialOperator::Vibrancy {
                uniform: Box::new(words(r[2]).try_into().unwrap()),
                coverage,
                backdrop: r[1] == "backdrop",
            },
            "highlight" => FiniteSpatialOperator::Highlight {
                uniform: Box::new(words(r[2]).try_into().unwrap()),
                normal: [r[14].parse().unwrap(), r[15].parse().unwrap()],
            },
            "mask" => FiniteSpatialOperator::Mask { coverage },
            k => {
                let fg = k == "foreground";
                assert!(fg || k == "background");
                FiniteSpatialOperator::Optical {
                    source: if r[16] == "-" {
                        FiniteSpatialSource::Original(0)
                    } else {
                        FiniteSpatialSource::Current([
                            r[16].parse().unwrap(),
                            r[17].parse().unwrap(),
                        ])
                    },
                    binding: BindingWordsV1::unpack(
                        &bytes(r[2]),
                        if fg {
                            BindingLayoutV1::Sdf128
                        } else {
                            BindingLayoutV1::Sdf272
                        },
                    )
                    .unwrap(),
                    edr_word: half_bits(r[3].parse().unwrap()),
                    bleed_positive: if fg { None } else { Some(r[4] == "1") },
                }
            }
        };
        stages.push(FiniteSpatialStage {
            operator,
            mapping_rect: [0., 0., 64., 4.],
            sdf_rect: std::array::from_fn(|i| r[5 + i].parse().unwrap()),
            scissor: std::array::from_fn(|i| r[9 + i].parse().unwrap()),
        });
        let got = e
            .render_air_finite_spatial_frame(
                &[&source],
                &stages,
                &view,
                [-96., -14., 256., 32.],
                &initial,
            )
            .unwrap()
            .into_iter()
            .flat_map(|c| c.map(half_bits))
            .collect::<Vec<_>>();
        assert_eq!(got, words(r[18]), "{name} stage {}", stages.len());
        count += got.len();
    }
    assert_eq!((cases, count), (25, 263168));
}
