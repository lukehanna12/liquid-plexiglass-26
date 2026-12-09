import fs from "node:fs";
import {gunzipSync} from "node:zlib";
import {chromium} from "playwright";
import {startServer} from "../../scripts/serve.mjs";
import assert from "node:assert/strict";
const read=p=>JSON.parse(gunzipSync(fs.readFileSync(new URL("../../"+p,import.meta.url))));
const prior=read("evidence/qualification/control-compressed-mesh-v1/assembly.json.gz").map(r=>r.case);
const fresh=JSON.parse(fs.readFileSync(process.argv[2],"utf8")),cases=[...prior,...fresh];
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:true,args:["--enable-unsafe-webgpu","--use-angle=metal"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async cases=>{
  const {createSampledControlMeshEvaluatorV1}=await import("/web/index.mjs"),e=await createSampledControlMeshEvaluatorV1();
  const failures=[],rows=[];
  try{
   for(const q of [{...cases[0].input,axisScale:[2,1]},{...cases[0].input,profile:"active"},{...cases[0].input,rect:[0.001,0,24,24]}]){
    let rejected=false;try{await e.evaluate(q)}catch(err){rejected=err instanceof RangeError;}if(!rejected)throw Error("invalid geometry admitted");
   }
   for(const c of cases){
    try{
     const [a,b]=await Promise.all([e.evaluate(c.input),e.evaluate(c.input)]);
     if(a.width!==c.width||a.height!==c.height||a.storage!=="lossless-rgba16float"||!a.words.every((v,i)=>v===b.words[i]))throw Error("repetition mismatch");
     rows.push({name:c.name,a:Array.from(a.words),b:Array.from(b.words)});
    }catch(err){failures.push({name:c.name,error:err.message});}
   }
  }finally{e.dispose();}
  let rejected=false;try{await e.evaluate(cases[0].input);}catch{rejected=true;}if(!rejected)throw Error("disposed evaluator accepted request");
  return {adapter:e.adapter,rows,failures};
 },cases);
 fs.mkdirSync(process.argv[3],{recursive:true});
 for(const r of result.rows)for(const k of ["a","b"])fs.writeFileSync(process.argv[3]+"/"+r.name+"-"+k+".bin",Buffer.from(Uint16Array.from(r[k]).buffer));
 const meta={adapter:result.adapter,cases:result.rows.length,failures:result.failures};fs.writeFileSync(process.argv[3]+"/metadata.json",JSON.stringify(meta,null,2));console.log(JSON.stringify(meta));
}finally{await browser?.close();await server.close();}
