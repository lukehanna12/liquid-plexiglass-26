import assert from "node:assert/strict";
import {chromium} from "playwright";
import {createServer} from "node:http";
import {readFile,mkdir,writeFile} from "node:fs/promises";
import {resolve,extname} from "node:path";
const root=resolve(import.meta.dirname,"..");
const backend=process.env.LP_UI_BACKEND??"cpu",native=process.env.LP_NATIVE==="1";
assert.ok(["cpu","gpu"].includes(backend));
if(native)assert.ok(backend==="gpu"&&process.platform==="darwin"&&process.arch==="arm64");
const server=createServer(async(req,res)=>{
 try{const p=resolve(root,"."+new URL(req.url,"http://localhost").pathname);if(!p.startsWith(root+"/")){res.end("<body style='margin:0;background:#555'></body>");return;}
 const b=await readFile(p);res.setHeader("Content-Type",[".mjs",".js"].includes(extname(p))?"text/javascript":"application/octet-stream");res.end(b);}
 catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
let browser;
try{
 browser=await chromium.launch(backend==="gpu"?{channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]}:{headless:true});
 const page=await browser.newPage({viewport:{width:1000,height:800},deviceScaleFactor:1});
 page.on("pageerror",e=>console.error("PAGE",e));page.on("response",r=>{if(r.status()>=400)console.error("HTTP",r.status(),r.url());});page.on("console",m=>{if(m.type()==="error")console.error("BROWSER",m.text());});
 await page.goto("http://127.0.0.1:"+server.address().port);
 const result=await page.evaluate(async({backend,native})=>{
  const m=await import("/web/index.mjs"),scene=new m.ContinuousScene(1,1,[.2,.4,.6,1]);
  let adapter=null;
  if(backend==="gpu"){const {createControlSolidEvaluator}=await import("/web/control-gpu.mjs");const evaluator=await createControlSolidEvaluator();adapter=evaluator.adapter;evaluator.dispose();if(native&&(adapter.vendor!=="apple"||adapter.isFallbackAdapter))throw Error("Real Apple WebGPU required: "+JSON.stringify(adapter));}
  const ui=m.createLP26UI({scene,backend,samples:1,presentation:{tileSize:256}});
  const host=document.createElement("div");document.body.append(host);
  const check=(ok,msg)=>{if(!ok)throw Error(msg);};
  const results=[],timings=[],comparison={frames:0,channels:0};
  async function exact(view,render,label){
   const plan=await view.whenIdle(),canvases=[...view.element.querySelectorAll("canvas")];
   check(plan&&canvases.length===plan.tiles.length&&canvases.length>0,label+" presentation plan");
   const start=performance.now();
   for(let i=0;i<plan.tiles.length;i++){
    const actual=canvases[i],v=plan.tiles[i].viewport,expected=await render(v);
    const ref=document.createElement("canvas");ref.width=actual.width;ref.height=actual.height;
    const rc=ref.getContext("2d");rc.putImageData(new ImageData(m.presentationRGBA8(expected,ref.width,ref.height),ref.width,ref.height),0,0);
    const a=actual.getContext("2d").getImageData(0,0,ref.width,ref.height).data,b=rc.getImageData(0,0,ref.width,ref.height).data;
    const mismatch=a.findIndex((x,j)=>x!==b[j]);
    check(mismatch<0,label+" pixel comparison "+i+" "+mismatch+" "+a[mismatch]+" "+b[mismatch]);
    comparison.frames++;comparison.channels+=a.length;
   }
   return performance.now()-start;
  }
  for(const kind of m.LP26_CONTROL_KINDS){
   const start=performance.now(),actions=[],changes=[],c=ui.control(host,{kind,label:"Test",items:["One","Two","Three"],origin:[0,0],size:[80,24],reduceMotion:true,onAction:v=>actions.push(v),onChange:v=>changes.push(v)});
   await c.whenIdle();
   const initialMS=performance.now()-start;
   const canvas=c.element.querySelector("canvas");
   check(canvas&&canvas.width>0,kind+" no canvas");
   const trigger=c.element.querySelector('[role="slider"],[role="switch"],[role="combobox"],button');
   const key=(k)=>trigger.dispatchEvent(new KeyboardEvent("keydown",{key:k,bubbles:true,cancelable:true}));
   const interactionStart=performance.now();
   if(kind==="slider"){const old=c.state.value;key("ArrowRight");check(c.state.value>old,"slider keyboard");}
   else if(kind.includes("toggle")){const old=c.state.value;key(" ");check(c.state.value!==old,"toggle keyboard");}
   else if(kind.includes("segmented")){key("ArrowRight");check(c.state.selected===1,kind+" selection");}
   else if(kind==="button"){key("Enter");check(actions.length===1,"button action");}
   else {key("Enter");key("ArrowDown");key("Enter");check(actions.length===1,kind+" menu action");}
   await c.whenIdle();
   const interactionMS=performance.now()-interactionStart;
   const stats=c.stats.rendered;ui.setScene(scene);await c.whenIdle();check(c.stats.rendered===stats,"identical source redraw");
   const directMS=await exact(c,v=>m.renderNativeControlFrame(c.layout,scene,v,{backend}),kind);
   timings.push({kind,initialMS,interactionMS,directMS});
   c.dispose();check(!c.element.isConnected,"dispose");results.push(kind);
  }
  const surface=m.glassEffect({rect:[0,0,32,24],glass:m.Glass.regular});
  const other=m.glassEffect({rect:[8,0,24,24],glass:m.Glass.regular});
  const container=new m.GlassEffectContainer({spacing:8}).add(surface).add(other);
  const renderSurface=v=>m.render(surface,scene,v,undefined,{backend});
  const shellRender=(view,v)=>m.renderShellFrame(view.layout,scene,v,{backend});
  const glyphContour=[[[0,0],[10,0]],[[10,0],[10,10]],[[10,10],[0,10]],[[0,10],[0,0]]];
  const run={schema:1,font:".SFNS-Regular",size:20,opticalSize:20,pathMode:"normalized-winding",metrics:[15,10,0],glyphs:[{font:".SFNS-Regular",position:[0,0],contours:[glyphContour]}],unionContours:[glyphContour]};
  const clockConfig={size:[32,24],text:"1",pointSize:20,baseline:[2,20],run};
  const cases=[
   ["glass",{size:[32,24]},(_,v)=>renderSurface(v)],
   ["glass",{size:[32,24],union:[surface,other]},(_,v)=>m.renderUnion([surface,other],scene,v,{backend})],
   ["glass",{size:[32,24],container},(_,v)=>m.renderContainer(container,scene,v,undefined,{backend})],
   ["glass",{size:[32,24],transition:{from:surface,to:other,progress:.5,style:"materialize"}},async(_,v)=>{const p=m.glassEffectTransition(surface,other,.5,"materialize"),a=await m.render(p.surface,scene,v,undefined,{backend});if(p.opacity!==1)for(let i=0;i<a.length;i++)a[i]*=p.opacity;return a;}],
   ["widget",{size:[32,32]},shellRender],
   ["dock",{tileSize:20,length:60,items:[{label:"A"}]},shellRender],
   ["window",{size:[32,24]},(view,v)=>{const src=m.shellSourceFromScene(scene),active=m.nativeWindowCapturedBinding({style:surface.glass.style,scheme:surface.glass.scheme,active:true,sourceRect:src.sourceRect,edr:src.edr??1}),inactive=m.nativeWindowCapturedBinding({style:surface.glass.style,scheme:surface.glass.scheme,active:false,sourceRect:src.sourceRect,edr:src.edr??1});return m.renderWindowGlassFrame(surface,src.source,v,{sourceRect:src.sourceRect,backend,active:active.uniforms,activeBleed:active.bleed,inactive:inactive.uniforms,inactiveBleed:inactive.bleed,inactiveWeight:Number(!view.state.committedActive)});}],
   ["notification",{width:100,height:40,title:"Hello"},(view,v)=>{const layout=m.notificationLayout(view.state,{screen:[0,0,100,48],width:100,height:40,margin:0,top:0,gap:8,scheme:"dark"});return m.renderShellFrame(m.applyNotificationPose(layout,m.notificationPose(view.state,1,100,40)),scene,v,{backend});}],
   ["apps",{size:[320,220],items:[{name:"App",category:"Other"}],categories:["Other"]},shellRender],
   ["shell",{layout:origin=>m.desktopWidget({origin,size:32})},shellRender],
   ["frame",{size:[32,24],frame:({rect,scene,backend})=>v=>m.render(m.glassEffect({rect}),scene,v,undefined,{backend})},(_,v)=>renderSurface(v)],
   ["clock",clockConfig,(_,v)=>new Float32Array(v.width*v.height*4)],
   ["clock",{...clockConfig,glass:m.Glass.regular},(_,v)=>m.render(m.glassEffect({rect:[0,0,32,24],shape:"path",path:m.clockGlassUnionPath(run,20,[2,20]),glass:m.Glass.regular}),scene,v,undefined,{backend})]
  ];
  for(const [kind,config,render] of cases){
   const start=performance.now(),view=ui[kind](host,{...config,origin:[0,0]});
   if(kind==="clock"){await view.ready;check(view.plan&&view.element.querySelectorAll("svg path").length===1,"clock host outlines");}
   await view.whenIdle();const initialMS=performance.now()-start;
   const directMS=await exact(view,v=>render(view,v),kind);
   if(kind==="window"){view.setActive(false);await view.whenIdle();check(!view.state.committedActive,"window inactive");await exact(view,v=>render(view,v),"inactive window");}
   timings.push({kind,initialMS,directMS});view.dispose();results.push(kind);
  }
  ui.dispose();return {adapter,components:results,timings,comparison};
 },{backend,native});
 assert.equal(result.components.length,22);
 assert.ok(result.comparison.frames>=23&&result.comparison.channels>1000);
 const report={browser:"passed",backend,native,...result,pixels:"byte-exact versus same backend canonical renderer",sameScene:"no redraw",disposal:"passed"};
 if(process.env.LP_UI_RECEIPT){await mkdir(resolve(process.env.LP_UI_RECEIPT,".."),{recursive:true});await writeFile(process.env.LP_UI_RECEIPT,JSON.stringify(report,null,2)+"\n");}
 console.log(JSON.stringify(report));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
