import {chromium} from "playwright";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname} from "node:path";
const root=resolve(import.meta.dirname,"..");
const server=createServer(async(req,res)=>{try{const path=new URL(req.url,"http://localhost").pathname;if(path==="/"){res.setHeader("Content-Type","text/html");res.end("<body></body>");return;}const p=resolve(root,"."+path);if(!p.startsWith(root+"/"))throw Error("path");const b=await readFile(p);res.setHeader("Content-Type",[".mjs",".js"].includes(extname(p))?"text/javascript":"application/octet-stream");res.end(b);}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:false});
 const page=await browser.newPage({viewport:{width:800,height:600}});
 await page.goto("http://127.0.0.1:"+server.address().port);
 const result=await page.evaluate(async()=>{
 const m=await import("/web/index.mjs"),{controlExecution,createControlExecution}=await import("/web/control-execution.mjs"),{createControlSolidEvaluator}=await import("/web/control-gpu.mjs");
 const e=await createControlSolidEvaluator(),adapter=e.adapter;e.dispose();if(adapter.vendor!=="apple"||adapter.isFallbackAdapter)throw Error("not physical Apple GPU");
 const scene=new m.ContinuousScene(2,2,[.1,.2,.3,1,.4,.2,.8,.75,.3,.7,.1,1,.8,.5,.1,.5],{origin:[-50,-20],step:[100,100]});
 const median=a=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)];
 const results=[];
 for(const [kind,rect,samples] of [["button",[0,0,90,24],2],["slider",[0,0,90,16],2],["glass-toggle",[0,0,54,24],2],["glass-segmented",[0,0,90,24],2]]){
 const s=m.nativeControlState(kind,{scheme:"dark",count:3,selected:1,value:kind.includes("toggle")?1:.5});
 const pressed=m.advanceNativeControl(s,"down",0,kind==="slider"?{position:.5,thumb:true}:kind==="glass-segmented"?{index:1}:{inside:true});
 const exec=createControlExecution(),cold=[],warm=[];let words=0;
 const frame=async(time,session)=>{const l=m.nativeControlLayout(pressed,{rect,time,windowActive:true});const v={width:rect[2]+8,height:rect[3]+16,origin:[-4,-8],samples};const f=()=>m.renderNativeControlFrame(l,scene,v,{backend:"gpu",...(session?{[controlExecution]:session}:{})});const t=performance.now();const out=await (session?session.frame(f):f());return [performance.now()-t,new Uint32Array(out.buffer)];};
 try{
 await frame(.1,null);await frame(.1,exec);
 for(let i=0;i<7;i++){const t=.05+i*.025;let a,b;if(i%2){b=await frame(t,exec);a=await frame(t,null);}else{a=await frame(t,null);b=await frame(t,exec);}if(a[1].length!==b[1].length||a[1].some((v,j)=>v!==b[1][j]))throw Error("mismatch "+kind+" "+t);words+=a[1].length;cold.push(a[0]);warm.push(b[0]);}
 results.push({kind,samples,frames:7,words,coldMedianMS:median(cold),warmMedianMS:median(warm),cold,warm});
 }finally{exec.dispose();}
 }
 return {adapter,results};
 });
 console.log(JSON.stringify(result));
}finally{await browser?.close();server.close();}
