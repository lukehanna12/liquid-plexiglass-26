// Additive DOM host adapters. Every optical sample, state transition and
// logical geometry comes from the existing package; no CSS glass substitute.
import {ContinuousScene,Glass,glassEffect,render,renderUnion,renderContainer,glassEffectTransition,glassEffectPresence,defaultGlassEffect,glassEffectView,GlassEffectContainer,GlassEffectContainerView,glassButtonStyle,glassProminentButtonStyle,renderAirFrame,createNativeAppearanceEvaluator} from "./api-core.mjs";
import {appKitGlassButtonEffect,toolbarBackgroundPlan,toolbarGlassBackground} from "./public-sdk.mjs";
import {contourField} from "./vector-field.mjs";
import {controlSolidBounds} from "./control-gpu.mjs";
import {validateViewport} from "./precision.mjs";
import {createFramePresenter} from "./presentation.mjs";
import {controlExecution,createControlExecution,createControlSourcePool,markControlCoverage} from "./control-execution.mjs";
import {nativeControlState,nativeControlPose,nativeButtonRadius,advanceNativeControl,advanceNativeFocusedControlKey,nativeControlLayout,nativeControlHitTest,nativeControlAnimationPending,nativeCommandMenuState,advanceNativeCommandMenu,nativeCommandMenuLayout,nativeControlIntrinsicMetrics,nativeControlIntrinsicLayout,nativeAppKitMenuPlacement,renderNativeControlFrame} from "./native-controls.mjs";
import {segmentLensHitTestV1,segmentLensHostStateV1,segmentLensHostPoseV1,segmentLensHostPendingV1,advanceSegmentLensHostV1} from "./segment-lens-v1.mjs";
import {SHELL_EVIDENCE,desktopWidget,nativeSquareWidgetHost,appsGallery,searchApps,dockLayout,dockResize,dockMagnification,renderShellFrame} from "./shell-layout.mjs";
import {notificationState,advanceNotification,notificationLayout,notificationDuration,notificationPose,applyNotificationPose,notificationDragPose,notificationHitTest,nativeNotificationIntrinsic} from "./shell-notifications.mjs";
import {shellSourceFromScene} from "./shell-native-material.mjs";
import {vibrantColorMatrix} from "./native-appearance.mjs";
import {clockFontRequest,clockGlassPlan,clockGlassAlignedPlan,clockFontSVGPaths,clockGlassUnionPath,nativeClockGlassVibrancyQuery} from "./clock-font.mjs";
import {nativeWindowCapturedBinding,renderWindowGlassFrame,windowActivationState,requestWindowActivation,commitWindowActivation} from "./window-appearance.mjs";

export const LP26_CONTROL_KINDS=Object.freeze(["button","segmented","glass-segmented","toolbar-segmented","slider","dropdown","toggle","glass-toggle","command-menu"]);
const segments=k=>["segmented","glass-segmented","toolbar-segmented"].includes(k);
const toggle=k=>k==="toggle"||k==="glass-toggle";
const menu=k=>k==="dropdown"||k==="command-menu";
const val=x=>typeof x==="number"&&Number.isFinite(x);
const validRect=r=>Array.isArray(r)&&r.length===4&&r.every(val)&&r[2]>0&&r[3]>0;
const same=(a,b)=>Object.is(a,b)||!!a&&!!b&&typeof a==="object"&&typeof b==="object"&&Object.getPrototypeOf(a)===Object.getPrototypeOf(b)&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));
const keyMap={ArrowLeft:"left",ArrowRight:"right",ArrowUp:"up",ArrowDown:"down",Home:"home",End:"end",Enter:"enter"," ":"space",Escape:"escape"};
let serial=0;
function setBox(el,r,base=[0,0]){
 const v=[r[0]-base[0],r[1]-base[1],r[2],r[3]];
 for(const [i,k] of ["left","top","width","height"].entries()){const s=v[i]+"px";if(el.style[k]!==s)el.style[k]=s;}
}
function element(doc,tag="div",style=""){const e=doc.createElement(tag);e.style.cssText=style;return e;}
// Pass 29 attributed button control font sizes; the nominal view font,
 // and the observed segmented/popup font, are 13pt in every size class.
const controlFont=c=>c.font??(c.kind==="button"?({mini:9,small:11,regular:13,large:13}[c.controlSize??"regular"]??13):13)+"px -apple-system,BlinkMacSystemFont,system-ui,sans-serif";
const labelStyle="position:absolute;box-sizing:border-box;display:flex;align-items:center;justify-content:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;user-select:none;font:inherit;color:inherit;background:none;border:0;margin:0;padding:0;cursor:inherit;";
function extentOf(rect,regions=[],outset=0){
 if(!validRect(rect)||!val(outset)||outset<0)throw RangeError("Invalid LP26 destination extent");
 const rs=[rect,...regions.filter(validRect)],x=Math.min(...rs.map(r=>r[0])),y=Math.min(...rs.map(r=>r[1])),right=Math.max(...rs.map(r=>r[0]+r[2])),bottom=Math.max(...rs.map(r=>r[1]+r[3]));
 return [x-outset,y-outset,right-x+2*outset,bottom-y+2*outset];
}
function snapshotScene(scene){if(!(scene instanceof ContinuousScene))throw TypeError("LP26 requires an actual immutable ContinuousScene backdrop");return scene;}
function checkHost(host){if(!host?.ownerDocument?.defaultView||typeof host.append!=="function")throw TypeError("LP26 requires a connected browser document host");return host.ownerDocument;}
function opts(config,defaults={}){return {...defaults,...config};}
function localRect(size){return [0,0,...size];}
function translated(r,origin){return [r[0]+origin[0],r[1]+origin[1],r[2],r[3]];}

// The single host scheduler serializes whole presentation generations. A
// state/scene snapshot is captured per generation and reused across all tiles.
// Intermediate requests are coalesced, never spatially downsampled. No stale
// async result can overwrite a newer committed presentation.
function mountView(host,context,config,spec){
 const doc=checkHost(host),win=doc.defaultView;
 const root=element(doc,"div","position:relative;display:inline-block;vertical-align:middle;box-sizing:border-box;isolation:isolate;overflow:visible;font:13px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;");
 const visual=element(doc,"div","position:absolute;pointer-events:none;z-index:-1;");
 visual.setAttribute("aria-hidden","true");root.append(visual);
 const displayHost=spec.atomicPresentation?visual.cloneNode(false):null;
 if(displayHost)root.append(displayHost);host.append(root);
 const start=win.performance.now(),clock=()=>Math.max(0,(win.performance.now()-start)/1000);
 let destroyed=false,queued=false,running=false,raf=0,current=null,lastKey=null,lastScene=null,lastRect=null,force=true,error=null,waiters=[],lastPlan=null;
 let preparedRevision=-1,prepared=null,rendered=0,skipped=0;
 const origin=()=>{
  if(config.origin!==undefined){if(!Array.isArray(config.origin)||config.origin.length!==2||!config.origin.every(val))throw RangeError("Invalid logical origin");return [...config.origin];}
  const b=root.getBoundingClientRect(),a=context.coordinateRoot?.getBoundingClientRect();
  if(!a)return [b.left,b.top];
  const style=win.getComputedStyle(context.coordinateRoot),dimension=k=>{
   const horizontal=k==="width",sides=horizontal?["Left","Right"]:["Top","Bottom"];
   const width=parseFloat(style[k]);return style.boxSizing==="border-box"?width:width+sides.reduce((v,side)=>v+parseFloat(style["padding"+side])+parseFloat(style["border"+side+"Width"]),0);
  };
  const sx=a.width/dimension("width"),sy=a.height/dimension("height");
  if(![sx,sy].every(x=>val(x)&&x>0))throw RangeError("Coordinate root has no finite axis-aligned extent");
  return [(b.left-a.left)/sx,(b.top-a.top)/sy];
 };
 const presenter=createFramePresenter(visual,(viewport,job)=>{
  if(preparedRevision!==job.revision){
   if(!current)throw Error("No current LP26 frame");
   const world=origin();
   prepared={world,render:current.make(world,current.scene)};
   preparedRevision=job.revision;
  }
  const v={...viewport,origin:[viewport.origin[0]+prepared.world[0],viewport.origin[1]+prepared.world[1]]};
  return prepared.render(v);
 },{retainLastFrame:true,trackGeometry:true,immediateDraw:spec.immediateDraw??false,...context.presentation,...config.presentation,displayHost,onError:e=>{error=e;try{config.onError?.(e);}catch{} }});
 const cleanups=[];
 function on(el,type,fn,options){el.addEventListener(type,fn,options);cleanups.push(()=>el.removeEventListener(type,fn,options));}
 function settle(){if(running||queued||raf)return;const ws=waiters;waiters=[];for(const w of ws)error?w.reject(error):presenter.whenIdle().then(w.resolve,w.reject);}
 function schedule(){if(!destroyed&&!running&&!raf){raf=win.requestAnimationFrame(()=>{raf=0;void run();});}}
 function invalidate(hard=false){if(destroyed)return;force||=hard;queued=true;schedule();}
 async function run(){
  if(destroyed||running||!queued){settle();return;}
  running=true;queued=false;const hard=force;force=false;
  let animate=false;
  try{
   const frame=spec.sample(clock()),scene=snapshotScene(config.scene??context.scene),rect=frame.extent;
   if(!validRect(rect)||!validRect(frame.rect))throw RangeError("Invalid mounted LP26 geometry");
   animate=!!frame.animate;
   const size=frame.rect.slice(2);
   for(const [i,k] of ["width","height"].entries()){const v=size[i]+"px";if(root.style[k]!==v)root.style[k]=v;}
   setBox(visual,rect);
   const changed=hard||!same(frame.key,lastKey)||lastScene!==scene||!same(rect,lastRect);
   if(changed){
    current={...frame,scene};preparedRevision=-1;
    lastPlan=await presenter.draw({logicalWidth:rect[2],origin:rect.slice(0,2),samples:config.samples??context.samples});
    if(!destroyed){lastKey=frame.key;lastScene=scene;lastRect=[...rect];rendered++;}
   }else skipped++;
   error=null;
  }catch(e){if(!destroyed){error=e;try{config.onError?.(e);}catch{} }}
  finally{running=false;if(!destroyed&&!error&&(queued||animate)){queued=true;schedule();}else{if(error)queued=false;settle();}}
 }
 const api={
  element:root,
  get disposed(){return destroyed;},
  get stats(){return Object.freeze({rendered,skipped});},
  invalidate:()=>invalidate(true),
  whenIdle(){if(destroyed)return Promise.reject(Error("LP26 view disposed"));if(!running&&!queued&&!raf)return error?Promise.reject(error):presenter.whenIdle();return new Promise((resolve,reject)=>waiters.push({resolve,reject}));},
  dispose(){if(destroyed)return;destroyed=true;queued=false;win.cancelAnimationFrame(raf);raf=0;for(const cleanup of cleanups.splice(0))cleanup();spec.dispose?.();presenter.dispose();root.remove();context.views.delete(api);const ws=waiters;waiters=[];for(const w of ws)w.reject(Error("LP26 view disposed"));}
 };
 try{spec.mount?.({root,doc,win,clock,on,invalidate,api});}
 catch(e){api.dispose();throw e;}
 context.views.add(api);invalidate(true);
 return api;
}

