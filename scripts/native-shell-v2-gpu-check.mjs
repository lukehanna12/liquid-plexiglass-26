import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {mkdir,writeFile} from "node:fs/promises";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {inputs,project} from "./native-shell-v2-fixtures.mjs";
const native=process.env.LP_NATIVE==="1";
const rows=readFileSync(new URL("../evidence/qualification/native-shell-v2/projected-render.txt",import.meta.url),"utf8").trim().split("\n").map(r=>r.split(" ").map(Number));
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const adapter=await page.evaluate(async()=>{const a=await navigator.gpu.requestAdapter();if(!a)throw Error("WebGPU unavailable");return {vendor:a.info.vendor,architecture:a.info.architecture,isFallbackAdapter:a.info.isFallbackAdapter};});
 let maxError=0,channels=0,nonzero=0;
 for(const [index,row] of inputs.entries()){
  const gpu=await page.evaluate(project,{row,index,backend:"gpu"}),cpu=rows[index].slice(1);
  assert.equal(gpu.length,24);if(gpu.some(v=>v!==0))nonzero++;
  for(let i=0;i<24;i++){const e=Math.abs(cpu[i]-gpu[i]);assert.ok(Number.isFinite(e)&&e<=2e-3,`${index} ${i}: ${e}`);maxError=Math.max(maxError,e);channels++;}
 }
 assert.equal(inputs.length,55);assert.equal(nonzero,rows.filter(r=>r.slice(1).some(v=>v!==0)).length);assert.ok(nonzero>40);
 if(native)assert.ok(adapter.vendor==="apple"&&!adapter.isFallbackAdapter);
 const report={adapter,frames:inputs.length,channels,nonzero,maxError,scope:"Synthetic changing backdrop pixels and explicit material declarations driven by bounded native geometry producers, not native compositor frames."};
 await mkdir("benchmark-output",{recursive:true});await writeFile("benchmark-output/native-shell-v2-gpu.json",JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify(report));
}finally{await browser?.close();await server.close();}
