//! Bounded hidden identity-scale sampled control assembly plan.
//! Not a private vertex payload or automatic native uniform producer.
use crate::{
    public::{
        native_material_scalars, ContainerMaterialProfile, NativeMaterialScalars, Scheme, Style,
    },
    Error, Result,
};
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SampledControlRouteV1 {
    Whole,
    Split,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct SampledControlAssemblyV1 {
    pub rect: [f64; 4],
    pub integer_extent: [u32; 2],
    pub texture_size: [u32; 2],
    pub radius: f64,
    pub corner_extent: f64,
    pub route: SampledControlRouteV1,
    pub material: NativeMaterialScalars,
}
pub fn plan_sampled_control_assembly_v1(
    rect: [f64; 4],
    radius: f64,
    style: Style,
    scheme: Scheme,
) -> Result<SampledControlAssemblyV1> {
    if rect
        .iter()
        .any(|x| !x.is_finite() || x.abs() > 32768. || (*x * 2.).fract() != 0.)
        || rect[2] <= 0.
        || rect[3] <= 0.
        || rect[2] > 380.
        || rect[3] > 380.
        || !radius.is_finite()
        || radius < 0.
        || style == Style::Identity
    {
        return Err(Error(
            "resolved half-point rectangle and hidden control context required",
        ));
    }
    let [x, y, w, h] = rect;
    let integer_extent = [
        ((x + w).ceil() - x.floor()) as u32,
        ((y + h).ceil() - y.floor()) as u32,
    ];
    let texture_size = [
        64 * ((integer_extent[0] + 20).div_ceil(64)),
        64 * ((integer_extent[1] + 28).div_ceil(64)),
    ];
    let d = w.min(h);
    let radius = radius.min(d / 2.);
    let corner_extent = radius * 1.528665;
    let route = if corner_extent >= w.max(h) / 2. {
        SampledControlRouteV1::Whole
    } else {
        SampledControlRouteV1::Split
    };
    let material =
        native_material_scalars(style, scheme, ContainerMaterialProfile::Inactive, d, d, 2.)?;
    Ok(SampledControlAssemblyV1 {
        rect,
        integer_extent,
        texture_size,
        radius,
        corner_extent,
        route,
        material,
    })
}
