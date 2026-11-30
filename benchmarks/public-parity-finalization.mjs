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
export function finalizePublicParity(path,source){
 for(const [before,after] of replacements[path]??[]){
  if(source.split(before).length!==2)throw Error("Nonunique transformation: "+path);
  source=source.replace(before,after);
 }
 return source;
}
