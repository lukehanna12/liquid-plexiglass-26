// Replay the full retained numerical witnesses through the implemented JS operator.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {join} from "node:path";
import {nativeHalfAxis,nativeHalfBlendBits} from "../web/half-sampler.mjs";
import {decodeBinary16} from "../web/binary16.mjs";
const oracle=process.argv[2];if(!oracle)throw Error("Pinned Oracle checkout required");
const commit=execFileSync("git",["rev-parse","HEAD"],{cwd:oracle,encoding:"utf8"}).trim();
assert.equal(commit,"9ba14d6e18442cd2b833a64a2983d9783f38d8aa");
const root=join(oracle,"model/primary_evidence/target_gpu");
const read=name=>JSON.parse(execFileSync("python3",["-c","import sys,lzma;sys.stdout.buffer.write(lzma.open(sys.argv[1],'rb').read())",join(root,name+".json.xz")],{maxBuffer:128*1024*1024,timeout:60000}));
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
console.log(JSON.stringify({minimum,axis,eighth,mixed,exhaustive,dyadic,total:minimum+axis+eighth+mixed+exhaustive+dyadic,exact:true,scope:"pinned finite native numerical sampler witnesses"}));
