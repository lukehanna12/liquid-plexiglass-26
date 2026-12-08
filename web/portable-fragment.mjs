// Compile-time linkage of the qualified portable f32 AIR and appearance
// kernels into a host-owned fragment shader. No sampling/precision changes.
// The caller owns textures and supplies lpHostSource(uv,z).
const token=/\b[A-Za-z_]\w*\b/g;
function endBrace(s,open){
 let n=1;for(let i=open+1;i<s.length;i++){if(s[i]==="{")n++;else if(s[i]==="}"&&!--n)return i+1;}
 throw Error("Unclosed WGSL declaration");
}
function declarations(source){
 // Current qualified shader sources contain ordinary line/block comments.
 // Strip comments before finding declarations; never rewrite expressions.
 const s=source.replace(/\/\*[\s\S]*?\*\//g,"").replace(/\/\/[^\n]*/g,"");
 const entries=new Map();
 const pattern=/^(fn|struct|const)\s+([A-Za-z_]\w*)\b/gm;
 for(const m of s.matchAll(pattern)){
  const end=m[1]==="const"?s.indexOf(";",m.index)+1:endBrace(s,s.indexOf("{",m.index));
  if(end<=m.index||entries.has(m[2]))throw Error("Invalid WGSL declaration "+m[2]);
  entries.set(m[2],s.slice(m.index,end));
 }
 return entries;
}
function once(s,from,to){
 if(s.split(from).length!==2)throw Error("Portable fragment ABI changed: "+from);
 return s.replace(from,to);
}
function closure(entries,roots,prefix){
 const names=new Set();
 function visit(name){
  if(names.has(name))return;
  const source=entries.get(name);if(!source)throw Error("Missing portable kernel "+name);
  names.add(name);
  for(const x of source.matchAll(token))if(entries.has(x[0]))visit(x[0]);
 }
 roots.forEach(visit);
 const parts=[...entries].filter(([name])=>names.has(name)).map(([,s])=>s.replace(token,n=>names.has(n)?prefix+n:n));
 return parts.join("\n")+"\n";
}
function removeBranch(source,branch){
 if(source.split(branch).length!==2)throw Error("Portable branch ABI changed: "+branch);
 const start=source.indexOf(branch),end=endBrace(source,start+branch.length-1);
 return source.slice(0,start)+source.slice(end);
}
// Reduce aggregate helper operands without changing arithmetic. The complete
// helper contract is matched; changed contracts fall back to the original.
function narrowDistribution(entries){
 const fn=entries.get("distribution");
 const expected="fn distribution(d:f32,q:Query)->f32{\n var w=q.weights.x;for(var i=0u;i<3u;i++){let a=q.weights[i+1u];if(a!=0.0){let lo=q.distances[i];let hi=q.distances[i+1u];if(hi==lo){w-=a*select(0.0,1.0,d>lo);}else{w-=a*sat((d-lo)/(hi-lo));}}}return w;\n}";
 if(fn!==expected)return;
 const evaluate=entries.get("evaluate");
 const calls=[["distribution(d+offset,q)","distribution(d+offset,q.weights,q.distances)"],["distribution(d+s,q)","distribution(d+s,q.weights,q.distances)"]];
 if(calls.some(([a])=>evaluate?.split(a).length!==2))return;
 if([...entries].some(([name,body])=>name!=="distribution"&&name!=="evaluate"&&/\bdistribution\s*\(/.test(body)))return;
 let body=evaluate;
 for(const [a,b] of calls)body=once(body,a,b);
 if(/\bdistribution\s*\((?!d\+(?:offset|s),q\.weights,q\.distances\))/.test(body))return;
 entries.set("evaluate",body);
 entries.set("distribution",fn.replace("q:Query","weights:vec4<f32>,distances:vec4<f32>").replaceAll("q.weights","weights").replaceAll("q.distances","distances"));
}
function inlineAppearanceLanes(entries){
 if(entries.get("lane")!=="fn lane(q:Query,i:u32)->f32{return q.lanes[i/4u][i%4u];}")return;
 let body=entries.get("vibrant");
 const args=["k","k+1u","k+2u","k+3u","k+4u"];
 if(args.some(t=>body?.split("lane(q,"+t+")").length!==2))return;
 // Preserve the original dynamic loop, dot operation and summation order.
 for(const t of args)body=once(body,"lane(q,"+t+")","q.lanes[("+t+")/4u][("+t+")%4u]");
 entries.set("vibrant",body);
}
function opaqueEvaluate(source){
 let s=once(source,"fn evaluate(q:Query)","fn evaluateOpaque(q:Query)");
 s=once(s,"let coverage=q.shape.z;","let coverage=1.0;");
 // The shadow branch is unreachable for full coverage. Keep the
 // arithmetic, validity checks and final coverage mix in the remaining path.
 s=removeBranch(s,"if(coverage<1.0){");
 s=once(s,"if(coverage>0.0){","{");
 // Same-invocation reuse only. A pure host sampler returns the same value
 // for bit-identical coordinates and LOD; no retained output or cache.
 const inner="let a=sampleAir(q.point.xy+n*offset,z0,q.flags.y);";
 const outer="let b=sampleAir(q.point.xy+n*s,z1,q.flags.y);";
 if(s.split(inner).length===2&&s.split(outer).length===2){
  s=once(s,inner,"let uv0=q.point.xy+n*offset;let a=sampleAir(uv0,z0,q.flags.y);");
  s=once(s,outer,"let uv1=q.point.xy+n*s;var b=a;if(any(bitcast<vec2<u32>>(uv0)!=bitcast<vec2<u32>>(uv1))||bitcast<u32>(z0)!=bitcast<u32>(z1)){b=sampleAir(uv1,z1,q.flags.y);}");
 }
 return s;
}
// Exact guards for the admitted arithmetic. New native work that leaves
// these declarations unchanged inherits this optimization automatically;
// changes to these declarations require requalification, not a guessed rewrite.
const opaqueRgbReference="fn evaluate(q:Query)->Result{\n let d=q.shape.x;let coverage=q.shape.z;let n=vec2<f32>(dot(q.normalMatrix.xy,q.point.zw),dot(q.normalMatrix.zw,q.point.zw));\n var shadow=vec4<f32>(0.0);var face=vec4<f32>(0.0);var diag=vec4<f32>(-1.0,-1.0,-1.0,0.0);\n if(coverage<1.0){\n  let offset=envelope(d+q.blurShadow.w,q.blurShadow.y,q.blurShadow.z);\n  let t=4.0*sat(.25*q.opacity.x*q.shape.y+.5)-2.0;let z=t*t;\n  let w=((((.0029544830322265625*z-.034454345703125)*z+.168212890625)*z-.560546875)*t+.5)*q.shape.w*q.opacity.w;\n  diag.w=w;\n  if(w<EPS&&coverage==0.0){return Result(vec4<f32>(0.0),diag,vec4<f32>(1.0,1.0,0.0,0.0));}\n  var rgb=vec3<f32>(q.shadow0.w,q.shadow1.w,q.shadow2.w);var alpha=q.outer.y;\n  if(q.outer.x>EPS){\n   let z0=lod(q.opacity.y);diag.z=z0;let src=sampleAir(q.point.xy+n*offset,z0,q.flags.y);if(src.a<0.0||src.a>1.0){return Result(vec4<f32>(0.0),diag,vec4<f32>(0.0));}\n   let c=snap(src.rgb/max(src.a,EPS));\n   rgb+=q.outer.x*vec3<f32>(dot(q.shadow0.xyz,c),dot(q.shadow1.xyz,c),dot(q.shadow2.xyz,c));\n   alpha=mix(q.outer.y,1.0,q.outer.x);\n  }\n  shadow=vec4<f32>(rgb,alpha)*w;\n }\n if(coverage>0.0){\n  var src=vec4<f32>(0.0);\n  if(q.holding.y==1.0){\n   let offset=envelope(d,q.lens.x,q.lens.y);let z0=lod(q.blurShadow.x*distribution(d+offset,q));\n   if(z0<0.0){return Result(vec4<f32>(0.0),diag,vec4<f32>(0.0));}\n   diag.x=z0;let a=sampleAir(q.point.xy+n*offset,z0,q.flags.y);if(a.a<0.0||a.a>1.0){return Result(vec4<f32>(0.0),diag,vec4<f32>(0.0));}src=vec4<f32>(snap(a.rgb),a.a);\n   if(q.outer.z>0.0){\n    let s=envelope(d,q.lens.z,q.lens.w);let z1=lod(q.blurShadow.x*distribution(d+s,q));\n    if(z1<0.0){return Result(vec4<f32>(0.0),diag,vec4<f32>(0.0));}\n    diag.y=z1;let b=sampleAir(q.point.xy+n*s,z1,q.flags.y);if(b.a<0.0||b.a>1.0){return Result(vec4<f32>(0.0),diag,vec4<f32>(0.0));}let t=q.outer.z*sat((d-q.outer.w)/(q.holding.x-q.outer.w));\n    src=mix(src,vec4<f32>(snap(b.rgb),b.a),t);\n   }\n  }else{\n   let z0=lod(q.blurShadow.x);diag.x=z0;let a=sampleAir(q.point.xy,z0,q.flags.y);if(a.a<0.0||a.a>1.0){return Result(vec4<f32>(0.0),diag,vec4<f32>(0.0));}src=vec4<f32>(snap(a.rgb),a.a);\n  }\n  let rgb=src.rgb/max(src.a,EPS);\n  let mapped=vec3<f32>(dot(q.face0.xyz,rgb)+q.face0.w,dot(q.face1.xyz,rgb)+q.face1.w,dot(q.face2.xyz,rgb)+q.face2.w);\n  face=vec4<f32>(mix(rgb,mapped,q.opacity.z),1.0);\n  if(q.flags.z==1.0&&q.bleedParameters.w!=0.0){\n   let s=envelope(d,q.bleedParameters.x,q.bleedParameters.y);\n   let b=sampleAir(q.point.xy+n*s,lod(q.bleedParameters.z),q.flags.y);\n   if(b.a<0.0||b.a>1.0){return Result(vec4<f32>(0.0),diag,vec4<f32>(0.0));}\n   let straight=snap(b.rgb/max(b.a,EPS));\n   let mapped=vec3<f32>(dot(q.bleed0.xyz,straight)+q.bleed0.w,dot(q.bleed1.xyz,straight)+q.bleed1.w,dot(q.bleed2.xyz,straight)+q.bleed2.w);\n   let t=sat((d-q.bleedEdge.x)/(q.bleedEdge.y-q.bleedEdge.x));\n   let dark=q.bleedEdge.z*sat(dot(face.rgb,vec3<f32>(0.2125244140625,0.71533203125,0.07208251953125)))+q.bleedEdge.w;\n   let w=dark*dark*t;\n   face=vec4<f32>(mix(face.rgb,mapped,w*w*q.bleedParameters.w),1.0);\n  }\n }\n var m=mix(shadow,face,coverage);\n if(q.holding.z>0.0){\n  var ramp=0.0;if(d<q.holding.w){ramp=1.0;}else if(d<q.output.x){ramp=1.0-(d-q.holding.w)/(q.output.x-q.holding.w);}\n  let alpha=sat(m.a);let candidate=vec4<f32>(q.output.y*m.rgb*alpha/max(m.a,EPS),alpha);\n  m=mix(m,candidate,ramp*q.holding.z);\n }\n if(q.output.z>0.0){\n  var rgb=m.rgb/max(m.a,EPS);\n  if(q.flags.x==1.0){let peak=max(rgb.x,max(rgb.y,rgb.z));if(peak>q.output.z){rgb*=q.output.z/peak;}}\n  else{rgb=clamp(rgb,vec3<f32>(-.75),vec3<f32>(q.output.z));}\n  m=vec4<f32>(rgb*m.a,m.a);\n }\n return Result(vec4<f32>(m.rgb*q.output.w,m.a),diag,vec4<f32>(0.0,1.0,0.0,0.0));\n}";
const packedAppearanceReference="fn vibrant(q:Query)->Output{\n let sampled=q.lanes[1];let dest=q.lanes[2];let rgb=sampled.rgb/max(sampled.a,EPS);\n let v=vec4<f32>(rgb,sampled.a);var m=vec4<f32>(0.0);\n for(var i=0u;i<4u;i++){\n  let k=12u+5u*i;\n  m[i]=dot(vec4<f32>(lane(q,k),lane(q,k+1u),lane(q,k+2u),lane(q,k+3u)),v)+lane(q,k+4u);\n }\n let alpha=sat(m.a)*q.lanes[0].y;var color=m.rgb*alpha;\n let limit=q.lanes[0].z;\n if(limit>0.0){\n  var straight=color/max(alpha,EPS);\n  if(q.lanes[0].w>0.0){let peak=max(straight.r,max(straight.g,straight.b));if(peak>limit){straight*=limit/peak;}}\n  else{straight=clamp(straight,vec3<f32>(-.75),vec3<f32>(limit));}\n  color=straight*alpha;\n }\n return Output(vec4<f32>(color,alpha)+(1.0-alpha)*dest,vec4<f32>(0.0));\n}";
function opaqueRgbEvaluate(source){
  // Contract: pure bounded finite opaque source, finite interpolation t in [0,1].
  let f=once(source,"fn evaluateOpaque(q:Query)","fn evaluateOpaqueRgbSource(q:Query)");
  f=once(f,"var src=vec4<f32>(0.0);","var src=vec3<f32>(0.0);");
  const validA="if(a.a<0.0||a.a>1.0){return Result(vec4<f32>(0.0),diag,vec4<f32>(0.0));}";
  if(f.split(validA).length!==3)throw Error("source alpha ABI");
  f=f.replaceAll(validA,"").replaceAll("src=vec4<f32>(snap(a.rgb),a.a);","src=snap(a.rgb);");
  f=once(f,"if(b.a<0.0||b.a>1.0){return Result(vec4<f32>(0.0),diag,vec4<f32>(0.0));}let t=","let t=");
  f=once(f,"src=mix(src,vec4<f32>(snap(b.rgb),b.a),t);","src=mix(src,snap(b.rgb),t);");
  f=once(f,"let rgb=src.rgb/max(src.a,EPS);","let rgb=src;");
  f=once(f,"let straight=snap(b.rgb/max(b.a,EPS));","let straight=snap(b.rgb);");
  f=once(f,"if(b.a<0.0||b.a>1.0){return Result(vec4<f32>(0.0),diag,vec4<f32>(0.0));}","");
// Bounded holding opacity is in [0,1]; both face and candidate alpha are 1.
  f=once(f,"let alpha=sat(m.a);let candidate=vec4<f32>(q.output.y*m.rgb*alpha/max(m.a,EPS),alpha);","let candidate=vec4<f32>(q.output.y*m.rgb,1.0);");
  f=once(f,"var rgb=m.rgb/max(m.a,EPS);","var rgb=m.rgb;");
  f=once(f,"m=vec4<f32>(rgb*m.a,m.a);","m=vec4<f32>(rgb,m.a);");
  f=once(f,"var shadow=vec4<f32>(0.0);var face=vec4<f32>(0.0);","var shadow=vec3<f32>(0.0);var face=vec3<f32>(0.0);");
  f=once(f,"face=vec4<f32>(mix(rgb,mapped,q.opacity.z),1.0);","face=mix(rgb,mapped,q.opacity.z);");
  f=f.replaceAll("face.rgb","face");
  f=once(f,"face=vec4<f32>(mix(face,mapped,w*w*q.bleedParameters.w),1.0);","face=mix(face,mapped,w*w*q.bleedParameters.w);");
  f=once(f,"let candidate=vec4<f32>(q.output.y*m.rgb,1.0);","let candidate=q.output.y*m;");
  f=once(f,"var rgb=m.rgb;","var rgb=m;");
  f=once(f,"m=vec4<f32>(rgb,m.a);","m=rgb;");
  f=once(f,"vec4<f32>(m.rgb*q.output.w,m.a)","vec4<f32>(m*q.output.w,1.0)");
  const start="diag.y=z1;let uv1=q.point.xy+n*s;";
  const end="src=mix(src,snap(b.rgb),t);";
  const i=f.indexOf(start),j=f.indexOf(end,i)+end.length;
  if(i<0||j<end.length)throw Error("sample branch ABI");
  f=f.slice(0,i)+"diag.y=z1;let t=q.outer.z*sat((d-q.outer.w)/(q.holding.x-q.outer.w));if(t!=0.0){let uv1=q.point.xy+n*s;var b=a;if(any(bitcast<vec2<u32>>(uv0)!=bitcast<vec2<u32>>(uv1))||bitcast<u32>(z0)!=bitcast<u32>(z1)){b=sampleAir(uv1,z1,q.flags.y);}src=mix(src,snap(b.rgb),t);}"+f.slice(j);
  // Nonnegative snapped source RGB and bounded interpolation yield canonical
  // zero or positive RGB, so a zero face opacity makes the matrix irrelevant.
  const matrix="let mapped=vec3<f32>(dot(q.face0.xyz,rgb)+q.face0.w,dot(q.face1.xyz,rgb)+q.face1.w,dot(q.face2.xyz,rgb)+q.face2.w);";
  f=once(f,matrix,"var mapped=vec3<f32>(0.0);if(q.opacity.z!=0.0){mapped=vec3<f32>(dot(q.face0.xyz,rgb)+q.face0.w,dot(q.face1.xyz,rgb)+q.face1.w,dot(q.face2.xyz,rgb)+q.face2.w);}");
  return f;
}
function packedAppearance(entries){
 // Extract the row-layout variant from the same appearance implementation.
 let f=entries.get("vibrant");
 f=once(f,"fn vibrant(q:Query)->Output","fn vibrantRows(sampled:vec4<f32>,dest:vec4<f32>,opacity:f32,limit:f32,preserve:f32,rows:array<vec4<f32>,4>,bias:vec4<f32>)->Output");
 f=once(f,"let sampled=q.lanes[1];let dest=q.lanes[2];","");
 const start=f.indexOf("  let k=12u+5u*i;"),end=f.indexOf("\n }",start);
 if(start<0||end<0)throw Error("Packed matrix loop ABI changed");
 f=f.slice(0,start)+"  m[i]=dot(rows[i],v)+bias[i];"+f.slice(end);
 f=f.replaceAll("q.lanes[0].y","opacity").replaceAll("q.lanes[0].z","limit").replaceAll("q.lanes[0].w","preserve");
 f=once(f,"let limit=limit;","");
 if(/\bq\b/.test(f))throw Error("Packed matrix input ABI changed");
 entries.set("vibrantRows",f);
  entries.set("vibrantDiagonalOpaque","fn vibrantDiagonalOpaque(rgb:vec3<f32>,scale:vec3<f32>,bias:vec3<f32>)->vec3<f32>{\n   let v=vec4<f32>(rgb,1.0);\n   let r=dot(vec4<f32>(scale.x,0.0,0.0,0.0),v)+bias.x;\n   let g=dot(vec4<f32>(0.0,scale.y,0.0,0.0),v)+bias.y;\n   let b=dot(vec4<f32>(0.0,0.0,scale.z,0.0),v)+bias.z;\n   return vec3<f32>(r,g,b);\n  }");
}
/**
 * Link only the portable background/appearance closure. The caller supplies
 * lpHostSource(uv:vec2<f32>,z:f32)->vec4<f32>, with the same sampling
 * semantics as its unoptimized transport. No native-half path is substituted.
 * evaluateOpaque requires q.shape.z === 1.0. The host sampler must be
 * pure for the duration of each invocation.
 * The default emits the general closure without arithmetic rewrites.
 * Explicit optimize:true is only for a backend/domain with exact parity evidence.
 * opaqueRgbSource:true additionally exposes evaluateOpaqueRgbSource: full
 * coverage, pure finite nonnegative RGB source (0..65504), alpha +1, finite
 * intermediate arithmetic, outer/holding interpolation factors in [0,1].
 * packedAppearance:true exposes vibrantRows and vibrantDiagonalOpaque.
 * The latter requires a unit-alpha source/destination, unit opacity, no
 * clamp, identity alpha row, diagonal RGB matrix with zero cross terms,
 * and canonical nonnegative finite RGB, scales and biases in [0,1].
 */
export function linkPortableFragmentKernels(airSource,appearanceSource,{optimize=false,opaqueOnly=false,opaqueRgbSource=false,packedAppearance:pack=false}={}){
 if(typeof airSource!=="string"||typeof appearanceSource!=="string")throw TypeError("Explicit WGSL sources required");
 const air=declarations(airSource),appearance=declarations(appearanceSource);
 const sample=air.get("sampleAir");
 if(!sample?.startsWith("fn sampleAir(uv:vec2<f32>,z:f32,native:f32)->vec4<f32>{"))throw Error("Portable sampler ABI changed");
 air.set("sampleAir","fn sampleAir(uv:vec2<f32>,z:f32,native:f32)->vec4<f32>{return lpHostSource(uv,z);}");
 if(opaqueOnly&&!optimize)throw RangeError("Opaque specialization requires optimize");
 if((opaqueRgbSource||pack)&&!optimize)throw RangeError("Specialization requires optimize");
 if(opaqueRgbSource&&(air.get("evaluate")!==opaqueRgbReference||air.get("snap")!=="fn snap(x:vec3<f32>)->vec3<f32>{return select(x,vec3<f32>(0.0),abs(x)<vec3<f32>(EPS));}"||air.get("sat")!=="fn sat(x:f32)->f32{return clamp(x,0.0,1.0);}"||air.get("EPS")!=="const EPS:f32=1678.0/16777216.0;"))throw Error("Opaque RGB source arithmetic changed; requalification required");
 if(pack&&(appearance.get("vibrant")!==packedAppearanceReference||appearance.get("lane")!=="fn lane(q:Query,i:u32)->f32{return q.lanes[i/4u][i%4u];}"||appearance.get("sat")!=="fn sat(x:f32)->f32{return clamp(x,0.0,1.0);}"||appearance.get("EPS")!=="const EPS:f32=1678.0/16777216.0;"))throw Error("Packed appearance arithmetic changed; requalification required");
 const roots=opaqueOnly?[]:["evaluate"];
 if(optimize){
  narrowDistribution(air);inlineAppearanceLanes(appearance);
  air.set("evaluateOpaque",opaqueEvaluate(air.get("evaluate")));roots.push("evaluateOpaque");
  if(opaqueRgbSource){
   air.set("evaluateOpaqueRgbSource",opaqueRgbEvaluate(air.get("evaluateOpaque")));
   roots.push("evaluateOpaqueRgbSource");
  }
  if(pack)packedAppearance(appearance);
 }
 return Object.freeze({air:closure(air,roots,"lpAir_"),appearance:closure(appearance,["vibrant","highlight",...(pack?["vibrantRows","vibrantDiagonalOpaque"]:[])],"lpAppearance_")});
}
