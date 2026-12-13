import fs from "node:fs";
import assert from "node:assert/strict";
import {segmentLensHeldFieldPlanV1 as plan} from "../../web/segment-lens-v1.mjs";
import {binary16Bits} from "../../web/binary16.mjs";
const source=JSON.parse(fs.readFileSync("native-cases.json")),cases=[];
const floats=values=>{const b=Buffer.alloc(values.length*4);values.forEach((x,i)=>b.writeFloatLE(x,i*4));return b;};
for(let k=0;k<source.length;k++){
 const c=source[k],stage=["backdrop","innerCold","backdrop","content","innerWarm"][k%5];
 const raw=Buffer.from(c.draws[0]["vertex/1"],"base64");
 const rect=[raw.readFloatLE(0),raw.readFloatLE(4),raw.readFloatLE(600)-raw.readFloatLE(0),raw.readFloatLE(604)-raw.readFloatLE(4)];
 const p=plan({rect,stage});
 assert.deepEqual(p.size,[c.width,c.height]);assert.deepEqual(p.definedRect,c.scissor);
 const draws=[];
 for(let j=0;j<2;j++){
  const z=c.draws[j],part=p.parts[j],v=Buffer.alloc((j===0?16:15)*40);
  for(let i=0;i<v.length/40;i++){floats([...p.vertices[i],0,0]).copy(v,i*40);for(let h=0;h<4;h++)v.writeUInt16LE(0x3c00,i*40+32+2*h);}
  const old=Buffer.from(z["vertex/1"],"base64");
  for(let i=0;i<v.length/40;i++)assert.deepEqual(v.subarray(i*40,i*40+24),old.subarray(i*40,i*40+24),c.enc+" vertex "+i);
  assert.equal(floats(p.matrix).toString("base64"),Buffer.from(z["vertex/2"],"base64").subarray(0,64).toString("base64"),c.enc+" matrix");
  const u=Buffer.alloc(256);
  floats(part.prefix).copy(u);
  p.profile.forEach((x,i)=>u.writeUInt16LE(binary16Bits(x),208+i*2));
  const oldU=Buffer.from(z["fragment/1"],"base64");
  assert.deepEqual(u.subarray(0,48),oldU.subarray(0,48));assert.deepEqual(u.subarray(208,224),oldU.subarray(208,224));
  const idx=Buffer.alloc(part.indices.length*2);part.indices.forEach((x,i)=>idx.writeUInt16LE(x,i*2));assert.equal(idx.toString("base64"),z.indices);
  draws.push({op:part.op,generic:z.generic,"vertex/1":v.toString("base64"),"vertex/2":floats(p.matrix).toString("base64"),"vertex/3":floats([1,1,0,0,0,0,0,0]).toString("base64"),"fragment/1":u.toString("base64"),indices:idx.toString("base64")});
 }
 cases.push({...c,rect,stage,draws,expected:k<15?"../optical-v14/"+c.expected:c.expected});
}
fs.writeFileSync("cases.json",JSON.stringify(cases,null,2));
console.log("all",cases.length,"generated plans match used native operands");
