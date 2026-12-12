// Host-independent WGSL integration transformations with exact-parity gates.
// No native constants, field arithmetic, sampling lattice or stored pixels.
// Explicit host contracts: each concrete sampler implements the same pure
// source operation with a caller-provided LOD bias; shared fragment targets
// must have identical invocations and independent original hardware blending.
const identifier=/^[A-Za-z_][A-Za-z_0-9]*$/;
function name(value){
 if(typeof value!=="string"||!identifier.test(value)||value.startsWith("__"))throw TypeError("Invalid WGSL identifier");
 return value;
}
function once(source,from,to){
 if(source.split(from).length!==2)throw Error("Portable host linkage contract changed: "+from);
 return source.replace(from,()=>to);
}
function bodyEnd(source,open){
 let depth=1;
 for(let i=open+1;i<source.length;i++){
  if(source[i]==="{")depth++;
  if(source[i]==="}"&&!--depth)return i+1;
 }
 throw Error("Unclosed portable WGSL function");
}
function callArguments(source,start){
 let depth=0,args=[],from=start;
 for(let i=start;i<source.length;i++){
  const c=source[i];
  if(c==="("||c==="[")depth++;
  if(c===")"||c==="]"){
   if(c===")"&&depth===0){args.push(source.slice(from,i));return {args,end:i+1};}
   depth--;
  }
  if(c===","&&depth===0){args.push(source.slice(from,i));from=i+1;}
 }
 throw Error("Unclosed portable sampler call");
}
/** Add source-specialized AIR evaluators derived from the current linked
 * closure. The source and original evaluator are never removed. A concrete
 * sampler must be equivalent to lpHostSource for the admitted source route.
 * The caller selects a specialization only when that invariant holds.
 * Arithmetic and diagnostics are derived from the current evaluator.
 * Explicit texture-backed source contract only: arbitrary analytic source
 * functions may be reassociated by GPU compilers. Qualify the actual source
 * and backend against the generic evaluator; do not infer admission from
 * mathematical purity or from a source name.
 */
export function specializePortableFragmentSources(source,variants,{sourceContract}={}){
 if(sourceContract!=="opaque-rgb-texture")throw Error("Concrete source specialization requires an admitted opaque-rgb-texture contract");
 if(typeof source!=="string"||!Array.isArray(variants)||!variants.length)throw TypeError("Expected linked WGSL and source variants");
 const bridge="fn lpAir_sampleAir(uv:vec2<f32>,z:f32,native:f32)->vec4<f32>{return lpHostSource(uv,z);}";
 if(source.split(bridge).length!==2)throw Error("Portable sampler bridge ABI changed; requalification required");
 const signature="fn lpAir_evaluateOpaqueRgbSource(q:lpAir_Query)->lpAir_Result",start=source.indexOf(signature);
 if(start<0||source.indexOf(signature,start+1)>=0)throw Error("Missing unique portable opaque RGB evaluator");
 const open=source.indexOf("{",start),original=source.slice(start,bodyEnd(source,open));
 if(/\bbias\b/.test(original))throw Error("Portable bias parameter collision; requalification required");
 const used=new Set();
 const generated=variants.map(v=>{
  const fn=name(v.name),sample=name(v.sampler);
  if(used.has(fn)||new RegExp("\\b"+fn+"\\b").test(source))throw Error("Duplicate portable source specialization "+fn);
  used.add(fn);
  let next=once(original,signature,"fn "+fn+"(q:lpAir_Query,bias:f32)->lpAir_Result");
  let offset=0,count=0;
  const needle="lpAir_sampleAir(";
  while(true){
   const at=next.indexOf(needle,offset);if(at<0)break;
   const {args,end}=callArguments(next,at+needle.length);
   if(args.length!==3||args[2].trim()!=="q.flags.y")throw Error("Portable sampler ABI changed; requalification required");
   // Preserve original operands and addition order, including parentheses
   // of any newly introduced compound LOD expression.
   const call=/^[A-Za-z_][A-Za-z_0-9]*\(/.exec(args[1]);
   const atomic=/^[A-Za-z_][A-Za-z_0-9]*$/.test(args[1])||
    (call&&callArguments(args[1],call[0].length).end===args[1].length);
   const lod=atomic?args[1]:"("+args[1]+")";
   const replacement=sample+"("+args[0]+","+lod+"+bias)";
   next=next.slice(0,at)+replacement+next.slice(end);offset=at+replacement.length;count++;
  }
  if(!count||/\blpAir_sampleAir\s*\(/.test(next))throw Error("Portable sampler specialization incomplete");
  return next;
 });
 return once(source,original,original+"\n"+generated.join("\n"));
}
/** Share a fragment color computation across its original single-target
 * entry point and a multi-target entry point. Every target receives the
 * same unquantized vec4. Hardware retains its own target format and blend.
 * Only use when rasterization, invocation inputs and coverage are identical.
 */
export function sharePortableFragmentOutputs(source,{outputType,outputs,fragments}){
 if(typeof source!=="string"||!Array.isArray(outputs)||outputs.length<2||outputs.length>8||!Array.isArray(fragments)||!fragments.length)throw TypeError("Invalid shared fragment output contract");
 const type=name(outputType),fields=outputs.map(name);
 if(new Set(fields).size!==fields.length)throw Error("Duplicate fragment output field");
 const entries=fragments.map(f=>({entry:name(f.entry),input:name(f.input),wrapperInput:name(f.wrapperInput??f.input),inputType:name(f.inputType),color:name(f.color),shared:name(f.shared)}));
 if(entries.some(f=>f.wrapperInput==="c"))throw Error("Shared wrapper input collision");
 const newNames=[type,...entries.flatMap(f=>[f.color,f.shared])];
 if(new Set(newNames).size!==newNames.length||newNames.some(n=>new RegExp("\\b"+n+"\\b").test(source)))throw Error("Shared fragment name collision");
 for(const f of entries)source=once(source,"@fragment\nfn "+f.entry+"("+f.input+":"+f.inputType+")->@location(0) vec4<f32>{","fn "+f.color+"("+f.input+":"+f.inputType+")->vec4<f32>{");
 source+="\nstruct "+type+"{"+fields.map((n,i)=>"@location("+i+") "+n+":vec4<f32>,").join("")+"}\n";
 for(const f of entries)source+="@fragment fn "+f.entry+"("+f.wrapperInput+":"+f.inputType+")->@location(0) vec4<f32>{return "+f.color+"("+f.wrapperInput+");}\n";
 for(const f of entries)source+="@fragment fn "+f.shared+"("+f.wrapperInput+":"+f.inputType+")->"+type+"{let c="+f.color+"("+f.wrapperInput+");return "+type+"("+fields.map(()=>"c").join(",")+");}\n";
 return source;
}
