//! Explicit hidden identity-scale sampled geometry mesh candidate.
//! Native lossy texture storage is an independent required operation.
use crate::{
    native_sdf_materialize,
    public::{Scheme, Style},
    sampled_control_allocation::{plan_sampled_control_assembly_v2, SampledControlAssemblyV2},
    Error, NativeSdfMaterializer, Result,
};
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SampledCornerCurveV1 {
    Circular,
    Continuous,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SampledControlMeshDrawV1 {
    pub op: u8,
    pub indices: Vec<u16>,
}
#[derive(Clone, Debug)]
pub struct SampledControlMeshV1 {
    pub assembly: SampledControlAssemblyV2,
    pub face_rect: [f64; 4],
    pub half_extents: [f32; 2],
    pub shape_lanes: [f32; 4],
    pub corner_extent: f64,
    pub normal_matrix: [f32; 4],
    pub normal_blend: f32,
    pub vertices: Vec<f32>,
    pub draws: Vec<SampledControlMeshDrawV1>,
    pub clear_color: [f32; 4],
    pub lossy_storage_required: bool,
}
pub fn plan_sampled_control_mesh_v1(
    rect: [f64; 4],
    radius: f64,
    curve: SampledCornerCurveV1,
    style: Style,
    scheme: Scheme,
) -> Result<SampledControlMeshV1> {
    if !rect
        .iter()
        .all(|v| v.is_finite() && (*v * 2.).fract() == 0.)
    {
        return Err(Error(
            "resolved identity-scale half-point geometry required",
        ));
    }
    let [x, y, w, h] = rect;
    let assembly =
        plan_sampled_control_assembly_v2(rect, [w, h], [1., 1.], radius, style, scheme, 2.)?;
    let [tw, th] = assembly.texture_size.map(|v| v as f32);
    let half_extents = [(w / 2.) as f32, (h / 2.) as f32];
    let r = radius.min(w / 2.).min(h / 2.).max(0.01) as f32;
    let (shape_lanes, corner_extent) = native_sdf_materialize(
        NativeSdfMaterializer::Mode4 {
            radius: f64::from(r),
        },
        u8::from(curve == SampledCornerCurveV1::Continuous),
        1.,
        half_extents,
    )?;
    let whole = corner_extent >= f64::from(half_extents[0].max(half_extents[1]));
    let fx = (x - (x - 9.).floor() + 1.) as f32;
    let fy = ((y + h + 9.).ceil() - (y + h) + 1.) as f32;
    let cx = fx + half_extents[0];
    let cy = fy + half_extents[1];
    let ex = fx + 2. * half_extents[0];
    let ey = fy + 2. * half_extents[1];
    let cutx = (corner_extent as f32).min(half_extents[0]);
    let cuty = (corner_extent as f32).min(half_extents[1]);
    let xs = if whole {
        vec![fx - 9., ex + 9.]
    } else {
        vec![fx - 9., fx + cutx, ex - cutx, ex + 9.]
    };
    let ys = if whole {
        vec![fy - 9., ey + 9.]
    } else {
        vec![fy - 9., fy + cuty, ey - cuty, ey + 9.]
    };
    let n = xs.len() as u16;
    let mut vertices = Vec::with_capacity(usize::from(n * n) * 8);
    for y in ys {
        for &x in &xs {
            vertices.extend([
                2. * x / tw - 1.,
                1. - 2. * y / th,
                0.,
                1.,
                x - cx,
                cy - y,
                0.,
                0.,
            ]);
        }
    }
    let draw = |op, cells: &[u16]| SampledControlMeshDrawV1 {
        op,
        indices: cells
            .iter()
            .flat_map(|&a| [a, a + 1, a + n + 1, a + n + 1, a + n, a])
            .collect(),
    };
    let draws = if whole {
        vec![draw(21, &[0])]
    } else {
        vec![draw(21, &[0, 2, 8, 10]), draw(20, &[1, 4, 5, 6, 9])]
    };
    Ok(SampledControlMeshV1 {
        assembly,
        face_rect: [f64::from(fx), f64::from(fy), w, h],
        half_extents,
        shape_lanes,
        corner_extent,
        normal_matrix: [1., 0., 0., 1.],
        normal_blend: 0.,
        vertices,
        draws,
        clear_color: [0.; 4],
        lossy_storage_required: true,
    })
}
