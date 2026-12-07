import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {replayTimeFixture} from "./time-scheduling-fixtures.mjs";
import {binary16Bits as bits} from "../web/binary16.mjs";
import {nativeFiniteBlend} from "../web/compositor.mjs";
const native=process.env.LP_NATIVE==="1";
const fixture=readFileSync(new URL("../evidence/qualification/native-time-scheduling-v1/replay.tsv",import.meta.url));
const rows=[],expected=[];
const clamp=x=>Math.max(0,Math.min(1,x));
// Explicit application-selected transport: a native-replayed animation
// position drives a premultiplied opacity sample. This is a GPU consumer
// parity check, not a claim that SwiftUI selects this optical mapping.
const counts=replayTimeFixture(fixture.toString(),({base,k,target,position})=>{
 if(position===null||k==="pair64"||(base===3&&k!=="scalar32"))return;
 const a=clamp(position[0]/target[0]),source=[a/4,a/2,3*a/4,a].map(bits);
 const destination=[.125,.25,.375,.75].map(bits),destination1=[.0625,.125,.25,.5].map(bits);
 const covered=rows.length%7!==0,mode=rows.length%3===0?"in":"over";
 rows.push({kind:mode==="in"?"blendIn":"blendOver",source,destination,destination1,covered});
 expected.push(nativeFiniteBlend(mode,source,destination,destination1,covered));
});
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:true,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const r=await page.evaluate(async rows=>{
  const {createNativeCompositorEvaluator}=await import("/web/index.mjs"),gpu=await createNativeCompositorEvaluator();
  try{return {adapter:gpu.adapter,values:await gpu.evaluate(rows)};}finally{gpu.dispose();}
 },rows);
 if(native)assert.ok(r.adapter.vendor==="apple"&&!r.adapter.isFallbackAdapter);
 const residuals=[];let words=0;
 assert.equal(r.values.length,expected.length);
 for(let i=0;i<expected.length;i++)for(const c of ["color0","color1"])for(let j=0;j<4;j++){
  if(r.values[i][c][j]!==expected[i][c][j])residuals.push([i,c,j,r.values[i][c][j],expected[i][c][j]]);words++;
 }
 const hash=b=>createHash("sha256").update(b).digest("hex");
 const receipt={native,adapter:r.adapter,counts,rows:rows.length,words,residuals,fixtureSHA256:hash(fixture),reducerSHA256:hash(readFileSync(new URL("../web/backdrop-feedback.mjs",import.meta.url))),shaderSHA256:hash(readFileSync(new URL("../web/native-compositor.wgsl",import.meta.url))),scope:"Explicit CPU animation-position to half attachment transport; independent WGSL blend, not native implicit optical selection or presentation clock."};
 console.log(JSON.stringify({...receipt,residuals:residuals.slice(0,10),residualCount:residuals.length}));
 if(process.env.LP_TIME_EVIDENCE)writeFileSync(process.env.LP_TIME_EVIDENCE,JSON.stringify(receipt,null,2)+"\n");
 assert.equal(residuals.length,0);
}finally{await browser?.close();await server.close();}
