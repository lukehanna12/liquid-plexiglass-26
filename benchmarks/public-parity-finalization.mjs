// Reviewed, exact source transformations for evidence-consistent public parity.
const replacements={
  "rust/public.rs": [
    [
      "    air_background: bool,\n}\nimpl Effect {",
      "    air_background: bool,\n    native_face_binding: Option<[[u16; 4]; 3]>,\n}\nimpl Effect {"
    ],
    [
      "            air_background: false,\n        };",
      "            air_background: false,\n            native_face_binding: None,\n        };"
    ],
    [
      "    pub fn rect(&self) -> [f64; 4] {",
      "    /// Host-resolved native half rows. Selection and timing are not inferred.\n    pub fn with_native_face_binding(mut self, words: Option<[[u16; 4]; 3]>) -> Result<Self> {\n        self.native_face_binding = words;\n        self.resolve(Interaction::default())?;\n        Ok(self)\n    }\n    pub fn native_face_binding(&self) -> Option<[[u16; 4]; 3]> {\n        self.native_face_binding\n    }\n    pub fn rect(&self) -> [f64; 4] {"
    ],
    [
      "    pub fn resolve(&self, interaction: Interaction) -> Result<Surface> {\n        let mut s =",
      "    pub fn resolve(&self, interaction: Interaction) -> Result<Surface> {\n        if let Some(words) = self.native_face_binding {\n            return self.glass.surface_with_native_face_binding(\n                self.rect,\n                self.shape,\n                self.context,\n                words,\n                self.air_background,\n            );\n        }\n        let mut s ="
    ],
    [
      "            && self.air_background == other.air_background\n",
      "            && self.air_background == other.air_background\n            && self.native_face_binding == other.native_face_binding\n"
    ]
  ],
  "web/native-interaction.mjs": [
    [
      "backdropScalarsUnchanged:true",
      "backdropScalarsUnchanged:null"
    ]
  ],
  "rust/native_interaction.rs": [
    [
      "    pub overlay_matrix: Option<[f32; 20]>,",
      "    pub overlay_matrix: Option<[f32; 20]>,\n    /// Native measurements include both invariant and changing backdrop scalars.\n    pub backdrop_scalars_unchanged: Option<bool>,"
    ],
    [
      "        overlay_matrix: pressed.then(|| matrix(scheme, 0.08)),",
      "        overlay_matrix: pressed.then(|| matrix(scheme, 0.08)),\n        backdrop_scalars_unchanged: None,"
    ]
  ]
};
const additional={
  "rust/public.rs": [
    [
      "    fn compatible(&self, other: &Self) -> bool {",
      "    /// Explicit no-bleed AIR frame counterpart to WebGPU renderAirFrame.\n    /// Uniforms, capture rectangle and shadow offset are host-resolved.\n    /// Binary coverage at final logical subsamples is portable quadrature,\n    /// not native raster derivatives. Output is already premultiplied.\n    pub fn render_air_frame(\n        &self,\n        source: &crate::air_optics::MipSource,\n        uniforms: &crate::air_optics::Uniforms,\n        viewport: &Viewport,\n        source_rect: [f64; 4],\n        shadow_offset: Vec2,\n    ) -> Result<Vec<Color>> {\n        if self.glass.style == Style::Identity\n            || !finite(&source_rect)\n            || !finite(&shadow_offset)\n            || source_rect[2] <= 0.\n            || source_rect[3] <= 0.\n        {\n            return Err(Error(\"invalid explicit AIR frame\"));\n        }\n        let surface = self.resolve(Interaction::default())?;\n        // Only the coordinate validation uses this one-texel logical extent.\n        // The real optical source is the immutable supplied mip lattice.\n        let extent = Scene::new(\n            1,\n            1,\n            vec![[0.; 4]],\n            [source_rect[0], source_rect[1]],\n            [source_rect[2], source_rect[3]],\n        )?;\n        viewport.validate_precision(&surface, &extent)?;\n        let shifted = Viewport {\n            origin: [\n                viewport.origin[0] + shadow_offset[0],\n                viewport.origin[1] + shadow_offset[1],\n            ],\n            ..*viewport\n        };\n        shifted.validate_precision(&surface, &extent)?;\n        let rate = viewport.density * viewport.magnification;\n        let budget = 1. / rate / 16.;\n        let count = (viewport.samples * viewport.samples) as f64;\n        let mut out = vec![[0.; 4]; viewport.width * viewport.height];\n        let field = |p: Vec2| -> Result<Field> {\n            let local = [p[0] - surface.center[0], p[1] - surface.center[1]];\n            match &self.path {\n                Some(path) => path.field_with_tolerance(local, budget),\n                None => surface.shape.field(local, surface.size),\n            }\n        };\n        for y in 0..viewport.height {\n            for x in 0..viewport.width {\n                for sy in 0..viewport.samples {\n                    for sx in 0..viewport.samples {\n                        let p = [\n                            viewport.origin[0]\n                                + (x as f64 + (sx as f64 + 0.5) / viewport.samples as f64) / rate,\n                            viewport.origin[1]\n                                + (y as f64 + (sy as f64 + 0.5) / viewport.samples as f64) / rate,\n                        ];\n                        let g = field(p)?;\n                        let sd = if shadow_offset == [0.; 2] {\n                            g.distance\n                        } else {\n                            field([p[0] + shadow_offset[0], p[1] + shadow_offset[1]])?.distance\n                        };\n                        let v = source\n                            .evaluate(\n                                crate::air_optics::Point {\n                                    uv: [\n                                        (p[0] - source_rect[0]) / source_rect[2],\n                                        (p[1] - source_rect[1]) / source_rect[3],\n                                    ],\n                                    normal: g.normal,\n                                    distance: g.distance,\n                                    shadow_distance: sd,\n                                    coverage: if g.distance <= 0. { 1. } else { 0. },\n                                    shadow_shape_opacity: 1.,\n                                },\n                                uniforms,\n                            )?\n                            .rgba;\n                        for k in 0..4 {\n                            out[y * viewport.width + x][k] += v[k] / count;\n                        }\n                    }\n                }\n            }\n        }\n        Ok(out)\n    }\n    fn compatible(&self, other: &Self) -> bool {"
    ]
  ],
  "rust/main.rs": [
    [
      "        public::{native_blur_caller, BlurCaller, Scheme, Style},\n    };",
      "        public::{native_blur_caller, BlurCaller, Effect, Glass, PublicShape, Scheme, Style},\n        Viewport,\n    };"
    ],
    [
      "            0 => {\n                let a = &v[1..];\n                assert_eq!(a.len(), 72);",
      "            0 | 3 => {\n                let a = &v[1..73];\n                assert_eq!(a.len(), 72);"
    ],
    [
      "                let o = source.evaluate(p, &u).unwrap();",
      "                if v[0] == 3. {\n                    let b = &v[73..];\n                    assert_eq!(b.len(), 14);\n                    let shape = match b[0] as usize {\n                        0 => PublicShape::Capsule,\n                        1 => PublicShape::Rectangle,\n                        2 => PublicShape::Circle,\n                        _ => panic!(\"AIR frame shape\"),\n                    };\n                    let effect =\n                        Effect::new(\"air\", [0., 0., 32., 24.], Glass::REGULAR, shape).unwrap();\n                    let view = Viewport {\n                        width: b[1] as usize,\n                        height: b[2] as usize,\n                        origin: [b[3], b[4]],\n                        density: b[5],\n                        magnification: b[6],\n                        samples: b[7] as usize,\n                    };\n                    let frame = effect\n                        .render_air_frame(\n                            &source,\n                            &u,\n                            &view,\n                            b[8..12].try_into().unwrap(),\n                            [b[12], b[13]],\n                        )\n                        .unwrap();\n                    let output = frame\n                        .iter()\n                        .flatten()\n                        .map(|x| format!(\"{x:.17}\"))\n                        .collect::<Vec<_>>()\n                        .join(\" \");\n                    println!(\"{output}\");\n                    continue;\n                }\n                let o = source.evaluate(p, &u).unwrap();"
    ]
  ]
};
for(const [path,changes] of Object.entries(additional))replacements[path]=[...(replacements[path]??[]),...changes];
const appearanceChanges={
  "web/index.mjs": [
    [
      "export {nativeButtonAppearance,nativeButtonState} from \"./native-interaction.mjs\";",
      "export {nativeButtonAppearance,nativeButtonState} from \"./native-interaction.mjs\";\nexport {vibrantColorMatrix,buttonVibrantLayer,tintVibrantLayer,keyFillHighlight} from \"./native-appearance.mjs\";\nexport {createNativeAppearanceEvaluator} from \"./native-appearance-gpu.mjs\";"
    ],
    [
      "export const TARGET=\"macOS 26.5.1 / 25F80 / M2 / G14G\";",
      "// Measured realized capsule boundary, not a native layout snapping or luma reduction law.\n// The 32..65 point geometry extension uses 25 retained controls and the resolved notification.\nexport function nativeRegularCapsuleResolvedBinding(size,notification,scheme){\n if(!Array.isArray(size)||size.length!==2||!size.every(x=>Number.isFinite(x)&&x>=32&&x<=320)||![\"light\",\"dark\"].includes(scheme))throw RangeError(\"Unqualified realized capsule geometry\");\n const d=Math.min(...size);\n if(d>65||d>64&&d<64.5)throw RangeError(\"Unqualified realized capsule boundary\");\n const adaptive=nativeRegularCapsuleNotificationBinding(notification,scheme);\n if(d<=64)return adaptive;\n const light=scheme===\"light\",a=Math.fround(.35),rgb=light?a:0;\n return nativeFaceMatrix({white:light?.95:.6,black:light?.5:.2,saturation:1,premultipliedFill:[rgb,rgb,rgb,a]}).nativeFaceBinding;\n}\n// Directly render the strongest bounded material profile without the authored rim.\nexport function nativeRegularCapsuleEffect(options,notification){\n if(!options||options.glass?.style!==\"regular\"||options.glass.isInteractive||options.glass.hasTint||!Array.isArray(options.rect)||options.rect.length!==4)throw RangeError(\"Static untinted Regular capsule required\");\n return glassEffect({...options,shape:\"capsule\",projection:\"air-background\",nativeFaceBinding:nativeRegularCapsuleResolvedBinding(options.rect.slice(2),notification,options.glass.scheme)});\n}\n\nexport const TARGET=\"macOS 26.5.1 / 25F80 / M2 / G14G\";"
    ]
  ],
  "rust/lib.rs": [
    [
      "pub mod native_tint;",
      "pub mod native_tint;\npub mod native_appearance;"
    ]
  ],
  "rust/public.rs": [
    [
      "impl Glass {\n    pub const REGULAR",
      "/// Realized capsule boundary from 25 retained controls. The caller supplies the\n/// notification and realized geometry; the 32..65 point extension is bounded,\n/// not a native layout snapping or backdrop reduction law.\npub fn native_regular_capsule_resolved_binding(\n    size: Vec2,\n    notification: f32,\n    scheme: Scheme,\n) -> Result<[[u16; 4]; 3]> {\n    if !size.into_iter().all(|x| (32. ..=320.).contains(&x)) {\n        return Err(Error(\"unqualified realized capsule geometry\"));\n    }\n    let d = size[0].min(size[1]);\n    if d > 65. || (d > 64. && d < 64.5) {\n        return Err(Error(\"unqualified realized capsule boundary\"));\n    }\n    let adaptive = native_regular_capsule_notification_binding(notification, scheme)?;\n    if d <= 64. {\n        return Ok(adaptive);\n    }\n    let light = scheme == Scheme::Light;\n    let a = 0.35f32;\n    let rgb = if light { a } else { 0. };\n    native_face_words(\n        if light { 0.95 } else { 0.6 },\n        if light { 0.5 } else { 0.2 },\n        1.,\n        [rgb, rgb, rgb, a],\n    )\n}\n\nimpl Glass {\n    pub const REGULAR"
    ],
    [
      "    pub fn native_face_binding(&self)",
      "    /// Direct strongest bounded material profile with no authored rim.\n    /// Refresh the resolved notification after geometry or backdrop state changes.\n    pub fn with_resolved_native_luma(self, notification: f32) -> Result<Self> {\n        if self.shape != PublicShape::Capsule\n            || self.path.is_some()\n            || self.glass.style != Style::Regular\n            || self.glass.interactive\n            || self.glass.has_tint\n        {\n            return Err(Error(\"static untinted Regular capsule required\"));\n        }\n        let words = native_regular_capsule_resolved_binding(\n            [self.rect[2], self.rect[3]],\n            notification,\n            self.glass.scheme,\n        )?;\n        self.with_native_face_binding(Some(words))?\n            .with_air_background(true)\n    }\n    pub fn native_face_binding(&self)"
    ]
  ],
  "rust/main.rs": [
    [
      "fn main() {",
      "fn appearance_contract() {\n    use liquid_plexiglass_26::native_appearance::{\n        key_fill_highlight, vibrant_color_matrix, Highlight, Vibrant,\n    };\n    for line in io::stdin().lock().lines() {\n        let line = line.unwrap();\n        if line.trim().is_empty() {\n            continue;\n        }\n        let v: Vec<f64> = line.split_whitespace().map(|s| s.parse().unwrap()).collect();\n        assert_eq!(v.len(), 40);\n        let (rgba, discarded) = if v[0] == 0. {\n            (\n                vibrant_color_matrix(Vibrant {\n                    source_alpha: v[1],\n                    clamp_limit: v[2],\n                    preserve_hue: v[3] != 0.,\n                    sampled: v[4..8].try_into().unwrap(),\n                    destination: v[8..12].try_into().unwrap(),\n                    matrix: std::array::from_fn(|i| v[12 + i * 5..17 + i * 5].try_into().unwrap()),\n                })\n                .unwrap(),\n                false,\n            )\n        } else {\n            let a = key_fill_highlight(Highlight {\n                fwidth: v[1],\n                field: v[4..8].try_into().unwrap(),\n                key: v[8..12].try_into().unwrap(),\n                fill: v[12..16].try_into().unwrap(),\n                shaping: v[16..20].try_into().unwrap(),\n                key_color: v[20..24].try_into().unwrap(),\n                fill_color: v[24..28].try_into().unwrap(),\n            })\n            .unwrap();\n            (a.rgba, a.discarded)\n        };\n        println!(\n            \"{:.17} {:.17} {:.17} {:.17} {}\",\n            rgba[0],\n            rgba[1],\n            rgba[2],\n            rgba[3],\n            u8::from(discarded)\n        );\n    }\n}\nfn main() {\n    if std::env::args().any(|x| x == \"--appearance-contract\") {\n        appearance_contract();\n        return;\n    }"
    ]
  ]
};
for(const [path,changes] of Object.entries(appearanceChanges))replacements[path]=[...(replacements[path]??[]),...changes];
const compositorChanges={
  "rust/lib.rs": [
    [
      "pub mod native_interaction;\npub mod native_tint;\npub mod native_appearance;",
      "pub mod native_appearance;\npub mod native_interaction;\npub mod native_tint;"
    ]
  ],
  "rust/main.rs": [
    [
      "        let v: Vec<f64> = line.split_whitespace().map(|s| s.parse().unwrap()).collect();",
      "        let v: Vec<f64> = line\n            .split_whitespace()\n            .map(|s| s.parse().unwrap())\n            .collect();"
    ]
  ],
  "web/index.mjs": [
    [
      "export {createNativeAppearanceEvaluator} from \"./native-appearance-gpu.mjs\";",
      "export {createNativeAppearanceEvaluator} from \"./native-appearance-gpu.mjs\";\nexport {createNativeCompositorEvaluator} from \"./native-compositor-gpu.mjs\";"
    ]
  ]
};
for(const [path,changes] of Object.entries(compositorChanges))replacements[path]=[...(replacements[path]??[]),...changes];
export function finalizePublicParity(path,source){
 for(const [before,after] of replacements[path]??[]){
  if(source.split(before).length!==2)throw Error("Nonunique transformation: "+path);
  source=source.replace(before,after);
 }
 return source;
}
