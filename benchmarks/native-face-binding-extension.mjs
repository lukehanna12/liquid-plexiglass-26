import {readFileSync} from "node:fs";
// Additive explicit native binding extension, no automatic producer inference.
function replace(source,from,to){
 if(source.split(from).length!==2)throw Error("Pinned extension anchor mismatch: "+from.slice(0,70));
 return source.replace(from,to);
}
export function extendWeb(source){
 source=replace(source,'import {resolveRegularMaterial,resolveClearFace}', 'import {resolveRegularMaterial,resolveClearFace,decodeFaceHalfRows}');
 source=replace(source,' a.projection===b.projection&&',' a.nativeFaceBinding===b.nativeFaceBinding&&a.projection===b.projection&&');
 source=replace(source,'blurContext=null,projection="presentation"})','blurContext=null,projection="presentation",nativeFaceBinding=null})');
 source=replace(source,' const context=blurContext===null?null:',` // Explicit host-supplied half rows, not a recovered automatic adaptive producer.
 if(nativeFaceBinding!==null){
  if(glass.style!=="regular"||glass.isInteractive||glass.hasTint)throw RangeError("Native face binding requires static untinted Regular");
  decodeFaceHalfRows(nativeFaceBinding);
 }
 const context=blurContext===null?null:`);
 source=replace(source,'blurContext:context,projection});','blurContext:context,projection,...(nativeFaceBinding===null?{}:{nativeFaceBinding})});');
 source=replace(source,' const rows=m.faceRows??resolveClearFace(glass.scheme);',' const rows=surface.nativeFaceBinding===undefined?m.faceRows??resolveClearFace(glass.scheme):decodeFaceHalfRows(surface.nativeFaceBinding);');
 source=replace(source,'  faceScope:m.faceScope??','  faceScope:surface.nativeFaceBinding!==undefined?"Explicit host-resolved native half rows; selection and material dynamics are host responsibility":m.faceScope??');
 const constructor=readFileSync(new URL("native-face-matrix-web.txt",import.meta.url),"utf8");
 const sparse=replace(constructor,constructor.slice(constructor.indexOf("function faceFloat("),constructor.indexOf("function faceHalfWord(")),"");
 const optimized=replace(sparse,sparse.slice(sparse.indexOf(" const fill=premultipliedFill.map"),sparse.indexOf(" for(let i=0;i<3;i++)matrix")),` const fill=premultipliedFill.map(faceF32),scale=faceF32(1-fill[3]);
 const matrix=nativeAffineMatrix(white,black,saturation).map(x=>faceF32(x*scale));
`);
 return replace(source,"export const TARGET=",'import {nativeAffineMatrix} from "./native-affine.mjs";\nexport {nativeAffineMatrix};\n'+optimized+"\n"+readFileSync(new URL("native-lattice-web.txt",import.meta.url),"utf8")+"\nexport const TARGET=");
}
export function extendRust(source){
 source=replace(source,"impl Glass {",readFileSync(new URL("native-face-matrix-rust.txt",import.meta.url),"utf8")+"\nimpl Glass {");
 return replace(source,'    pub fn surface_with_context(\n',`    /// Explicit host-resolved native half4 face rows for static untinted Regular.
    /// The caller owns selection, geometry validity and feedback timing.
    /// This does not infer native adaptation from backdrop pixels.
    pub fn surface_with_native_face_binding(
        self,
        rect: [f64; 4],
        shape: PublicShape,
        context: Option<BlurContext>,
        face_words: [[u16; 4]; 3],
        air_background: bool,
    ) -> Result<Surface> {
        if self.style != Style::Regular || self.interactive || self.has_tint {
            return Err(Error(
                "native face binding requires static untinted Regular",
            ));
        }
        let mut rows = [[0.; 4]; 3];
        for (i, row) in face_words.into_iter().enumerate() {
            for (j, word) in row.into_iter().enumerate() {
                let exponent = (word >> 10) & 31;
                let mantissa = f64::from(word & 1023);
                if exponent == 31 {
                    return Err(Error("nonfinite face coefficient"));
                }
                let magnitude = if exponent == 0 {
                    mantissa * 2f64.powi(-24)
                } else {
                    (1. + mantissa / 1024.) * 2f64.powi(i32::from(exponent) - 15)
                };
                rows[i][j] = if word & 0x8000 != 0 {
                    -magnitude
                } else {
                    magnitude
                };
            }
        }
        let mut surface =
            self.surface_with_context(rect, shape, Interaction::default(), context)?;
        surface.material.face = if air_background {
            Face::AirBackground { rows }
        } else {
            Face::Regular { rows }
        };
        Ok(surface)
    }
    pub fn surface_with_context(
`);
}
