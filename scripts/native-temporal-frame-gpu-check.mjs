import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {temporalFrameFixture,replayTemporalFrames} from "./temporal-frame-fixtures.mjs";
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
const native=process.env.LP_NATIVE==="1",server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:true,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const strengthening=process.env.LP_TEMPORAL_STRENGTHENING==="1",fixture=temporalFrameFixture(strengthening);
 const shard=+(process.env.LP_TEMPORAL_SHARD??0),shards=+(process.env.LP_TEMPORAL_SHARDS??1);
 assert.ok(Number.isInteger(shard)&&Number.isInteger(shards)&&shard>=0&&shard<shards&&shards<=8);
 fixture.sequences=fixture.sequences.filter((_,i)=>i%shards===shard);
 const names=fixture.sequences.map(s=>s.name),frames=fixture.sequences.reduce((n,s)=>n+s.frames.length,0);
 // Function body is a standalone test runner using the actual browser exports.
 const r=await page.evaluate(async({fixture,runner})=>{
  const api=await import("/web/index.mjs"),{binary16Bits}=await import("/web/binary16.mjs");
  const a=await navigator.gpu.requestAdapter({powerPreference:"high-performance"});
  const adapter={vendor:a.info.vendor,architecture:a.info.architecture,isFallbackAdapter:a.info.isFallbackAdapter};
  const replay=Function("return ("+runner+")")();
  return {adapter,...await replay(fixture,{...api,binary16Bits},"gpu")};
 },{fixture,runner:replayTemporalFrames.toString()});
 if(native)assert.ok(r.adapter.vendor==="apple"&&!r.adapter.isFallbackAdapter);
 const hash=p=>createHash("sha256").update(readFileSync(new URL("../"+p,import.meta.url))).digest("hex");
 const sources=["web/api-rendering-frame.mjs","web/api-core.mjs","web/backdrop-feedback.mjs","web/native-compositor-gpu.mjs","web/native-compositor.wgsl","web/air-optics.wgsl","web/native-appearance.wgsl",strengthening?"evidence/qualification/native-animation-strengthening-v1/frames.json":"evidence/qualification/native-temporal-frame-v1/fixture.json"];
 const receipt={native,...(shards!==1?{shard,shards,sequences:names}:{}),...r,sourceSHA256:Object.fromEntries(sources.map(p=>[p,hash(p)]))};
 console.log(JSON.stringify({...receipt,residuals:r.residuals.slice(0,8),residualCount:r.residuals.length}));
 if(process.env.LP_TEMPORAL_EVIDENCE)writeFileSync(process.env.LP_TEMPORAL_EVIDENCE,JSON.stringify(receipt,null,2)+"\n");
 assert.equal(r.stats.sequences,names.length);assert.equal(r.stats.frames,frames);assert.equal(r.stats.words,frames*4096);assert.deepEqual(r.residuals,[]);
}finally{await browser?.close();await server.close();}
