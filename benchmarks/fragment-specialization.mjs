// Candidate only: skip zero-coverage fragment color evaluation.
// Fragment queries with zero coverage need no optical color evaluation.
// Compute queries always retain all original intermediate values.
export function specializeFragment(source,canvas){
 const a="fn evaluateQuery(q:Query)->Result{",b=" let disp=envelope(f.x,q.geometry.z,q.geometry.w);";
 if(source.split(a).length!==2||source.split(b).length!==2||canvas.split("evaluateQuery(q)").length!==2)throw Error("Pinned query structure changed");
 return {shader:source.replace(a,"fn evaluateQueryInternal(q:Query,fragmentOnly:bool)->Result{").replace(b," if(fragmentOnly&&f.x>0.0){return Result(vec4<f32>(f,0.0),vec4<f32>(0.0),vec4<f32>(0.0),bounds);}\n"+b).replace("@compute @workgroup_size(64)","fn evaluateQuery(q:Query)->Result{return evaluateQueryInternal(q,false);}\n\n@compute @workgroup_size(64)"),canvas:canvas.replace("evaluateQuery(q)","evaluateQueryInternal(q,true)")};
}
