import {readFileSync} from "node:fs";
export const template=()=>{
 const bytes=Uint8Array.from(readFileSync(new URL("../evidence/oracle/model/primary_evidence/target_gpu/direct_samples/base_uniform.bin",import.meta.url))),d=new DataView(bytes.buffer);
 // Authored nondegenerate bleed and holding intervals on the captured base.
 d.setUint16(48+176,0xc400,true);d.setUint16(48+178,0,true);
 d.setUint16(48+196,0xc400,true);d.setUint16(48+198,0,true);
 return bytes;
};
export function filterInputs(i){
 const face={white:[.7,.8,.95][i],black:[.1,.2,.5][i],saturation:1,premultipliedFill:[0,0,0,.35]};
 const bleed={white:.6,black:.2,saturation:.8,premultipliedFill:[.1,.15,.05,.4]};
 const shadow={white:.9,black:.3,saturation:.7,premultipliedFill:[0,0,0,.5]};
 return {layout:"sdf272",edr:1,sourceDimensions:[[64,64],[128,64],[128,128]][i],transformScale:1,selectedSurfaceScale:.25,blurRadius:4,bleedOpacity:i===2?0:1,bleedBlurRadius:i===1?21:13,shadowOpacity:[.65,.9,0][i],shadowBlurRadius:i===1?13:21,shadowOffset:[[12,4],[5,-13],[-15,6]][i],face,bleed,shadow,bleedDarken:i===1,holdingToneEnabled:i===1,clamp:[1.75,2.5,4][i],gamma:2.2};
}