// Host glyph coverage is generated at the final tile sampling lattice,
// never a cached fixed-resolution bitmap. Native text matrix evaluation is
// performed inside the canonical renderer, before subsample accumulation.
// An explicit host vector path or coverage function can replace browser text.
function buttonForeground(doc,config,layout,viewport){
 const v=validateViewport(viewport),S=v.samples;
 if(typeof config.foregroundCoverage==="function")return config.foregroundCoverage;
 if(config.foregroundVector){
  const path=config.foregroundVector,[x,y]=layout.rect;
  return (px,py)=>{
   const q=contourField(path.contours,[px-x,py-y],{fillRule:path.fillRule,tolerance:Math.min(path.tolerance,v.pixel/16)});
   if(q.distance===null||!q.converged)throw RangeError("Unresolved button foreground vector boundary");
   return Number(q.distance<=0);
  };
 }
 const text=config.label||"Button",font=controlFont(config),[x,y,w,h]=layout.rect;
 const canvas=doc.createElement("canvas");canvas.width=v.width*S;canvas.height=v.height*S;
 const ctx=canvas.getContext("2d",{willReadFrequently:true});if(!ctx)throw Error("Control glyph coverage unavailable");
 const density=v.rate*S,ox=(x-v.origin[0])*density,oy=(y-v.origin[1])*density;
 ctx.setTransform(density,0,0,density,ox,oy);ctx.fillStyle="#fff";
 ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
 if(config.foregroundPath!==undefined)ctx.fill(new doc.defaultView.Path2D(config.foregroundPath),"nonzero");
 else{
  ctx.font=font;ctx.direction=config.rtl?"rtl":"ltr";ctx.textAlign="center";
  const m=ctx.measureText(text),ascent=m.actualBoundingBoxAscent,descent=m.actualBoundingBoxDescent;
  ctx.textBaseline="alphabetic";ctx.fillText(text,w/2,(h+ascent-descent)/2);
 }
 const rgba=ctx.getImageData(0,0,canvas.width,canvas.height).data,stride=canvas.width;
 return markControlCoverage((_x,_y,i,sx,sy)=>rgba[((Math.floor(i/v.width)*S+sy)*stride+(i%v.width)*S+sx)*4+3]/255);
}
function titleAdvances(kind,c,doc){
 if(c.labelWidths!==undefined)return [...c.labelWidths];
 const measure=doc.createElement("canvas").getContext("2d");if(!measure)throw Error("Control text measurement unavailable");
 measure.font=controlFont(c);
 const labels=kind==="button"?[c.label||"Button"]:kind==="command-menu"?[c.label||"Menu",...c.items]:segments(kind)||menu(kind)?c.items:[];
 return labels.map(s=>measure.measureText(s).width);
}
// This bounded native screen-placement route is used only when all its
// integer-coordinate preconditions are met. CSS and AppKit Y axes differ.
function mountedMenuGeometry(s,origin,frameSize,c,root,doc){
 if(!root||c.layout?.appKitGeometry!==undefined||c.menuPlacement==="portable"||!["dropdown","command-menu"].includes(c.kind))return null;
 const b=root.getBoundingClientRect(),win=doc.defaultView,scale=b.width/frameSize[0];
 if(!(scale>0)||Math.abs(scale-b.height/frameSize[1])>1e-8)return null;
 const screen=[0,0,win.innerWidth/scale,win.innerHeight/scale],button=[b.left/scale,(win.innerHeight-b.bottom)/scale,...frameSize];
 const width=c.layout?.menuWidth??Math.max(90,Math.ceil(Math.max(...titleAdvances(c.kind,c,doc))+32));
 const separators=[],height=24*s.count+10;
 if(c.layout?.rowHeight!==undefined&&c.layout.rowHeight!==24)return null;
 if(![...screen,...button,width,height].every(Number.isInteger)||![16,20,24,28].includes(button[3]))return null;
 if(width>screen[2]-12||height>screen[3]-12)return null;
 const top=button[1]+button[3],py=top-height>=6?top-height:top;
 if(py<6||py+height>screen[3]-6)return null;
 const placed=nativeAppKitMenuPlacement(button,[width,height],screen,s.rtl);
 return {menuWidth:width,appKitGeometry:{kind:"menu-rows",separators,origin:[origin[0]+placed[0]-button[0],origin[1]+button[1]+button[3]-placed[1]-height]}};
}
function controlSize(kind,config,doc){
 if(config.size!==undefined){if(!Array.isArray(config.size)||config.size.length!==2||!config.size.every(x=>val(x)&&x>0))throw RangeError("Invalid control size");return config.size.slice();}
 const base=toggle(kind)?"toggle":kind==="command-menu"?"dropdown":segments(kind)?"segmented":kind;
 const size=config.controlSize??"regular";
 if(kind==="toolbar-segmented")return [Math.max(60,61.5*config.items.length),36];
 const widths=titleAdvances(kind,config,doc);
 return [...nativeControlIntrinsicMetrics(base,{controlSize:size,labelWidths:widths,pullsDown:kind==="command-menu",sliderWidth:base==="slider"?(config.sliderWidth??240):undefined,rtl:!!config.rtl}).frame];
}
function stateOptions(config,now){
 return {scheme:config.scheme,style:config.style,count:Math.max(1,config.items?.length??0),selected:config.selected??0,value:typeof config.value==="boolean"?Number(config.value):config.value,steps:config.steps,increment:config.increment,enabled:config.enabled,reduceMotion:config.reduceMotion,rtl:config.rtl,continuous:config.continuous,disabledItems:config.disabledItems,time:now};
}
// Explicit opt-in motion preview. The native UIKit geometry and motion
// are exercised through the existing package renderer. The stationary
// AppKit paint stack is intentionally retained as a labeled placeholder;
// no equivalence to the UIKit optical composition is asserted.
function mountUIKitLensMotionPreview(host,context,initial){
 const config=opts(initial,{kind:"glass-segmented",items:[],enabled:true,scheme:context.scheme});
 if(config.kind!=="glass-segmented"||config.disabledItems?.length||config.layout?.appKitGeometry!==undefined)throw RangeError("UIKit lens motion preview requires enabled segments and no AppKit geometry override");
 const doc=checkHost(host),win=doc.defaultView;
 config.reduceMotion??=win.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches??false;
 function geometry(c){
  if(!Array.isArray(c.items)||c.items.length<2||!c.items.every(v=>typeof v==="string"))throw RangeError("UIKit lens requires at least two labels");
  if(c.size!==undefined&&(!Array.isArray(c.size)||c.size.length!==2||c.size[1]!==48))throw RangeError("UIKit lens motion preview requires 48pt height");
  const widths=c.segmentWidths?[...c.segmentWidths]:Array(c.items.length).fill((c.size?.[0]??100*c.items.length)/c.items.length);
  const total=widths.reduce((a,b)=>a+b,0);
  if(widths.length!==c.items.length||!widths.every(w=>val(w)&&w>8)||!val(total)||c.size&&Math.abs(total-c.size[0])>1e-9)throw RangeError("Invalid UIKit lens segment widths");
  return {widths,size:[total,48]};
 }
 let geom=geometry(config),lens=segmentLensHostStateV1({widths:geom.widths,rtl:!!config.rtl,selected:config.selected??0,reduceMotion:config.reduceMotion});
 let env,items=[],pointer=null,lastLayout=null,focused=false;
 function nativeState(){
  const m=lens.model,s=nativeControlState("glass-segmented",{scheme:config.scheme,style:config.style,count:geom.widths.length,selected:m.selected,enabled:config.enabled,rtl:!!config.rtl,reduceMotion:config.reduceMotion,time:m.time});
  return Object.freeze({...s,highlight:m.highlight,tracking:m.tracking,pressed:m.tracking,phase:m.tracking?"tracking":"idle",focused,changed:m.changed,activate:m.activate});
 }
 function makeLayout(origin,time,captured=lens,c=config,g=geom){
  const m=captured.model,p=segmentLensHostPoseV1(captured,time);
  const s=nativeControlState("glass-segmented",{scheme:c.scheme,style:c.style,count:g.widths.length,selected:m.selected,enabled:c.enabled,rtl:captured.rtl,time:m.time});
  const base=nativeControlLayout(s,{...c.layout,rect:[...origin,...g.size],time});
  const [x,y]=origin,selection=Object.freeze([x+p.center-p.width/2,y+24-p.height/2,p.width,p.height]);
  const regions=Object.freeze({...base.regions,thumb:selection,items:Object.freeze(m.centers.map((cx,i)=>Object.freeze([x+cx-g.widths[i]/2,y,g.widths[i],48])))});
  const solid=Object.freeze(base.solid.filter(l=>!l.id.startsWith("divider-")&&!l.id.startsWith("press")).map(l=>l.id.startsWith("selected-")?Object.freeze({...l,rect:selection,radius:Math.min(p.width,p.height)/2}):l));
  return Object.freeze({...base,regions,solid,lensPreview:true});
 }
 function sync(l){
  if(!env)return;
  lastLayout=l;const {root}=env;
  root.style.width=geom.size[0]+"px";root.style.height="48px";root.style.color=config.scheme==="dark"?"#fff":"#111";root.style.font=controlFont(config);
  root.style.cursor=config.enabled?"pointer":"default";
  root.setAttribute("aria-disabled",String(!config.enabled));
  for(let i=0;i<items.length;i++){
   const n=items[i];n.textContent=config.items[i];n.setAttribute("aria-checked",String(lens.model.selected===i));n.setAttribute("aria-disabled",String(!config.enabled));n.tabIndex=config.enabled&&lens.model.selected===i?0:-1;
   setBox(n,l.regions.items[i]);
  }
 }
 function rebuild(){
  for(const n of items)n.remove();items=[];
  for(let i=0;i<config.items.length;i++){
   const n=element(doc,"button",labelStyle);n.type="button";n.dataset.index=String(i);n.setAttribute("role","radio");env.root.append(n);items.push(n);
  }
 }
 function dispatch(event,input={},silent=false){
  const now=Math.max(lens.model.time,env.clock());
  lens=advanceSegmentLensHostV1(lens,event,now,input);
  const state=nativeState();sync(makeLayout([0,0],now));env.invalidate();
  if(!silent&&state.changed)config.onChange?.(state.selected,state);
  if(!silent&&state.activate)config.onAction?.(state.selected,state);
 }
 function cancel(){if(lens.model.tracking)dispatch("cancel");const old=pointer;pointer=null;if(old!==null&&env.root.hasPointerCapture?.(old))env.root.releasePointerCapture(old);}
 function selectFromHost(i){
  if(!config.enabled||lens.model.tracking||!Number.isInteger(i)||i<0||i>=geom.widths.length)return;
  const h={index:i,position:lens.model.centers[i],inside:true};
  dispatch("down",h);dispatch("up",h);items[i]?.focus({preventScroll:true});
 }
 const execution=createControlExecution(context.controlSources);
 const mounted=mountView(host,context,config,{
  immediateDraw:true,atomicPresentation:true,dispose(){execution.dispose();},
  mount(e){
   env=e;const {root,on}=e;root.style.touchAction="none";root.dataset.lp26Control="glass-segmented";root.dataset.lp26Profile="uikit-motion-preview";root.setAttribute("role","radiogroup");root.setAttribute("aria-label",config.ariaLabel||config.label||"Options");
   rebuild();
   function hit(ev){const b=root.getBoundingClientRect();return segmentLensHitTestV1({widths:geom.widths,rtl:lens.rtl,point:[(ev.clientX-b.left)*geom.size[0]/b.width,(ev.clientY-b.top)*48/b.height]});}
   on(root,"pointerdown",ev=>{
    if(ev.button!==0||!config.enabled||pointer!==null)return;const h=hit(ev);if(!h.inside)return;
    ev.preventDefault();items[h.index]?.focus({preventScroll:true});pointer=ev.pointerId;try{root.setPointerCapture(pointer);}catch{}
    dispatch("down",h);
   });
   on(root,"pointermove",ev=>{if(pointer===ev.pointerId)dispatch("move",hit(ev));});
   on(root,"pointerup",ev=>{if(pointer!==ev.pointerId)return;const h=hit(ev);pointer=null;dispatch("up",h);if(root.hasPointerCapture?.(ev.pointerId))root.releasePointerCapture(ev.pointerId);});
   for(const type of ["pointercancel","lostpointercapture"])on(root,type,ev=>{if(pointer===ev.pointerId)cancel();});
   on(root,"focusin",()=>{focused=true;});on(root,"focusout",ev=>{if(!root.contains(ev.relatedTarget)){focused=false;cancel();}});
   on(root,"keydown",ev=>{
    if(!config.enabled||!keyMap[ev.key])return;
    const k=keyMap[ev.key];ev.preventDefault();if(k==="escape"){cancel();return;}
    if(ev.repeat&&["enter","space"].includes(k))return;
    let i=lens.model.selected;
    if(k==="left"||k==="right")i+=((k==="right")!==lens.rtl?1:-1);
    else if(k==="home")i=0;else if(k==="end")i=items.length-1;
    else if(k==="space"||k==="enter")i=Number(ev.target?.dataset?.index??i);else return;
    selectFromHost(Math.max(0,Math.min(items.length-1,i)));
   });
   on(root,"click",ev=>{if(ev.detail===0&&ev.target?.dataset?.index!==undefined){ev.preventDefault();selectFromHost(Number(ev.target.dataset.index));}});
   sync(makeLayout([0,0],0));
  },
  sample(time){
   time=Math.max(time,lens.model.time);lens=advanceSegmentLensHostV1(lens,"tick",time);
   const captured=lens,c={...config,layout:{...config.layout}},g={widths:geom.widths.slice(),size:geom.size.slice()},l=makeLayout([0,0],time,captured,c,g);sync(l);
   // Only the enclosing presentation allocation is rounded outward.
   // Lens positions, dimensions and the scene sampling lattice are unchanged.
   const raw=extentOf(l.rect,[l.regions.thumb,...l.solid.map(controlSolidBounds)],config.outset??0);
   const left=Math.floor(raw[0]),top=Math.floor(raw[1]),extent=[left,top,Math.ceil(raw[0]+raw[2])-left,Math.ceil(raw[1]+raw[3])-top];
   return {rect:l.rect,extent,key:l,animate:segmentLensHostPendingV1(captured,time),make:(origin,scene)=>{
    const world=makeLayout(origin,time,captured,c,g);
    return v=>execution.frame(()=>renderNativeControlFrame(world,scene,v,{...c.renderOptions,backend:c.backend??context.backend,[controlExecution]:execution}));
   }};
  }
 });
 Object.defineProperties(mounted,{state:{get:nativeState},layout:{get:()=>lastLayout},lensState:{get:()=>lens.model},lensPose:{get:()=>segmentLensHostPoseV1(lens,Math.max(lens.model.time,env.clock()))}});
 mounted.setValue=()=>{throw TypeError("Not a value control");};
 mounted.setSelected=i=>dispatch("set",{index:i},true);
 mounted.setEnabled=enabled=>{if(typeof enabled!=="boolean")throw TypeError("Invalid enabled state");if(!enabled)cancel();config.enabled=enabled;sync(makeLayout([0,0],Math.max(lens.model.time,env.clock())));env.invalidate();};
 mounted.focus=()=>items[lens.model.selected]?.focus({preventScroll:true});
 mounted.update=patch=>{
  if(mounted.disposed)throw Error("LP26 view disposed");
  if(patch.kind!==undefined&&patch.kind!==config.kind||patch.segmentLensProfile!==undefined&&patch.segmentLensProfile!==config.segmentLensProfile||patch.disabledItems?.length||patch.layout?.appKitGeometry!==undefined)throw RangeError("Unqualified UIKit lens preview update");
  const c={...config,...patch},g=geometry(c),structural=["items","segmentWidths","size","rtl","reduceMotion"].some(k=>Object.hasOwn(patch,k)&&!same(c[k],config[k]));
  if(structural){cancel();const selected=Math.min(c.items.length-1,patch.selected??lens.model.selected);lens=segmentLensHostStateV1({widths:g.widths,rtl:!!c.rtl,selected,reduceMotion:c.reduceMotion,time:Math.max(lens.model.time,env.clock())});}
  Object.assign(config,c);geom=g;if(structural)rebuild();
  if(!structural&&Object.hasOwn(patch,"selected"))mounted.setSelected(patch.selected);
  if(Object.hasOwn(patch,"enabled")&&!patch.enabled)cancel();
  sync(makeLayout([0,0],Math.max(lens.model.time,env.clock())));env.invalidate(true);
 };
 return mounted;
}
function mountControl(host,context,initial){
 if(initial?.segmentLensProfile==="uikit-motion-preview")return mountUIKitLensMotionPreview(host,context,initial);
 const config=opts(initial,{kind:"button",label:"",items:[],enabled:true,scheme:context.scheme});
 const kind=config.kind;
 if(!LP26_CONTROL_KINDS.includes(kind))throw RangeError("Unknown LP26 control kind");
 if(segments(kind)||menu(kind)){if(!Array.isArray(config.items)||!config.items.length||!config.items.every(s=>typeof s==="string"))throw TypeError("Control items required");}
 else config.items=[];
 const doc=checkHost(host),win=doc.defaultView,reduce=win.matchMedia?.("(prefers-reduced-motion: reduce)");
 if(config.reduceMotion===undefined)config.reduceMotion=reduce?.matches??false;
 let size=controlSize(kind,config,doc);
 let state=kind==="command-menu"?nativeCommandMenuState(stateOptions(config,0)):nativeControlState(kind,stateOptions(config,0));
 let ui,activePointer=null,trigger=null,popup=null,items=[],labelNode=null,lastLayout=null;
 const isOpen=()=>kind==="command-menu"?state.open:state.phase==="open";
 const openLike=()=>kind==="command-menu"?state.open:state.phase==="open"||state.phase==="closing";
 function resolveLayout(s,origin,time,frameSize,c){
  const options={...c.layout,rect:[...origin,...frameSize],time};
  if(menu(kind)){
   // Explicit viewport origin is local to the mounted control. Rebase its
   // full document, glass frame and clip together for world rendering.
   const g0=options.appKitGeometry;
   if(g0?.kind==="menu-rows"&&g0.viewport&&g0.origin)options.appKitGeometry={...g0,origin:[origin[0]+g0.origin[0],origin[1]+g0.origin[1]]};
   options.menuWidth??=Math.max(90,Math.ceil(Math.max(...titleAdvances(kind,c,doc))+32));
   const g=mountedMenuGeometry(s,origin,frameSize,c,ui?.root,doc);if(g)Object.assign(options,g);
   if(kind==="command-menu")return nativeCommandMenuLayout(s,options);
  }
  // Native intrinsic segment geometry is admitted only for the original
  // host-resolved title advances. Slider-rest snapping is a separate explicit
  // measured 2x route and cannot be generalized into an animated/zoomed view.
  if(kind==="segmented"&&c.size===undefined&&c.layout?.appKitGeometry===undefined)
   return nativeControlIntrinsicLayout(s,{...c.layout,origin,time,controlSize:c.controlSize??"regular",labelWidths:titleAdvances(kind,c,doc)});
  if(kind==="slider"&&c.layout?.appKitGeometry===undefined&&c.nativeRestingGeometry!==false){
   const [w,h]=frameSize,p=nativeControlPose(s,time);
   if([12,14,16,20].includes(h)&&w>=199&&w<=263.5&&Number.isInteger(2*w)&&s.phase==="idle"&&!s.tracking&&s.motion==="none"&&p.thumbProgress.every(v=>v===0)&&p.thumbMaterial===0)
    options.appKitGeometry={kind:"slider-rest",displayScale:2};
  }
  return nativeControlLayout(s,options);
 }
 const layout=(origin,time,s=state)=>resolveLayout(s,origin,time,size,config);
 function notify(previous,event){
  if(kind==="command-menu"){if(state.invoked!==null)config.onAction?.(state.invoked,state);return;}
  if((event==="set"||event==="enable"||event==="focus")&&!state.activate)return;
  if(state.changed)config.onChange?.(toggle(kind)?Boolean(state.value):kind==="slider"?state.value:state.selected,state);
  if(state.activate)config.onAction?.(kind==="button"?undefined:kind==="slider"?state.value:toggle(kind)?Boolean(state.value):state.selected,state);
 }
 function dispatch(event,input={},silent=false){
  if(ui?.api.disposed)return;
  const previous=state,now=Math.max(state.time,ui?.clock()??0);
  state=kind==="command-menu"?advanceNativeCommandMenu(state,event,now,input):advanceNativeControl(state,event,now,input);
  sync(layout([0,0],now));
  ui?.invalidate();
  if(!silent||state.activate||state.invoked!=null)notify(previous,event);
 }
 function focusElement(index){
  const el=segments(kind)?items[index??state.selected]:trigger;
  el?.focus({preventScroll:true});
 }
 function sync(l){
  if(!ui)return;
  lastLayout=l;
  ui.root.style.width=l.rect[2]+"px";ui.root.style.height=l.rect[3]+"px";
  ui.root.style.color=state.scheme==="dark"?"#fff":"#111";ui.root.style.font=controlFont(config);
  ui.root.style.cursor=state.enabled?"pointer":"default";
  const disabled=!state.enabled;
  if(trigger){
   trigger.setAttribute("aria-disabled",String(disabled));trigger.tabIndex=disabled?-1:0;
   if(kind==="slider"){trigger.setAttribute("aria-valuemin","0");trigger.setAttribute("aria-valuemax","1");trigger.setAttribute("aria-valuenow",String(state.value));}
   else if(toggle(kind))trigger.setAttribute("aria-checked",String(!!state.value));
   if(menu(kind)){trigger.setAttribute("aria-expanded",String(isOpen()));if(state.highlight===null)trigger.removeAttribute("aria-activedescendant");else trigger.setAttribute("aria-activedescendant",items[state.highlight]?.id??"");}
   if(labelNode){labelNode.style.color=kind==="button"&&config.foreground!=="dom"?"transparent":"";const text=kind==="dropdown"?config.items[state.selected]:config.label|| (kind==="command-menu"?"Menu":"Button");if(labelNode.textContent!==text)labelNode.textContent=text;}
   setBox(trigger,l.rect);
  }
  if(popup){
   popup.hidden=!l.regions.popup;
   popup.style.pointerEvents=isOpen()?"auto":"none";
   popup.style.opacity=String(kind==="command-menu"?1:l.pose.opacity);
   if(l.regions.popup)setBox(popup,l.regions.popup);
  }
  for(let i=0;i<items.length;i++){
   const item=items[i],unavailable=disabled||state.disabledItems.includes(i),b=l.regions.items[i],sep=l.regions.menuSeparators?.some(v=>v.index===i);
   const clip=l.regions.menuClip;
   const clipTop=clip&&b?Math.max(0,clip[1]-b[1]):0,clipBottom=clip&&b?Math.max(0,b[1]+b[3]-clip[1]-clip[3]):0;
   item.style.visibility=sep||clip&&b&&clipTop+clipBottom>=b[3]?"hidden":"";
   item.style.clipPath=clip&&b?`inset(${clipTop}px 0px ${clipBottom}px 0px)`:"";
   if(item.textContent!==config.items[i])item.textContent=config.items[i];
   item.setAttribute("aria-disabled",String(unavailable));
   if(segments(kind)){item.setAttribute("aria-checked",String(state.selected===i));item.tabIndex=!unavailable&&state.selected===i?0:-1;}
   else if(kind==="dropdown")item.setAttribute("aria-selected",String(state.selected===i));
   item.style.opacity=unavailable?".45":"1";
   if(b)setBox(item,b,popup?l.regions.popup?.slice(0,2):undefined);
  }
 }
 function buildItems(){
  for(const item of items)item.remove();items=[];
  if(!segments(kind)&&!menu(kind))return;
  for(let i=0;i<config.items.length;i++){
   const item=element(doc,"button",labelStyle+(menu(kind)?"justify-content:flex-start;padding:0 9px;":""));
   item.type="button";item.id="lp26-item-"+serial+"-"+i;
   item.dataset.index=String(i);item.setAttribute("role",segments(kind)?"radio":kind==="dropdown"?"option":"menuitem");item.tabIndex=-1;
   (popup??ui.root).append(item);items.push(item);
  }
 }
 function commandKey(key){
  if(key==="escape"){dispatch("dismiss");return;}
  if(key==="space"||key==="enter"){if(!isOpen())dispatch("open");else if(state.highlight!==null)dispatch("choose",{index:state.highlight});return;}
  if(["up","down","home","end"].includes(key)){
   if(!isOpen())dispatch("open");
   const dir=key==="up"||key==="end"?-1:1;
   let i=key==="home"?-1:key==="end"?state.count:state.highlight??(dir>0?-1:state.count);
   while((i+=dir)>=0&&i<state.count)if(!state.disabledItems.includes(i)){dispatch("move",{index:i});break;}
  }
 }
 const execution=createControlExecution(context.controlSources);
 const mounted=mountView(host,context,config,{
  immediateDraw:true,atomicPresentation:true,
  dispose(){execution.dispose();},
  mount(env){
   ui=env;serial++;
   const {root,on}=env;root.style.touchAction="none";root.setAttribute("data-lp26-control",kind);
   if(segments(kind)){root.setAttribute("role","radiogroup");root.setAttribute("aria-label",config.ariaLabel||config.label||"Options");}
   else{
    trigger=element(doc,kind==="button"||menu(kind)?"button":"div",labelStyle);
    if(trigger.tagName==="BUTTON")trigger.type="button";
    if(kind==="slider")trigger.setAttribute("role","slider");
    if(toggle(kind))trigger.setAttribute("role","switch");
    trigger.setAttribute("aria-label",config.ariaLabel||config.label||kind);
    if(menu(kind)){trigger.setAttribute("role",kind==="dropdown"?"combobox":"button");trigger.setAttribute("aria-haspopup",kind==="dropdown"?"listbox":"menu");}
    if(kind==="button"||menu(kind)){
     labelNode=element(doc,"span","overflow:hidden;text-overflow:ellipsis;white-space:nowrap;");trigger.append(labelNode);
     if(menu(kind)){
      const arrow=doc.createElementNS("http://www.w3.org/2000/svg","svg");arrow.setAttribute("viewBox","0 0 10 12");arrow.setAttribute("aria-hidden","true");arrow.style.cssText="width:10px;height:12px;flex:none;margin-inline-start:6px;";
      const path=doc.createElementNS(arrow.namespaceURI,"path");path.setAttribute("d",kind==="dropdown"?"M2 4 5 1 8 4 M2 8 5 11 8 8":"M2 4 5 7 8 4");path.setAttribute("fill","none");path.setAttribute("stroke","currentColor");path.setAttribute("stroke-width","1.25");path.setAttribute("stroke-linecap","round");path.setAttribute("stroke-linejoin","round");arrow.append(path);trigger.append(arrow);
     }
    }
    root.append(trigger);
   }
   if(menu(kind)){
    popup=element(doc,"div","position:absolute;z-index:2;");popup.id="lp26-popup-"+serial;popup.setAttribute("role",kind==="dropdown"?"listbox":"menu");popup.hidden=true;trigger.setAttribute("aria-controls",popup.id);root.append(popup);
   }
   buildItems();
   const point=e=>{const b=root.getBoundingClientRect();return [(e.clientX-b.left)*size[0]/b.width,(e.clientY-b.top)*size[1]/b.height];};
   const hit=e=>nativeControlHitTest(layout([0,0],Math.max(state.time,env.clock())),point(e));
   const targetIndex=e=>{const item=e.target?.closest?.("[data-index]");return item&&root.contains(item)?Number(item.dataset.index):null;};
   on(root,"pointerdown",e=>{
    if(e.button!==0||!state.enabled||activePointer!==null)return;
    const h=hit(e);if(!h.inside)return;
    e.preventDefault();focusElement(segments(kind)?h.index??state.selected:undefined);
    activePointer=e.pointerId;try{root.setPointerCapture(e.pointerId);}catch{}
    if(kind==="command-menu"){if(!isOpen())dispatch("open");else if(h.index===null)dispatch("dismiss");else dispatch("move",{index:h.index});}
    else if(kind==="dropdown"&&isOpen()&&h.index===null)dispatch("dismiss");
    else dispatch("down",h);
   });
   on(root,"pointermove",e=>{
    if(activePointer!==e.pointerId&&!isOpen())return;
    const h=hit(e);
    if(kind==="command-menu"){if(isOpen())dispatch("move",{index:h.index});}
    else dispatch("move",h);
   });
   on(root,"pointerup",e=>{
    if(activePointer!==e.pointerId)return;const h=hit(e);activePointer=null;
    if(root.hasPointerCapture?.(e.pointerId))root.releasePointerCapture(e.pointerId);
    if(kind==="command-menu"){if(isOpen()&&h.index!==null)dispatch("choose",{index:h.index});}
    else dispatch("up",h);
   });
   const cancel=e=>{if(activePointer!==e.pointerId)return;activePointer=null;if(kind==="command-menu")dispatch("dismiss");else dispatch("cancel");};
   on(root,"pointercancel",cancel);on(root,"lostpointercapture",cancel);
   on(doc,"pointerdown",e=>{if(menu(kind)&&isOpen()&&!root.contains(e.target))dispatch("dismiss");},true);
   on(root,"focusin",()=>{if(kind!=="command-menu")dispatch("focus",{focused:true},true);});
   on(root,"focusout",e=>{if(root.contains(e.relatedTarget))return;if(kind==="command-menu"){if(isOpen())dispatch("dismiss");}else dispatch("focus",{focused:false},true);});
   on(root,"keydown",e=>{
    const key=keyMap[e.key];if(!key||!state.enabled)return;e.preventDefault();
    if(e.repeat&&["space","enter"].includes(key))return;
    if(kind==="command-menu")commandKey(key);
    else if(segments(kind)&&["space","enter"].includes(key)){const i=targetIndex(e);if(i!==null&&!state.disabledItems.includes(i)){dispatch("down",{index:i});dispatch("up",{index:i});}}
    else{
     const qualified=(["slider","segmented","glass-segmented"].includes(kind)&&["left","right","home","end"].includes(key))||(toggle(kind)&&["space","enter"].includes(key));
     if(config.keyboardPolicy==="native-focused"&&qualified&&state.focused){
      const previous=state;state=advanceNativeFocusedControlKey(state,key,Math.max(state.time,env.clock()));sync(layout([0,0],state.time));env.invalidate();notify(previous,"key");
     }else dispatch("key",{key});
     if(segments(kind))focusElement(state.selected);
    }
   });
   // Keyboard-generated and assistive-technology clicks have no pointer
   // detail. Pointer clicks already traversed the reducer; never emit twice.
   on(root,"click",e=>{
    if(e.detail!==0||!state.enabled)return;e.preventDefault();
    const i=targetIndex(e);
    if(kind==="command-menu"){if(i!==null)dispatch("choose",{index:i});else commandKey("enter");}
    else if(segments(kind)&&i!==null){dispatch("down",{index:i});dispatch("up",{index:i});}
    else if(kind==="dropdown"&&i!==null)dispatch("choose",{index:i});
    else if(kind!=="slider")dispatch("key",{key:"enter"});
   });
   sync(layout([0,0],0));
  },
  sample(time){
   if(kind!=="command-menu"){
    const previous=state;
    state=advanceNativeControl(state,"tick",Math.max(state.time,time));
    if(state.activate||state.changed)notify(previous,"tick");
   }
   const captured=state,l=layout([0,0],Math.max(state.time,time),captured),frameSize=size.slice(),frameConfig={...config,layout:{...config.layout}};
   sync(l);
   const rect=localRect(size),extent=extentOf(rect,[l.regions.popup,l.regions.thumb,...l.solid.map(a=>a.id==="menu-highlight"&&l.regions.menuClip?l.regions.menuClip:controlSolidBounds(a)),...l.glass.map(x=>x.rect)],config.outset??0);
   const backend=config.backend??context.backend,options={...config.renderOptions,backend,[controlExecution]:execution};
   return {rect,extent,key:{layout:l,label:kind==="button"?config.label:null,font:controlFont(config),foreground:config.foreground,foregroundPath:config.foregroundPath,foregroundVector:config.foregroundVector,coverage:config.foregroundCoverage},animate:kind!=="command-menu"&&nativeControlAnimationPending(state,Math.max(state.time,time)),make:(origin,scene)=>{
    const world=resolveLayout(captured,origin,Math.max(captured.time,time),frameSize,frameConfig);
    return v=>execution.frame(()=>renderNativeControlFrame(world,scene,v,kind==="button"&&frameConfig.foreground!=="dom"?{...options,foregroundCoverage:buttonForeground(doc,frameConfig,world,v)}:options));
   }};
  }
 });
 Object.defineProperties(mounted,{state:{get:()=>state},layout:{get:()=>lastLayout}});
 mounted.setValue=(value,{animate=false}={})=>{if(!toggle(kind)&&kind!=="slider")throw TypeError("Not a value control");if(toggle(kind))value=Number(value);dispatch("set",{value,animate},true);};
 mounted.setSelected=index=>{if(!segments(kind)&&kind!=="dropdown")throw TypeError("Not a selection control");dispatch("set",{index},true);};
 mounted.setEnabled=enabled=>{config.enabled=enabled;dispatch("enable",{enabled},true);};
 mounted.focus=()=>focusElement();
 mounted.update=patch=>{
  if(mounted.disposed)throw Error("LP26 view disposed");
  if(patch.kind!==undefined&&patch.kind!==kind)throw RangeError("Control kind is immutable; remount to change kind");
  const structural=["scheme","style","items","steps","increment","rtl","continuous","disabledItems","reduceMotion"].some(k=>Object.hasOwn(patch,k)&&!same(config[k],patch[k]));
  if(Object.hasOwn(patch,"items")&&(!Array.isArray(patch.items)||!patch.items.length||!patch.items.every(s=>typeof s==="string")))throw TypeError("Control items required");
  Object.assign(config,patch);
  if(structural){
   const now=Math.max(state.time,ui.clock()),old=state;
   const next={...stateOptions(config,now),value:typeof patch.value==="boolean"?Number(patch.value):patch.value??old.value,selected:Math.min(config.items.length-1,patch.selected??old.selected??0)};
   if(!segments(kind)&&!menu(kind))next.selected=0;
   if(kind==="command-menu")state=nativeCommandMenuState(next);else state=nativeControlState(kind,next);
   buildItems();size=controlSize(kind,config,doc);activePointer=null;
  }else{
   if(Object.hasOwn(patch,"value")&&(toggle(kind)||kind==="slider"))mounted.setValue(patch.value);
   if(Object.hasOwn(patch,"selected")&&(segments(kind)||kind==="dropdown"))mounted.setSelected(patch.selected);
   if(Object.hasOwn(patch,"enabled"))mounted.setEnabled(patch.enabled);
   if(Object.hasOwn(patch,"size")||Object.hasOwn(patch,"controlSize")||Object.hasOwn(patch,"label")||Object.hasOwn(patch,"labelWidths")||Object.hasOwn(patch,"sliderWidth")||Object.hasOwn(patch,"font"))size=controlSize(kind,config,doc);
  }
  sync(layout([0,0],Math.max(state.time,ui.clock())));ui.invalidate(true);
 };
 return mounted;
}

