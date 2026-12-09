use liquid_plexiglass_26::{
    public::{Scheme, Style},
    sampled_control_allocation::plan_sampled_control_assembly_v2 as plan,
    sampled_control_assembly::SampledControlRouteV1 as Route,
};
#[test]
fn heldout_transformed_resource_extents() {
    let mut count = 0;
    for row in
        include_str!("../evidence/qualification/control-transformed-allocation-v2/held.tsv").lines()
    {
        let a: Vec<_> = row.split('\t').collect();
        let rect = std::array::from_fn(|i| a[i].parse::<f64>().unwrap());
        let local_size = std::array::from_fn(|i| a[4 + i].parse::<f64>().unwrap());
        let axis_scale = std::array::from_fn(|i| a[6 + i].parse::<f64>().unwrap());
        let radius = a[8].parse().unwrap();
        let style = if a[9] == "regular" {
            Style::Regular
        } else {
            Style::Clear
        };
        let scheme = if a[10] == "light" {
            Scheme::Light
        } else {
            Scheme::Dark
        };
        let p = plan(rect, local_size, axis_scale, radius, style, scheme, 2.).unwrap();
        assert_eq!(
            p.texture_size,
            [a[11].parse::<u32>().unwrap(), a[12].parse::<u32>().unwrap()]
        );
        assert_eq!(
            p.route,
            if a[13] == "whole" {
                Route::Whole
            } else {
                Route::Split
            }
        );
        count += 1;
    }
    assert_eq!(count, 70);
    assert!(plan(
        [0., 0., 39.6, 24.],
        [44., 24.],
        [0.9, 1.],
        6.,
        Style::Regular,
        Scheme::Light,
        2.
    )
    .is_err());
    assert!(plan(
        [0.001, 0., 44., 24.],
        [44., 24.],
        [1., 1.],
        6.,
        Style::Regular,
        Scheme::Light,
        2.
    )
    .is_err());
    assert!(plan(
        [0., 0., 43., 24.],
        [44., 24.],
        [1., 1.],
        6.,
        Style::Regular,
        Scheme::Light,
        2.
    )
    .is_err());
    assert!(plan(
        [0., 0., 44., 24.],
        [44., 24.],
        [1., 1.],
        6.,
        Style::Regular,
        Scheme::Light,
        1.
    )
    .is_err());
}
