import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {spatialFrameFixtures,feedbackFrameFixtures} from "./spatial-frame-fixtures.mjs";
import {createHash} from "node:crypto";
import {readFileSync,writeFileSync} from "node:fs";
const native=process.env.LP_NATIVE==="1",server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:true,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const shard=+(process.env.LP_SPATIAL_SHARD??0),shards=+(process.env.LP_SPATIAL_SHARDS??1);
 assert.ok(Number.isInteger(shard)&&Number.isInteger(shards)&&shard>=0&&shard<shards&&shards<=53);
 const cases=[...spatialFrameFixtures(),...feedbackFrameFixtures(),...feedbackFrameFixtures(true)].filter((_,i)=>i%shards===shard);
 const r=await page.evaluate(async cases=>{
  const {AirMipSource,Glass,glassEffect,renderAirFrame}=await import("/web/index.mjs");
  const {binary16Bits}=await import("/web/binary16.mjs");
  const a=await navigator.gpu.requestAdapter({powerPreference:"high-performance"});
  const adapter={vendor:a.info.vendor,architecture:a.info.architecture,isFallbackAdapter:a.info.isFallbackAdapter};
  let words=0,frames=0;const residuals=[],surface=glassEffect({rect:[0,0,64,4],glass:Glass.regular});
  for(const c of cases){
   const [src,...sources]=c.sources.map(words=>AirMipSource.fromHalfWords([{width:32,height:32,words}]));
   const stages=c.stages.map(s=>{
    const mapping={rect:[0,0,64,4],sdfRect:s.sdfRect};
    if(["vibrant","backdrop","highlight","mask"].includes(s.kind))return {kind:s.kind,uniform:Uint16Array.from(s.uniform),normal:s.normal,mapping,coverage:s.coverage,scissor:s.scissor};
    return {bytes:Uint8Array.from(s.bytes),edrWord:binary16Bits(s.edr),bleedPositive:s.bleedPositive,mapping,scissor:s.scissor,...(s.captureCurrent?{captureCurrent:s.captureCurrent}:{sourceIndex:s.sourceIndex??0})};
   });
   const got=await renderAirFrame(surface,src,null,{width:c.width??64,height:c.height??4,density:(c.width??64)/64,samples:1},{sourceRect:[-96,-14,256,32],backend:"gpu",finiteSpatial:{initial:Uint16Array.from(c.initial),sources,stages,retainStages:true}});
   if(got.backend!=="gpu")throw Error("Unexpected CPU fallback");
   for(let i=0;i<stages.length;i++){const g=got.stageWords[i],w=c.stages[i].want;
    for(let k=0;k<w.length;k++)if(g[k]!==w[k])residuals.push([c.name,i,k,g[k],w[k]]);
    words+=w.length;
   }
   const final=Array.from(got.rgba,binary16Bits),want=c.stages.at(-1).want;
   if(final.some((v,i)=>v!==want[i]))throw Error("Final attachment mismatch "+c.name);
   frames++;
  }
  return {adapter,words,frames,residuals};
 },cases);
 if(native)assert.ok(r.adapter.vendor==="apple"&&!r.adapter.isFallbackAdapter);
 const hash=n=>createHash("sha256").update(readFileSync(new URL("../web/"+n,import.meta.url))).digest("hex");
 const receipt={native,shard,shards,cases:cases.map(c=>c.name),...r,sourceSHA256:Object.fromEntries(["api-core.mjs","native-compositor-gpu.mjs","native-compositor.wgsl","air-optics.wgsl","native-appearance.wgsl","native-appearance.mjs"].map(n=>[n,hash(n)]))};
 console.log(JSON.stringify({...receipt,residuals:r.residuals.slice(0,12),residualCount:r.residuals.length}));
 if(process.env.LP_SPATIAL_EVIDENCE)writeFileSync(process.env.LP_SPATIAL_EVIDENCE,JSON.stringify(receipt,null,2)+"\n");
 assert.equal(r.frames,cases.length);assert.equal(r.words,cases.reduce((s,c)=>s+c.stages.length*(c.width??64)*(c.height??4)*4,0));assert.equal(r.residuals.length,0);
}finally{await browser?.close();await server.close();}
