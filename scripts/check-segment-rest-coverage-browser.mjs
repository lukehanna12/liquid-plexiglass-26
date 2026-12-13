import assert from "node:assert/strict";
import {chromium} from "playwright";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname} from "node:path";
import {gunzipSync} from "node:zlib";
const root=resolve(import.meta.dirname,".."),evidence=resolve(root,"evidence/qualification/control-segment-lens-v22");
const entries=JSON.parse(await readFile(resolve(root,"evidence/qualification/control-segment-lens-v23/cases.json"),"utf8"));
const inactive=JSON.parse(await readFile(resolve(evidence,"cases.json"),"utf8")).map(c=>({...c,...entries.find(r=>r.name===c.name),fixture:22}));
const active=JSON.parse(await readFile(resolve(root,"evidence/qualification/control-segment-lens-v25/cases.json"),"utf8")).map(c=>({...c,fixture:25}));
const cases=[...inactive,...active];
const server=createServer(async(req,res)=>{
 try{
  const p=resolve(root,"."+new URL(req.url,"http://localhost").pathname);
  if(p===resolve(root,"favicon.ico")){res.statusCode=204;res.end();return;}
  if(p===root){res.setHeader("Content-Type","text/html");res.end("<body></body>");return;}
  if(!p.startsWith(root+"/"))throw Error("outside root");
  res.setHeader("Content-Type",[".mjs",".js"].includes(extname(p))?"text/javascript":"application/octet-stream");res.end(await readFile(p));
 }catch(e){console.error(req.url,String(e));res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));let browser;
try{
 browser=await chromium.launch({channel:process.env.LP_CHROME_CHANNEL??"chrome",headless:true,args:["--enable-unsafe-webgpu","--use-angle=metal","--no-sandbox"]});
 const page=await browser.newPage();page.on("requestfailed",r=>console.error("FAILED",r.url(),r.failure()));page.on("console",m=>console.error(m.type(),m.text()));page.on("response",r=>{if(r.status()>=400)console.error("HTTP",r.status(),r.url());});await page.goto("http://127.0.0.1:"+server.address().port);
 const result=await page.evaluate(async cases=>{
  const {createSegmentRestCoverageEvaluatorV1,NativeHalfTexture,renderSegmentRestFiniteV1}=await import("/web/index.mjs");
  const e=await createSegmentRestCoverageEvaluatorV1();
  try{

   let outputs=[];
   for(const c of cases){
    const coverage=await e.evaluate({geometry:c,size:c.size});
    const body=await fetch("/evidence/qualification/control-segment-lens-v"+c.fixture+"/"+c.name+"-before.gz");
    const raw=await new Response(body.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    const root=new NativeHalfTexture(...c.size,new Uint16Array(raw)),r=c;
    const out=renderSegmentRestFiniteV1({...r,root,geometry:c,coverage});
    const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),n=>n.toString(16).padStart(2,"0")).join("");
    outputs.push({name:c.name,coverageSHA256:await hash(coverage),outputSHA256:await hash(out),coverageWords:coverage.length,outputWords:out.length});
   }
   return {adapter:e.adapter,outputs};
  }finally{e.dispose();}
 },cases);
 assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);
 for(const o of result.outputs){const c=cases.find(c=>c.name===o.name);if(c.files.coverage)assert.equal(o.coverageSHA256,c.files.coverage,o.name+" coverage");assert.equal(o.outputSHA256,c.files.after,o.name+" output");}
 console.log(JSON.stringify(result,null,2));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
