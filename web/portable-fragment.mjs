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
function opaqueEvaluate(source){
 let s=once(source,"fn evaluate(q:Query)","fn evaluateOpaque(q:Query)");
 s=once(s,"let coverage=q.shape.z;","let coverage=1.0;");
 // The shadow branch is unreachable for full coverage. Keep the
 // arithmetic, validity checks and final coverage mix in the remaining path.
 s=removeBranch(s,"if(coverage<1.0){");
 return s;
}
function unrollDistribution(s){
 const from="for(var i=0u;i<3u;i++){let a=q.weights[i+1u];if(a!=0.0){let lo=q.distances[i];let hi=q.distances[i+1u];if(hi==lo){w-=a*select(0.0,1.0,d>lo);}else{w-=a*sat((d-lo)/(hi-lo));}}}";
 const to=Array.from({length:3},(_,i)=>"{let a=q.weights["+String(i+1)+"u];if(a!=0.0){let lo=q.distances["+String(i)+"u];let hi=q.distances["+String(i+1)+"u];if(hi==lo){w-=a*select(0.0,1.0,d>lo);}else{w-=a*sat((d-lo)/(hi-lo));}}}").join("\n");
 return once(s,from,to);
}
/**
 * Link only the portable background/appearance closure. The caller supplies
 * lpHostSource(uv:vec2<f32>,z:f32)->vec4<f32>, with the same sampling
 * semantics as its unoptimized transport. No native-half path is substituted.
 * evaluateOpaque requires q.shape.z === 1.0. The host sampler must be
 * pure for the duration of each invocation.
 * With optimize:false the same closure is emitted without arithmetic rewrites.
 */
export function linkPortableFragmentKernels(airSource,appearanceSource,{optimize=true,opaqueOnly=false}={}){
 if(typeof airSource!=="string"||typeof appearanceSource!=="string")throw TypeError("Explicit WGSL sources required");
 const air=declarations(airSource),appearance=declarations(appearanceSource);
 const sample=air.get("sampleAir");
 if(!sample?.startsWith("fn sampleAir(uv:vec2<f32>,z:f32,native:f32)->vec4<f32>{"))throw Error("Portable sampler ABI changed");
 air.set("sampleAir","fn sampleAir(uv:vec2<f32>,z:f32,native:f32)->vec4<f32>{return lpHostSource(uv,z);}");
 if(opaqueOnly&&!optimize)throw RangeError("Opaque specialization requires optimize");
 const roots=opaqueOnly?[]:["evaluate"];
 if(optimize){
  air.set("distributionOpaque",unrollDistribution(air.get("distribution")).replace("fn distribution(","fn distributionOpaque("));
  air.set("evaluateOpaque",opaqueEvaluate(air.get("evaluate")).replaceAll("distribution(","distributionOpaque("));roots.push("evaluateOpaque");
 }
 return Object.freeze({air:closure(air,roots,"lpAir_"),appearance:closure(appearance,["vibrant","highlight"],"lpAppearance_")});
}
