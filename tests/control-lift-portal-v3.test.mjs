import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {toolbarHighlightAlpha} from "../web/native-controls.mjs";
import {vibrantColorMatrix} from "../web/native-appearance.mjs";
import {binary16Bits as h,decodeBinary16 as d} from "../web/binary16.mjs";
const e=new URL("../evidence/qualification/control-lift-portal-v3/",import.meta.url);
const receipt=JSON.parse(readFileSync(new URL("receipt.json",e))),hash=b=>createHash("sha256").update(b).digest("hex");
const matrix=u=>Array.from({length:20},(_,i)=>d(u[48+4*(i%5)+Math.floor(i/5)]));
const pix=(b,i)=>Array.from({length:4},(_,k)=>b.readUInt16LE(i*8+2*k)),sent=[0xb400,0x3000,0x3600,0x3800];
test("native fused selector 66/43 is exact for captured toolbar operands and explicit field",()=>{
 const raw=readFileSync(new URL("fused.json",e));assert.equal(hash(raw),receipt.fusedSHA256);
 let words=0,discard=0;
 for(const c of JSON.parse(raw).cases){
  const a=Buffer.from(c.maskHex,"hex"),b=Buffer.from(c.fusedHex,"hex");assert.equal(hash(a),c.maskSHA256);assert.equal(hash(b),c.fusedSHA256);
  for(let i=0;i<128;i++){
   const m=pix(a,i),want=pix(b,i);
   if(m.every((v,k)=>v===sent[k])){assert.deepEqual(want,sent);discard++;continue;}
   const g=vibrantColorMatrix({sourceAlpha:d(m[3]),sampled:c.destination.map(d),matrix:matrix(c.uniform),clampLimit:d(c.uniform[68]),preserveHue:d(c.uniform[69])>0,nativeFiniteAppearance:true}).map(h);
   assert.deepEqual(g,want);words+=4;
  }
 }
 assert.equal(words,5184);assert.equal(discard,1392);
});
test("actual toolbar mesh routes: exact straight masks, bounded corner residuals",()=>{
 const raw=readFileSync(new URL("analytic-alpha.tsv",e));assert.equal(hash(raw),receipt.maskRowsSHA256);
 let n=0,bad=0,straight=0,active=0;
 for(const line of raw.toString().trim().split("\n")){
  const [x,y,k,native,candidate]=line.split("\t").map(Number);
  assert.equal(h(toolbarHighlightAlpha([256.5,208,184.5,36],[x+.5,y+.5])),candidate);
  n++;if(native)active++;if(k===1)straight++;if(native!==candidate){assert.equal(k,0);bad++;}
 }
 assert.deepEqual([n,straight,active,bad],[7600,4902,477,32]);
});
