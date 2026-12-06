import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {blendFixtures} from "./compositor-lineage-blend-fixtures.mjs";
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
const native=process.env.LP_NATIVE==="1",cases=blendFixtures(),server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:true,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const r=await page.evaluate(async cases=>{
  const {createNativeCompositorEvaluator}=await import("/web/index.mjs"),gpu=await createNativeCompositorEvaluator();
  let words=0,residuals=[];
  try{
   let states=cases.map(([name,stages])=>({name,stages,dst:stages[0].map(r=>r.destination),secondary:stages[0].map(r=>r.secondary)}));
   for(let i=0;i<4;i++){
    const rows=states.flatMap(s=>s.stages[i].map(r=>({kind:r.mode==="over"?"blendOver":"blendIn",source:r.source,destination:s.dst[r.pixel],destination1:s.secondary[r.pixel],covered:r.covered})));
    const got=await gpu.evaluate(rows);let p=0;
    for(const s of states)for(const r of s.stages[i]){
     const v=got[p++];
     for(let k=0;k<4;k++){
      if(v.color0[k]!==r.want[k])residuals.push([s.name,i,r.pixel,k,v.color0[k],r.want[k]]);
      if(v.color1[k]!==s.secondary[r.pixel][k])residuals.push([s.name,i,r.pixel,k+4,v.color1[k],s.secondary[r.pixel][k]]);
     }
     s.dst[r.pixel]=v.color0;words+=8;
    }
   }
   return {adapter:gpu.adapter,words,residuals};
  }finally{gpu.dispose();}
 },cases);
 if(native)assert.ok(r.adapter.vendor==="apple"&&!r.adapter.isFallbackAdapter);
 const receipt={native,cases:cases.length,...r,shaderSHA256:createHash("sha256").update(readFileSync(new URL("../web/native-compositor.wgsl",import.meta.url))).digest("hex")};
 console.log(JSON.stringify({...receipt,residuals:r.residuals.slice(0,10),residualCount:r.residuals.length}));
 if(process.env.LP_BLEND_EVIDENCE)writeFileSync(process.env.LP_BLEND_EVIDENCE,JSON.stringify(receipt,null,2)+"\n");
 assert.equal(r.words,287744);assert.equal(r.residuals.length,0);
}finally{await browser?.close();await server.close();}
