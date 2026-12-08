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
/**
 * Link only the portable background/appearance closure. The caller supplies
 * lpHostSource(uv:vec2<f32>,z:f32)->vec4<f32>, with the same sampling
 * semantics as its unoptimized transport. No native-half path is substituted.
 * evaluateOpaque requires q.shape.z === 1.0. The host sampler must be
 * pure for the duration of each invocation.
 * The default emits the general closure without arithmetic rewrites.
 * Explicit optimize:true is only for a backend/domain with exact parity evidence.
 */
export function linkPortableFragmentKernels(airSource,appearanceSource,{optimize=false,opaqueOnly=false}={}){
 if(typeof airSource!=="string"||typeof appearanceSource!=="string")throw TypeError("Explicit WGSL sources required");
 const air=declarations(airSource),appearance=declarations(appearanceSource);
 const sample=air.get("sampleAir");
 if(!sample?.startsWith("fn sampleAir(uv:vec2<f32>,z:f32,native:f32)->vec4<f32>{"))throw Error("Portable sampler ABI changed");
 air.set("sampleAir","fn sampleAir(uv:vec2<f32>,z:f32,native:f32)->vec4<f32>{return lpHostSource(uv,z);}");
 if(opaqueOnly&&!optimize)throw RangeError("Opaque specialization requires optimize");
 const roots=opaqueOnly?[]:["evaluate"];
 if(optimize){
  narrowDistribution(air);inlineAppearanceLanes(appearance);
  air.set("evaluateOpaque",opaqueEvaluate(air.get("evaluate")));roots.push("evaluateOpaque");
 }
 return Object.freeze({air:closure(air,roots,"lpAir_"),appearance:closure(appearance,["vibrant","highlight"],"lpAppearance_")});
}
