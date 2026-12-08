import assert from "node:assert/strict";
import {chromium} from "playwright";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {createHash} from "node:crypto";
import {startServer} from "./serve.mjs";
const native=process.env.LP_NATIVE==="1";
const shard=process.env.LP_CONTROL_SHARD===undefined?null:Number(process.env.LP_CONTROL_SHARD),shards=Number(process.env.LP_CONTROL_SHARDS??10);
if(!Number.isInteger(shards)||shards<1||shards>203||shard!==null&&(!Number.isInteger(shard)||shard<0||shard>=shards||native))throw Error("Invalid control integration shard");
if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Apple silicon required");
const root="evidence/qualification/native-control-integration-v1/";
const rows=JSON.parse(readFileSync(root+"frames.json")),trace=JSON.parse(readFileSync(root+"trace.json"));
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();
 await page.route(server.url+"/scripts/native-control-integration-v1-frames.mjs",r=>r.fulfill({contentType:"text/javascript",body:readFileSync("scripts/native-control-integration-v1-frames.mjs","utf8")}));
 await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async({rows,trace,shard,shards})=>{
  const lp=await import("/web/index.mjs"),{integrationFrames}=await import("/scripts/native-control-integration-v1-frames.mjs"),{createControlSolidEvaluator}=await import("/web/control-gpu.mjs");
  const g=await createControlSolidEvaluator(),adapter=g.adapter;g.dispose();
  let max=0,frames=0,channels=0,ordinal=0;const unique=new Set(),routes=new Set(),frameIds=[];
  await integrationFrames(lp,rows,trace,async(l,v,source,bindings,tag)=>{
   const id=ordinal++;if(shard!==null&&id%shards!==shard)return;frameIds.push(id);
   const a=await lp.renderNativeControlFrame(l,null,v,{backend:"cpu",source,bindings});
   const b=await lp.renderNativeControlFrame(l,null,v,{backend:"gpu",source,bindings});
   if(a.length!==48||b.length!==48)throw Error("Unexpected frame shape");
   unique.add(JSON.stringify([...b]));routes.add(tag.route);
   for(let j=0;j<48;j++){const e=Math.abs(a[j]-b[j]);if(!Number.isFinite(e)||e>2e-4)throw Error(JSON.stringify({tag,j,e,a:a[j],b:b[j]}));max=Math.max(max,e);channels++;}
   frames++;
  });
  return {adapter,frames,channels,totalFrames:ordinal,shard,shards,frameIds,routes:[...routes],distinctFrames:unique.size,maxAbsoluteError:max};
 },{rows,trace,shard,shards});
 const ids=Array.from({length:203},(_,i)=>i).filter(i=>shard===null||i%shards===shard);
 assert.equal(result.totalFrames,203);assert.deepEqual(result.frameIds,ids);assert.equal(result.frames,ids.length);assert.equal(result.channels,48*ids.length);
 if(shard===null){assert.equal(result.routes.length,12);assert.ok(result.distinctFrames>=50);}
 if(native){assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);}
 const files=[root+"frames.json",root+"trace.json","scripts/native-control-integration-v1-frames.mjs","scripts/native-control-integration-v1-gpu-check.mjs","web/native-controls.mjs","web/backdrop-feedback.mjs","web/control-gpu.mjs","web/control-solids.wgsl"];
 const sourceSHA256=Object.fromEntries(files.map(p=>[p,createHash("sha256").update(readFileSync(p)).digest("hex")]));
 const report={native,...result,sourceSHA256,scope:"Independent GPU projection, actual active mixed-spring black field with explicit white/fill; not native framebuffer or draw/source identity"};
 mkdirSync("benchmark-output",{recursive:true});writeFileSync("benchmark-output/native-control-integration-v1-gpu.json",JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify(report));
}finally{await browser?.close();await server.close();}
