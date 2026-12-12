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
 const intrinsicWitnesses=JSON.parse(await readFile(resolve(root,"evidence/qualification/native-control-integration-v1/fixtures.json"),"utf8"));
 const result=await page.evaluate(async({backend,native,intrinsicWitnesses})=>{
  const m=await import("/web/index.mjs"),scene=new m.ContinuousScene(1,1,[.2,.4,.6,1]);
  let adapter=null;
  if(backend==="gpu"){const {createControlSolidEvaluator}=await import("/web/control-gpu.mjs");const evaluator=await createControlSolidEvaluator();adapter=evaluator.adapter;evaluator.dispose();if(native&&(adapter.vendor!=="apple"||adapter.isFallbackAdapter))throw Error("Real Apple WebGPU required: "+JSON.stringify(adapter));}
  const ui=m.createLP26UI({scene,backend,samples:1,presentation:{tileSize:256}});
  const host=document.createElement("div");document.body.append(host);
  const check=(ok,msg)=>{if(!ok)throw Error(msg);};
  const results=[],timings=[],comparison={frames:0,channels:0};
  // Deliberately stall a new extent to verify the committed canvas stays
  // visible, byte-identical and at its original destination pixel lattice.
  {
   const root=document.createElement("div"),measure=document.createElement("div"),paint=document.createElement("div");
   root.style.cssText="position:absolute;left:120px;top:120px;width:100px;height:100px";
   for(const n of [measure,paint])n.style.cssText="position:absolute;left:0px;top:0px;width:40px;height:20px";
   root.append(measure,paint);host.append(root);
   let hold=null,signal=null;
   const presenter=m.createFramePresenter(measure,async v=>{if(hold){signal();await hold;}return new Uint8ClampedArray(v.width*v.height*4).fill(255);},{retainLastFrame:true,immediateDraw:true,trackGeometry:true,displayHost:paint});
   await presenter.draw({logicalWidth:40,origin:[0,0],samples:1});
   const old=paint.querySelector("canvas"),bounds=JSON.stringify(old.getBoundingClientRect().toJSON()),bytes=old.getContext("2d").getImageData(0,0,old.width,old.height).data;
   let release;hold=new Promise(r=>release=r);const entered=new Promise(r=>signal=r);
   measure.style.left="-7px";measure.style.top="-4px";measure.style.width="57px";measure.style.height="30px";
   const next=presenter.draw({logicalWidth:57,origin:[-7,-4],samples:1});await entered;
   check(paint.querySelector("canvas")===old&&getComputedStyle(old).visibility==="visible","Changing extent must retain a complete presentation");
   check(JSON.stringify(old.getBoundingClientRect().toJSON())===bounds,"Retained pixels must not be moved or stretched");
   const retainedBytes=old.getContext("2d").getImageData(0,0,old.width,old.height).data;
   check(bytes.every((v,i)=>v===retainedBytes[i]),"Retained frame mutated");
   hold=null;release();await next;
   check(paint.querySelector("canvas")!==old&&paint.style.width==="57px"&&getComputedStyle(paint.querySelector("canvas")).visibility==="visible","Atomic replacement extent");
   presenter.dispose();root.remove();
  }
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
   const start=performance.now(),actions=[],changes=[],c=ui.control(host,{kind,foreground:"dom",label:"Test",items:["One","Two","Three"],origin:[0,0],size:[80,24],reduceMotion:true,onAction:v=>actions.push(v),onChange:v=>changes.push(v)});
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
   ["clock",{...clockConfig,glass:m.Glass.regular},(_,v)=>m.render(m.glassEffect({rect:[0,0,32,24],shape:"path",path:m.clockGlassUnionPath(run,20,[-14,8]),glass:m.Glass.regular}),scene,v,undefined,{backend})]
  ];
  for(const [kind,config,render] of cases){
   const start=performance.now(),view=ui[kind](host,{...config,origin:[0,0]});
   if(kind==="clock"){await view.ready;check(view.plan&&view.element.querySelectorAll("svg path").length===1,"clock host outlines");}
   await view.whenIdle();const initialMS=performance.now()-start;
   const directMS=await exact(view,v=>render(view,v),kind);
   if(kind==="window"){view.setActive(false);await view.whenIdle();check(!view.state.committedActive,"window inactive");await exact(view,v=>render(view,v),"inactive window");}
   timings.push({kind,initialMS,directMS});view.dispose();results.push(kind);
  }
  // Exercise the audited public SDK families through the mounted interface,
  // not just the generic frame escape hatch.
  const rect=[0,0,48,24],size=rect.slice(2),base={size,origin:[0,0],interaction:{}};
  const rd=(surface,state={})=>v=>m.render(surface,scene,v,state,{backend});
  async function mounted(name,config,renderer,checkView){
   const start=performance.now(),view=ui[name](host,{...base,...config});
   try{await view.whenIdle();}catch(error){throw Error(name+" "+JSON.stringify(config,(k,v)=>typeof v==="symbol"?String(v):v)+" "+error.stack);}
   const initialMS=performance.now()-start;
   const directMS=await exact(view,renderer,name);await checkView?.(view);
   timings.push({kind:name,initialMS,directMS});view.dispose();results.push(name);
  }
  for(const glass of [m.Glass.regular,m.Glass.clear,m.Glass.identity,m.Glass.regular.tint([.1,.3,.8,.4]),m.Glass.clear.interactive(),m.Glass.regular.tint(null).interactive(false)]){
   await mounted("glassEffect",{glass},rd(m.defaultGlassEffect({rect,glass})));
  }
  await mounted("glassEffect",{glassOptions:{shape:"circle"}},rd(m.defaultGlassEffect({rect,shape:"circle"})));
  const path=m.prepareVectorPath([[[[-8,-8],[8,-8]],[[8,-8],[8,8]],[[8,8],[-8,8]],[[-8,8],[-8,-8]]]]);
  // The canonical precision plan rejects this particular original path in
  // forced f32 mode. Exercise lossless auto fallback, and prove forced GPU
  // still rejects rather than silently changing the precision contract.
  const pathSurface=m.defaultGlassEffect({rect,shape:"path",path});
  await mounted("glassEffect",{backend:"auto",glassOptions:{shape:"path",path}},v=>m.render(pathSurface,scene,v,{}, {backend:"auto"}));
  if(backend==="gpu"){let rejected=false;try{await m.render(pathSurface,scene,{width:4,height:4,samples:1},{},{backend:"gpu"});}catch(error){rejected=/GPU coordinate precision exhausted/.test(String(error));}check(rejected,"forced GPU vector precision guard");}
  const identity=Symbol("id"),ns=Symbol("namespace");
  const from=m.glassEffectID(m.defaultGlassEffect({rect}),identity,ns),to=m.glassEffect({...from,rect:[2,0,40,24]});
  for(const style of Object.values(m.GlassEffectTransition)){
   const renderPose=async v=>{const pose=m.glassEffectTransition(from,to,.5,style),a=await m.render(pose.surface,scene,v,{}, {backend});if(pose.opacity!==1)for(let i=0;i<a.length;i++)a[i]*=pose.opacity;return a;};
   await mounted("glassEffect",{transition:{from,to,progress:.5,style}},renderPose);
   const presence=async v=>{const pose=m.glassEffectPresence(from,.5,{appearing:false,style}),a=await m.render(pose.surface,scene,v,{}, {backend});if(pose.opacity!==1)for(let i=0;i<a.length;i++)a[i]*=pose.opacity;return a;};
   await mounted("glassEffect",{surface:from,presence:{progress:.5,appearing:false,style}},presence);
  }
  const unionKey=Symbol("union"),u=m.glassEffectUnion(from,7,unionKey),w=m.glassEffectUnion(m.glassEffectID(to,Symbol("second"),ns),7,unionKey),members=[u,w];
  await mounted("glassEffectContainer",{spacing:null,members},v=>m.renderContainer(new m.GlassEffectContainer({spacing:null}).add(u).add(w),scene,v,{}, {backend}));
  const content=document.createElement("span");content.textContent="Content";
  const appKit={style:"clear",cornerRadius:6,tintColor:[.2,.4,.5,.3],effectIsInteractive:true,content};
  await mounted("glassEffectView",appKit,rd(m.glassEffectView({...appKit,rect}).surface),view=>check(view.element.contains(content),"AppKit content"));
  const av=m.glassEffectView({rect,style:"regular"}),bv=m.glassEffectView({rect:[24,0,24,24],style:"clear"});
  await mounted("glassEffectContainerView",{members:[av,bv]},v=>m.renderContainer(new m.GlassEffectContainerView().addView(av).addView(bv),scene,v,{}, {backend}));
  let invoked=0;
  const explicit=m.Glass.clear.tint([.2,.4,.6,.5]);
  await mounted("glassButton",{glass:explicit,onAction:()=>invoked++},rd(m.defaultGlassEffect({rect,glass:m.glassButtonStyle(explicit)})),async view=>{view.element.querySelector("button").click();check(invoked===1,"public glass button action");view.update({enabled:false});view.element.querySelector("button").click();check(invoked===1,"disabled glass button action");await view.whenIdle();});
  await mounted("glassProminentButton",{appearance:"descriptor"},rd(m.defaultGlassEffect({rect,glass:m.glassProminentButtonStyle()})));
  const radii=[6,6,6,6];
  await mounted("appKitGlassButton",{radii,appearance:"descriptor"},rd(m.appKitGlassButtonEffect({rect,radii})));
  const entries=[
   {kind:"item",id:"a",group:"g",eligible:true,automaticVisible:true},
   m.sharedBackgroundVisibility({kind:"item",id:"b",group:"g",eligible:true,automaticVisible:false},"visible"),
   m.toolbarSpacer("fixed","automatic"),
   m.sharedBackgroundVisibility({kind:"item",id:"c",group:"g",eligible:true,automaticVisible:true},"hidden"),
   m.toolbarSpacer("flexible","automatic"),
   {kind:"item",id:"d",group:"g",eligible:true,automaticVisible:true,appearance:m.appKitToolbarItemAppearance({style:"prominent",bordered:true,backgroundTintColor:[.2,.4,.9,.5]})}
  ],groups={a:{rect:[0,0,24,24],radii},d:{rect:[32,0,16,24],radii}};
  const plan=m.toolbarBackgroundPlan(entries),toolbarContainer=new m.GlassEffectContainer({spacing:0});
  for(const g of plan)if(g.visible)toolbarContainer.add(m.toolbarGlassBackground(g,groups[g.ids[0]]));
  await mounted("toolbar",{entries,groups},v=>m.renderContainer(toolbarContainer,scene,v,{}, {backend}),view=>check(JSON.stringify(view.backgroundPlan)===JSON.stringify(plan),"toolbar group semantics"));
  // Automatic pointer feedback, explicit origin and no optical substitute.
  const interactive=m.Glass.regular.interactive(),view=ui.glassEffect(host,{size,origin:[0,0],glass:interactive});
  await view.whenIdle();
  const box=view.element.getBoundingClientRect(),x=box.left+8,y=box.top+6;
  view.element.dispatchEvent(new PointerEvent("pointerenter",{clientX:x,clientY:y,pointerId:9}));
  view.element.dispatchEvent(new PointerEvent("pointerdown",{clientX:x,clientY:y,pointerId:9,button:0,bubbles:true}));
  await exact(view,rd(m.defaultGlassEffect({rect,glass:interactive}),{pointer:[8,6,0,0],hover:1,press:1}),"interactive surface pressed");
  document.dispatchEvent(new PointerEvent("pointerup",{clientX:x,clientY:y,pointerId:9}));
  await exact(view,rd(m.defaultGlassEffect({rect,glass:interactive}),{pointer:[8,6,0,0],hover:1,press:0}),"interactive surface released");
  view.dispose();results.push("glassEffect-interaction");
  // Use the exact measured-intrinsic route when native label advances exist.
  const nativeWidths=[17,42,24],nativeOptions={controlSize:"regular",labelWidths:nativeWidths};
  const intrinsic=ui.segmented(host,{items:["A","B","C"],origin:[0,0],...nativeOptions});
  await intrinsic.whenIdle();
  const expectedLayout=m.nativeControlIntrinsicLayout(intrinsic.state,nativeOptions);
  check(JSON.stringify(intrinsic.layout.regions.items)===JSON.stringify(expectedLayout.regions.items),"intrinsic segment geometry");
  await exact(intrinsic,v=>m.renderNativeControlFrame(expectedLayout,scene,v,{backend}),"intrinsic segment");
  intrinsic.dispose();results.push("nativeIntrinsicSegments");
  // Mount into a small actual browser viewport, zoom the coordinate root,
  // and compare the exact destination tiles against a nonuniform scene.
  const iframe=document.createElement("iframe");iframe.style.cssText="width:48px;height:36px;border:0;position:fixed;left:0;top:0;";
  document.body.append(iframe);
  const doc=iframe.contentDocument;doc.body.style.margin="0";doc.body.style.overflow="hidden";
  const coordinateRoot=doc.createElement("div");coordinateRoot.style.cssText="position:absolute;left:0;top:0;width:100px;height:100px;transform-origin:0 0;";
  doc.body.append(coordinateRoot);const anchor=doc.createElement("div");anchor.style.cssText="position:absolute;left:8px;top:6px;";coordinateRoot.append(anchor);
  const varied=new m.ContinuousScene(2,2,[.2,.3,.4,1,.7,.1,.3,1,.2,.8,.1,1,.7,.5,.9,1],{step:[32,32]});
  const zoomUI=m.createLP26UI({scene:varied,coordinateRoot,backend:"auto",samples:1,presentation:{tileSize:16}});
  const zoomView=zoomUI.glassEffect(anchor,{size:[32,24],glassOptions:{shape:"rectangle"}});
  const zoomSurface=m.defaultGlassEffect({rect:[8,6,32,24],shape:"rectangle"});
  const zooms=[];
  for(const z of [1,1.25,8,64,1000]){
   coordinateRoot.style.transform="translate("+(-10*z)+"px,"+(-8*z)+"px) scale("+z+")";
   const plan=await zoomView.whenIdle();
   check(plan&&plan.rate===z,"actual destination zoom "+z+" "+plan?.rate);
   check(plan.pixels<=48*36,"visible-only zoom budget");
   await exact(zoomView,v=>m.render(zoomSurface,varied,{...v,origin:[v.origin[0]+8,v.origin[1]+6]},undefined,{backend:"auto"}),"mounted zoom "+z);
   zooms.push({zoom:z,pixels:plan.pixels,tiles:plan.tiles.length});
  }
  const animation=coordinateRoot.animate([{transform:"translate(-10000px,-8000px) scale(1000)"},{transform:"translate(-160px,-128px) scale(16)"}],{duration:1000,fill:"forwards"});
  animation.finish();const animatedPlan=await zoomView.whenIdle();
  check(animatedPlan.rate===16,"transform animation destination refresh");
  await exact(zoomView,v=>m.render(zoomSurface,varied,{...v,origin:[v.origin[0]+8,v.origin[1]+6]},undefined,{backend:"auto"}),"animated zoom");
  zoomView.dispose();animation.cancel();
  const glyphPath=m.prepareVectorPath([[[[2.02,2],[9,2]],[[9,2],[9,8]],[[9,8],[2.02,8]],[[2.02,8],[2.02,2]]]]);
  const zoomButton=zoomUI.button(anchor,{label:"Vector",size:[32,24],foregroundVector:glyphPath,backend:"auto",reduceMotion:true});
  for(const z of [1,8,1000]){
   coordinateRoot.style.transform="translate("+(-10*z)+"px,"+(-8*z)+"px) scale("+z+")";
   const plan=await zoomButton.whenIdle();check(plan.rate===z,"button foreground destination zoom");
   const layout=m.nativeControlLayout(zoomButton.state,{rect:[8,6,32,24]});
   await exact(zoomButton,v=>m.renderNativeControlFrame(layout,varied,{...v,origin:[v.origin[0]+8,v.origin[1]+6]},{backend:"auto",foregroundCoverage:(x,y)=>Number(x>=10.02&&x<=17&&y>=8&&y<=14)}),"original glyph at zoom "+z);
  }
  zoomUI.dispose();iframe.remove();results.push("mountedZoom");results.push("mountedVectorForegroundZoom");
  // The analytic destination planner itself is not bounded by CSS layout.
  const million=m.planPresentation({rect:[-10e6,-5e6,20e6,15e6],clip:[0,0,16,12],logicalWidth:20,pixelRatio:2,tileSize:7});
  check(million.rate===2e6&&million.pixels===32*24,"million-fold analytical lattice");
  // Compare complete mounted button optical + glyph output, not merely
  // the background canvas. Explicit host coverage is an independent operand.
  for(const scheme of ["light","dark"])for(const style of ["regular","clear","prominent"]){
   const coverage=(x,y)=>Number(x>=23&&x<45&&y>=9&&y<15),config={kind:"button",style,scheme,label:"Done",size:[68.5,24],origin:[0,0],foregroundCoverage:coverage,reduceMotion:true};
   const c=ui.control(host,config);await c.whenIdle();
   check(c.element.querySelector("span").style.color==="transparent","no duplicate DOM button glyph");
   await exact(c,v=>m.renderNativeControlFrame(c.layout,scene,v,{backend,foregroundCoverage:coverage}),style+" "+scheme+" full control");
   const v={width:69,height:24,origin:[0,0],density:1,samples:1},base=await m.renderNativeControlFrame(c.layout,scene,v,{backend}),full=await m.renderNativeControlFrame(c.layout,scene,v,{backend,foregroundCoverage:coverage});
   check(full.some((x,i)=>Math.abs(x-base[i])>1e-5),"foreground changes full frame");
   c.setEnabled(false);await c.whenIdle();await exact(c,v=>m.renderNativeControlFrame(c.layout,scene,v,{backend,foregroundCoverage:coverage}),style+" "+scheme+" disabled");
   c.dispose();results.push("button-foreground-"+scheme+"-"+style);
  }
  const defaultButton=ui.glassProminentButton(host,{label:"Done",size:[68.5,24],origin:[0,0]});
  await defaultButton.whenIdle();check(defaultButton.state?.style==="prominent","public button uses native state");
  defaultButton.update({appearance:"descriptor"});await defaultButton.whenIdle();check(defaultButton.state===undefined,"descriptor override remains available");
  defaultButton.update({appearance:"native-control"});await defaultButton.whenIdle();check(defaultButton.state?.style==="prominent","native route restored");
  defaultButton.dispose();results.push("native-public-button");
  const kitButton=ui.appKitGlassButton(host,{label:"Done",size:[68.5,24],radii:[6,6,6,6],origin:[0,0]});
  await kitButton.whenIdle();check(kitButton.state?.kind==="button","matching AppKit bezel uses native-control state");
  kitButton.dispose();results.push("native-appkit-button");
  const textButton=ui.button(host,{label:"Done",size:[68.5,24],origin:[0,0]});
  await textButton.whenIdle();
  const actual=textButton.element.querySelector("canvas").getContext("2d").getImageData(0,0,69,24).data;
  const textBase=await m.renderNativeControlFrame(textButton.layout,scene,{width:69,height:24,origin:[0,0],density:1,samples:1},{backend});
  check(actual.some((x,i)=>x!==m.presentationRGBA8(textBase,69,24)[i]),"browser glyph coverage composed");
  textButton.dispose();results.push("mounted-browser-glyph");
  // Actual witness proportions and intrinsically sized control geometry.
  const witnessSlider=ui.slider(host,{origin:[0,0],sliderWidth:240,value:.137,reduceMotion:true});
  await witnessSlider.whenIdle();const sliderLayout=m.nativeControlIntrinsicLayout(witnessSlider.state,{controlSize:"regular",sliderWidth:240});
  check(JSON.stringify(witnessSlider.layout.regions)===JSON.stringify(sliderLayout.regions),"measured resting slider");
  const sliderPlan=await witnessSlider.whenIdle();
  check(sliderPlan.tiles.some(t=>t.viewport.origin[0]<0)&&sliderPlan.tiles.some(t=>t.viewport.origin[1]<0)||sliderPlan.pixels>240*16,"full finite shadow support");
  await exact(witnessSlider,v=>m.renderNativeControlFrame(sliderLayout,scene,v,{backend}),"native slider extent");
  witnessSlider.dispose();results.push("native-resting-slider");
  const witnessToggle=ui.toggle(host,{origin:[0,0],value:true,reduceMotion:true});
  await witnessToggle.whenIdle();check(JSON.stringify(witnessToggle.layout.rect)==="[0,0,54,24]","native toggle dimensions");
  await exact(witnessToggle,v=>m.renderNativeControlFrame(witnessToggle.layout,scene,v,{backend}),"native toggle");
  witnessToggle.dispose();results.push("native-toggle");
  const witnessToolbar=ui.toolbarSegmented(host,{origin:[0,0],items:["One","Two","Three"],reduceMotion:true});
  await witnessToolbar.whenIdle();check(JSON.stringify(witnessToolbar.layout.rect)==="[0,0,184.5,36]","native toolbar witness dimensions");
  await exact(witnessToolbar,v=>m.renderNativeControlFrame(witnessToolbar.layout,scene,v,{backend}),"native toolbar");
  witnessToolbar.dispose();results.push("native-toolbar");
  // A host may resolve native outline coverage directly. Exercise the
  // exact original vector controls independently of browser font rasterization.
  const foregroundVector=m.prepareVectorPath([[[[18,7],[45,7]],[[45,7],[45,17]],[[45,17],[18,17]],[[18,17],[18,7]]]]);
  const vectorButton=ui.button(host,{label:"Vector",size:[68.5,24],origin:[0,0],foregroundVector});
  await vectorButton.whenIdle();
  await exact(vectorButton,v=>m.renderNativeControlFrame(vectorButton.layout,scene,v,{backend,foregroundCoverage:(x,y)=>Number(x>=18&&x<=45&&y>=7&&y<=17)}),"original vector foreground");
  vectorButton.dispose();results.push("vector-button-foreground");
  const widget=ui.widget(host,{origin:[0,0],nativeHost:{onscreen:true,subdued:true,radius:24}});
  await widget.whenIdle();check(widget.layout.geometry==="bounded-native-square-host","native widget host");
  await exact(widget,v=>m.renderShellFrame(m.nativeSquareWidgetHost({host:[-8,-8,180,180],onscreen:true,subdued:true,radius:24}),scene,v,{backend}),"native widget host");
  widget.update({nativeHost:{onscreen:false,subdued:true,radius:24}});await exact(widget,v=>new Float32Array(v.width*v.height*4),"hidden widget");
  widget.dispose();results.push("native-widget-host");
  const nativeMetrics={titleLines:1,bodyLines:2,bodyPrefixHardBreaks:0};
  const banner=ui.notification(host,{origin:[0,0],nativeMetrics,title:"Title",body:"Body"});
  await banner.whenIdle();const intrinsicMetrics=m.nativeNotificationIntrinsic(nativeMetrics);
  check(parseFloat(banner.element.style.width)===intrinsicMetrics.width&&parseFloat(banner.element.style.height)===intrinsicMetrics.height,"native banner dimensions");
  await exact(banner,v=>m.renderShellFrame(m.applyNotificationPose(m.notificationLayout(banner.state,{screen:[0,0,intrinsicMetrics.width,intrinsicMetrics.height+8],width:intrinsicMetrics.width,height:intrinsicMetrics.height,margin:0,top:0,gap:8,scheme:"dark"}),m.notificationPose(banner.state,1,intrinsicMetrics.width,intrinsicMetrics.height)),scene,v,{backend}),"native banner intrinsic");
  banner.dispose();results.push("native-banner");
  // Synthetic resolved binding tests the clock composition route; it does
  // not pretend that a clock-specific native background binding was recovered.
  {
  const clockSource=m.shellSourceFromScene(scene);
  const clockBinding=m.nativeControlOptics("regular","dark",{sourceRect:clockSource.sourceRect,size:[32,24]});
  const bg={source:clockSource.source,sourceRect:clockSource.sourceRect,uniforms:clockBinding.uniforms,bleed:clockBinding.bleed};
  const clockAppearance={background:bg,vibrancy:({layer,x,y})=>x>=2&&x<8&&y>=10&&y<17?{sourceAlpha:layer==="gradient"?.25:.5,sampled:[.2,.4,.6,1],preserveHue:false,clampLimit:1}:null};
  const resolvedClock=ui.clock(host,{...clockConfig,origin:[0,0],backend:"auto",nativeAppearance:clockAppearance});
  await resolvedClock.ready;await resolvedClock.whenIdle();
  const clockSurface=m.glassEffect({rect:[0,0,32,24],shape:"path",path:m.clockGlassUnionPath(run,20,[-14,8]),glass:m.Glass.regular});
  const plan=await resolvedClock.whenIdle();check(plan.tiles.length>0&&resolvedClock.element.querySelector("svg").style.visibility==="hidden","resolved clock layer");
  const tile=plan.tiles[0],v=tile.viewport,frame=await m.renderAirFrame(clockSurface,bg.source,bg.uniforms,v,{sourceRect:bg.sourceRect,bleed:bg.bleed,backend:"auto"});
  const expected=frame.rgba,plain=expected.slice(),queries=[],indices=[];
  for(const layer of ["gradient","highlight"]){
   queries.length=indices.length=0;
   for(let y=0;y<v.height;y++)for(let x=0;x<v.width;x++){
    const px=v.origin[0]+(x+.5)/v.density,py=v.origin[1]+(y+.5)/v.density,i=(y*v.width+x)*4,destination=Array.from(expected.subarray(i,i+4));
    const o=clockAppearance.vibrancy({layer,x:px,y:py});if(!o)continue;queries.push(m.nativeClockGlassVibrancyQuery("settled",layer,{...o,destination}));indices.push(i);
   }
   let evaluator=null;
   try{if(frame.backend==="gpu")evaluator=await m.createNativeAppearanceEvaluator();
    const values=evaluator?await evaluator.evaluate(queries):queries.map(q=>({rgba:m.vibrantColorMatrix(q)}));
    values.forEach((q,i)=>expected.set(q.rgba,indices[i]));
   }finally{evaluator?.dispose();}
  }
  check(expected.some((x,i)=>x!==plain[i]),"clock native matrices are actually consumed");
  await exact(resolvedClock,()=>expected,"clock resolved matrices");
  resolvedClock.dispose();results.push("resolved-clock-foreground");
  }
  // These expected rectangles are the retained native measurements,
  // independently observed in AppKit (not generated by the LP26 renderer).
  let nativeGeometryWitnesses=0;
  for(const x of intrinsicWitnesses.filter(x=>x.case==="intrinsic")){
   const kind=x.kind==="dropdown"&&x.pulls?"command-menu":x.kind;
   const c=ui.control(host,{kind,scheme:x.scheme,rtl:x.rtl,controlSize:x.size,label:"Title",items:x.labels.map((_,i)=>"Item "+i),labelWidths:x.labels,origin:[0,0],foreground:"dom",reduceMotion:true});
   check(JSON.stringify(c.layout.rect)===JSON.stringify([0,0,...x.frame]),"native intrinsic witness "+JSON.stringify(x));
   if(x.kind==="segmented"){
    check(JSON.stringify(c.layout.regions.items)===JSON.stringify(x.items),"native item witness "+JSON.stringify(x));
    const domItems=[...c.element.querySelectorAll('[role="radio"]')];
    for(let i=0;i<domItems.length;i++){
     const r=x.items[i],style=domItems[i].style;check(["left","top","width","height"].every((k,j)=>parseFloat(style[k])===r[j]),"mounted native segment DOM extent");
    }
   }
   c.dispose();nativeGeometryWitnesses++;
  }
  check(nativeGeometryWitnesses===512,"complete native intrinsic inventory");
  // Recreate the retained native visible-screen coordinate system using
  // an isolated browser viewport. AppKit Y coordinates are bottom-up.
  let nativePlacementWitnesses=0,nativeKeyWitnesses=0;
  const placeFrame=document.createElement("iframe");placeFrame.style.cssText="position:fixed;left:0;top:0;border:0;";
  document.body.append(placeFrame);
  const placeDoc=placeFrame.contentDocument;placeDoc.body.style.cssText="margin:0;overflow:hidden";
  for(const x of intrinsicWitnesses.filter(x=>x.case==="placement")){
   const [sx,sy,sw,sh]=x.screen,[bx,by,bw,bh]=x.button,[mx,my,mw,mh]=x.frame;
   placeFrame.style.width=sw+"px";placeFrame.style.height=sh+"px";
   const anchor=placeDoc.createElement("div");anchor.style.cssText="position:absolute;left:"+(bx-sx)+"px;top:"+(sy+sh-by-bh)+"px;";
   placeDoc.body.append(anchor);
   const placeUI=m.createLP26UI({scene,backend});
   const c=placeUI.dropdown(anchor,{size:[bw,bh],origin:[0,0],rtl:x.rtl,items:Array.from({length:(mh-10)/24},(_,i)=>"Item "+i),layout:{menuWidth:mw},reduceMotion:true});
   c.element.querySelector("button").dispatchEvent(new placeDoc.defaultView.KeyboardEvent("keydown",{key:"Enter",bubbles:true,cancelable:true}));
   check(JSON.stringify(c.layout.regions.popup)===JSON.stringify([mx-bx,by+bh-my-mh,mw,mh]),"native popup placement "+JSON.stringify(x)+" "+JSON.stringify(c.layout.regions.popup));
   placeUI.dispose();anchor.remove();nativePlacementWitnesses++;
  }
  placeFrame.remove();check(nativePlacementWitnesses===88,"native popup placement inventory");
  const keyboardNames={left:"ArrowLeft",right:"ArrowRight",home:"Home",end:"End",space:" ",enter:"Enter"};
  for(const x of intrinsicWitnesses.filter(x=>x.case==="key")){
   const isSegment=x.kind.includes("segmented"),c=ui.control(host,{kind:x.kind,scheme:x.scheme,rtl:x.rtl,enabled:x.enabled,items:Array.from({length:x.count??1},(_,i)=>"Item "+i),...(isSegment?{selected:x.before}:{value:x.before}),keyboardPolicy:"native-focused",reduceMotion:true,foreground:"dom"});
   if(x.focused)c.focus();
   const target=c.element.querySelector('[role="slider"],[role="switch"],[aria-checked="true"],button');
   target.dispatchEvent(new KeyboardEvent("keydown",{key:keyboardNames[x.key],bubbles:true,cancelable:true}));
   check(Math.abs((isSegment?c.state.selected:c.state.value)-x.after)<1e-15,"native focused key "+JSON.stringify(x));
   c.dispose();nativeKeyWitnesses++;
  }
  check(nativeKeyWitnesses===92,"native focused key inventory");
  let nativeButtonActionWitnesses=0;
  for(const x of intrinsicWitnesses.filter(x=>x.case==="button")){
   let actions=0;
   const c=ui.button(host,{style:x.kind.slice(7),scheme:x.scheme,rtl:x.rtl,size:[68.5,24],origin:[0,0],foreground:"dom",reduceMotion:true,onAction:()=>actions++});
   const b=c.element.getBoundingClientRect(),inside=[b.left+20,b.top+12],outside=[b.left-2,b.top+12];
   const pointer=(type,p)=>c.element.dispatchEvent(new PointerEvent(type,{pointerId:11,pointerType:"mouse",button:0,buttons:type==="pointerup"?0:1,clientX:p[0],clientY:p[1],bubbles:true,cancelable:true}));
   for(const phase of ["down-settled","exit-settled","reenter-settled","up-settled","disabled-click"]){
    if(phase==="down-settled")pointer("pointerdown",inside);
    else if(phase==="exit-settled")pointer("pointermove",outside);
    else if(phase==="reenter-settled")pointer("pointermove",inside);
    else if(phase==="up-settled")pointer("pointerup",inside);
    else {c.setEnabled(false);pointer("pointerdown",inside);pointer("pointerup",inside);}
    if(phase===x.phase){check(actions===x.actions,"native button action "+JSON.stringify(x));break;}
   }
   c.dispose();nativeButtonActionWitnesses++;
  }
  check(nativeButtonActionWitnesses===60,"native button action inventory");

  ui.dispose();return {adapter,components:results,timings,comparison,zooms,analyticZoom:1e6,nativeGeometryWitnesses,nativePlacementWitnesses,nativeKeyWitnesses,nativeButtonActionWitnesses};
 },{backend,native,intrinsicWitnesses});
 assert.equal(result.components.length,63);
 assert.ok(result.comparison.frames>=45&&result.comparison.channels>1000);
 const report={browser:"passed",backend,native,...result,pixels:"byte-exact versus same backend canonical renderer",sameScene:"no redraw",disposal:"passed"};
 if(process.env.LP_UI_RECEIPT){await mkdir(resolve(process.env.LP_UI_RECEIPT,".."),{recursive:true});await writeFile(process.env.LP_UI_RECEIPT,JSON.stringify(report,null,2)+"\n");}
 console.log(JSON.stringify(report));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
