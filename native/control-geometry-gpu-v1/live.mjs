import fs from "node:fs";
import {gunzipSync} from "node:zlib";
import {chromium} from "playwright";
import {startServer} from "../../scripts/serve.mjs";
import assert from "node:assert/strict";
const read=p=>JSON.parse(gunzipSync(fs.readFileSync(new URL("../../"+p,import.meta.url))));
const base="evidence/qualification/control-geometry-gpu-v1/";
const cases=["evidence/qualification/control-specialized-geometry-v1/observations.json.gz","evidence/qualification/control-geometry-arithmetic-v2/heldout.json.gz",base+"fresh.json.gz"].flatMap(p=>read(p).cases);
const inputs=cases.flatMap(c=>Array.from({length:768},(_,i)=>({op:c.op,point:[i%32-15.5,Math.floor(i/32)-11.5],halfExtents:c.halfExtents,shapeLanes:c.shapeLanes,normalMatrix:c.normalMatrix,normalBlend:c.normalBlend})));
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:true,args:["--enable-unsafe-webgpu","--use-angle=metal"]});const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async rows=>{
  const {createExplicitSdfImageEvaluatorV1}=await import("/web/index.mjs");
  const e=await createExplicitSdfImageEvaluatorV1();
  try{
   let rejected=false;try{await e.evaluate([{...rows[0],op:99}]);}catch(err){rejected=err instanceof RangeError;}if(!rejected)throw Error("Invalid opcode accepted");
   const a=await e.evaluate(rows),b=await e.evaluate(rows);
   if(!a.every((v,i)=>v===b[i]))throw Error("Repeated batch differs");
   return {adapter:e.adapter,words:Array.from(a)};
  }finally{e.dispose();}
 },inputs);
 const raw=Buffer.from(Uint16Array.from(result.words).buffer),prior=Buffer.from(read(base+"outputs.json.gz")["webgpu-0.bin"],"hex");
 assert.deepEqual(raw,prior);console.log(JSON.stringify({adapter:result.adapter,words:result.words.length,exact:true}));
}finally{await browser?.close();await server.close();}
