import assert from "node:assert/strict";
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
const native=process.env.LP_NATIVE==="1";
const dir=new URL("../evidence/qualification/",import.meta.url);
const fixture=readFileSync(new URL("native-display-present-v1/fixture.bin",dir));
const tone=readFileSync(new URL("native-display-edr-v1/consumer.bin",dir));
const sha=b=>createHash("sha256").update(b).digest("hex");
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async ({fixture64,tone64})=>{
  const {createReferenceWhiteToneMapEvaluator,createFixedAttachmentEncoder,OUTPUT_FORMATS}=await import("/web/index.mjs");
  const fixture=Uint8Array.from(atob(fixture64),c=>c.charCodeAt(0)),tone=Uint8Array.from(atob(tone64),c=>c.charCodeAt(0));
  const v=new DataView(tone.buffer),a=await createReferenceWhiteToneMapEvaluator(),b=await createFixedAttachmentEncoder();
  let toneWords=0,uniqueWords=0;
  try{
   for(let seed=0;seed<2;seed++)for(let phase=0;phase<2;phase++){
    const start=(seed*2+phase)*24576,source=fixture.slice(start,start+8192),s=new DataView(source.buffer),rows=[];
    for(let k=12;k<16;k++){
     const offset=((seed*383+phase*71+k*13)%768)*92,x=Array.from({length:20},(_,j)=>v.getFloat32(offset+j*4,true));
     rows.push({rgb:x.slice(0,3),state:x.slice(3)});
    }
    const rgb=await a.evaluate(rows);toneWords+=rgb.length*3;
    for(let k=12;k<16;k++)for(let y=0;y<4;y++)for(let x=k*4;x<k*4+4;x++){
     const p=(y*64+x)*16;rgb[k-12].forEach((c,j)=>s.setFloat32(p+j*4,c,true));s.setFloat32(p+12,1,true);
    }
    if(source.some((v,i)=>v!==fixture[start+i]))throw Error("Tone producer source mismatch");
    let p=start+8192;
    for(const fmt of OUTPUT_FORMATS){
     const out=await b.encode(source,"rgba32Float",fmt);
     if(out.some((v,i)=>v!==fixture[p+i]))throw Error("Drawable output mismatch "+fmt+" "+seed+"/"+phase);
     p+=out.length;uniqueWords+=2048;
    }
    if(p!==start+24576)throw Error("fixture extent");
   }
   return {toneAdapter:a.adapter,encoderAdapter:b.adapter,toneWords,uniqueWords};
  }finally{a.dispose();b.dispose();}
 },{fixture64:fixture.toString("base64"),tone64:tone.toString("base64")});
 assert.equal(result.toneWords,48);assert.equal(result.uniqueWords,40960);
 if(native)for(const adapter of [result.toneAdapter,result.encoderAdapter])assert.ok(adapter.vendor==="apple"&&!adapter.isFallbackAdapter);
 const report={native,...result,observedWords:983040,fixtureSHA256:sha(fixture),consumerSHA256:sha(tone),scriptSHA256:sha(readFileSync(new URL(import.meta.url))),toneShaderSHA256:sha(readFileSync(new URL("../web/reference-white-tone-map.wgsl",import.meta.url))),encoderShaderSHA256:sha(readFileSync(new URL("../web/output-encoding.wgsl",import.meta.url))),scope:"20 unique source/format groups repeated in 480 owned drawable submissions; independent WGSL composition of 16 resolved tone rows and fixed encoder. Not physical display pixels."};
 if(process.env.LP_PRESENT_EVIDENCE)writeFileSync(process.env.LP_PRESENT_EVIDENCE,JSON.stringify(report,null,2)+"\n");
 console.log(JSON.stringify(report));
}finally{await browser?.close();await server.close();}
