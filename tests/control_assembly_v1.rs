use liquid_plexiglass_26::{
    public::{Scheme, Style},
    sampled_control_assembly::{
        plan_sampled_control_assembly_v1 as plan, SampledControlRouteV1 as Route,
    },
};
#[test]
fn heldout_native_allocation_and_topology() {
    let mut count = 0;
    for l in include_str!("../evidence/qualification/control-assembly-v1/held.tsv").lines() {
        let a: Vec<_> = l.split('\t').collect();
        let rect = std::array::from_fn(|i| a[i].parse::<f64>().unwrap());
        let r = a[4].parse().unwrap();
        let style = if a[5] == "regular" {
            Style::Regular
        } else {
            Style::Clear
        };
        let scheme = if a[6] == "light" {
            Scheme::Light
        } else {
            Scheme::Dark
        };
        let p = plan(rect, r, style, scheme).unwrap();
        assert_eq!(
            p.texture_size,
            [a[7].parse::<u32>().unwrap(), a[8].parse::<u32>().unwrap()]
        );
        assert_eq!(
            p.route,
            if a[9] == "whole" {
                Route::Whole
            } else {
                Route::Split
            }
        );
        count += 1;
    }
    assert_eq!(count, 39);
    assert!(plan([0.25, 0., 44., 24.], 12., Style::Regular, Scheme::Light).is_err());
    assert!(plan([0., 0., 0., 24.], 0., Style::Clear, Scheme::Light).is_err());
}
