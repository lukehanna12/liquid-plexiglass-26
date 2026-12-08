import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {encodeFixedAttachment,OUTPUT_FORMATS} from "../web/index.mjs";
const dir=new URL("../evidence/qualification/native-output-boundary-v1/",import.meta.url);
const receipt=JSON.parse(readFileSync(new URL("receipt.json",dir)));
const raw=name=>gunzipSync(readFileSync(new URL(name+".bin.gz",dir)));
test("owned Metal attachment successor matches all five fixed targets",()=>{
 let words=0;
 for(const [group,g] of Object.entries(receipt.groups)){
  const src=raw(group+"-input");
  for(const format of OUTPUT_FORMATS){
   const expected=raw(group+"-"+format),actual=Buffer.from(encodeFixedAttachment(src,g.sourceFormat,format));
   assert.equal(createHash("sha256").update(actual).digest("hex"),g.formats[format].sha256,group+" "+format);
   assert.deepEqual(actual,expected,group+" "+format);
   words+=g.formats[format].words;
  }
 }
 assert.equal(words,1899520);
});
test("attachment validation, view offsets and signed zero",()=>{
 const h=Uint8Array.of(0,128,0,0,0,60,0,0);
 assert.deepEqual(encodeFixedAttachment(h,"rgba16Float","rgba16Float"),h);
 const padded=Uint8Array.of(99,...h,99);
 assert.deepEqual(encodeFixedAttachment(padded.subarray(1,9),"rgba16Float","rgba16Float"),h);
 assert.equal(encodeFixedAttachment(new Uint8Array(),"rgba32Float","bgra10XR").length,0);
 for(const f of OUTPUT_FORMATS){
  assert.throws(()=>encodeFixedAttachment(h.subarray(1),"rgba16Float",f),RangeError);
  assert.throws(()=>encodeFixedAttachment(Uint8Array.of(0,124,0,0,0,0,0,0),"rgba16Float",f),RangeError);
  const x=new Uint8Array(16);new DataView(x.buffer).setUint32(0,0x7f800001,true);
  assert.throws(()=>encodeFixedAttachment(x,"rgba32Float",f),RangeError);
 }
 assert.throws(()=>encodeFixedAttachment(h,"bgra8Unorm","rgba16Float"),RangeError);
});
