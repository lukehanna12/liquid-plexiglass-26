// Replay the full retained numerical witnesses through the implemented JS operator.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {join,resolve} from "node:path";
import {nativeHalfAxis,nativeHalfBlendBits,NativeHalfTexture,NativeHalfMipTexture} from "../web/half-sampler.mjs";
import {decodeBinary16,binary16Bits} from "../web/binary16.mjs";
import {axis as bgraAxis,sampleBGRA8} from "../web/bgra8-sampler.mjs";
if(!process.argv[2])throw Error("Pinned Oracle checkout required");
const oracle=resolve(process.argv[2]);
const commit=execFileSync("git",["rev-parse","HEAD"],{cwd:oracle,encoding:"utf8"}).trim();
assert.equal(commit,"9ba14d6e18442cd2b833a64a2983d9783f38d8aa");
const root=join(oracle,"model/primary_evidence/target_gpu");
const read=name=>{
 const rel="model/primary_evidence/target_gpu/"+name+".json.xz",path=join(root,name+".json.xz");
 const git=(...args)=>execFileSync("git",args,{cwd:oracle,encoding:"utf8"}).trim();
 assert.equal(git("hash-object",path),git("rev-parse",commit+":"+rel),"Pinned source bytes "+name);
 return JSON.parse(execFileSync("python3",["-c","import sys,lzma;sys.stdout.buffer.write(lzma.open(sys.argv[1],'rb').read())",path],{maxBuffer:128*1024*1024,timeout:60000}));
};
function verify(name,coordinateKey,texKey,outKey,patternKey){
 const corpus=read(name);let count=0;
 for(const group of corpus.sets){
  const xy=Buffer.from(group[coordinateKey],"hex"),n=xy.length/8;
  const coords=Array.from({length:n},(_,i)=>[nativeHalfAxis(xy.readFloatLE(i*8),4),nativeHalfAxis(xy.readFloatLE(i*8+4),4)]);
  for(const p of group[patternKey]){
   const tex=Buffer.from(p[texKey],"hex"),actual=Buffer.from(p[outKey],"hex");
   const words=Array.from({length:64},(_,i)=>tex.readUInt16LE(i*2));
   assert.equal(actual.length,n*16);
   for(let i=0;i<n;i++)for(let c=0;c<4;c++){
    const [[a,b,kx],[d,e,ky]]=coords[i];
    const taps=[(d*4+a)*4+c,(d*4+b)*4+c,(e*4+a)*4+c,(e*4+b)*4+c].map(j=>words[j]);
    const v=decodeBinary16(nativeHalfBlendBits(taps,kx,ky));
    if(v!==actual.readFloatLE(i*16+c*4))throw Error("Oracle mismatch "+[name,group.variant,p.name,i,c,v,actual.readFloatLE(i*16+c*4)].join("/"));
    count++;
   }
  }
 }
 return count;
}
const minimum=verify("half_sampler_minimum_support_finite","coordinates_f32x2_le_hex","source_texel_rgba16_le_hex","native_output_f32x4_le_hex","patterns");
const axis=verify("half_sampler_axis_weight_finite","coordinates_f32x2_le_hex","texel_rgba16_le_hex","output_f32x4_le_hex","patterns");
const eighth=verify("half_sampler_eighth_weight_heldout_finite","coordinate_f32x2_le_hex","texel_rgba16_le_hex","native_output_f32x4_le_hex","patterns");
assert.deepEqual([minimum,axis,eighth],[622592,1130496,2327040]);
const mixed=verify("half_sampler_mixed_taps_finite","coordinates_f32x2_le_hex","texture_rgba16_le_hex","observed_output_f32x4_le_hex","patterns");
const exhaustive=verify("half_sampler_exhaustive_weights_finite","coordinate_f32x2_le_hex","texel_rgba16_le_hex","native_output_f32x4_le_hex","patterns");
const dyadic=verify("half_sampler_dyadic_equivariance_finite","coordinate_f32x2_le_hex","texel_rgba16_le_hex","native_output_f32x4_le_hex","cases");
assert.deepEqual([mixed,exhaustive,dyadic],[360448,5283920,3735552]);


