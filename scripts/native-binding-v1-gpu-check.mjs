import assert from "node:assert/strict";
import {chromium} from "playwright";
import {readFile,writeFile} from "node:fs/promises";
import {startServer} from "./serve.mjs";
const native=process.env.LP_NATIVE==="1";
if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Apple silicon required");
const D="evidence/qualification/native-binding-v1/",schemas=JSON.parse(await readFile(D+"schemas.json","utf8"));
const lines=(await readFile(D+"transport.tsv","utf8")).trim().split("\n");
const envelopes=JSON.parse(await readFile(D+"envelope.json","utf8"));
const rows=lines.map((line,i)=>{
 const [layout,expected,tail,fields]=line.split(" "),schema=schemas[layout];
 const words=fields.split(";").map(v=>v.split(",").map(x=>parseInt(x,16)));
 // Route is an explicit synthetic transport test, not inferred native
 // EDR/selection state for legacy payloads. Exercise both predicates.
 const route={bleedPositive:schema.foreground?null:!!(i%2),edrWord:0x3c00};
 return {binding:{layout,fields:Object.fromEntries(schema.fields.map((f,i)=>[f.name,words[i]])),padding:[...Buffer.from(tail,"hex")]},route,expected:[...Buffer.from(expected,"hex")]};
});
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native||process.env.LP_NATIVE_HEADLESS==="1",args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async ({rows,envelopes})=>{
  const {createNativeBindingEvaluatorV1,nativeBindingProgramV1}=await import("/web/index.mjs");
  const e=await createNativeBindingEvaluatorV1();let bytes=0,words=0;
  try{
   for(let j=0;j<rows.length;j+=256){
    const batch=rows.slice(j,j+256),out=await e.pack(batch);
    for(let i=0;i<batch.length;i++){
     const r=batch[i];if(out[i].bytes.some((v,k)=>v!==r.expected[k]))throw Error("native binding GPU byte mismatch "+(j+i));
     const p=nativeBindingProgramV1({...r.route,layout:r.binding.layout});
     if(out[i].program.programId!==p.programId)throw Error("binding program mismatch");
     bytes+=r.expected.length;
    }
   }
   for(let j=0;j<envelopes.length;j+=4096){
    const b=envelopes.slice(j,j+4096),out=await e.envelope(b.map(r=>r[0]));
    for(let i=0;i<b.length;i++){
     if(out[i].some((v,k)=>v!==b[i][1][k]))throw Error("envelope mismatch "+(j+i)+" "+JSON.stringify({query:b[i][0],actual:out[i],expected:b[i][1]}));
     words+=5;
    }
   }
   return {adapter:e.adapter,bindings:rows.length,bytes,envelopeCases:envelopes.length,envelopeWords:words};
  }finally{e.dispose();}
 },{rows,envelopes});
 if(native)assert.ok(result.adapter.vendor==="apple"&&!result.adapter.isFallbackAdapter);
 assert.equal(result.bytes,rows.reduce((n,r)=>n+r.expected.length,0));assert.equal(result.envelopeWords,envelopes.length*5);
 console.log(JSON.stringify({native,...result}));if(process.env.LP_BINDING_EVIDENCE)await writeFile(process.env.LP_BINDING_EVIDENCE,JSON.stringify({native,...result},null,2)+"\n");
}finally{await browser?.close();await server.close();}
