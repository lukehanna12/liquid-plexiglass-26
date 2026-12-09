import assert from "node:assert/strict";
import {readFileSync,writeFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {replayTemporalFrames} from "./temporal-frame-fixtures.mjs";
import {replayCrossStage} from "./cross-stage-fixtures.mjs";
const native=process.env.LP_NATIVE==="1";
const raw=gunzipSync(readFileSync(new URL("../evidence/qualification/native-cross-stage-v1/fixture.json.gz",import.meta.url)));
const fixture=JSON.parse(raw),sha=b=>createHash("sha256").update(b).digest("hex");
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async ({fixture,runner,chain})=>{
  const api=await import("/web/index.mjs"),{binary16Bits}=await import("/web/binary16.mjs");
  return await (0,eval)("("+chain+")")(fixture,{...api,binary16Bits},"gpu",(0,eval)("("+runner+")"));
 },{fixture,runner:replayTemporalFrames.toString(),chain:replayCrossStage.toString()});
 assert.equal(result.colorWords,1536);assert.equal(result.stats.frames,56);assert.equal(result.stats.words,229376);
 assert.equal(result.outputWords,57344);assert.deepEqual(result.residuals,[]);
 if(native)assert.ok(result.adapter.vendor==="apple"&&!result.adapter.isFallbackAdapter);
 else assert.ok(result.adapter.architecture==="swiftshader"&&result.adapter.isFallbackAdapter);
 const report={native,...result,fixtureSHA256:sha(raw),scriptSHA256:sha(readFileSync(new URL(import.meta.url))),scope:"Resolved public colors, authored source layout and timing, independent GPU optics and final fixed encoder, not an automatic native state producer."};
 if(process.env.LP_CROSS_EVIDENCE)writeFileSync(process.env.LP_CROSS_EVIDENCE,JSON.stringify(report,null,2)+"\n");
 console.log(JSON.stringify(report));
}finally{await browser?.close();await server.close();}
