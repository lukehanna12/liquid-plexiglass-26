// Logical macOS shell geometry. Native AX observations establish bounds only;
// captured background optics are native; corner radii, foreground colors and reflow are portable.
import {Glass,glassEffect,render,renderResolvedFilterFrame,renderAirFrame,validateViewport,contourField,createNativeAppearanceEvaluator,WebGPUUnavailableError} from "./api-core.mjs";
import {nativeShellBinding,nativeShellCapturedBinding,nativeShellMaterial,shellSourceFromScene,nativeShellVibrancy} from "./shell-native-material.mjs";
import {AirMipSource} from "./air-mip-source.mjs";
import {vibrantColorMatrix} from "./native-appearance.mjs";
const finite=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
const positive=x=>Number.isFinite(x)&&x>0;
const unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
const schemeOK=x=>x==="light"||x==="dark";
const rectOK=r=>finite(r,4)&&positive(r[2])&&positive(r[3])&&[r[0]+r[2],r[1]+r[3]].every(Number.isFinite);
const freeze=x=>{if(x&&typeof x==="object"&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
const rgba=(scheme,light,dark)=>scheme==="light"?light:dark;
export const SHELL_EVIDENCE=freeze({
 target:"macOS 26.5.1 / 25F80 / Apple M2",
 widget:{contentSize:164,hostSize:180,inset:8},
 apps:{size:[844,577],search:[59,11,729,34],searchButton:[61,17,25,22],leading:[15,10.5,34,34],trailing:[800,10.5,27,34],divider:[20,56,804,1],categoryRegion:[20,67,804,24],gallery:[0,102,844,475],scrollThumb:[835,105,6,72.5]},
 appsControls:{leading:"Back",search:"Search",trailing:"More",placeholder:"Applications"},
 dock:{tileSize:46,thickness:59,separatorHitWidth:21},
 notification:{width:344,height:57,top:50,right:16},
 scope:"AX bounds and system-font identity are observed; captured shell background and vibrancy operands are native; geometry outside observed bounds, interaction timing and layout policies are portable unless explicit native resolved state is supplied."
});
function layer(id,rect,radius,scheme,kind="glass",color=null,opacity=1){
 if(typeof id!=="string"||!id||!rectOK(rect)||!schemeOK(scheme)||!Number.isFinite(radius)||radius<0||radius>Math.min(rect[2],rect[3])/2||!unit(opacity)||!["glass","solid"].includes(kind)||kind==="solid"&&(!finite(color,4)||!color.every(unit)))throw RangeError("Invalid shell layer");
 return freeze({id,rect:[...rect],radius,scheme,kind,color:color&&[...color],opacity});
}
export function shellNativeLayer(id,rect,radius,scheme,profile,opacity=1){
 nativeShellMaterial(profile,scheme);
 return freeze({...layer(id,rect,radius,scheme,"glass",null,opacity),nativeProfile:profile});
}
function frame(rect,local){return [rect[0]+local[0],rect[1]+local[1],local[2],local[3]];}
function layout(kind,rect,layers,regions,extra={}){if(typeof kind!=="string"||!kind||!rectOK(rect)||!Array.isArray(layers)||!regions||typeof regions!=="object"||!extra||typeof extra!=="object")throw RangeError("Invalid shell layout");return freeze({...extra,kind,rect:[...rect],layers:[...layers],regions:{...regions}});}
export function desktopWidget({origin=[0,0],size=164,scheme="dark",active=false,style="automatic",radius=size*24/164}={}){
 if(!finite(origin,2)||!positive(size)||!schemeOK(scheme)||typeof active!=="boolean"||!["automatic","full-color","monochrome"].includes(style))throw RangeError("Invalid desktop widget");
 const rect=[...origin,size,size],resolved=style==="automatic"?(active?"full-color":"monochrome"):style;
 // Actual native widgets / forceSubdued profiles; automatic focus-to-variant routing remains portable.
 const layers=[shellNativeLayer("widget-background",rect,radius,scheme,resolved==="full-color"?"widget":"widget-subdued")];
 const inset=size*8/164;
 return layout("widget",rect,layers,{host:[origin[0]-inset,origin[1]-inset,size+2*inset,size+2*inset],content:rect},{active,style:resolved});
}
export function appsGallery(options={}){return appsGalleryMode(options,false);}
function appsGalleryMode({rect=[0,0,844,577],scheme="dark",selectedCategory=0,categoryWidths=[98.5,57.5,67.5],scroll=0,scrollFraction=72.5/469,slots=[],radius=24}={},categoryView=false){
 if(!rectOK(rect)||rect[2]<190||rect[3]<130||!schemeOK(scheme)||!Number.isInteger(selectedCategory)||selectedCategory<0||!Array.isArray(categoryWidths)||categoryWidths.length>100||!categoryWidths.every(positive)||!unit(scroll)||!positive(scrollFraction)||scrollFraction>1||!Array.isArray(slots)||slots.length>512)throw RangeError("Invalid Apps gallery");
 const [x,y,w,h]=rect,fg=rgba(scheme,[0,0,0,.09],[1,1,1,.12]),selected=rgba(scheme,[0,0,0,.12],[1,1,1,.18]);
 // Reference uses measured AX point offsets. Resize/reflow policy is portable.
 const search=frame(rect,[59,11,w-115,34]),searchButton=frame(rect,[61,17,25,22]),leading=frame(rect,[15,10.5,34,34]),trailing=frame(rect,[w-44,10.5,27,34]),divider=frame(rect,[20,56,w-40,1]),categories=frame(rect,[20,67,w-40,24]),gallery=frame(rect,[0,categoryView?57:102,w,h-(categoryView?57:102)]);
 const track=frame(rect,[w-18,categoryView?56:101,19,h-(categoryView?55:100)]),trackHeight=track[3]-8,thumbH=Math.min(trackHeight,Math.max(6,trackHeight*scrollFraction)),thumb=[rect[0]+w-9,track[1]+4+(trackHeight-thumbH)*scroll,6,thumbH];
 const layers=[shellNativeLayer("apps-panel",rect,radius,scheme,"apps"),layer("apps-search",search,17,scheme,"solid",fg),layer("apps-leading",leading,17,scheme,"solid",fg),layer("apps-trailing",trailing,13.5,scheme,"solid",fg),layer("apps-divider",divider,.5,scheme,"solid",fg)];
 // The native AX control roles and search button bounds are observed. Glyph
 // construction is a portable analytic counterpart, not a native symbol trace.
 const mark=rgba(scheme,[0,0,0,.72],[1,1,1,.84]),bc=[leading[0]+17,leading[1]+17],sc=[searchButton[0]+11,searchButton[1]+10],mc=[trailing[0]+13.5,trailing[1]+17];
 layers.push(shellStroke("apps-back-upper",[bc[0]+2,bc[1]-5],[bc[0]-3,bc[1]],1.8,scheme,mark),
  shellStroke("apps-back-lower",[bc[0]-3,bc[1]],[bc[0]+2,bc[1]+5],1.8,scheme,mark),
  shellRing("apps-search-ring",sc,5,1.6,scheme,mark),
  shellStroke("apps-search-handle",[sc[0]+3.6,sc[1]+3.6],[sc[0]+7,sc[1]+7],1.6,scheme,mark));
 for(let i=-1;i<=1;i++)layers.push(layer("apps-more-"+(i+1),[mc[0]+i*5-1.35,mc[1]-1.35,2.7,2.7],1.35,scheme,"solid",mark));
 let cursor=categories[0];const tabs=[];
 for(let i=0;i<categoryWidths.length;i++){
  const width=Math.min(categoryWidths[i],categories[0]+categories[2]-cursor);
  if(width<=0)break;const tab=[cursor,categories[1],width,24];tabs.push(tab);
  if(i===selectedCategory)layers.push(layer("apps-selected-category",tab,Math.min(12,width/2),scheme,"solid",selected));cursor+=width+8;
 }
 for(let i=0;i<slots.length;i++){
  const slot=slots[i];if(!slot||!rectOK(slot.rect)||typeof slot.selected!=="boolean")throw RangeError("Invalid app slot");
  const r=frame(rect,slot.rect);
  if(slot.selected&&r[0]>=gallery[0]&&r[1]>=gallery[1]&&r[0]+r[2]<=gallery[0]+gallery[2]&&r[1]+r[3]<=gallery[1]+gallery[3])layers.push(layer("apps-slot-"+i,r,Math.min(12,r[2]/2,r[3]/2),scheme,"solid",selected));
 }
 if(scrollFraction<1)layers.push(layer("apps-scroll-thumb",thumb,Math.min(3,thumbH/2),scheme,"solid",rgba(scheme,[0,0,0,.28],[1,1,1,.28])));
 return layout("apps",rect,layers,{search,searchButton,leading,trailing,divider,categories,gallery,tabs,scrollTrack:track,scrollThumb:thumb,placeholder:frame(rect,[90,11,w-146,34])},{controls:SHELL_EVIDENCE.appsControls});
}
// Portable deterministic search of the host catalog; no Spotlight private index or ranking.
export function searchApps(items,query="",category=null){
 if(!Array.isArray(items)||items.length>100000||typeof query!=="string"||category!==null&&typeof category!=="string")throw RangeError("Invalid catalog query");
 const fold=x=>[...x].map(ch=>ch.toLowerCase()).join("");
 const q=fold(query).split(/[\t-\r \u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+/u).filter(Boolean);
 return items.filter(item=>{if(!item||typeof item.name!=="string"||typeof item.category!=="string")throw TypeError("Invalid app record");const name=fold(item.name);return (category===null||item.category===category)&&q.every(t=>name.includes(t));});
}
export function dockLayout({origin=[0,0],orientation="bottom",tileSize=46,length=1634*tileSize/46,scheme="dark",separatorFractions=[],radius=length<59*tileSize/46?length/2:59*tileSize/46*.42}={}){
 if(!finite(origin,2)||!["bottom","left","right"].includes(orientation)||!positive(tileSize)||!positive(length)||!schemeOK(scheme)||!Array.isArray(separatorFractions)||separatorFractions.length>128||!separatorFractions.every(x=>unit(x)&&x>0&&x<1)||new Set(separatorFractions).size!==separatorFractions.length)throw RangeError("Invalid Dock layout");
 const scale=tileSize/46,t=59*scale,hit=21*scale,vertical=orientation!=="bottom",rect=[...origin,...(vertical?[t,length]:[length,t])];
 const transform=r=>frame(rect,vertical?[r[1],r[0],r[3],r[2]]:r);
 const layers=[shellNativeLayer("dock-glass",rect,radius,scheme,"dock")],separators=[];
 for(const [i,f] of [...separatorFractions].sort((a,b)=>a-b).entries()){
  const at=f*length,half=Math.min(hit/2,at,length-at),inset=t*.18,thickness=scale;
  const zone=transform([at-half,0,2*half,t]),line=transform([at-thickness/2,inset,thickness,t-2*inset]);
  if(line[0]<rect[0]||line[1]<rect[1]||line[0]+line[2]>rect[0]+rect[2]||line[1]+line[3]>rect[1]+rect[3])throw RangeError("Separator outside Dock");
  separators.push({hit:zone,line});layers.push(layer("dock-separator-"+i,line,Math.min(line[2],line[3])/2,scheme,"solid",rgba(scheme,[0,0,0,.24],[1,1,1,.24])));
 }
 return layout("dock",rect,layers,{separators},{orientation,tileSize});
}
// Explicit logical resize and portable smooth magnification, not native Dock curves.
export function dockResize(tileSize,delta,orientation,min,max){
 if(!positive(tileSize)||!finite(delta,2)||!["bottom","left","right"].includes(orientation)||!positive(min)||!positive(max)||min>max)throw RangeError("Invalid Dock resize");
 return Math.max(min,Math.min(max,tileSize+(orientation==="bottom"?-delta[1]:orientation==="left"?delta[0]:-delta[0])));
}
export function dockMagnification(tileSize,peak,distance,reach){
 if(!positive(tileSize)||!positive(peak)||peak<tileSize||!Number.isFinite(distance)||!positive(reach))throw RangeError("Invalid magnification");
 const t=Math.min(1,Math.abs(distance)/reach);return tileSize+(peak-tileSize)*(.5+.5*Math.cos(Math.PI*t));
}
// Authored foreground vector strokes, with continuous logical cap distance.
export function shellStroke(id,from,to,width,scheme,color,opacity=1){
 if(!finite(from,2)||!finite(to,2)||!positive(width))throw RangeError("Invalid stroke");
 const r=width/2,rect=[Math.min(from[0],to[0])-r,Math.min(from[1],to[1])-r,Math.abs(from[0]-to[0])+width,Math.abs(from[1]-to[1])+width];
 return freeze({...layer(id,rect,r,scheme,"solid",color,opacity),segment:[[...from],[...to]]});
}
// Exact analytic annulus in logical points; no polygon or sampled icon atlas.
export function shellRing(id,center,radius,width,scheme,color,opacity=1){
 if(!finite(center,2)||!positive(radius)||!positive(width)||width>=2*radius)throw RangeError("Invalid ring");
 const outer=radius+width/2,rect=[center[0]-outer,center[1]-outer,2*outer,2*outer];
 return freeze({...layer(id,rect,width/2,scheme,"solid",color,opacity),ring:[...center,radius]});
}
export function shellGlassSurface(l,options={}){
 if(l?.kind!=="glass")throw TypeError("Glass layer required");
 const g=options.glass??Glass.regular.appearance(l.scheme);
 return glassEffect({...options,id:l.id,rect:l.rect,shape:options.path?"path":"rounded-rectangle",radii:options.radii??Array(4).fill(l.radius),glass:g});
}
function solidCoverage(l,x,y){
 if(l?.kind!=="solid"||!Number.isFinite(x)||!Number.isFinite(y))throw TypeError("Solid layer and finite point required");
 const [a,b,w,h]=l.rect,r=l.radius,qx=Math.abs(x-a-w/2)-w/2+r,qy=Math.abs(y-b-h/2)-h/2+r;
 const d=Math.hypot(Math.max(0,qx),Math.max(0,qy))+Math.min(Math.max(qx,qy),0)-r;
 let distance=d;
 if(l.segment){
  const [a,b]=l.segment,dx=b[0]-a[0],dy=b[1]-a[1],n=dx*dx+dy*dy,t=n===0?0:Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/n));
  distance=Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)-l.radius;
 }
 if(l.ring)distance=Math.abs(Math.hypot(x-l.ring[0],y-l.ring[1])-l.ring[2])-l.radius;
 return Number(distance<=0);
}
export function shellSolidSample(l,x,y){
 const alpha=solidCoverage(l,x,y)*l.color[3]*l.opacity;return [l.color[0]*alpha,l.color[1]*alpha,l.color[2]*alpha,alpha];
}
// Explicit host-selected foreground masks and sample sources. The graph
// matrix is measured; assignment, geometry, sample LOD and hue policy are
// host operands, not inferred native foreground/compositor decisions.
function foregroundBindings(shell,bindings){
 if(!bindings||typeof bindings!=="object"||Array.isArray(bindings))throw RangeError("Invalid shell foreground bindings");
 const byId=new Map();
 for(const [id,b] of Object.entries(bindings)){
  const matches=shell.layers.filter(l=>l.id===id);
  if(matches.length!==1||matches[0].kind!=="solid"||!b||!(b.source instanceof AirMipSource)||!rectOK(b.sourceRect)||!Number.isFinite(b.lod)||!unit(b.opacity)||typeof b.preserveHue!=="boolean")throw RangeError("Invalid shell foreground binding");
  const c=nativeShellVibrancy(b.profile,matches[0].scheme);
  // Original contours in world points, bounded by the host layer rectangle.
  const path=b.path??null;
  if(path&&(!Array.isArray(path.contours)||!path.contours.length||path.contours.length>1024||!path.contours.every(c=>Array.isArray(c)&&c.length>0)||path.contours.reduce((n,c)=>n+c.length,0)>1024||!positive(path.tolerance)||!["nonzero","evenodd"].includes(path.fillRule)))throw RangeError("Invalid shell foreground path");
  if(path){
   const [x,y,w,h]=matches[0].rect;
   for(const q of path.contours)for(const seg of q)for(const v of seg)if(!finite(v,2)||v[0]<x||v[0]>x+w||v[1]<y||v[1]>y+h)throw RangeError("Foreground path outside layer bounds");
  }
  byId.set(id,{...b,path,matrix:c.matrix,clampLimit:c.clampLimit});
 }
 return byId;
}
function foregroundQuery(l,b,x,y,destination,rate){
 const [rx,ry,rw,rh]=l.rect;
 if(x<rx||x>rx+rw||y<ry||y>ry+rh||l.opacity===0||b.opacity===0)return null;
 let covered;
 if(b.path){
  const p=contourField(b.path.contours,[x,y],{fillRule:b.path.fillRule,tolerance:Math.min(b.path.tolerance,1/(rate*16))});
  if(p.distance===null||!p.converged)throw RangeError("Unresolved foreground vector boundary");
  covered=p.distance<=0;
 }else covered=solidCoverage(l,x,y);
 if(!covered)return null;
 const [a,c,w,h]=b.sourceRect;
 return {kind:"vibrant",sourceAlpha:l.opacity*b.opacity,sampled:b.source.sample([(x-a)/w,(y-c)/h],b.lod),destination,matrix:b.matrix,clampLimit:b.clampLimit,preserveHue:b.preserveHue};
}
// Composes layers at individual final logical samples, before integration.
// Resolved background and vibrancy inputs opt in independently; absent host
// input retains the explicitly portable foreground and native background path.
export async function renderShellFrame(shell,scene,viewport,{backend="auto",resolved={},surfaces={},nativeSource=null,foreground={}}={}){
 if(!shell||!Array.isArray(shell.layers)||shell.layers.length>512||!["cpu","gpu","auto"].includes(backend))throw RangeError("Invalid shell frame");
 const v=validateViewport(viewport),{width,height,origin,rate,samples}=v;
 if(width*height*samples*samples>16_777_216||width*height*samples*samples*Math.max(1,shell.layers.length)>134_217_728)throw RangeError("Shell sample budget exceeded");
 if(nativeSource&&(!(nativeSource.source instanceof AirMipSource)||!rectOK(nativeSource.sourceRect)||nativeSource.mapping!==undefined&&!["host","captured"].includes(nativeSource.mapping)))throw RangeError("Invalid shell source mapping");
 const bindings=foregroundBindings(shell,foreground),output=new Float32Array(width*height*4),count=samples*samples;
 let native=null,appearance=null;
 try{
 if(bindings.size&&backend!=="cpu"&&(backend==="gpu"||globalThis.navigator?.gpu)){
  try{appearance=await createNativeAppearanceEvaluator();}catch(e){if(backend!=="auto"||!(e instanceof WebGPUUnavailableError))throw e;}
 }
 for(let sy=0;sy<samples;sy++)for(let sx=0;sx<samples;sx++){
  const ox=origin[0]+((sx+.5)/samples-.5)/rate,oy=origin[1]+((sy+.5)/samples-.5)/rate,view={width,height,origin:[ox,oy],density:v.density,magnification:v.magnification,samples:1};
  const plane=new Float64Array(output.length);
  for(const l of shell.layers){
   const world=Math.max(1,...l.rect.map(Math.abs),Math.abs(ox),Math.abs(oy));
   if(!rectOK(l.rect)||!unit(l.opacity)||world*Number.EPSILON*16>1/rate/16)throw RangeError("Shell coordinate precision exhausted or invalid layer");
   const binding=bindings.get(l.id);
   if(binding){
    let rows=[],indices=[];
    const flush=async()=>{
     if(!rows.length)return;
     const result=await appearance.evaluate(rows);
     result.forEach((r,i)=>plane.set(r.rgba,indices[i]));rows=[];indices=[];
    };
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
     const i=(y*width+x)*4,q=foregroundQuery(l,binding,ox+(x+.5)/rate,oy+(y+.5)/rate,Array.from(plane.subarray(i,i+4)),rate);
     if(!q)continue;
     if(appearance){rows.push(q);indices.push(i);if(rows.length===4096)await flush();}
     else plane.set(vibrantColorMatrix(q),i);
    }
    if(appearance)await flush();
    continue; // The operator has already composed over the explicit destination.
   }
   let values=null;
   if(l.kind==="glass"){
    const surface=shellGlassSurface(l,Object.hasOwn(surfaces,l.id)?surfaces[l.id]:{}),r=Object.hasOwn(resolved,l.id)?resolved[l.id]:null;
    if(r)values=(await renderResolvedFilterFrame(surface,r.source,r.template,r.inputs,view,{...r.options,backend})).rgba;
    else if(l.nativeProfile){
     native??=nativeSource??shellSourceFromScene(scene);
     const b=native.mapping==="captured"?nativeShellCapturedBinding(l.nativeProfile,l.scheme,native.edr??1):nativeShellBinding(l.nativeProfile,l.scheme,native.sourceRect,native.edr??1);
     values=(await renderAirFrame(surface,native.source,b.uniforms,view,{sourceRect:native.sourceRect,backend,bleed:b.bleed})).rgba;
    }else values=await render(surface,scene,view,{}, {backend});
   }
   for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*4,c=values?null:shellSolidSample(l,ox+(x+.5)/rate,oy+(y+.5)/rate),a=values?values[i+3]*l.opacity:c[3];
    if(!unit(a))throw Error("Invalid shell color");
    for(let k=0;k<4;k++){const channel=values?values[i+k]*l.opacity:c[k];if(!Number.isFinite(channel))throw Error("Invalid shell channel");plane[i+k]=channel+plane[i+k]*(1-a);}
   }
  }
  for(let i=0;i<output.length;i++)output[i]+=plane[i]/count;
 }
 return output;
 }finally{appearance?.dispose();}
}
export {layer as shellLayer,layout as shellLayout};

