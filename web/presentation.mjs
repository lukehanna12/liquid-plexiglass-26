// Portable destination-pixel presentation, not a recovered native compositor.
// Logical geometry, optical source, and material are owned by the frame provider.
import {validateViewport} from "./precision.mjs";
const tuple=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
const positive=x=>Number.isFinite(x)&&x>0;
const rectOK=r=>tuple(r,4)&&positive(r[2])&&positive(r[3])&&Number.isFinite(r[0]+r[2])&&Number.isFinite(r[1]+r[3]);
export function planPresentation({rect,clip,origin=[0,0],logicalWidth,pixelRatio=1,samples=2,tileSize=256,maxPixels=33_554_432}){
 if(!rectOK(rect)||!rectOK(clip)||!tuple(origin,2)||!positive(logicalWidth)||!positive(pixelRatio)||
 !Number.isSafeInteger(tileSize)||tileSize<1||tileSize>1024||!Number.isSafeInteger(maxPixels)||maxPixels<1||maxPixels>67_108_864||!Number.isSafeInteger(samples)||samples<1||samples>16)throw RangeError("Invalid presentation geometry");
 const [x,y,w,h]=rect,[cx,cy,cw,ch]=clip,logicalPerCSS=logicalWidth/w,rate=pixelRatio/logicalPerCSS;
 // The visual viewport is the physical lattice anchor, including pinch pan.
 const px0=Math.floor((Math.max(x,cx)-cx)*pixelRatio),py0=Math.floor((Math.max(y,cy)-cy)*pixelRatio);
 const px1=Math.ceil((Math.min(x+w,cx+cw)-cx)*pixelRatio),py1=Math.ceil((Math.min(y+h,cy+ch)-cy)*pixelRatio);
 if(!positive(rate)||![px0,py0,px1,py1].every(Number.isSafeInteger))throw RangeError("Presentation precision exhausted");
 if(px1<=px0||py1<=py0||Math.min(x+w,cx+cw)<=Math.max(x,cx)||Math.min(y+h,cy+ch)<=Math.max(y,cy))return Object.freeze({rate,pixelRatio,tiles:Object.freeze([]),pixels:0});
 const width=px1-px0,height=py1-py0,pixels=width*height;
 if(!Number.isSafeInteger(pixels)||pixels>maxPixels)throw RangeError("Visible presentation exceeds pixel budget; no downsampling performed");
 const base=[origin[0]+(cx-x)*logicalPerCSS,origin[1]+(cy-y)*logicalPerCSS];
 if(!base.every(Number.isFinite)||Math.max(1,...base.map(Math.abs),...origin.map(Math.abs))*Number.EPSILON*16>1/rate/16)throw RangeError("Presentation coordinate precision exhausted; rebase first");
 const tiles=[];
 // Independently render every visible tile at its exact global pixel phase.
 // Bound both per-tile samples and the number of DOM objects.
 const side=Math.min(tileSize,Math.floor(Math.sqrt(16_777_216/(samples*samples))));
 if(Math.ceil(width/side)*Math.ceil(height/side)>4096)throw RangeError("Presentation tile budget exceeded");
 for(let py=py0;py<py1;py+=side)for(let px=px0;px<px1;px+=side){
  const tw=Math.min(side,px1-px),th=Math.min(side,py1-py);
  const view={width:tw,height:th,origin:[base[0]+px/rate,base[1]+py/rate],density:rate,magnification:1,samples};
  validateViewport(view);
  const bounds=[(cx-x+px/pixelRatio)/w,(cy-y+py/pixelRatio)/h,tw/(pixelRatio*w),th/(pixelRatio*h)];
  tiles.push(Object.freeze({pixel:Object.freeze([px,py,tw,th]),bounds:Object.freeze(bounds),viewport:Object.freeze({...view,origin:Object.freeze(view.origin)})}));
 }
 return Object.freeze({rate,pixelRatio,pixels,tiles:Object.freeze(tiles)});
}
const clamp=x=>Math.max(0,Math.min(1,x));
const encode=x=>{x=clamp(x);return x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;};
// Input is premultiplied linear sRGB, not native working-space/EDR values.
// A provider may instead return explicit straight, encoded RGBA8.
export function presentationRGBA8(frame,width,height){
 const n=width*height*4,src=frame?.rgba??frame;
 if(!Number.isSafeInteger(n)||n<4||src?.length!==n)throw RangeError("Invalid presentation frame length");
 if(src instanceof Uint8ClampedArray)return src.slice();
 if(!(src instanceof Float32Array||src instanceof Float64Array))throw TypeError("Expected premultiplied linear sRGB or straight RGBA8");
 const out=new Uint8ClampedArray(n);
 for(let i=0;i<n;i+=4){
  const a=src[i+3];if(!Number.isFinite(a)||a<0||a>1||![src[i],src[i+1],src[i+2]].every(Number.isFinite))throw RangeError("Invalid presentation sample");
  for(let k=0;k<3;k++)out[i+k]=255*(a>0?encode(src[i+k]/a):0);
  out[i+3]=255*a;
 }
 return out;
}
export function createFramePresenter(host,provider,{tileSize=256,maxPixels=33_554_432,retainLastFrame=false,trackGeometry=false,immediateDraw=false,displayHost=null,onError=()=>{}}={}){
 if(!host?.ownerDocument||typeof provider!=="function"||typeof onError!=="function")throw TypeError("Presentation host and frame provider required");
 const doc=host.ownerDocument,win=doc.defaultView;
 if(!win||win.getComputedStyle(host).position==="static")throw TypeError("Presentation host must establish a positioned containing block");
 const layer=doc.createElement("div");layer.style.cssText="position:absolute;inset:0;overflow:hidden;pointer-events:none";
 host.append(layer);
 // A separate committed host allows changing animation extents without
 // resizing or shifting the previously completed destination lattice.
 const paint=displayHost?doc.createElement("div"):layer;
 if(displayHost){paint.style.cssText=layer.style.cssText;displayHost.append(paint);}
 let spare=[],options=null,revision=0,disposed=false,raf=0,running=false,pending=false,lastPlan=null,query=null,waiters=[],observedGeometry=null,committedGeometry=null,committedView=null,geometryRAF=0,lastError=null;
 function snapshot(target=layer){
  const b=target.getBoundingClientRect(),vv=win.visualViewport;
  return {rect:[b.left,b.top,b.width,b.height],clip:vv?[vv.offsetLeft,vv.offsetTop,vv.width,vv.height]:[0,0,win.innerWidth,win.innerHeight],pixelRatio:win.devicePixelRatio*(vv?.scale??1)};
 }
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function settle(error,plan){
  const w=waiters;waiters=[];for(const {resolve,reject} of w)error?reject(error):resolve(plan);
 }
 function invalidate(){
  if(disposed||!options)return;
  observedGeometry=snapshot();
  revision++;pending=true;lastPlan=null;lastError=null;
  // Keep only a complete frame on its original lattice. In atomic-host mode
  // the old bounds stay unchanged while the next extent is measured/rendered.
  // External movement, viewport or DPR changes still invalidate stale pixels.
  const retained=displayHost?same(committedGeometry,snapshot(paint)):same(committedGeometry,observedGeometry)&&same(committedView,options);
  if(!retainLastFrame||!retained)paint.style.visibility="hidden";
  if(!running&&!raf)raf=win.requestAnimationFrame(()=>{raf=0;void run();});
 }
 async function run(){
  if(disposed||!pending||running)return;
  running=true;pending=false;const generation=revision,geometry=snapshot(),view=options;
  try{
   const plan=geometry.rect[2]>0&&geometry.rect[3]>0?planPresentation({...view,...geometry,tileSize,maxPixels}):Object.freeze({rate:0,pixelRatio:geometry.pixelRatio,pixels:0,tiles:Object.freeze([])});
   const fragment=doc.createDocumentFragment();
   for(const tile of plan.tiles){
    const {viewport:v,bounds}=tile;
    const frame=await provider(v,{revision:generation,isCurrent:()=>!disposed&&generation===revision});
    if(disposed||generation!==revision)return;
    const index=spare.findIndex(c=>c.width===v.width&&c.height===v.height);
    const c=index<0?doc.createElement("canvas"):spare.splice(index,1)[0];
    if(c.width!==v.width)c.width=v.width;if(c.height!==v.height)c.height=v.height;
    c.style.cssText="position:absolute;display:block;margin:0;padding:0;border:0;max-width:none;max-height:none;left:"+bounds[0]*100+"%;top:"+bounds[1]*100+"%;width:"+bounds[2]*100+"%;height:"+bounds[3]*100+"%";
    const ctx=c.getContext("2d");if(!ctx)throw Error("Presentation canvas unavailable");
    ctx.putImageData(new win.ImageData(presentationRGBA8(frame,v.width,v.height),v.width,v.height),0,0);
    fragment.append(c);
   }
   if(disposed||generation!==revision)return;
   if(!same(geometry,snapshot())){invalidate();return;}
   if(displayHost){
    for(const key of ["left","top","width","height"])displayHost.style[key]=host.style[key];
    if(!same(geometry,snapshot(paint)))throw Error("Committed presentation lattice mismatch");
   }
   const previous=Array.from(paint.children);paint.replaceChildren(fragment);
   // Reuse only detached exact-size scratch canvases; never modify a visible frame.
   spare=previous.length<=64&&previous.reduce((n,c)=>n+c.width*c.height,0)<=4194304?previous:[];committedGeometry=geometry;committedView=view;paint.style.visibility="visible";lastPlan=plan;settle(null,plan);
  }catch(error){if(!disposed&&generation===revision){paint.replaceChildren();paint.style.visibility="hidden";committedGeometry=null;committedView=null;lastError=error;settle(error);onError(error);}}
  finally{running=false;if(pending&&!disposed&&!raf)raf=win.requestAnimationFrame(()=>{raf=0;void run();});}
 }
 function watchDPR(){query?.removeEventListener("change",watchDPR);query=win.matchMedia("(resolution: "+win.devicePixelRatio+"dppx)");query.addEventListener("change",watchDPR,{once:true});invalidate();}
 function geometryChanged(){
  if(options&&!same(observedGeometry,snapshot()))invalidate();
  else if(displayHost&&committedGeometry&&(running||pending)&&!same(committedGeometry,snapshot(paint)))paint.style.visibility="hidden";
 }
 // Transform animations and sibling-driven layout movement do not necessarily
 // generate resize or mutation events. Track the actual destination lattice
 // only when requested; never rerender an unchanged lattice.
 function track(){if(disposed)return;geometryChanged();geometryRAF=win.requestAnimationFrame(track);}
 if(trackGeometry)geometryRAF=win.requestAnimationFrame(track);
 const observer=new win.ResizeObserver(geometryChanged);observer.observe(host);
 // ResizeObserver does not see transforms. Watch discrete host/ancestor
 // class or style changes, without observing our own tile DOM.
 const mutations=new win.MutationObserver(geometryChanged);
 for(let node=host;node;node=node.parentElement)mutations.observe(node,{attributes:true,attributeFilter:["style","class","hidden"]});

 for(const event of ["resize","scroll"])win.addEventListener(event,geometryChanged,{capture:true,passive:true});
 win.visualViewport?.addEventListener("resize",geometryChanged);win.visualViewport?.addEventListener("scroll",geometryChanged);watchDPR();
 return Object.freeze({
  get lastPlan(){return lastPlan;},
  draw(next){if(disposed)return Promise.reject(Error("Presenter disposed"));if(!next||!positive(next.logicalWidth))return Promise.reject(RangeError("Logical width required"));
   options={logicalWidth:next.logicalWidth,origin:(next.origin??[0,0]).slice(),samples:next.samples??2};
   const promise=new Promise((resolve,reject)=>waiters.push({resolve,reject}));invalidate();
   // Mounted controls already enter from their own rAF; avoid a second display interval.
   if(immediateDraw&&!running&&raf){win.cancelAnimationFrame(raf);raf=0;void run();}return promise;},
  invalidate,
  whenIdle(){if(disposed)return Promise.reject(Error("Presenter disposed"));geometryChanged();if(!running&&!pending&&!raf)return lastError?Promise.reject(lastError):Promise.resolve(lastPlan);return new Promise((resolve,reject)=>waiters.push({resolve,reject}));},
  dispose(){if(disposed)return;disposed=true;revision++;pending=false;win.cancelAnimationFrame(raf);win.cancelAnimationFrame(geometryRAF);observer.disconnect();mutations.disconnect();query?.removeEventListener("change",watchDPR);
   for(const event of ["resize","scroll"])win.removeEventListener(event,geometryChanged,true);
   win.visualViewport?.removeEventListener("resize",geometryChanged);win.visualViewport?.removeEventListener("scroll",geometryChanged);spare=[];if(displayHost)paint.remove();layer.remove();lastPlan=null;settle(Error("Presenter disposed"));}
 });
}
