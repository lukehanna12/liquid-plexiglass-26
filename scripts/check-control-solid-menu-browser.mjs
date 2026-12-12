import assert from "node:assert/strict";
import {chromium} from "playwright";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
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
 page.on("pageerror",e=>console.error("PAGE",e));
 await page.goto("http://127.0.0.1:"+server.address().port);
 const paint=JSON.parse(await readFile(resolve(root,"evidence/qualification/control-solid-menu-v6/paint.json"),"utf8"));
 const result=await page.evaluate(async({backend,native,paint})=>{
  const m=await import("/web/index.mjs"),{binary16Bits}=await import("/web/binary16.mjs"),{decodeSRGB}=await import("/web/output-color.mjs");
  const check=(v,msg)=>{if(!v)throw Error(msg);},eq=(a,b,msg)=>check(JSON.stringify(a)===JSON.stringify(b),msg+" "+JSON.stringify(a)+" != "+JSON.stringify(b));
  let adapter=null;
  if(backend==="gpu"){const {createControlSolidEvaluator}=await import("/web/control-gpu.mjs");const g=await createControlSolidEvaluator();adapter=g.adapter;g.dispose();if(native)check(adapter.vendor==="apple"&&!adapter.isFallbackAdapter,"native GPU required");}
  const scene=new m.ContinuousScene(1,1,[.2,.4,.6,1]);
  const l=m.nativeControlLayout(m.nativeControlState("slider",{value:.5}),{rect:[0,0,paint.length,16]});
  const track=l.solid.find(x=>x.id==="track"),solid=paint.map(([r,g,b,a,opacity],i)=>({...track,rect:[i,0,1,1],radius:0,color:[r,g,b].map(x=>decodeSRGB(Math.min(x,1))).concat(a),opacity}));
  const f=await m.renderNativeControlFrame({...l,solid,glass:[],backdrop:null},scene,{width:paint.length,height:1,origin:[0,0],samples:1},{backend});
  eq(Array.from(f,binary16Bits),paint.flatMap(r=>r.slice(5)),"actual native paint words");
  const ui=m.createLP26UI({scene,backend,samples:1,presentation:{tileSize:128}}),host=document.createElement("div");document.body.append(host);
  const actions=[],c=ui.control(host,{kind:"dropdown",size:[90,24],origin:[100,150],items:["One","Two","Three","Four","Five"],reduceMotion:true,layout:{menuWidth:80,appKitGeometry:{kind:"menu-rows",separators:[],origin:[7,30],viewport:{height:80,offset:0,up:false,down:true}}},onAction:x=>actions.push(x)});
  await c.whenIdle();
  const trigger=c.element.querySelector('[role="combobox"]');
  trigger.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true,cancelable:true}));
  await c.whenIdle();
  eq(c.layout.regions.menuClip,[7,30,80,56],"local clip");
  const items=[...c.element.querySelectorAll('[role="option"]')];
  eq(items.map(x=>x.style.visibility),["","","","hidden","hidden"],"mounted clip visibility");
  eq(items[2].style.clipPath,"inset(0px 0px 21px)","partial row clip");
  const world=m.nativeControlLayout(c.state,{rect:[100,150,90,24],time:c.state.time,menuWidth:80,appKitGeometry:{kind:"menu-rows",separators:[],origin:[107,180],viewport:{height:80,offset:0,up:false,down:true}}});
  eq(world.regions.menuClip,[107,180,80,56],"world clip");
  const plan=await c.whenIdle(),canvases=[...c.element.querySelectorAll("canvas")];check(plan.tiles.length===canvases.length,"mounted tile count");
  let channels=0;
  for(let i=0;i<plan.tiles.length;i++){
   const canvas=canvases[i],v=plan.tiles[i].viewport,expected=await m.renderNativeControlFrame(world,scene,{...v,origin:[v.origin[0]+100,v.origin[1]+150]},{backend});
   const rgba=m.presentationRGBA8(expected,canvas.width,canvas.height),a=canvas.getContext("2d").getImageData(0,0,canvas.width,canvas.height).data;
   // Compare after the same Canvas premultiplication roundtrip as the full UI check.
   const ref=document.createElement("canvas");ref.width=canvas.width;ref.height=canvas.height;const rc=ref.getContext("2d");rc.putImageData(new ImageData(rgba,canvas.width,canvas.height),0,0);
   const b=rc.getImageData(0,0,canvas.width,canvas.height).data;
   check(a.every((x,j)=>x===b[j]),"mounted resolved viewport world render");channels+=a.length;
  }
  const next={kind:"menu-rows",separators:[],origin:[7,30],viewport:{height:80,offset:48,up:true,down:true}};
  c.update({layout:{menuWidth:80,appKitGeometry:next}});await c.whenIdle();
  eq(c.layout.regions.menuClip,[7,54,80,32],"updated viewport");
  eq(c.layout.regions.menuScrollArrows.map(x=>x.direction),["up","down"],"both slots");
  eq(items.map(x=>x.style.visibility),["hidden","","","","hidden"],"updated mounted visibility");
  check(actions.length===0,"viewport must not change selection");c.dispose();ui.dispose();
  return {backend,native,adapter,paintWords:f.length,viewportChannels:channels,mounted:"passed"};
 },{backend,native,paint});
 console.log(JSON.stringify(result));
}finally{await browser?.close();server.close();}