// Owned shell declarations select the captured material independently of
// dimensions in the admitted 25F80 offscreen graph domain. Geometry, actual
// system state, mask radii and z/interaction ownership remain host-resolved.
export function resolvedShellLayout({kind,scheme,rect,panels,regions=[]}={}){
 if(!["notification","apps","widget","dock"].includes(kind)||!schemeOK(scheme)||!rectOK(rect)||!Array.isArray(panels)||!panels.length||panels.length>(kind==="notification"?32:1)||!Array.isArray(regions)||regions.length>512)throw RangeError("Invalid resolved shell layout");
 const ids=new Set();
 const layers=panels.map(p=>{
  if(!p||typeof p.id!=="string"||!p.id||ids.has(p.id)||typeof p.subdued!=="boolean"||(p.subdued&&kind!=="notification"&&kind!=="widget"))throw RangeError("Invalid resolved shell panel");
  ids.add(p.id);
  return shellNativeLayer(p.id,p.rect,p.radius,scheme,kind+(p.subdued?"-subdued":""),p.opacity??1);
 });
 const hitIds=new Set();
 const hits=regions.map(r=>{
  if(!r||typeof r.id!=="string"||!r.id||hitIds.has(r.id)||!rectOK(r.rect)||typeof r.enabled!=="boolean")throw RangeError("Invalid resolved shell region");
  hitIds.add(r.id);return {id:r.id,rect:[...r.rect],enabled:r.enabled};
 });
 return layout("resolved-shell",rect,layers,{hits},{surface:kind,geometry:"host-resolved"});
}
// Explicit ordered rectangular host hit routing. AX bounds are not native
// hit masks, and this is not a recovered shell dispatcher.
export function resolvedShellHitTest(shell,x,y){
 if(shell?.kind!=="resolved-shell"||!Array.isArray(shell.regions?.hits)||!Number.isFinite(x)||!Number.isFinite(y))throw RangeError("Invalid resolved shell hit");
 for(let i=shell.regions.hits.length-1;i>=0;i--){
  const h=shell.regions.hits[i],[a,b,w,z]=h.rect;
  if(h.enabled&&x>=a&&x<a+w&&y>=b&&y<b+z)return h.id;
 }
 return null;
}

