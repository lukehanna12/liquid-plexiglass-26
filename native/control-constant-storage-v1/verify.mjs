import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {tryConstantHalfStorageBlockV1 as constant} from "../../web/index.mjs";
const root=fileURLToPath(new URL("../../",import.meta.url)),base="evidence/qualification/control-constant-storage-v1",dir=path.join(root,base);
const read=p=>JSON.parse(gunzipSync(fs.readFileSync(path.join(root,p)))),sha=b=>createHash("sha256").update(b).digest("hex");
const rows=read(base+"/constant.json.gz"),coverage=Array.from({length:4},()=>new Set());let words=0,blocks=0;
assert.equal(rows.length,8);
for(const r of rows){
 const {width:w,height:h}=r,out=Buffer.alloc(w*h*8);assert.equal(r.blocks.length,w*h/32);
 for(let i=0;i<r.blocks.length;i++){
  const v=r.blocks[i];assert.equal(v.length,4);if(i<r.covered)v.forEach((x,k)=>coverage[k].add(x));
  const a=Uint16Array.from({length:128},(_,j)=>v[j%4]),b=constant(a);assert.deepEqual(a,b);
  const x=i%(w/8)*8,y=Math.floor(i/(w/8))*4;
  for(let dy=0;dy<4;dy++)for(let dx=0;dx<8;dx++)for(let k=0;k<4;k++)out.writeUInt16LE(b[(dy*8+dx)*4+k],((y+dy)*w+x+dx)*8+k*2);
  blocks++;
 }
 words+=out.length/2;const hash=sha(out);
 for(const k of ["inputHash","a0Hash","a1Hash","b0Hash","b1Hash"])assert.equal(hash,r[k]);
}
assert.equal(words,8388608);assert.equal(blocks,65536);assert.deepEqual(coverage.map(s=>s.size),[63488,63488,63488,63488]);
const asm=read("evidence/qualification/control-compressed-mesh-v1/assembly.json.gz");
let control={blocks:0,identity:0,truncate:0,other:0,constant:0,constantResiduals:0};
for(const r of asm){
 const c=r.case,a=Buffer.from(r.a0,"hex"),b=Buffer.from(r.a1,"hex"),w=c.width,h=c.height;
 for(let y=0;y<h;y+=4)for(let x=0;x<w;x+=8){
  const av=[],bv=[];
  for(let dy=0;dy<4;dy++)for(let dx=0;dx<8;dx++)for(let k=0;k<4;k++){
   const i=((y+dy)*w+x+dx)*8+k*2;av.push(a.readUInt16LE(i));bv.push(b.readUInt16LE(i));
  }
  control.blocks++;const same=av.every((v,i)=>v===bv[i]);if(same)control.identity++;else if(av.every((v,i)=>(v&0xff00)===bv[i]))control.truncate++;else control.other++;
  if(av.every(v=>(v&0x7c00)!==0x7c00)&&constant(Uint16Array.from(av))!==null){control.constant++;control.constantResiduals+=Number(!same);}
 }
}
assert.equal(control.blocks,15232);assert.equal(control.identity,11184);assert.equal(control.truncate,144);assert.equal(control.other,3904);assert.equal(control.constantResiduals,0);
const a=new Uint16Array(128);a[7]=0x8000;assert.equal(constant(a),null);a[2]=0x7e00;assert.throws(()=>constant(a),RangeError);assert.throws(()=>constant(new Uint16Array(127)),RangeError);
const sources=["web/constant-half-storage-block-v1.mjs","rust/constant_half_storage_block.rs","tests/control_constant_storage_v1.rs","evidence/qualification/control-compressed-mesh-v1/CompressionProbe.swift","evidence/qualification/control-compressed-mesh-v1/assembly.json.gz",base+"/constant.json.gz"];
const receipt={words,blocks,coverage:coverage.map(s=>s.size),control,sourceHashes:Object.fromEntries(sources.map(p=>[p,sha(fs.readFileSync(path.join(root,p)))]))};
const dest=path.join(dir,"receipt.json");if(process.argv.includes("--record"))fs.writeFileSync(dest,JSON.stringify(receipt,null,2)+"\n");else assert.deepEqual(receipt,JSON.parse(fs.readFileSync(dest,"utf8")));
console.log(JSON.stringify({words,blocks,coverage:receipt.coverage,control}));
