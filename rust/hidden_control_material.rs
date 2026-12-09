//! Explicit settled hidden SwiftUI material. No active or adaptive appearance selection.
use crate::{
    native_filter::{
        self, Binding, BindingLayoutV1, BindingWordsV1, Inputs, MaterialBindingContextV1, Matrix,
    },
    public::{
        native_material_scalars, ContainerMaterialProfile, NativeMaterialScalars, Scheme, Style,
    },
    Error, Result,
};
#[derive(Clone, Copy, Debug)]
pub struct HiddenControlMaterialV1 {
    pub material: NativeMaterialScalars,
    pub face: Matrix,
    pub bleed: Matrix,
    pub shadow: Matrix,
    pub bleed_darken: bool,
    pub model_shadow_offset: [f64; 2],
    pub model_clamp: f64,
}
fn matrix(white: f32, black: f32, saturation: f32, alpha: f32, white_fill: bool) -> Matrix {
    let c = if white_fill { alpha } else { 0. };
    Matrix {
        white,
        black,
        saturation,
        premultiplied_fill: [c, c, c, alpha],
    }
}
pub fn plan_hidden_control_material_v1(
    style: Style,
    scheme: Scheme,
    local_size: [f64; 2],
    display_scale: f64,
) -> Result<HiddenControlMaterialV1> {
    if style == Style::Identity
        || local_size
            .iter()
            .any(|v| !v.is_finite() || *v <= 0. || *v > 380.)
    {
        return Err(Error(
            "explicit settled hidden SwiftUI material context required",
        ));
    }
    let d = local_size[0].min(local_size[1]);
    let small = d <= 64.;
    let dark = scheme == Scheme::Dark;
    let clear = style == Style::Clear;
    let material = native_material_scalars(
        style,
        scheme,
        ContainerMaterialProfile::Inactive,
        d,
        d,
        display_scale,
    )?;
    let face = if clear {
        if dark {
            matrix(0.8, 0.05, 1., 0.05, true)
        } else {
            matrix(0.95, 0.2, 1., 0.1, true)
        }
    } else if dark {
        if small {
            matrix(0.5, 0.1, 1., 0.25, false)
        } else {
            matrix(0.6, 0.2, 1., 0.35, false)
        }
    } else if small {
        matrix(0.97, 0.8, 1., 0.25, true)
    } else {
        matrix(0.95, 0.5, 1., 0.35, true)
    };
    let bleed = if clear {
        matrix(1., 0.75, 1.2, 0., false)
    } else if dark {
        matrix(0.5, 0., 1., 0., false)
    } else {
        matrix(1., 0.9, 1.2, 0., false)
    };
    let shadow = if clear {
        matrix(1., 0., 1.2, 0.1, false)
    } else if dark {
        matrix(0.5, 0., 1., 0., false)
    } else {
        matrix(1., 0., 1.8, if small { 0.05 } else { 0.12 }, false)
    };
    Ok(HiddenControlMaterialV1 {
        material,
        face,
        bleed,
        shadow,
        bleed_darken: clear || !dark,
        model_shadow_offset: [0., 8.],
        model_clamp: 1.,
    })
}
fn seed(shadow_face_opacity: f64) -> Result<BindingWordsV1> {
    if !(0. ..=1.).contains(&shadow_face_opacity) {
        return Err(Error("explicit resolved shadow face opacity required"));
    }
    let mut bytes = [0u8; 224];
    bytes[156..160].copy_from_slice(&(shadow_face_opacity as f32).to_le_bytes());
    BindingWordsV1::unpack(&bytes, BindingLayoutV1::Base224)
}
pub fn construct_resolved_sampled_background_v1(
    edr: f64,
    q: Inputs,
    scalars: native_filter::BackgroundScalarsV1,
    shadow_face_opacity: f64,
) -> Result<Binding> {
    if q.transform_scale != 1. || q.selected_surface_scale != 0.25 {
        return Err(Error("qualified diagonal base224 context required"));
    }
    native_filter::resolve_background_binding_v1(&seed(shadow_face_opacity)?, edr, q, scalars)
}
pub fn construct_hidden_sampled_control_binding_v1(
    edr: f64,
    q: Inputs,
    style: Style,
    scheme: Scheme,
    local_size: [f64; 2],
    display_scale: f64,
    shadow_face_opacity: f64,
) -> Result<Binding> {
    let p = plan_hidden_control_material_v1(style, scheme, local_size, display_scale)?;
    if q.transform_scale != 1. || q.selected_surface_scale != 0.25 {
        return Err(Error("qualified diagonal base224 context required"));
    }
    let d = local_size[0].min(local_size[1]);
    native_filter::resolve_material_background_binding_v1(
        &seed(shadow_face_opacity)?,
        edr,
        Inputs {
            face: p.face,
            bleed: p.bleed,
            shadow: p.shadow,
            bleed_darken: p.bleed_darken,
            clamp: p.model_clamp,
            resolved_auxiliary_blur_words: Some([0., 0.]),
            ..q
        },
        MaterialBindingContextV1 {
            style,
            scheme,
            profile: ContainerMaterialProfile::Inactive,
            min_dimension: d,
            max_dimension: d,
            display_scale,
        },
    )
}
