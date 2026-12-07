import {test} from "node:test";
import assert from "node:assert/strict";
import {AirMipSource,Glass,glassEffect,renderAirFrame} from "../web/index.mjs";
import {binary16Bits} from "../web/binary16.mjs";
import {spatialFrameFixtures} from "../scripts/spatial-frame-fixtures.mjs";
test("ordinary AIR frame: original source to ordered native half attachment",async()=>{
 const cases=spatialFrameFixtures(),surface=glassEffect({rect:[0,0,64,4],glass:Glass.regular});
 let n=0;
 for(const c of cases){
  const [src,...sources]=c.sources.map(words=>AirMipSource.fromHalfWords([{width:32,height:32,words}]));
  const stages=c.stages.map(s=>({sourceIndex:s.sourceIndex,bytes:Uint8Array.from(s.bytes),edrWord:binary16Bits(s.edr),bleedPositive:s.bleedPositive,mapping:{rect:[0,0,64,4],sdfRect:s.sdfRect},scissor:s.scissor}));
  const got=await renderAirFrame(surface,src,null,{width:64,height:4,samples:1},{sourceRect:[-96,-14,256,32],backend:"cpu",finiteSpatial:{initial:Uint16Array.from(c.initial),sources,stages,retainStages:true}});
  assert.deepEqual(Array.from(got.rgba,binary16Bits),c.stages.at(-1).want,c.name);
  for(let i=0;i<stages.length;i++){assert.deepEqual(Array.from(got.stageWords[i]),c.stages[i].want,c.name+"/"+i);n+=got.stageWords[i].length;}
 }
 assert.equal(n,71680);assert.equal(cases.length,28);
});
import {feedbackFrameFixtures} from "../scripts/spatial-frame-fixtures.mjs";
test("ordinary AIR frame: live recapture, native appearance and mask composition",async()=>{
 const cases=[...feedbackFrameFixtures(),...feedbackFrameFixtures(true)],surface=glassEffect({rect:[0,0,64,4],glass:Glass.regular});
 let n=0;
 for(const c of cases){
  const src=AirMipSource.fromHalfWords([{width:32,height:32,words:c.sources[0]}]);
  const stages=c.stages.map(s=>{
   const mapping={rect:[0,0,64,4],sdfRect:s.sdfRect};
   if(["vibrant","backdrop","highlight","mask"].includes(s.kind))return {kind:s.kind,uniform:Uint16Array.from(s.uniform),normal:s.normal,mapping,coverage:s.coverage,scissor:s.scissor};
   return {bytes:Uint8Array.from(s.bytes),edrWord:binary16Bits(s.edr),bleedPositive:s.bleedPositive,mapping,scissor:s.scissor,...(s.captureCurrent?{captureCurrent:s.captureCurrent}:{sourceIndex:0})};
  });
  const got=await renderAirFrame(surface,src,null,{width:c.width,height:c.height,density:c.width/64,samples:1},{sourceRect:[-96,-14,256,32],backend:"cpu",finiteSpatial:{initial:Uint16Array.from(c.initial),stages,retainStages:true}});
  for(let i=0;i<stages.length;i++){assert.deepEqual(Array.from(got.stageWords[i]),c.stages[i].want,c.name+"/"+i);n+=got.stageWords[i].length;}
 }
 assert.equal(n,263168);assert.equal(cases.length,25);
});
