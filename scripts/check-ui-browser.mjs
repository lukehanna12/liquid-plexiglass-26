import assert from "node:assert/strict";
import {chromium} from "playwright";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname} from "node:path";
const root=resolve(import.meta.dirname,"..");
const server=createServer(async(req,res)=>{
 try{const p=resolve(root,"."+new URL(req.url,"http://localhost").pathname);if(!p.startsWith(root+"/")){res.end("<body style='margin:0;background:#555'></body>");return;}
 const b=await readFile(p);res.setHeader("Content-Type",[".mjs",".js"].includes(extname(p))?"text/javascript":"application/octet-stream");res.end(b);}
 catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
let browser;
try{
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:1000,height:800},deviceScaleFactor:1});
 page.on("pageerror",e=>console.error("PAGE",e));page.on("response",r=>{if(r.status()>=400)console.error("HTTP",r.status(),r.url());});page.on("console",m=>{if(m.type()==="error")console.error("BROWSER",m.text());});
 await page.goto("http://127.0.0.1:"+server.address().port);
 const result=await page.evaluate(async()=>{
  const m=await import("/web/index.mjs"),scene=new m.ContinuousScene(1,1,[.2,.4,.6,1]);
  const ui=m.createLP26UI({scene,backend:"cpu",samples:1,presentation:{tileSize:256}});
  const host=document.createElement("div");document.body.append(host);
  const check=(ok,msg)=>{if(!ok)throw Error(msg);};
  const results=[];
  for(const kind of m.LP26_CONTROL_KINDS){
   const actions=[],changes=[],c=ui.control(host,{kind,label:"Test",items:["One","Two","Three"],origin:[0,0],size:[80,24],reduceMotion:true,onAction:v=>actions.push(v),onChange:v=>changes.push(v)});
   await c.whenIdle();
   const canvas=c.element.querySelector("canvas");
   check(canvas&&canvas.width>0,kind+" no canvas");
   const trigger=c.element.querySelector('[role="slider"],[role="switch"],[role="combobox"],button');
   const key=(k)=>trigger.dispatchEvent(new KeyboardEvent("keydown",{key:k,bubbles:true,cancelable:true}));
   if(kind==="slider"){const old=c.state.value;key("ArrowRight");check(c.state.value>old,"slider keyboard");}
   else if(kind.includes("toggle")){const old=c.state.value;key(" ");check(c.state.value!==old,"toggle keyboard");}
   else if(kind.includes("segmented")){key("ArrowRight");check(c.state.selected===1,kind+" selection");}
   else if(kind==="button"){key("Enter");check(actions.length===1,"button action");}
   else {key("Enter");key("ArrowDown");key("Enter");check(actions.length===1,kind+" menu action");}
   await c.whenIdle();
   const stats=c.stats.rendered;ui.setScene(scene);await c.whenIdle();check(c.stats.rendered===stats,"identical source redraw");
   if(kind==="button"){
    const actual=c.element.querySelector("canvas"),v={origin:[0,0],width:actual.width,height:actual.height,density:1,samples:1};
    const expected=await m.renderNativeControlFrame(c.layout,scene,v,{backend:"cpu"});
    const ref=document.createElement("canvas");ref.width=actual.width;ref.height=actual.height;const rc=ref.getContext("2d");rc.putImageData(new ImageData(m.presentationRGBA8(expected,ref.width,ref.height),ref.width,ref.height),0,0);
    const a=actual.getContext("2d").getImageData(0,0,ref.width,ref.height).data,b=rc.getImageData(0,0,ref.width,ref.height).data;
    check(a.every((x,i)=>x===b[i]),"button pixel comparison");
   }
   c.dispose();check(!c.element.isConnected,"dispose");results.push(kind);
  }
  for(const [kind,config] of [["glass",{size:[32,24]}],["widget",{size:[32,32]}],["dock",{tileSize:20,length:60,items:[{label:"A"}]}],["window",{size:[32,24]}],["notification",{width:100,height:40,title:"Hello"}],["apps",{size:[320,220],items:[{name:"App",category:"Other"}],categories:["Other"]}]]){
   const v=ui[kind](host,{...config,origin:[0,0]});
   await v.whenIdle();check(v.element.querySelector("canvas"),kind+" no canvas");v.dispose();results.push(kind);
  }
  ui.dispose();return results;
 });
 assert.equal(result.length,15);console.log(JSON.stringify({browser:"passed",components:result,buttonPixels:"exact",sameScene:"no redraw",disposal:"passed"}));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
