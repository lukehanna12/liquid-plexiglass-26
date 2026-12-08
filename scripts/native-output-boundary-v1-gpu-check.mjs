import assert from "node:assert/strict";
import {readFileSync,writeFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
const native=process.env.LP_NATIVE==="1";
const dir=new URL("../evidence/qualification/native-output-boundary-v1/",import.meta.url);
const receipt=readFileSync(new URL("receipt.json",dir));
const groups=JSON.parse(receipt).groups;
const sha=b=>createHash("sha256").update(b).digest("hex");
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async groups=>{
  const {createFixedAttachmentEncoder,OUTPUT_FORMATS}=await import("/web/index.mjs");
  const enc=await createFixedAttachmentEncoder(),hashes={};
  const hex=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join("");
  try{
   for(const [name,g] of Object.entries(groups)){
    const input=Uint8Array.from(atob(g.input),c=>c.charCodeAt(0));
    hashes[name]={};
    for(const format of OUTPUT_FORMATS)hashes[name][format]=await hex(await enc.encode(input,g.sourceFormat,format));
   }
   let invalid=false;try{await enc.encode(Uint8Array.of(0,124,0,0,0,0,0,0),"rgba16Float","rgba16Float");}catch{invalid=true;}
   if(!invalid)throw Error("Nonfinite input accepted");
   if((await enc.encode(new Uint8Array(),"rgba32Float","bgra10XR")).length)throw Error("Empty input");
  }finally{enc.dispose();}
  let disposed=false;try{await enc.encode(new Uint8Array(),"rgba32Float","bgra10XR");}catch{disposed=true;}
  if(!disposed)throw Error("Disposed encoder accepted input");
  return {adapter:enc.adapter,hashes};
 },Object.fromEntries(Object.entries(groups).map(([name,g])=>[name,{sourceFormat:g.sourceFormat,input:gunzipSync(readFileSync(new URL(name+"-input.bin.gz",dir))).toString("base64")}])));
 let words=0;
 for(const [name,g] of Object.entries(groups))for(const [format,f] of Object.entries(g.formats)){
  assert.equal(result.hashes[name][format],f.sha256,name+" "+format);words+=f.words;
 }
 assert.equal(words,1899520);
 if(native)assert.ok(result.adapter.vendor==="apple"&&!result.adapter.isFallbackAdapter);
 const report={native,adapter:result.adapter,words,residuals:0,receiptSHA256:sha(receipt),shaderSHA256:sha(readFileSync(new URL("../web/output-encoding.wgsl",import.meta.url))),runtimeSHA256:sha(readFileSync(new URL("../web/output-color.mjs",import.meta.url))),scriptSHA256:sha(readFileSync(new URL(import.meta.url))),scope:"Explicit finite source attachment to owned offscreen target, not active-display routing."};
 if(process.env.LP_OUTPUT_EVIDENCE)writeFileSync(process.env.LP_OUTPUT_EVIDENCE,JSON.stringify(report,null,2)+"\n");
 console.log(JSON.stringify(report));
}finally{await browser?.close();await server.close();}
