use liquid_plexiglass_26::{public::native_sdf_union_pair, Field};
#[test]
fn native_angular_union_continuous() {
    let a = Field {
        distance: 0.,
        normal: [1., 0.],
    };
    let b = Field {
        distance: 0.,
        normal: [0., 1.],
    };
    assert_eq!(native_sdf_union_pair(a, a, 8.).unwrap(), a);
    let c = native_sdf_union_pair(a, b, 8.).unwrap();
    assert_eq!(
        c,
        Field {
            distance: -1.,
            normal: [0.5, 0.5]
        }
    );
    let d = native_sdf_union_pair(c, a, 8.).unwrap();
    assert_eq!(
        d,
        Field {
            distance: -1.125,
            normal: [0.625, 0.375]
        }
    );
    assert_eq!(
        native_sdf_union_pair(
            a,
            Field {
                distance: 0.,
                normal: [-1., 0.]
            },
            8.
        )
        .unwrap(),
        Field {
            distance: -2.,
            normal: [0., 0.]
        }
    );
    let farther = Field {
        distance: 5.,
        normal: [0., 1.],
    };
    assert_eq!(native_sdf_union_pair(a, farther, 0.).unwrap(), a);
    assert_eq!(native_sdf_union_pair(a, farther, 8.).unwrap(), a);
    for scale in [0.125, 2., 64., 1024.] {
        let result = native_sdf_union_pair(
            Field {
                distance: scale,
                normal: [1., 0.],
            },
            Field {
                distance: scale,
                normal: [-1., 0.],
            },
            8. * scale,
        )
        .unwrap();
        assert_eq!(result.distance, -scale);
        assert_eq!(result.normal, [0., 0.]);
    }
}
