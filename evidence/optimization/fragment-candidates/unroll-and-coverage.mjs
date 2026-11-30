// Candidate only: unroll the fixed diamond stencil in original accumulation order.
// Fragment queries with zero coverage need no optical color evaluation.
// Compute queries always retain all original intermediate values.
export function specializeFragment(source,canvas){
 const start=source.indexOf("fn diamondSource("),end=source.indexOf("// AIR no-bleed",start);
 if(start<0||end<0)throw Error("Missing diamond stencil");
 let body="fn diamondSource(center:vec2<f32>,pitch:vec2<f32>,cell:vec2<i32>)->vec4<f32>{\n let p=2.0*pitch/scene.step.xy;\n var out=vec4<f32>(0.0);\n";
 for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++){
  const m=Math.abs(x)+Math.abs(y);if(m>2)continue;
  const w=m===0?"0.10546875":m===1?"0.0902099609375":Math.abs(x)===1&&Math.abs(y)===1?"0.07708740234375":"0.05633544921875";
  body+=" out+="+w+"*pointSource(center+vec2<f32>("+x+".0,"+y+".0)*p,cell);\n";
 }
 body+=" return out;\n}\n";
 const shader=source.slice(0,start)+body+source.slice(end);
 const a="fn evaluateQuery(q:Query)->Result{",b=" let disp=envelope(f.x,q.geometry.z,q.geometry.w);";
 if(shader.split(a).length!==2||shader.split(b).length!==2||canvas.split("evaluateQuery(q)").length!==2)throw Error("Pinned query structure changed");
 return {shader:shader.replace(a,"fn evaluateQueryInternal(q:Query,fragmentOnly:bool)->Result{").replace(b," if(fragmentOnly&&f.x>0.0){return Result(vec4<f32>(f,0.0),vec4<f32>(0.0),vec4<f32>(0.0),bounds);}\n"+b).replace("@compute @workgroup_size(64)","fn evaluateQuery(q:Query)->Result{return evaluateQueryInternal(q,false);}\n\n@compute @workgroup_size(64)"),canvas:canvas.replace("evaluateQuery(q)","evaluateQueryInternal(q,true)")};
}
