import assert from "node:assert/strict";
import {chromium} from "playwright";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname} from "node:path";
const root=resolve(import.meta.dirname,"..");
const native=process.env.LP_NATIVE==="1",backend=process.env.LP_UI_BACKEND??"gpu";
assert.ok(["cpu","gpu"].includes(backend));
if(native)assert.ok(backend==="gpu"&&process.platform==="darwin"&&process.arch==="arm64");
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,"http://localhost").pathname;
  if(path==="/"){res.setHeader("Content-Type","text/html");res.end("<body></body>");return;}
  // Alias the exact reviewed predecessor into its original import directory.
  const p=path==="/web/control-render-predecessor-v6.mjs"
   ?resolve(root,"benchmarks/baselines/control-solid-menu-successor/web-native-controls.mjs.reviewed")
   :resolve(root,"."+path);
  if(!p.startsWith(root+"/")){res.statusCode=404;res.end();return;}
  const b=await readFile(p);
  res.setHeader("Content-Type",path.endsWith(".mjs")||extname(p)===".js"?"text/javascript":"application/octet-stream");res.end(b);
 }catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
let browser;
try{
 browser=await chromium.launch(backend==="gpu"?{channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]}:{headless:true});
 const page=await browser.newPage({viewport:{width:800,height:600}});
 await page.goto("http://127.0.0.1:"+server.address().port);
 const result=await page.evaluate(async({backend,native})=>{
  const m=await import("/web/index.mjs"),old=await import("/web/control-render-predecessor-v6.mjs");
  let adapter=null;
  if(backend==="gpu"){const {createControlSolidEvaluator}=await import("/web/control-gpu.mjs");const g=await createControlSolidEvaluator();adapter=g.adapter;g.dispose();if(native&&(adapter.vendor!=="apple"||adapter.isFallbackAdapter))throw Error("Real Apple GPU required");}
  const scene=new m.ContinuousScene(2,2,[.1,.2,.3,1,.4,.2,.8,.75,.3,.7,.1,1,.8,.5,.1,.5],{origin:[-50,-20],step:[100,100]});
  const {controlExecution,createControlExecution}=await import("/web/control-execution.mjs");
  const session=createControlExecution();let frames=0,words=0;
  async function compare(l,v,options={}){
   const a=await old.renderNativeControlFrame(l,scene,v,{backend,...options}),b=await m.renderNativeControlFrame(l,scene,v,{backend,...options});
   const warm=await session.frame(()=>m.renderNativeControlFrame(l,scene,v,{backend,...options,[controlExecution]:session}));
   const x=new Uint32Array(a.buffer),y=new Uint32Array(b.buffer),z=new Uint32Array(warm.buffer);
   if(y.length!==z.length||y.some((n,j)=>n!==z[j]))throw Error("Mounted resource reuse changed output: "+l.kind);
   if(x.length!==y.length||x.some((n,j)=>n!==y[j]))throw Error("Exact predecessor mismatch: "+l.kind+" "+JSON.stringify(v));
   frames++;words+=y.length;
  }
  for(const [kind,scheme,rtl,enabled] of [["button","dark",false,true],["slider","light",false,true],["slider","dark",true,false],["glass-toggle","light",false,true],["glass-segmented","dark",true,true],["toolbar-segmented","dark",false,false],["segmented","light",true,true],["toggle","dark",false,false]]){
   const s=m.nativeControlState(kind,{scheme,rtl,count:3,selected:1,value:kind.includes("toggle")?1:.37,enabled});
   const l=m.nativeControlLayout(s,{rect:[-10,4,kind.includes("toggle")?54:90,kind==="toolbar-segmented"?36:kind==="slider"?16:24],windowActive:scheme==="light"});
   await compare(l,{width:5,height:4,origin:[l.rect[0]+l.rect[2]/2-2,l.rect[1]+l.rect[3]/2-2],samples:2});
  }
  for(const [offset,up,down,index] of [[0,false,true,2],[48,true,true,2],[122,true,false,5]]){
   let s=m.advanceNativeControl(m.nativeControlState("dropdown",{count:7,scheme:"dark"}),"open",0);
   s=m.advanceNativeControl(s,"move",0,{index});
   const l=m.nativeControlLayout(s,{rect:[0,-30,90,24],menuWidth:90,appKitGeometry:{kind:"menu-rows",separators:[],origin:[-7.25,11.5],viewport:{height:80,offset,up,down}}});
   const r=l.regions.menuClip;
   await compare(l,{width:5,height:4,origin:[r[0]+r[2]/2,r[1]+r[3]-2],density:1.25,samples:2});
  }
  // Exercise the foreground/background entry-point transition on a real lifted thumb.
  const slider=m.advanceNativeControl(m.nativeControlState("slider",{scheme:"dark",value:.5}),"down",0,{position:.5,thumb:true});
  for(const time of [.05,.1,.205]){
   const l=m.nativeControlLayout(slider,{rect:[-10,4,90,16],time});
   if(!l.glass.length)throw Error("Expected lifted optical slider");
   const v={width:13,height:9,origin:[l.regions.thumb[0],l.regions.thumb[1]],samples:2};
   const cold=await m.renderNativeControlFrame(l,scene,v,{backend});
   const warm=await session.frame(()=>m.renderNativeControlFrame(l,scene,v,{backend,[controlExecution]:session}));
   if(new Uint32Array(cold.buffer).some((n,j)=>n!==new Uint32Array(warm.buffer)[j]))throw Error("Lifted slider reuse parity");
  }
  session.dispose();return {backend,native,adapter,frames,words,liftedSliderFrames:3,verification:"exact predecessor float32 words"};
 },{backend,native});
 assert.equal(result.frames,11);assert.equal(result.words,880);assert.equal(result.liftedSliderFrames,3);
 console.log(JSON.stringify(result));
}finally{await browser?.close();server.close();}
