import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {explicitSdfImageCandidateV1 as image} from "../../web/native-field.mjs";
import {binary16Bits,decodeBinary16} from "../../web/binary16.mjs";
const root=fileURLToPath(new URL("../../",import.meta.url)),e=path.join(root,"evidence/qualification/control-specialized-geometry-v1");
const raw=JSON.parse(gunzipSync(fs.readFileSync(path.join(e,"observations.json.gz"))));
assert.equal(raw.cases.length,15);
const hash=b=>createHash("sha256").update(b).digest("hex");
for(const q of raw.textureFunctionZero){const b=Buffer.from(q.raw,"hex");assert.equal(b.length,6144);for(let i=0;i<b.length;i+=2)assert.equal(b.readUInt16LE(i),0x3c00);}
let total=0,errors=[0,0,0,0],signedZero=[0,0,0,0],max=[0,0,0,0],details=[];
for(const c of raw.cases){
 assert.equal(c.a,c.b);const b=Buffer.from(c.a,"hex");
 assert.equal(b.length,c.width*c.height*8);
 const diff=[0,0,0,0],zero=[0,0,0,0],mx=[0,0,0,0];let residuals=[];
 for(let i=0;i<c.width*c.height;i++){
  const x=i%c.width-(c.width-1)/2,y=Math.floor(i/c.width)-(c.height-1)/2;
  const values=image(c.op,[x,y],c.halfExtents,c.shapeLanes,c.normalBlend,c.normalMatrix);
  for(let j=0;j<4;j++){
   const a=b.readUInt16LE(i*8+j*2),w=binary16Bits(values[j]);total++;
   assert.ok(Number.isFinite(decodeBinary16(a)));
   if(a===w)continue;
   if((a&0x7fff)===0&&(w&0x7fff)===0){zero[j]++;signedZero[j]++;continue;}
   const err=Math.abs(decodeBinary16(a)-decodeBinary16(w));diff[j]++;errors[j]++;mx[j]=Math.max(mx[j],err);max[j]=Math.max(max[j],err);
   residuals.push([i,j,w,a]);
  }
 }
 if(c.op===20)assert.deepEqual(diff,[0,0,0,0]);
 details.push({op:c.op,variant:c.variant,words:b.length/2,errors:diff,signedZero:zero,max:mx,nativeHash:hash(b),residuals});
}
const sourceFiles=["web/native-field.mjs","web/binary16.mjs","evidence/qualification/control-explicit-field-producer-v1/geometry-helpers.ll","evidence/qualification/control-explicit-field-producer-v1/geometry-dispatch.ll","evidence/qualification/control-specialized-geometry-v1/observations.json.gz","evidence/qualification/control-specialized-geometry-v1/SpecializeSweep.swift","evidence/qualification/control-specialized-geometry-v1/SpecializeInitial.swift"];
const receipt={cases:15,words:total,errors,signedZero,max,details,sourceHashes:Object.fromEntries(sourceFiles.map(p=>[p,hash(fs.readFileSync(path.join(root,p)))]))};
const receiptPath=path.join(e,"receipt.json");
if(process.argv.includes("--record"))fs.writeFileSync(receiptPath,JSON.stringify(receipt,null,2)+"\n");else assert.deepEqual(receipt,JSON.parse(fs.readFileSync(receiptPath,"utf8")));
console.log(JSON.stringify({cases:receipt.cases,words:total,errors,signedZero,max,exact:total-errors.reduce((a,b)=>a+b,0)-signedZero.reduce((a,b)=>a+b,0)}));
