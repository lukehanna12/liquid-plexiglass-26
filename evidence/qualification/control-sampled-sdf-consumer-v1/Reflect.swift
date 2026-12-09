import Foundation
import Metal
let device=MTLCreateSystemDefaultDevice()!
let lib=try device.makeLibrary(URL:URL(fileURLWithPath:"/System/Library/Frameworks/QuartzCore.framework/Resources/default.metallib"))
for n in lib.functionNames.sorted() where n.lowercased().contains("scd") || n.lowercased().contains("rsd") || n.lowercased().contains("distance") || n.lowercased().contains("sdf") || n.hasPrefix("Timg") || n.hasPrefix("Vfx") || n.lowercased().contains("variable_blur_vert"){print(n)}
func describeArgument(_ a: MTLArgument)->[String:Any] {
 var r:[String:Any]=["name":a.name,"index":a.index,"type":a.type.rawValue,"access":a.access.rawValue,"active":a.isActive]
 if a.type == .buffer {r["size"]=a.bufferDataSize;r["alignment"]=a.bufferAlignment;r["dataType"]=a.bufferDataType.rawValue
 if let t=a.bufferStructType {r["members"]=t.members.map{["name":$0.name,"offset":$0.offset,"type":$0.dataType.rawValue]}}}
 if a.type == .texture {r["textureType"]=a.textureType.rawValue;r["dataType"]=a.textureDataType.rawValue}
 return r
}
for f in ["TimgA2Xhfcu_Iscd","TimgA2Xhfcu_Irsd","glass_background_no_bleed_lph","glass_background_sdf_no_bleed_lph"]{
 let d=MTLRenderPipelineDescriptor()
 d.vertexFunction=lib.makeFunction(name:f.hasPrefix("Timg") ? "VfxU10Xh":f.contains("_sdf_") ? "sdf_filter_vert_lph":"variable_blur_vert_lph")
 d.fragmentFunction=lib.makeFunction(name:f);d.colorAttachments[0].pixelFormat = .rgba16Float;d.colorAttachments[1].pixelFormat = .rgba16Float
 guard d.vertexFunction != nil && d.fragmentFunction != nil else{print("missing",f);continue}
 let vd=MTLVertexDescriptor()
 let attrs=d.vertexFunction!.vertexAttributes ?? []
 for (j,a) in attrs.enumerated() { print("ATTR",f,a.name,a.attributeIndex,a.attributeType.rawValue,a.isActive)
  let fmt:MTLVertexFormat
  switch a.attributeType {case .float:fmt = .float;case .float2:fmt = .float2;case .float3:fmt = .float3;case .float4:fmt = .float4;case .half:fmt = .half;case .half2:fmt = .half2;case .half3:fmt = .half3;case .half4:fmt = .half4;default: fatalError("Unsupported attribute")}
  vd.attributes[a.attributeIndex].format=fmt;vd.attributes[a.attributeIndex].offset=j*16;vd.attributes[a.attributeIndex].bufferIndex=30
 }
 vd.layouts[30].stride=max(16,attrs.count*16);d.vertexDescriptor=vd
 var ref:MTLRenderPipelineReflection?
 do {let _=try device.makeRenderPipelineState(descriptor:d,options:[.argumentInfo,.bufferTypeInfo],reflection:&ref)
 print(String(data:try JSONSerialization.data(withJSONObject:["fragment":f,"vertex":d.vertexFunction!.name,"fragmentArguments":(ref?.fragmentArguments ?? []).map(describeArgument),"vertexArguments":(ref?.vertexArguments ?? []).map(describeArgument)],options:[.sortedKeys]),encoding:.utf8)!)}
 catch {print("error",f,error)}
}
