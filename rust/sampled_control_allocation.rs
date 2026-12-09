//! Bounded allocation extent, not a native texture origin or vertex payload.
use crate::{
    hidden_control_material::{plan_hidden_control_material_v1, HiddenControlMaterialV1},
    public::{Scheme, Style},
    sampled_control_assembly::SampledControlRouteV1,
    Error, Result,
};
#[derive(Clone, Copy, Debug)]
pub struct SampledControlAssemblyV2 {
    pub texture_size: [u32; 2],
    pub expanded_integer_extent: [u32; 2],
    pub route: SampledControlRouteV1,
    pub radius: f64,
    pub corner_extent: f64,
    pub appearance: HiddenControlMaterialV1,
}
pub fn plan_sampled_control_assembly_v2(
    rect: [f64; 4],
    local_size: [f64; 2],
    axis_scale: [f64; 2],
    radius: f64,
    style: Style,
    scheme: Scheme,
    display_scale: f64,
) -> Result<SampledControlAssemblyV2> {
    let lattice = |v: f64, n: f64| v.is_finite() && v.abs() <= 32768. && (v * n).fract() == 0.;
    if display_scale != 2.
        || style == Style::Identity
        || !rect.into_iter().all(|v| lattice(v, 32.))
        || !local_size
            .into_iter()
            .all(|v| lattice(v, 2.) && v > 0. && v <= 380.)
        || !axis_scale
            .into_iter()
            .all(|v| lattice(v, 8.) && (0.375..=3.125).contains(&v))
        || !radius.is_finite()
        || radius < 0.
        || rect[2] != local_size[0] * axis_scale[0]
        || rect[3] != local_size[1] * axis_scale[1]
    {
        return Err(Error(
            "resolved dyadic axis-aligned hidden control required",
        ));
    }
    let [x, y, w, h] = rect;
    let [sx, sy] = axis_scale;
    let expanded_integer_extent = [
        ((x + w + 9. * sx).ceil() - (x - 9. * sx).floor() + 2.) as u32,
        ((y + h + 17. * sy).ceil() - (y - 9. * sy).floor() + 2.) as u32,
    ];
    let texture_size = expanded_integer_extent.map(|v| 64 * v.div_ceil(64));
    let radius = radius.min(local_size[0].min(local_size[1]) / 2.);
    let corner_extent = radius * 1.528665;
    let route = if corner_extent >= local_size[0].max(local_size[1]) / 2. {
        SampledControlRouteV1::Whole
    } else {
        SampledControlRouteV1::Split
    };
    let appearance = plan_hidden_control_material_v1(style, scheme, local_size, display_scale)?;
    Ok(SampledControlAssemblyV2 {
        texture_size,
        expanded_integer_extent,
        route,
        radius,
        corner_extent,
        appearance,
    })
}
