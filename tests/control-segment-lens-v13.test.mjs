import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const dir=new URL("../evidence/qualification/control-segment-lens-v13/",import.meta.url);
const read=p=>readFileSync(new URL(p,dir));
test("authored Metal geometry and profile exactly match native shader specializations",()=>{
 const receipt=JSON.parse(read("receipt.json"));let words=0,live=0,signed=0;
 assert.equal(receipt.length,11);
 for(const r of receipt){
  const a=read(r.encoder+"-geometry.bin"),b=read(r.encoder+"-authored.bin");
  assert.deepEqual(a,b);assert.equal(a.length,r.scissorWords*2);
  const c=read(r.encoder+"-native.bin"),d=read(r.encoder+"-authored-profile.bin");
  assert.deepEqual(c,d);assert.equal(c.length,r.scissorWords*2);
  words+=r.scissorWords;live+=r.liveResidual;signed+=r.liveSignedZeroResidual;
 }
 assert.equal(words,348480);assert.equal(live-signed,1337);
 assert.equal(JSON.parse(read("54-adverse.json")).length,1337);
});
