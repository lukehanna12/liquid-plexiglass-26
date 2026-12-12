import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {binary16Bits,decodeBinary16} from "../web/binary16.mjs";
import {segmentLensDisplacementProfileV1} from "../web/segment-lens-v1.mjs";
const dir=new URL("../evidence/qualification/control-segment-lens-v5/",import.meta.url);
test("explicit native backdrop displacement profile is exact, negative field kept separate",async()=>{
 for(const c of JSON.parse(await readFile(new URL("cases.json",dir)))){
  const g=await readFile(new URL(c.enc+"-geometry.bin",dir)),exp=await readFile(new URL(c.enc+"-native.bin",dir));
  const u=Buffer.from(c.draws[0]["fragment/1"],"base64"),p=Array.from({length:8},(_,i)=>decodeBinary16(u.readUInt16LE(208+i*2)));
  const at=(x,y,k)=>decodeBinary16(g.readUInt16LE(((y*c.width+x)*4+k)*2)),d=(x,y)=>-at(x,y,0);
  const [sx,sy,w,h]=c.scissor;let matches=0,count=0,max=0;
  for(let y=sy;y<sy+h;y++)for(let x=sx;x<sx+w;x++){
   const geometry=[0,1,2,3].map(k=>at(x,y,k)),fwidth=Math.abs(d(x|1,y)-d(x&~1,y))+Math.abs(d(x,y|1)-d(x,y&~1));
   const out=segmentLensDisplacementProfileV1({geometry,fwidth,parameters:p});
   for(let k=0;k<4;k++){const b=exp.readUInt16LE(((y*c.width+x)*4+k)*2);matches+=Number(binary16Bits(out[k])===b);count++;max=Math.max(max,Math.abs(out[k]-decodeBinary16(b)));}
  }
  if(c.enc===42){assert.equal(matches,25984);assert.equal(matches,count);}
  else{assert.equal(matches,24052);assert.equal(count,24128);assert.ok(max<=0.0000152587890625);}
 }
});
