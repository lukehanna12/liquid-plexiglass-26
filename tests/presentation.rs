use liquid_plexiglass_26::rendering::frame::{plan_presentation, PresentationOptions};

#[test]
fn common_visible_pixel_phase_and_deep_zoom() {
    for z in [1., 1.25, 8., 1000., 1e6] {
        let plan = plan_presentation(PresentationOptions {
            rect: [-10. * z, -5. * z, 20. * z, 15. * z],
            clip: [0.25, 0.125, 16., 12.],
            origin: [0., 0.],
            logical_width: 20.,
            pixel_ratio: 2.5,
            samples: 2,
            tile_size: 7,
            max_pixels: 33_554_432,
        })
        .unwrap();
        assert!(plan.pixels <= 41 * 31);
        for tile in plan.tiles {
            assert_eq!(tile.viewport.density, 2.5 * z);
            let [x, y, w, h] = tile.pixel;
            assert!(w <= 7 && h <= 7);
            assert!(
                (tile.viewport.origin[0] - (10. + 0.25 / z + x as f64 / (2.5 * z))).abs() < 1e-12
            );
            assert!(
                (tile.viewport.origin[1] - (5. + 0.125 / z + y as f64 / (2.5 * z))).abs() < 1e-12
            );
        }
    }
}