// All arbitrary frame routes are available through the same presentation,
// invalidation, scene and resource lifecycle. Factory receives world origin,
// so geometry and backdrop share a single coordinate space.
function mountFrame(host,context,initial){
 const config={...initial};
 let view;
 view=mountView(host,context,config,{
  mount({root}){if(config.content)root.append(config.content);},
  sample(){
   const frameConfig={...config},rect=localRect(frameConfig.size),extent=extentOf(rect,[],frameConfig.outset??0);
   return {rect,extent,key:frameConfig,make:(origin,scene)=>{
    const provider=frameConfig.frame({origin,rect:translated(rect,origin),scene,backend:frameConfig.backend??context.backend});
    if(typeof provider!=="function")throw TypeError("LP26 frame factory must return a renderer");
    return provider;
   }};
  }
 });
 view.update=patch=>{if(view.disposed)throw Error("LP26 view disposed");if(Object.hasOwn(patch,"content")&&patch.content!==config.content){config.content?.remove?.();if(patch.content)view.element.append(patch.content);}Object.assign(config,patch);view.invalidate();};
 return view;
}
// All descriptor variants use the same canonical renderer and input adapter.
function mountGlass(host,context,initial,resolveSurface=glassEffect){
 const config={...initial};let env,content,hover=0,press=0,point=[0,0],active=null;
 const view=mountView(host,context,config,{
  mount(e){
   env=e;const {root,on,doc}=e;
   content=config.content;if(content)root.append(content);
   const locate=event=>{const b=root.getBoundingClientRect();point=[(event.clientX-b.left)*config.size[0]/b.width,(event.clientY-b.top)*config.size[1]/b.height];};
   const change=event=>{if(config.interaction!==undefined||config.enabled===false)return;locate(event);e.invalidate();};
   on(root,"pointerenter",event=>{hover=1;change(event);});
   on(root,"pointermove",change);
   on(root,"pointerleave",event=>{hover=0;change(event);});
   on(root,"pointerdown",event=>{if(event.button!==0)return;active=event.pointerId;press=1;change(event);});
   const end=event=>{if(event.pointerId!==active)return;active=null;press=0;change(event);};
   on(doc,"pointerup",end,true);on(doc,"pointercancel",end,true);
   on(root,"keydown",event=>{if([" ","Enter"].includes(event.key)){press=1;e.invalidate();}});
   on(root,"keyup",event=>{if([" ","Enter"].includes(event.key)){press=0;e.invalidate();}});
   on(root,"focusout",event=>{if(!root.contains(event.relatedTarget)){press=0;e.invalidate();}});
   on(e.win,"blur",()=>{active=null;hover=press=0;e.invalidate();});
  },
  sample(){
   const c={...config},rect=localRect(c.size),capturedPoint=point.slice(),h=c.enabled===false?0:hover,p=c.enabled===false?0:press;
   const resolve=r=>typeof c.surface==="function"?c.surface(r):c.surface??resolveSurface({...c.glassOptions,rect:r,glass:c.glass??c.glassOptions?.glass??Glass.regular});
   const local=resolve(rect);
   const interaction=c.interaction??(local.glass.isInteractive||c.container?.surfaces.some(s=>s.glass.isInteractive)||c.union?.some(s=>s.glass.isInteractive)?{pointer:[...capturedPoint,0,0],hover:h,press:p}:{});
   const pose=s=>c.transition?glassEffectTransition(c.transition.from,c.transition.to,c.transition.progress,c.transition.style):c.presence?glassEffectPresence(s,c.presence.progress,c.presence):null;
   // Preserve the existing glass destination policy; new descriptor presence
   // can opt into additional extent using the same logical outset.
   const extent=extentOf(rect,[],c.outset??0);
   return {rect,extent,key:{surface:local,container:c.container,union:c.union,unionOptions:c.unionOptions,transition:c.transition,presence:c.presence,interaction},make:(origin,scene)=>{
    const surface=resolve(translated(rect,origin)),backend=c.backend??context.backend;
    const state=c.interaction??(interaction.pointer?{...interaction,pointer:[capturedPoint[0]+origin[0],capturedPoint[1]+origin[1],0,0]}:interaction);
    const q=pose(surface);
    if(q)return async v=>{const a=await render(q.surface,scene,v,state,{backend});if(q.opacity!==1)for(let i=0;i<a.length;i++)a[i]*=q.opacity;return a;};
    if(c.container)return v=>renderContainer(c.container,scene,v,state,{backend});
    if(c.union)return v=>renderUnion(c.union,scene,v,{...c.unionOptions,backend,state});
    return v=>render(surface,scene,v,state,{backend});
   }};
  }
 });
 view.update=patch=>{
  if(view.disposed)throw Error("LP26 view disposed");
  if(Object.hasOwn(patch,"content")&&patch.content!==content){content?.remove?.();content=patch.content;if(content)env.root.append(content);}
  Object.assign(config,patch);view.invalidate();
 };
 return view;
}
function mountAppKitGlass(host,context,initial){
 const c={...initial};
 const resolve=rect=>glassEffectView({...c,rect,contentView:c.content}).surface;
 const view=mountGlass(host,context,{...c,surface:resolve});
 const update=view.update;view.update=patch=>{Object.assign(c,patch);update(patch);};
 return view;
}
function mountPublicContainer(host,context,initial,appKit=false){
 const c={...initial};const build=()=>{
  const container=appKit?new GlassEffectContainerView({spacing:c.spacing,contentView:c.content}):new GlassEffectContainer({spacing:c.spacing});
  for(const member of c.members??[]){if(appKit&&member.surface)container.addView(member);else container.add(member);}
  return container;
 };
 const view=mountGlass(host,context,{...c,container:build()});
 const update=view.update;view.update=patch=>{Object.assign(c,patch);update({...patch,container:build()});};
 return view;
}
// Explicit public Glass overload and AppKit bezel keep the caller-resolved
// geometry; native controls retain their existing, more specific route.
function publicButtonNativeOptions(context,c,variant){
 if(c.appearance==="descriptor"||c.tintColor!==undefined||c.glassOptions!==undefined||c.interaction!==undefined)return null;
 if(c.glass!==undefined&&!(variant==="regular"&&c.glass instanceof Glass&&!c.glass.hasTint&&["regular","clear"].includes(c.glass.style)))return null;
 if(variant==="appkit"){
  if(!c.size||!c.radii)return null;
  const radius=Math.min(nativeButtonRadius(c.size[1]),c.size[0]/2);
  if(!c.radii.every(r=>r===radius))return null;
 }
 return {...c,kind:"button",scheme:c.scheme??c.glass?.scheme??context.scheme,style:variant==="prominent"?"prominent":c.glass?.style??"regular"};
}
function mountPublicButton(host,context,initial,variant){
 let config={...initial},native=publicButtonNativeOptions(context,config,variant),view=native?mountControl(host,context,native):mountPublicButtonDescriptor(host,context,config,variant);
 // The canonical native-control route is preferred for matching standard
 // declarations; explicit custom descriptor changes are still supported.
 const facade={
  get element(){return view.element;},get disposed(){return view.disposed;},get stats(){return view.stats;},get state(){return view.state;},get layout(){return view.layout;},
  invalidate:()=>view.invalidate(),whenIdle:()=>view.whenIdle(),dispose:()=>{view.dispose();context.views.delete(facade);},
  update(patch){
   if(view.disposed)throw Error("LP26 view disposed");
   const next={...config,...patch},nextNative=publicButtonNativeOptions(context,next,variant);
   if(Boolean(native)!==Boolean(nextNative)){
    const replacement=nextNative?mountControl(host,context,nextNative):mountPublicButtonDescriptor(host,context,next,variant);
    if(view.element.parentNode===host)host.insertBefore(replacement.element,view.element);
    view.dispose();view=replacement;context.views.delete(view);
   }else if(nextNative)view.update({...patch,scheme:nextNative.scheme,style:nextNative.style});
   else view.update(patch);
   config=next;native=nextNative;
  }
 };
 context.views.delete(view);context.views.add(facade);return facade;
}
function mountPublicButtonDescriptor(host,context,initial,variant){
 const c={label:"Button",enabled:true,...initial},doc=checkHost(host),button=element(doc,"button",labelStyle+"inset:0;width:100%;height:100%;cursor:pointer;");
 button.type="button";
 const sync=()=>{button.disabled=!c.enabled;button.textContent=c.label;button.setAttribute("aria-label",c.ariaLabel??c.label);};
 sync();button.onclick=()=>c.onAction?.();
 const resolve=rect=>{
  if(variant==="appkit")return appKitGlassButtonEffect({rect,radii:c.radii,scheme:c.scheme??context.scheme,tintColor:c.tintColor??null});
  const glass=variant==="prominent"?glassProminentButtonStyle(c.tintColor??null):glassButtonStyle(c.glass??false,c.tintColor??null);
  return defaultGlassEffect({...c.glassOptions,rect,glass:glass.appearance(c.scheme??glass.scheme)});
 };
 const view=mountGlass(host,context,{...c,surface:resolve,content:button});
 const update=view.update;view.update=patch=>{Object.assign(c,patch);sync();update(patch);};
 return view;
}
// The SDK explicitly leaves toolbar item order, automatic visibility, rects,
// radii and accent resolution to the host. The canonical group planner owns
// visibility and grouping; no new optical algorithm or native layout claim.
function mountToolbar(host,context,initial){
 const c={...initial},doc=checkHost(host),overlay=element(doc,"div","position:absolute;inset:0;");
 overlay.setAttribute("role","toolbar");
 const build=origin=>{
  const plan=toolbarBackgroundPlan(c.entries);
  const container=new GlassEffectContainer({spacing:0});
  for(const group of plan){
   const bounds=c.groups[group.ids[0]];
   if(!group.visible)continue;
   if(!bounds)throw RangeError("Missing host-resolved toolbar group geometry: "+group.ids[0]);
   const surface=toolbarGlassBackground(group,{...bounds,rect:translated(bounds.rect,origin),scheme:c.scheme??context.scheme,accentColor:c.accentColor??null});
   if(surface)container.add(surface);
  }
  return {plan,container};
 };
 const refresh=()=>{
  overlay.replaceChildren();
  for(const entry of c.entries){
   if(entry.kind!=="item"||!entry.content)continue;
   if(!validRect(entry.rect))throw RangeError("Missing toolbar item geometry");
   const holder=element(doc,"div","position:absolute;box-sizing:border-box;");
   holder.append(entry.content);setBox(holder,entry.rect);overlay.append(holder);
  }
 };
 const view=mountFrame(host,context,{...c,content:overlay,frame:({origin,scene,backend})=>{const {container}=build(origin);return v=>renderContainer(container,scene,v,{}, {backend});}});
 Object.defineProperty(view,"backgroundPlan",{get:()=>toolbarBackgroundPlan(c.entries)});
 const update=view.update;view.update=patch=>{Object.assign(c,patch);refresh();update(patch);};
 try{refresh();}catch(error){view.dispose();throw error;}
 return view;
}
function mountShell(host,context,initial,makeLayout){
 const config={...initial};
 let local=makeLayout([0,0],config);
 const view=mountFrame(host,context,{...config,size:config.size??local.rect.slice(2),frame:({origin,scene,backend})=>{
  const plan=makeLayout(origin,config);return v=>renderShellFrame(plan,scene,v,{...config.renderOptions,backend});
 }});
 const update=view.update;view.update=patch=>{Object.assign(config,patch);local=makeLayout([0,0],config);update({...patch,size:config.size??local.rect.slice(2)});};
 Object.defineProperty(view,"layout",{get:()=>local});
 return view;
}
function mountWindow(host,context,initial){
 const config={...initial};
 let state=windowActivationState(config.active??true);
 const view=mountFrame(host,context,{...config,frame:({rect,scene,backend})=>{
  const surface=typeof config.surface==="function"?config.surface(rect):config.surface??glassEffect({rect,glass:config.glass??Glass.regular,shape:config.shape??"rounded-rectangle",radii:config.radii??[12,12,12,12]});
  const src=config.source??shellSourceFromScene(scene),style=surface.glass.style,scheme=surface.glass.scheme;
  if(style==="identity")return v=>render(surface,scene,v,undefined,{backend});
  const active=config.activeBinding??nativeWindowCapturedBinding({style,scheme,active:true,sourceRect:src.sourceRect,edr:src.edr??1});
  const inactive=config.inactiveBinding??nativeWindowCapturedBinding({style,scheme,active:false,sourceRect:src.sourceRect,edr:src.edr??1});
  return v=>renderWindowGlassFrame(surface,src.source,v,{...config.renderOptions,sourceRect:src.sourceRect,backend,active:active.uniforms,activeBleed:active.bleed,inactive:inactive.uniforms,inactiveBleed:inactive.bleed,inactiveWeight:Number(!state.committedActive)});
 }});
 const update=view.update;
 view.setActive=active=>{state=requestWindowActivation(state,active);state=commitWindowActivation(state,state.revision);view.invalidate();};
 Object.defineProperty(view,"state",{get:()=>state});
 view.update=patch=>{Object.assign(config,patch);if(Object.hasOwn(patch,"active"))view.setActive(patch.active);update(patch);};
 return view;
}
function mountClock(host,context,initial){
 const config={...initial};
 let requestRevision=0,disposed=false,run=null,plan=null,baseline=null;
 const doc=checkHost(host),svg=doc.createElementNS("http://www.w3.org/2000/svg","svg");
 svg.setAttribute("role","img");svg.style.cssText="position:absolute;inset:0;width:100%;height:100%;";
 const view=mountFrame(host,context,{...config,content:svg,frame:({origin,rect,scene,backend})=>{
  if(!run)return v=>new Float32Array(v.width*v.height*4);
  if(!config.glass&&!config.nativeAppearance)return v=>new Float32Array(v.width*v.height*4);
  // The canonical vector field evaluates relative to the surface center;
  // the SVG glyph run is in local top-left coordinates. Translate once,
  // independently of world position or destination zoom.
  const base=[baseline[0]-rect[2]/2,baseline[1]-rect[3]/2];
  const path=clockGlassUnionPath(run,config.pointSize,base);
  if(!path)return v=>new Float32Array(v.width*v.height*4);
  // Explicit portable glass field on native host glyph geometry. The
  // observed clock-specific optical compositor is not inferred here.
  const surface=glassEffect({rect,shape:"path",path,glass:config.glass??Glass.regular});
  const appearance=config.nativeAppearance,capturedPlan=plan,variant=config.variant??"settled";
  if(!appearance)return v=>render(surface,scene,v,undefined,{backend});
  // Retain final-subsample compositing and explicit missing native operands.
  // No substitution of generic glass when a resolved binding was supplied.
  const binding=typeof appearance.background==="function"?appearance.background({surface,plan:capturedPlan,scene}):appearance.background;
  if(!binding||typeof appearance.vibrancy!=="function")throw TypeError("Native clock appearance needs a resolved background and vibrancy operands");
  return async viewport=>{
   const v=validateViewport(viewport),n=v.width*v.height,count=v.samples*v.samples,out=new Float32Array(n*4);
   let evaluator=null;
   try{
    for(let sy=0;sy<v.samples;sy++)for(let sx=0;sx<v.samples;sx++){
     const origin=[v.origin[0]+((sx+.5)/v.samples-.5)/v.rate,v.origin[1]+((sy+.5)/v.samples-.5)/v.rate],frame={...v,origin,samples:1};
     const f=await renderAirFrame(surface,binding.source,binding.uniforms,frame,{sourceRect:binding.sourceRect,bleed:binding.bleed,backend}),plane=f.rgba;
     if(f.backend==="gpu"&&!evaluator)evaluator=await createNativeAppearanceEvaluator();
     for(const layer of ["gradient","highlight"]){
      let queries=[],indices=[];
      const flush=async()=>{
       if(!queries.length)return;
       const result=evaluator?await evaluator.evaluate(queries):queries.map(q=>({rgba:vibrantColorMatrix(q)}));
       result.forEach((r,j)=>plane.set(r.rgba,indices[j]*4));queries=[];indices=[];
      };
      for(let i=0;i<n;i++){
       const x=origin[0]+(i%v.width+.5)/v.rate,y=origin[1]+(Math.floor(i/v.width)+.5)/v.rate,destination=Array.from(plane.subarray(i*4,i*4+4));
       const operands=appearance.vibrancy({layer,x,y,plan:capturedPlan,destination,scene});
       if(operands===null)continue;
       queries.push(nativeClockGlassVibrancyQuery(variant,layer,{...operands,destination:operands.destination??destination}));indices.push(i);
       if(queries.length===4096)await flush();
      }
      await flush();
     }
     for(let i=0;i<out.length;i++)out[i]+=plane[i]/count;
    }
    return out;
   }finally{evaluator?.dispose();}
  };
 }});
 async function refresh(){
  const revision=++requestRevision,request=clockFontRequest(config.text,config.pointSize);
  const next=config.run??await config.resolveRun?.(request);
  if(disposed||revision!==requestRevision)return;
  if(!next)throw TypeError("Clock requires a native resolved glyph run or resolveRun");
  baseline=config.baseline??[0,config.pointSize];
  if(config.alignment){
   plan=clockGlassAlignedPlan(next,config.pointSize,config.variant??"settled",config.alignment);
   baseline=plan.baselineOrigin;
  }else plan=clockGlassPlan(next,config.pointSize,config.variant??"settled",baseline);
  run=next;
  svg.setAttribute("aria-label",config.text);svg.setAttribute("viewBox","0 0 "+config.size.join(" "));
  const paths=clockFontSVGPaths(next,baseline);
  svg.replaceChildren(...paths.map(d=>{const p=doc.createElementNS(svg.namespaceURI,"path");p.setAttribute("d",d);p.setAttribute("fill",config.fill??"currentColor");p.setAttribute("fill-rule","nonzero");return p;}));
  svg.style.visibility=config.glass||config.nativeAppearance?"hidden":"visible";view.invalidate();
 }
 const update=view.update,dispose=view.dispose;
 view.update=patch=>{Object.assign(config,patch);update(patch);view.ready=refresh();return view.ready;};
 view.dispose=()=>{disposed=true;requestRevision++;dispose();};
 Object.defineProperty(view,"plan",{get:()=>plan});
 view.ready=refresh();return view;
}
function mountNotification(host,context,initial={}){
 const config=opts(initial,{width:SHELL_EVIDENCE.notification.width,height:SHELL_EVIDENCE.notification.height,scheme:context.scheme,groupCount:1,style:"banner"});
 const intrinsic=config.nativeMetrics===undefined?null:nativeNotificationIntrinsic(config.nativeMetrics);
 if(intrinsic){
  if(config.style!=="banner"||config.groupCount!==1||initial.width!==undefined&&initial.width!==intrinsic.width||initial.height!==undefined&&initial.height!==intrinsic.height)throw RangeError("Unqualified native banner geometry");
  config.width=intrinsic.width;config.height=intrinsic.height;
 }
 let state=notificationState(config.style,config.groupCount),start=0,drag=0,grab=null,ui,label,close,timeout=0;
 function send(event,input){
  const previous=state;state=advanceNotification(state,event,input);
  if(state.phase!==previous.phase)start=ui.clock();
  if(state.activate)config.onAction?.(state);
  if(state.phase==="exiting"&&previous.phase!=="exiting")config.onDismiss?.(state.reason,state);
  ui.invalidate();
 }
 function base(origin,captured=state){
  const [x,y]=origin,w=config.width,h=config.height,gap=config.gap??8;
  return notificationLayout(captured,{...config.layout,screen:[x,y,w,Math.max(h,(h+gap)*Math.min(32,config.groupCount))],width:w,height:h,margin:0,top:0,gap,scheme:config.scheme});
 }
 const view=mountView(host,context,config,{
  mount(env){
   ui=env;const {root,on}=env;
   root.style.cursor="pointer";root.style.touchAction="none";root.setAttribute("role","status");
   label=element(root.ownerDocument,"button",labelStyle+"justify-content:flex-start;text-align:left;padding:0 16px;white-space:normal;");
   label.type="button";
   if(intrinsic){
    label.style.padding="0";label.style.display="block";
    const addText=(text,top,height,weight)=>{const el=element(root.ownerDocument,"span","position:absolute;white-space:pre-wrap;overflow:hidden;text-align:left;line-height:16px;font-size:13px;font-weight:"+weight+";");el.textContent=text??"";setBox(el,[intrinsic.textLeading,top,intrinsic.lineWidth,height]);label.append(el);};
    addText(config.title,12,intrinsic.titleHeight,"600");addText(config.body,intrinsic.bodyOffset,intrinsic.bodyHeight,"400");
   }else label.textContent=[config.title,config.body].filter(Boolean).join(" — ");
   root.append(label);
   close=element(root.ownerDocument,"button",labelStyle+"z-index:3;");close.type="button";close.setAttribute("aria-label","Close notification");root.append(close);
   on(close,"click",e=>{e.stopPropagation();send("close");});
   on(label,"click",e=>{if(e.detail===0){send("press");send("release");}});
   on(root,"pointerenter",()=>send("hover"));on(root,"pointerleave",()=>{if(grab===null)send("leave");});
   on(root,"pointerdown",e=>{if(e.button!==0||e.target===close)return;grab={id:e.pointerId,x:e.clientX,scale:config.width/root.getBoundingClientRect().width};root.setPointerCapture?.(e.pointerId);send("press");});
   on(root,"pointermove",e=>{if(grab?.id===e.pointerId){drag=Math.max(0,(e.clientX-grab.x)*grab.scale);ui.invalidate();}});
   on(root,"pointerup",e=>{if(grab?.id!==e.pointerId)return;const swipe=notificationDragPose(drag,config.width,config.swipeThreshold??config.width/2).dismiss;grab=null;drag=0;send(swipe?"swipe":"release",{inside:true});});
   on(root,"pointercancel",()=>{grab=null;drag=0;send("cancel");});
   if(config.timeoutMs>0)timeout=env.win.setInterval(()=>{if(state.phase==="visible")send("timeout");},config.timeoutMs);
   send("show");
  },
  sample(time){
   let animate=state.phase==="entering"||state.phase==="exiting",progress=animate?Math.min(1,(time-start)*1000/notificationDuration(state.reason)):1;
   if(animate&&progress===1){send(state.phase==="entering"?"arrive":"finish");animate=false;}
   const captured=state,pose=drag>0?notificationDragPose(drag,config.width,config.swipeThreshold??config.width/2):notificationPose(captured,progress,config.width,config.height);
   const local=applyNotificationPose(base([0,0]),pose);
   label.hidden=["hidden","dismissed"].includes(state.phase);close.hidden=label.hidden||!state.hover;label.style.display=label.hidden?"none":intrinsic?"block":"flex";close.style.display=close.hidden?"none":"flex";
   label.style.opacity=String(pose.opacity);close.style.opacity=String(pose.opacity);setBox(label,local.regions.action);setBox(close,local.regions.close);
   const rect=localRect([config.width,config.height]),extent=extentOf(rect,local.layers.map(l=>l.rect),config.outset??0),backend=config.backend??context.backend;
   return {rect,extent,key:local,animate,make:(origin,scene)=>{const p=applyNotificationPose(base(origin,captured),pose);return v=>renderShellFrame(p,scene,v,{...config.renderOptions,backend});}};
  },
  dispose(){if(timeout)ui.win.clearInterval(timeout);}
 });
 Object.defineProperty(view,"state",{get:()=>state});view.dispatch=event=>send(event);return view;
}

