import assert from "node:assert/strict";
import {chromium} from "playwright";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname} from "node:path";
const root=resolve(import.meta.dirname,".."),base="/evidence/qualification/control-segment-lens-v35/",cases=JSON.parse(await readFile(root+base+"cases.json"));
const server=createServer(async(req,res)=>{
 try{
  const p=resolve(root,"."+new URL(req.url,"http://localhost").pathname);
  if(p===root){res.setHeader("Content-Type","text/html");res.end("<body></body>");return;}
  if(!p.startsWith(root+"/"))throw Error("outside root");
  res.setHeader("Content-Type",[".mjs",".js"].includes(extname(p))?"text/javascript":"application/octet-stream");res.end(await readFile(p));
 }catch(e){res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));let browser;
try{
 browser=await chromium.launch({channel:process.env.LP_CHROME_CHANNEL??"chrome",headless:true,args:["--enable-unsafe-webgpu","--use-angle=metal","--no-sandbox"]});
 const page=await browser.newPage();await page.goto("http://127.0.0.1:"+server.address().port);
 const result=await page.evaluate(async({base,cases})=>{
  const {createSegmentRestRendererV1}=await import("/web/segment-rest-renderer-v1.mjs"),{segmentTrackResolvedBindingV1}=await import("/web/segment-track-appearance-v1.mjs"),{NativeHalfTexture,copyHalfTransport}=await import("/web/half-sampler.mjs");
  const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),n=>n.toString(16).padStart(2,"0")).join("");
  const load=async (file,sha)=>{const b=await new Response((await fetch(base+file)).body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();if(await hash(b)!==sha)throw Error("fixture digest");return b};
  const digest=async t=>{if(!t)return null;const words=new Uint16Array(t.width*t.height*4);t[copyHalfTransport](words,null,0);return hash(words)};
  const {segmentTrackPortalRestorePlanV1,segmentTrackPortalRestoreV1}=await import("/web/segment-track-portal-restore-v1.mjs"),{createSegmentRestCoverageEvaluatorV1}=await import("/web/segment-rest-coverage-gpu-v1.mjs");
  const e=await createSegmentRestRendererV1(),cov=await createSegmentRestCoverageEvaluatorV1();
  try{
   const outputs=[];
   for(const c of cases){
    for(let j=0;j<3;j++){
     const b=segmentTrackResolvedBindingV1({...c.track,width:c.track.rect[2],part:[4,-4,0][j]}).bytes;
     if(!b.every((v,i)=>v===atob(c.trackBindings[j]).charCodeAt(i)))throw Error(c.name+" native material mismatch");
    }
    const root=new NativeHalfTexture(...c.size,new Uint16Array(await load(c.rootFile,c.rootSHA256)));
    const labels=await Promise.all(c.labels.map(async l=>({...l,source:new Uint8Array(await load(l.file,l.sha256))})));
    const out=await e.render({root,track:c.track,rest:c.rest,labels,portal:c.portal});
    let zeroPortal=null;
    if(c.zeroPortalSHA256){
     const plan=segmentTrackPortalRestorePlanV1({...c.portal,rect:c.track.rect,rootSize:c.size}),coverage=await cov.evaluatePortal({plan,size:c.size}),atlas=new NativeHalfTexture(...c.portal.sourceSize,new Uint16Array(c.portal.sourceSize[0]*c.portal.sourceSize[1]*4));
     zeroPortal=await digest(segmentTrackPortalRestoreV1({root:out.labeled,atlas,plan,coverage}));
    }
    outputs.push({name:c.name,final:await digest(out.final),zeroPortal,track:await digest(out.track),portal:await digest(out.portalAtlas),selected:await digest(out.selected),labeled:await digest(out.labeled),words:c.size[0]*c.size[1]*4});
   }
   return {adapter:e.adapter,outputs};
  }finally{e.dispose();cov.dispose()}
 },{base,cases});
 console.log(JSON.stringify(result,null,2));
 assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);
 for(const out of result.outputs){const c=cases.find(c=>c.name===out.name);for(const k of ["track","portal","selected","labeled","final","zeroPortal"])if(c[k+"SHA256"])assert.equal(out[k],c[k+"SHA256"],out.name+" "+k);}
}finally{await browser?.close();await new Promise(r=>server.close(r));}
