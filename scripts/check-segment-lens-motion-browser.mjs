import assert from "node:assert/strict";
import {chromium} from "playwright";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname} from "node:path";
const root=resolve(import.meta.dirname,".."),backend=process.env.LP_UI_BACKEND??"cpu",native=process.env.LP_NATIVE==="1";
const server=createServer(async(req,res)=>{
 try{const path=resolve(root,"."+new URL(req.url,"http://localhost").pathname);if(!path.startsWith(root+"/")){res.setHeader("Content-Type","text/html");res.end("<body style='margin:100px;background:#555'></body>");return;}
 const b=await readFile(path);res.setHeader("Content-Type",[".mjs",".js"].includes(extname(path))?"text/javascript":"application/octet-stream");res.end(b);}
 catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
let browser;
try{
 browser=await chromium.launch(backend==="gpu"?{channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]}:{headless:true});
 const page=await browser.newPage({viewport:{width:800,height:600},deviceScaleFactor:1});
 const errors=[];page.on("pageerror",e=>errors.push(String(e)));
 await page.goto("http://127.0.0.1:"+server.address().port);
 const setup=await page.evaluate(async({backend,native})=>{
  const m=await import("/web/index.mjs"),scene=new m.ContinuousScene(1,1,[.2,.4,.6,1]);
  let adapter=null;if(backend==="gpu"){const {createControlSolidEvaluator}=await import("/web/control-gpu.mjs");const e=await createControlSolidEvaluator();adapter=e.adapter;e.dispose();if(native&&(adapter.vendor!=="apple"||adapter.isFallbackAdapter))throw Error("Apple hardware GPU required");}
  const host=document.createElement("div");document.body.append(host);
  const ui=m.createLP26UI({scene,backend,samples:1,presentation:{tileSize:256}});
  const actions=[],changes=[],failures=[];
  const c=ui.glassSegmented(host,{items:["One","Two","Three"],segmentWidths:[76,132,92],size:[300,48],segmentLensProfile:"uikit-motion-preview",origin:[0,0],onAction:v=>actions.push(v),onChange:v=>changes.push(v),onError:e=>failures.push(String(e))});
  const moveWitnesses=[];
  c.element.addEventListener("pointermove",()=>{if(c.lensState.tracking)moveWitnesses.push({model:c.lensState.center,pose:c.lensPose.center});});
  window.lensTest={c,ui,actions,changes,failures,moveWitnesses};
  await c.whenIdle();
  const b=c.element.getBoundingClientRect();
  return {left:b.left,top:b.top,width:b.width,height:b.height,adapter,initial:c.lensPose,rendered:c.stats.rendered};
 },{backend,native});
 assert.deepEqual(setup.initial,{center:38,width:68,height:40,progress:0});
 const at=(x,y=24)=>page.mouse.move(setup.left+x,setup.top+y);
 const inspect=()=>page.evaluate(()=>{const {c,actions,changes,failures,moveWitnesses}=window.lensTest;return {moveWitnesses:[...moveWitnesses],selected:c.state.selected,model:c.lensState,pose:c.lensPose,thumb:c.layout.regions.thumb,actions:[...actions],changes:[...changes],failures:[...failures],rendered:c.stats.rendered,canvas:c.element.querySelectorAll("canvas").length};});
 await at(38);await page.mouse.down();await page.waitForTimeout(120);
 let held=await inspect();assert.equal(held.model.lifted,true);assert.ok(held.pose.height>40&&held.pose.height<=56);assert.equal(held.selected,0);
 await at(110);await page.waitForTimeout(45);
 let moving=await inspect();assert.equal(moving.model.center,110);const first=moving.moveWitnesses.find(w=>w.model===110);assert.ok(first&&first.pose>=38&&first.pose<110,"Retarget must preserve the previous presentation at delivery");if(native)assert.ok(moving.pose.center>38&&moving.pose.center<110,"Hardware frame must present intermediate motion");assert.equal(moving.selected,0);
 await at(184);await page.waitForTimeout(50);const forward=await inspect();assert.equal(forward.model.center,184);
 await at(90);await page.waitForTimeout(35);const reverse=await inspect();assert.equal(reverse.model.center,90);assert.equal(reverse.selected,0);
 await at(420);await page.waitForTimeout(45);const edge=await inspect();assert.ok(edge.model.center>254&&edge.model.center<266);assert.equal(edge.selected,0);
 await page.mouse.up();await page.evaluate(()=>window.lensTest.c.whenIdle());
 let released=await inspect();assert.equal(released.selected,2);assert.deepEqual(released.actions,[2]);assert.deepEqual(released.changes,[2]);assert.deepEqual(released.pose,{center:254,width:84,height:40,progress:0});assert.ok(released.rendered>setup.rendered);assert.ok(released.canvas>0);assert.deepEqual(released.failures,[]);
 // A real drag followed by a pointer cancellation, not a release.
 await at(254);await page.mouse.down();await at(42);await page.waitForTimeout(100);
 await page.evaluate(()=>{const c=window.lensTest.c;c.element.dispatchEvent(new PointerEvent("pointercancel",{pointerId:1,bubbles:true}));});
 await page.mouse.up();await page.evaluate(()=>window.lensTest.c.whenIdle());
 const cancelled=await inspect();assert.equal(cancelled.selected,2);assert.deepEqual(cancelled.actions,[2]);assert.equal(cancelled.model.tracking,false);
 await page.evaluate(()=>window.lensTest.c.focus());await page.keyboard.press("ArrowLeft");await page.evaluate(()=>window.lensTest.c.whenIdle());
 const keyboard=await inspect();assert.equal(keyboard.selected,1);assert.deepEqual(keyboard.actions,[2,1]);
 await page.evaluate(()=>{const {c,ui}=window.lensTest;c.dispose();ui.dispose();});
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({backend,adapter:setup.adapter,initial:setup.initial,held:held.pose,moving:moving.pose,forward:forward.pose,reverse:reverse.pose,edge:edge.model.center,release:released.pose,actions:keyboard.actions,rendered:keyboard.rendered,canvas:released.canvas,errors},null,2));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