function mountApps(host,context,initial={}){
 const config=opts(initial,{size:[844,577],scheme:context.scheme,items:[],categories:[]});
 const doc=checkHost(host),overlay=element(doc,"div","position:absolute;inset:0;");
 let query="",category=null,selected=null;
 const layout=(origin,c)=>appsGallery({...c.layout,scheme:c.scheme,rect:[...origin,...c.size],categoryWidths:c.categories.map(x=>Math.max(44,x.length*7+16)),selectedCategory:Math.max(0,c.categories.indexOf(category))});
 const view=mountShell(host,context,{...config,content:overlay},layout);
 const search=element(doc,"input","position:absolute;border:0;background:transparent;color:inherit;font:inherit;outline-offset:2px;");
 search.type="search";search.placeholder="Applications";search.setAttribute("aria-label","Search applications");overlay.append(search);
 const list=element(doc,"div","position:absolute;display:grid;grid-template-columns:repeat(auto-fill,minmax(90px,1fr));gap:8px;align-content:start;overflow:auto;padding:8px;");overlay.append(list);
 const back=element(doc,"button",labelStyle);back.type="button";back.setAttribute("aria-label","Back");overlay.append(back);
 const more=element(doc,"button",labelStyle);more.type="button";more.setAttribute("aria-label","More");overlay.append(more);
 const tabs=element(doc,"div","position:absolute;");overlay.append(tabs);
 function refresh(){
  const l=view.layout;overlay.style.color=config.scheme==="dark"?"white":"#111";setBox(search,l.regions.placeholder);setBox(list,l.regions.gallery);setBox(back,l.regions.leading);setBox(more,l.regions.trailing);
  const found=searchApps(config.items,query,category);list.replaceChildren(...found.map(item=>{
   const b=element(doc,"button","background:none;border:0;color:inherit;min-height:60px;font:inherit;cursor:pointer;");b.type="button";b.textContent=item.name;b.setAttribute("aria-pressed",String(selected===item));b.onclick=()=>{selected=item;config.onSelect?.(item);refresh();};return b;
  }));
  setBox(tabs,l.regions.categories);tabs.replaceChildren(...l.regions.tabs.map((r,i)=>{const b=element(doc,"button",labelStyle);b.type="button";b.textContent=config.categories[i];b.setAttribute("aria-pressed",String(category===config.categories[i]));setBox(b,r,l.regions.categories.slice(0,2));b.onclick=()=>{category=config.categories[i];view.update({});refresh();};return b;}));
 }
 search.oninput=()=>{query=search.value;refresh();};back.onclick=()=>{category=null;query="";search.value="";view.update({});refresh();config.onBack?.();};more.onclick=()=>config.onMore?.();
 const update=view.update;view.update=patch=>{Object.assign(config,patch);update(patch);refresh();};refresh();return view;
}
function mountDock(host,context,initial={}){
 const config=opts(initial,{scheme:context.scheme,items:[],tileSize:SHELL_EVIDENCE.dock.tileSize,orientation:"bottom"});
 const doc=checkHost(host),overlay=element(doc,"div","position:absolute;inset:0;display:flex;align-items:center;justify-content:center;");
 const make=(origin,c)=>dockLayout({...c.layout,origin,scheme:c.scheme,orientation:c.orientation,tileSize:c.tileSize,length:c.length??Math.max(c.tileSize,(c.items.length||1)*c.tileSize+16)});
 const view=mountShell(host,context,{...config,content:overlay},make);
 function refresh(){
  overlay.style.flexDirection=config.orientation==="bottom"?"row":"column";overlay.style.color=config.scheme==="dark"?"white":"#111";
  overlay.replaceChildren(...config.items.map((item,i)=>{
   const b=element(doc,"button","display:grid;place-items:center;flex:none;background:none;border:0;color:inherit;font:inherit;cursor:pointer;");
   b.type="button";b.style.width=b.style.height=config.tileSize+"px";b.setAttribute("aria-label",item.label);
   if(item.content)b.append(item.content);else b.textContent=item.label;
   b.onclick=()=>config.onSelect?.(item,i);return b;
  }));
 }
 const update=view.update;view.update=patch=>{Object.assign(config,patch);update(patch);refresh();};
 view.resize=(delta,min=16,max=128)=>view.update({tileSize:dockResize(config.tileSize,delta,config.orientation,min,max)});
 view.magnification=(peak,distance,reach)=>dockMagnification(config.tileSize,peak,distance,reach);
 refresh();return view;
}