// The observed native Apps grid uses 804 points / 7 columns and independent
// half-point origin rounding, 92-point cells, 10-point row and 25-point
// section gaps. Other supplied dimensions and RTL mirroring are projections;
// no private catalog, automatic column count or scrolling policy is inferred.
export function resolvedAppsGrid({origin=[20,113],width=804,columns=7,rowHeight=92,rowGap=10,sectionGap=25,sectionCounts,selected=[],direction="ltr"}={}){
 if(!finite(origin,2)||!positive(width)||!Number.isInteger(columns)||columns<1||columns>64||!positive(rowHeight)||!Number.isFinite(rowGap)||rowGap<0||!Number.isFinite(sectionGap)||sectionGap<0||!Array.isArray(sectionCounts)||!sectionCounts.length||sectionCounts.length>512||!sectionCounts.every(n=>Number.isInteger(n)&&n>0&&n<=512)||!Array.isArray(selected)||selected.length>512||!["ltr","rtl"].includes(direction))throw RangeError("Invalid resolved Apps grid");
 const total=sectionCounts.reduce((a,b)=>a+b,0),selection=new Set(selected);
 if(total>512||selection.size!==selected.length||!selected.every(i=>Number.isInteger(i)&&i>=0&&i<total))throw RangeError("Invalid Apps grid selection or budget");
 const step=width/columns,snap=x=>Math.floor(x*2+.5)/2,cellWidth=snap(step);
 if(!positive(cellWidth))throw RangeError("Apps grid precision exhausted");
 const slots=[],sections=[];let y=origin[1],index=0;
 for(const count of sectionCounts){
  const rows=Math.ceil(count/columns),height=rowHeight+(rows-1)*(rowHeight+rowGap),rect=[origin[0],y,width,height];
  if(!rectOK(rect))throw RangeError("Apps grid coordinate overflow");
  sections.push(rect);
  for(let i=0;i<count;i++){
   const col=direction==="ltr"?i%columns:columns-1-i%columns;
   const r=[origin[0]+snap(col*step),y+Math.floor(i/columns)*(rowHeight+rowGap),cellWidth,rowHeight];
   if(!rectOK(r))throw RangeError("Apps grid coordinate overflow");
   slots.push({rect:r,selected:selection.has(index++)});
  }
  y+=height+sectionGap;
 }
 return freeze({sections,slots,geometry:"resolved-grid-projection"});
}

