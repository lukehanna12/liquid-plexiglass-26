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
      "                if v[0] == 3. {\n                    let b = &v[73..];\n                    assert_eq!(b.len(), 14);\n                    let shape = match b[0] as usize {\n                        0 => PublicShape::Capsule,\n                        1 => PublicShape::Rectangle,\n                        2 => PublicShape::Circle,\n                        _ => panic!(\"AIR frame shape\"),\n                    };\n                    let effect = Effect::new(\"air\", [0., 0., 32., 24.], Glass::REGULAR, shape)\n                        .unwrap();\n                    let view = Viewport {\n                        width: b[1] as usize,\n                        height: b[2] as usize,\n                        origin: [b[3], b[4]],\n                        density: b[5],\n                        magnification: b[6],\n                        samples: b[7] as usize,\n                    };\n                    let frame = effect\n                        .render_air_frame(\n                            &source,\n                            &u,\n                            &view,\n                            b[8..12].try_into().unwrap(),\n                            [b[12], b[13]],\n                        )\n                        .unwrap();\n                    let output = frame\n                        .iter()\n                        .flatten()\n                        .map(|x| format!(\"{x:.17}\"))\n                        .collect::<Vec<_>>()\n                        .join(\" \");\n                    println!(\"{output}\");\n                    continue;\n                }\n                let o = source.evaluate(p, &u).unwrap();"
    ]
  ]
};
for(const [path,changes] of Object.entries(additional))replacements[path]=[...(replacements[path]??[]),...changes];
export function finalizePublicParity(path,source){
 for(const [before,after] of replacements[path]??[]){
  if(source.split(before).length!==2)throw Error("Nonunique transformation: "+path);
  source=source.replace(before,after);
 }
 return source;
}