// Public dependency-free browser interface. The only required shared input
// is the real source scene; all mounting and interaction machinery is owned
// here. Existing lower-level APIs remain unchanged and usable alongside it.
export function createLP26UI(options){
 const context={scene:snapshotScene(options?.scene),coordinateRoot:options.coordinateRoot??null,scheme:options.scheme??"dark",backend:options.backend??"auto",samples:options.samples??2,presentation:options.presentation??{},views:new Set(),controlSources:createControlSourcePool()};
 if(!["light","dark"].includes(context.scheme)||!["auto","cpu","gpu"].includes(context.backend))throw RangeError("Invalid LP26 host settings");
 let disposed=false;
 const call=(f,...args)=>{if(disposed)throw Error("LP26 UI disposed");return f(...args);};
 const api={
  get scene(){return context.scene;},
  setScene(scene){if(disposed)throw Error("LP26 UI disposed");scene=snapshotScene(scene);if(scene===context.scene)return;context.scene=scene;for(const view of context.views)view.invalidate();},
  control:(host,config)=>call(mountControl,host,context,config),
  frame:(host,config)=>call(mountFrame,host,context,config),
  glass:(host,config)=>call(mountGlass,host,context,config),
  glassEffect:(host,config)=>call(mountGlass,host,context,config,defaultGlassEffect),
  glassEffectView:(host,config)=>call(mountAppKitGlass,host,context,config),
  glassEffectContainer:(host,config)=>call(mountPublicContainer,host,context,config),
  glassEffectContainerView:(host,config)=>call(mountPublicContainer,host,context,config,true),
  glassButton:(host,config)=>call(mountPublicButton,host,context,config,"regular"),
  glassProminentButton:(host,config)=>call(mountPublicButton,host,context,config,"prominent"),
  appKitGlassButton:(host,config)=>call(mountPublicButton,host,context,config,"appkit"),
  toolbar:(host,config)=>call(mountToolbar,host,context,config),
  shell:(host,config)=>call(mountShell,host,context,config,(origin,c)=>typeof c.layout==="function"?c.layout(origin):c.layout),
  widget:(host,config={})=>call(mountShell,host,context,{scheme:context.scheme,...config},(origin,c)=>{
   if(c.nativeHost!==undefined){
    if(c.size!==undefined&&(c.size[0]!==164||c.size[1]!==164))throw RangeError("Native square widget content is 164 points");
    return nativeSquareWidgetHost({...c.nativeHost,host:[origin[0]-8,origin[1]-8,180,180],scheme:c.scheme});
   }
   return desktopWidget({...c.widget,origin,scheme:c.scheme,size:c.size?.[0]??c.widget?.size});
  }),
  apps:(host,config)=>call(mountApps,host,context,config),
  dock:(host,config)=>call(mountDock,host,context,config),
  notification:(host,config)=>call(mountNotification,host,context,config),
  window:(host,config)=>call(mountWindow,host,context,config),
  clock:(host,config)=>call(mountClock,host,context,config),
  dispose(){if(disposed)return;disposed=true;for(const view of [...context.views])view.dispose();}
 };
 const methods={button:"button",segmented:"segmented",glassSegmented:"glass-segmented",toolbarSegmented:"toolbar-segmented",slider:"slider",dropdown:"dropdown",toggle:"toggle",glassToggle:"glass-toggle",commandMenu:"command-menu"};
 for(const [name,kind] of Object.entries(methods))api[name]=(host,config={})=>api.control(host,{...config,kind});
 return Object.freeze(api);
}