// Additional original return-path, explicit LOD, and texture-format witnesses.
// Alternate Float32 return / RGBA32Float are standalone diagnostic arithmetic,
// not an asserted LPH capture or alternate production texture format.
const hex=x=>Buffer.from(x,"hex");
const texture=(w,h,b)=>new NativeHalfTexture(w,h,Array.from({length:b.length/2},(_,i)=>b.readUInt16LE(i*2)));
const same=(got,want,context)=>{if(got!==want)throw Error("Oracle mismatch "+[...context,got,want].join("/"));};
let returnPaths=0,explicitLod=0,formatHalf=0,formatFloat=0,unormHalf=0,unormFloat=0;
for(const row of read("half_sampler_return_coordinate_finite").case_data){
 const t=texture(4,4,hex(row.texture_rgba16_le_hex)),xy=hex(row.coordinates_f32x2_le_hex);
 for(const [mode,h] of Object.entries(row.native_output_f32x4_le_hex)){
  const out=hex(h);assert.equal(out.length,row.sample_count*16);
  for(let i=0;i<row.sample_count;i++){
   let u=xy.readFloatLE(i*8),v=xy.readFloatLE(i*8+4);
   if(mode==="coords16"){u=decodeBinary16(binary16Bits(u));v=decodeBinary16(binary16Bits(v));}
   for(let c=0;c<4;c++){same(t.sample(u,v,c),out.readFloatLE(i*16+c*4),[row.variant,mode,i,c]);returnPaths++;}
  }
 }
}
for(const row of read("explicit_lod_precision_finite").measurements){
 const t=new NativeHalfMipTexture(row.mip_levels.map(l=>texture(l.width,l.height,hex(l.rgba16f_le_hex))));
 const lods=hex(row.lod_f32_le_hex);
 for(const field of ["native_float_f32_le_hex","native_halfpath_f32_le_hex"]){
  const out=hex(row[field]);assert.equal(out.length,row.sample_count*4);
  for(let i=0;i<row.sample_count;i++){same(t.sample(.5,.5,lods.readFloatLE(i*4),0),out.readFloatLE(i*4),[row.variant,field,i]);explicitLod++;}
 }
}
function weighted(b,u,v,c,fmt){
 const [a,z,k]=bgraAxis(u,4),[d,e,l]=bgraAxis(v,4);
 const at=(x,y)=>fmt==="70"?b[(y*4+x)*4+c]:b.readFloatLE(((y*4+x)*4+c)*4);
 const sum=at(a,d)*(256-k)*(256-l)+at(z,d)*k*(256-l)+at(a,e)*(256-k)*l+at(z,e)*k*l;
 return Math.fround(fmt==="70"?Math.floor((sum+2048)/4096)/4080:sum/65536);
}
for(const row of read("format_bilinear_precision_finite").measurements){
 const xy=hex(row.coordinate_f32x2_le_hex);
 for(const [fmt,h] of Object.entries(row.textures)){
  const b=hex(h),out=hex(row.output_f32x4_le_hex[fmt]),t=fmt==="115"?texture(4,4,b):null;
  assert.equal(out.length,row.count*16);
  for(let i=0;i<row.count;i++)for(let c=0;c<4;c++){
   const u=xy.readFloatLE(i*8),v=xy.readFloatLE(i*8+4);
   same(t?t.sample(u,v,c):weighted(b,u,v,c,fmt),out.readFloatLE(i*16+c*4),[row.variant,fmt,i,c]);
   if(t)formatHalf++;else formatFloat++;
  }
 }
}
for(const row of read("linear_sampler_precision_finite").measurements){
 const b=hex(row.texture_rgba8_hex),xy=hex(row.coordinates_f32_le_hex),h=hex(row.observed_halfpath_f32_le_hex),f=hex(row.observed_float32_le_hex);
 assert.equal(h.length,row.sample_count*row.channels_retained*4);assert.equal(f.length,h.length);
 for(let i=0;i<row.sample_count;i++)for(let c=0;c<row.channels_retained;c++){
  const u=xy.readFloatLE(i*8),v=xy.readFloatLE(i*8+4),offset=(i*row.channels_retained+c)*4;
  same(sampleBGRA8(b,4,4,u,v,c),h.readFloatLE(offset),[row.variant,"half",i,c]);unormHalf++;
  same(weighted(b,u,v,c,"70"),f.readFloatLE(offset),[row.variant,"float",i,c]);unormFloat++;
 }
}
assert.deepEqual([returnPaths,explicitLod,formatHalf,formatFloat,unormHalf,unormFloat],[131072,16384,65536,114688,24576,24576]);
const runtimeOperators=minimum+axis+eighth+mixed+exhaustive+dyadic+returnPaths+explicitLod+formatHalf+unormHalf;
const diagnostic=formatFloat+unormFloat;
console.log(JSON.stringify({minimum,axis,eighth,mixed,exhaustive,dyadic,returnPaths,explicitLod,formatHalf,formatFloat,unormHalf,unormFloat,runtimeOperators,diagnostic,total:runtimeOperators+diagnostic,exact:true,scope:"pinned finite numerical sampler witnesses; alternate Float32 formats are diagnostic only"}));
