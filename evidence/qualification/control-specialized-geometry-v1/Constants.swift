import Foundation
import Metal
let d=MTLCreateSystemDefaultDevice()!
let l=try d.makeLibrary(URL:URL(fileURLWithPath:"/System/Library/Frameworks/QuartzCore.framework/Resources/default.metallib"))
for n in ["fixed_frag_lph_cph","fixed_vert_lph_spc","fixed_frag_lph_cpf"] {
 guard let f=l.makeFunction(name:n) else{print("missing",n);continue}
 print(n)
 for c in f.functionConstantsDictionary.values.sorted(by:{$0.index<$1.index}){print(c.index,c.name,c.type.rawValue,c.required)}
}
