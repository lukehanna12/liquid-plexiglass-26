import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {nativeLumaNotification,nativeRegularCapsuleNotificationBinding,nativeFaceMatrix,nativeRegularCapsuleLatticeBinding} from "../web/index.mjs";
const root=new URL("../evidence/qualification/native-luma-notification/",import.meta.url);
const receipt=JSON.parse(readFileSync(new URL("receipt.json",root)));
test("native notification quantizer preserves every unit lattice threshold",()=>{
 const b=new DataView(new ArrayBuffer(4)),neighbor=(v,d)=>{b.setFloat32(0,v);b.setUint32(0,b.getUint32(0)+d);return b.getFloat32(0);};
 for(let i=0;i<=64;i++)assert.equal(nativeLumaNotification(i/64),i/64);
 for(let i=0;i<64;i++){
  const t=(i+.5)/64;
  assert.equal(nativeLumaNotification(neighbor(t,-1)),i/64);
  assert.equal(nativeLumaNotification(t),(i+1)/64);
  assert.equal(nativeLumaNotification(neighbor(t,1)),(i+1)/64);
 }
 for(const x of [-1,2,NaN,Infinity,"0.5"])assert.throws(()=>nativeLumaNotification(x));
 for(const x of [-1,2,NaN,Infinity,.2])assert.throws(()=>nativeRegularCapsuleNotificationBinding(x,"light"));
 for(const s of ["light","dark"])for(let i=0;i<=64;i++)assert.equal(nativeRegularCapsuleNotificationBinding(i/64,s),nativeRegularCapsuleLatticeBinding(Math.ceil(i/2),s));
});
test("actual native delegate notifications reproduce settled descriptor-derived half rows",()=>{
 for(const [name,hash] of Object.entries(receipt.sourceSHA256))assert.equal(createHash("sha256").update(readFileSync(new URL(name,root))).digest("hex"),hash);
 assert.equal(receipt.runs.length,8);
 let notifications=0,descriptors=0;const lines=[];
 for(const r of receipt.runs){
  assert.deepEqual(r.errors,[]);
  assert.equal(r.modules.QuartzCore,"C57B87A6-283C-3588-87EF-145BBEE8E257");
  assert.equal(r.quantizerCode,"0850a8520101271e0008211e0040261e0890a7520101271e0808211e");
  const n=r.rows.filter(x=>x.site==="delegate"),d=r.rows.filter(x=>x.site==="descriptor");
  notifications+=n.length;descriptors+=d.length;
  assert.ok(n.length>0&&d.length>0);
  const v=Buffer.from(n[0].word,"hex").readFloatLE();
  assert.ok(n.every(x=>x.word===n[0].word));assert.equal(nativeLumaNotification(v),v);
  const b=Buffer.from(d.at(-1).descriptor,"hex"),a=b.readFloatLE(28);
  const expected=nativeFaceMatrix({black:b.readFloatLE(4),white:b.readFloatLE(8),saturation:b.readFloatLE(12),premultipliedFill:[0,1,2].map(i=>Math.fround(b.readFloatLE(16+4*i)*a)).concat(a)}).nativeFaceBinding;
  assert.equal(nativeRegularCapsuleNotificationBinding(v,r.scheme),expected);
  lines.push([r.case,r.scheme,v*64,expected].join(" "));
 }
 assert.equal(notifications,23);assert.equal(descriptors,208);
 assert.equal(lines.join("\n")+"\n",readFileSync(new URL("half-rows.txt",root),"utf8"));
 for(const r of receipt.callbackInspection){
  assert.deepEqual(r.errors,[]);assert.ok(r.rows.every(x=>x.site==="delegate"));
  assert.equal(r.constants.computeRB,"bc96900f7a36cb3f5d6dc5feb27bb23f");
  assert.equal(r.constants.computeG,"a52c431cebe2e63f");
 }
});
