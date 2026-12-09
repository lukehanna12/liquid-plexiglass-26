import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {explicitHalfStorageTruncationV1 as trunc} from "../../web/index.mjs";
const root=fileURLToPath(new URL("../../",import.meta.url)),base="evidence/qualification/control-storage-truncation-v1",dir=path.join(root,base);
const read=p=>JSON.parse(gunzipSync(fs.readFileSync(path.join(root,p)))),sha=b=>createHash("sha256").update(b).digest("hex");
const finite=w=>(w&0x7c00)!==0x7c00;
let coverage=Array.from({length:4},()=>new Set()),stats={};
for(const tag of ["fallback","fallback-held"]){
 const rows=read(base+"/"+tag+".json.gz"),s=stats[tag]={cases:rows.length,words:0,truncResiduals:0,nearestEvenResiduals:0,halfUpResiduals:0,midpointResiduals:0,zeroPreservingMidpointResiduals:0,details:[]};
 assert.equal(rows.length,16);
 for(const r of rows){
  assert.equal(r.input,r.a0);assert.equal(r.a0,r.b0);assert.equal(r.a1,r.b1);const a=Buffer.from(r.input,"hex"),b=Buffer.from(r.a1,"hex");assert.equal(a.length,r.width*r.height*8);
  let t={name:r.name,words:a.length/2,truncResiduals:0,nearestEvenResiduals:0,halfUpResiduals:0,midpointResiduals:0,zeroPreservingMidpointResiduals:0};
  for(let j=0;j<a.length;j+=2){const x=a.readUInt16LE(j),y=b.readUInt16LE(j);assert.ok(finite(x));const mid=(x&0xff00)|0x80;
   t.truncResiduals+=Number(trunc(x)!==y);t.nearestEvenResiduals+=Number(((x+127+((x>>8)&1))&0xff00)!==y);t.halfUpResiduals+=Number(((x+128)&0xff00)!==y);t.midpointResiduals+=Number(mid!==y);t.zeroPreservingMidpointResiduals+=Number(((x&0x7fff)===0?x:mid)!==y);
   if(tag==="fallback-held"&&j/2%4===r.lane&&Math.floor(j/8)<r.count)coverage[r.lane].add(x);
  }
  for(const k of Object.keys(t).filter(k=>k!=="name"))s[k]+=t[k];s.details.push(t);
 }
 assert.equal(s.truncResiduals,0);
}
assert.equal(stats.fallback.words,262144);assert.equal(stats["fallback-held"].words,1048576);
assert.deepEqual(coverage.map(s=>s.size),[63488,63488,63488,63488]);
for(const x of [-1,65536,0x7c00,0x7e00,0xfc00,1.5,NaN])assert.throws(()=>trunc(x),RangeError);
const sources=["web/explicit-storage-truncation-v1.mjs","rust/explicit_storage_truncation.rs","tests/control_storage_truncation_v1.rs","evidence/qualification/control-compressed-mesh-v1/CompressionProbe.swift",...fs.readdirSync(dir).filter(p=>p!=="receipt.json").map(p=>base+"/"+p)];
const receipt={stats,coverage:coverage.map(s=>s.size),sourceHashes:Object.fromEntries(sources.map(p=>[p,sha(fs.readFileSync(path.join(root,p)))]))};
const dest=path.join(dir,"receipt.json");if(process.argv.includes("--record"))fs.writeFileSync(dest,JSON.stringify(receipt,null,2)+"\n");else assert.deepEqual(receipt,JSON.parse(fs.readFileSync(dest,"utf8")));
console.log(JSON.stringify({stats:Object.fromEntries(Object.entries(stats).map(([k,{details,...v}])=>[k,v])),coverage:receipt.coverage},null,2));
