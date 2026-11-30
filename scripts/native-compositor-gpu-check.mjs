import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {compositorCases,compositorExpected} from "./compositor-cases.mjs";
import {mkdir,writeFile} from "node:fs/promises";
const native=process.env.LP_NATIVE==="1";
if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Apple silicon required");
const rows=compositorCases();
// Signed full finite RGB range, subnormal/tie boundaries and exact secondary pass-through.
let seed=0x5d2e7a19;const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
const words=[0,1,2,3,0x3ff,0x400,0x401,0x3800,0x3c00,0x7bff,0x8001,0x83ff,0x8400,0xb800,0xfbff];
const rgb=()=>next()%3?words[next()%words.length]:(next()%0x7c00)|(next()&0x8000),alpha=()=>next()%0x3c01;
for(let i=0;i<2048;i++){
 const s=[rgb(),rgb(),rgb(),alpha()],d=[rgb(),rgb(),rgb(),alpha()],other=[rgb(),rgb(),rgb(),alpha()];
 rows.push([0,...s,...d,0,0,0,0,0,0]);
 rows.push([1,...s,...d,...other,alpha(),Number(i%7!==0)]);
}
const expected=rows.map(compositorExpected),queries=rows.map(r=>({kind:r[0]===0?"first":"second",source:r.slice(1,5),destination:r.slice(5,9),destination1:r.slice(9,13),maskWord:r[13],covered:!!r[14]})),server=await startServer();let browser;
try{
 const path=process.env.LP_BROWSER;
 browser=await chromium.launch({...(path?{executablePath:path}:{channel:"chromium"}),headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async queries=>{
  const {createNativeCompositorEvaluator}=await import("/web/index.mjs"),gpu=await createNativeCompositorEvaluator();
  try{return {adapter:gpu.adapter,values:await gpu.evaluate(queries)};}finally{gpu.dispose();}
 },queries);
 assert.equal(result.values.length,rows.length);
 for(let i=0;i<rows.length;i++)assert.deepEqual([...result.values[i].color0,...result.values[i].color1],expected[i],JSON.stringify({i,query:rows[i]}));
 if(native)assert.ok(result.adapter.vendor==="apple"&&!result.adapter.isFallbackAdapter);
 const report={native,adapter:result.adapter,cases:rows.length,exactWords:rows.length*8,scope:"explicit retained C-stage half-word arithmetic; not native raster or display lineage"};
 await mkdir("benchmark-output",{recursive:true});await writeFile("benchmark-output/native-compositor-"+(native?"apple":"swiftshader")+".json",JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify(report));
}finally{await browser?.close();await server.close();}