// Public AX count/reversal controls on 25F80: the admitted crowded branch
// has 39...50 ordered items, two separators, a 46-point preference and a
// 1710x1107 display. Item bounds differ from AX by Float32-scale residuals.
// Platter mask, pointer magnification and actual system binding remain unknown.
export function nativeDockCrowdedLayout({screen=[0,0,1710,1107],configuredTile=46,orientation="bottom",magnification=false,items,scheme="dark",radius}={}){
 if(!finite(screen,4)||screen[2]!==1710||screen[3]!==1107||configuredTile!==46||orientation!=="bottom"||magnification!==false||!Array.isArray(items)||items.length<39||items.length>50||!schemeOK(scheme)||!Number.isFinite(radius)||radius<0)throw RangeError("Unsupported native crowded Dock domain");
 const ids=new Set();let separators=0;
 for(const item of items){
  if(!item||typeof item.id!=="string"||!item.id||ids.has(item.id)||typeof item.separator!=="boolean")throw RangeError("Invalid Dock item");
  ids.add(item.id);separators+=Number(item.separator);
 }
 if(separators!==2)throw RangeError("Unsupported Dock separator count");
 const t=(screen[2]+12)/(items.length-.55*separators+2),h=t+12;
 let x=screen[0]+t-6;const y=screen[1]+screen[3]-10-h;
 const p=Math.floor(t-9+.5),rect=[screen[0]+p,screen[1]+Math.floor(screen[3]-10-h+.5),screen[2]-2*p,Math.floor(h+.5)];
 const hits=items.map(i=>{const w=t*(i.separator?.45:1),r=[x,y,w,h];x+=w;return {id:i.id,rect:r,enabled:true};});
 const shell=resolvedShellLayout({kind:"dock",scheme,rect,panels:[{id:"dock-glass",rect,radius,subdued:false}],regions:hits});
 return freeze({...shell,tileSize:t,configuredTile,orientation,geometry:"bounded-native-crowded",separators:hits.filter((_,i)=>items[i].separator).map(h=>h.rect)});
}

// Native public category activation replaces the 45-point category strip
// with the collection viewport. Catalog identity, total extent and selection
// remain host inputs. Slot geometry uses the already qualified grid producer.
export function nativeAppsView({mode,rect=[0,0,844,577],scheme="dark",sectionCounts,categoryWidths=[],selected=[],selectedCategory=0,scroll=0,contentHeight,radius=24}={}){
 if(!["catalog","category"].includes(mode)||!rectOK(rect)||rect[2]!==844||rect[3]!==577||!unit(scroll)||!positive(contentHeight))throw RangeError("Unsupported native Apps view");
 const categoryView=mode==="category",viewportHeight=categoryView?520:475;
 const grid=resolvedAppsGrid({origin:[20,categoryView?68:113],sectionCounts,selected});
 const shift=Math.max(0,contentHeight-viewportHeight)*scroll;
 const slots=grid.slots.map(s=>({selected:s.selected,rect:[s.rect[0],s.rect[1]-shift,s.rect[2],s.rect[3]]}));
 const q=appsGalleryMode({rect,scheme,selectedCategory,categoryWidths:categoryView?[]:categoryWidths,scroll,scrollFraction:Math.min(1,viewportHeight/contentHeight),slots,radius},categoryView);
 return freeze({...q,mode,grid,contentHeight,categoryStripVisible:!categoryView,scrollbarVisible:contentHeight>viewportHeight,geometry:"bounded-native-view-transition"});
}

// Public square widget hosts; the 8-point content inset is retained native
// geometry. Visibility and subdued declaration are caller observations,
// not inferred from screen clipping, focus or private widget content.
export function nativeSquareWidgetHost({host,onscreen,scheme="dark",subdued,radius}={}){
 if(!rectOK(host)||host[2]!==180||host[3]!==180||typeof onscreen!=="boolean"||typeof subdued!=="boolean"||!Number.isFinite(radius)||radius<0)throw RangeError("Unsupported native square widget host");
 const q=desktopWidget({origin:[host[0]+8,host[1]+8],size:164,scheme,style:subdued?"monochrome":"full-color",radius});
 return freeze({...q,layers:onscreen?q.layers:[],onscreen,geometry:"bounded-native-square-host"});
}
