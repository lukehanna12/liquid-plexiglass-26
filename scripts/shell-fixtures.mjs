import {desktopWidget,appsGallery,dockLayout,dockResize,dockMagnification,notificationState,advanceNotification,notificationLayout,notificationPose,applyNotificationPose,notificationDragPose,clockFontPaths,renderShellFrame,ContinuousScene,shellLayout,shellLayer,shellNativeLayer,prepareVectorPath,shellSourceFromScene,AirMipSource,nativeShellCapturedBinding} from "../web/index.mjs";
import {pathToFileURL} from "node:url";
const schemes=["light","dark"],orientations=["bottom","left","right"];
const profiles=["notification","notification-subdued","dock","apps","widget","widget-subdued"];
const flatten=layers=>[layers.length,...layers.flatMap(l=>[...l.rect,l.radius,l.opacity,Number(l.kind==="solid"),...(l.color??[0,0,0,0]),Number(Boolean(l.segment)),...(l.segment?.flat()??[0,0,0,0]),Number(Boolean(l.ring)),...(l.ring??[0,0,0]),profiles.indexOf(l.nativeProfile)+1])];
const pose=p=>[...p.translation,...p.scale,p.opacity];
const makeState=(phase,hover,expanded,reason)=>{
 let s=notificationState("banner",3);if(phase===0)return s;s=advanceNotification(s,"show");if(phase===1)return s;
 s=advanceNotification(s,"arrive");if(hover)s=advanceNotification(s,"hover");if(expanded)s=advanceNotification(s,"expand");
 if(phase===3||phase===4)s=advanceNotification(s,["close","timeout","swipe","action","clear"][reason]);
 if(phase===4)s=advanceNotification(s,"finish");return s;
};
export async function shellFixtureRows(){
 const rows=[],add=(tag,inputs,output)=>rows.push([tag,inputs,output]);
 for(let s=0;s<2;s++)for(let active=0;active<2;active++)for(const size of [41,164,328]){
  const q=desktopWidget({origin:[10,20],size,scheme:schemes[s],active:Boolean(active)});
  add("widget",[s,active,size],[...q.rect,...q.regions.host,...flatten(q.layers)]);
 }
 for(let s=0;s<2;s++)for(let o=0;o<3;o++)for(const size of [23,46,92]){
  const q=dockLayout({origin:[10,20],orientation:orientations[o],tileSize:size,length:500*size/46,scheme:schemes[s],separatorFractions:[.25,.75]});
  add("dock",[s,o,size],[...q.rect,...q.regions.separators.flatMap(z=>[...z.hit,...z.line]),...flatten(q.layers),dockResize(size,[5,-7],orientations[o],16,128),dockMagnification(size,size*2,37,100)]);
 }
 for(let s=0;s<2;s++)for(const [w,h] of [[844,577],[1000,700]])for(const scroll of [0,.45,1]){
  const q=appsGallery({rect:[10,20,w,h],scheme:schemes[s],selectedCategory:1,scroll,slots:[{rect:[50,130,70,70],selected:true}]});
  add("apps",[s,w,h,scroll],[...q.rect,...q.regions.search,...q.regions.searchButton,...q.regions.placeholder,...q.regions.leading,...q.regions.trailing,...q.regions.divider,...q.regions.categories,...q.regions.gallery,...q.regions.scrollTrack,...q.regions.scrollThumb,...q.regions.tabs.flat(),...flatten(q.layers)]);
 }
 for(let s=0;s<2;s++)for(const [phase,hover,expanded,reason] of [[0,0,0,0],[1,0,0,0],[2,1,0,0],[2,1,1,0],[3,0,0,0],[3,0,1,2],[3,0,0,1],[3,0,0,3],[4,0,0,0]]){
  const state=makeState(phase,hover,expanded,reason),q=notificationLayout(state,{scheme:schemes[s]});
  for(const progress of [0,.13,.5,.89,1]){
   const p=notificationPose(state,progress,344,57),r=applyNotificationPose(q,p);
   add("notification",[s,phase,hover,expanded,reason,progress],[...q.rect,...q.regions.cards.flat(),...flatten(q.layers),...pose(p),...r.rect,...flatten(r.layers)]);
  }
 }
 for(const offset of [-5,0,100,172,344,400]){
  const p=notificationDragPose(offset,344,120);add("drag",[offset],[...pose(p),Number(p.dismiss)]);
 }
 const scene=new ContinuousScene(1,1,[.2,.4,.6,1]);
 for(let s=0;s<2;s++)for(let kind=0;kind<5;kind++){
  const scheme=schemes[s],q=kind<2?desktopWidget({scheme,active:kind===1}):kind===2?appsGallery({scheme}):kind===3?dockLayout({scheme,length:200,separatorFractions:[.5]}):notificationLayout(makeState(2,1,0,0),{scheme});
  const [x,y,w,h]=q.rect,origin=kind===2?[59,11]:kind===3?[99.5,29]:[x+w/2-.5,y+h/2-.5];
  const f=await renderShellFrame(q,scene,{width:2,height:2,origin,samples:2},{backend:"cpu"});add("render",[s,kind],Array.from(f));
 }
 const varied=new ContinuousScene(5,3,Array.from({length:60},(_,i)=>i%4===3?1:(i%17)/16),{origin:[0,0],step:[50,50]});
 for(let s=0;s<2;s++)for(let k=0;k<6;k++){
  const scheme=schemes[s],q=k<2?desktopWidget({scheme,active:k===1}):k===2?appsGallery({scheme}):k===3?dockLayout({scheme,length:200}):notificationLayout(makeState(2,0,0,0),{scheme,subdued:k===5,screen:[0,0,400,300]});
  const [x,y,w,h]=q.rect,origin=[x+w/2-.5,y+h/2-.5];
  const f=await renderShellFrame(q,varied,{width:2,height:2,origin,samples:2},{backend:"cpu"});add("varied",[s,k],Array.from(f));
 }
 for(let s=0;s<2;s++)for(let k=0;k<profiles.length;k++)for(const vector of [0,1]){
  const scheme=schemes[s],profile=profiles[k],rect=[0,0,16,16],source=shellSourceFromScene(varied);
  const layers=[shellNativeLayer("base",rect,3,scheme,profile),shellLayer("mark",[4,4,8,8],1,scheme,"solid",[.9,.1,.2,.7],.8)];
  const q=shellLayout("foreground-fixture",rect,layers,{});
  const path=vector?prepareVectorPath([[[[4,4],[12,4]],[[12,4],[12,12]],[[12,12],[4,4]]]]):null;
  const f=await renderShellFrame(q,varied,{width:4,height:4,origin:[4.125,4],density:.5,samples:2},{backend:"cpu",foreground:{mark:{profile,source:source.source,sourceRect:source.sourceRect,lod:.4,opacity:.6,preserveHue:Boolean(vector),path}}});
  add("foreground",[s,k,vector],Array.from(f));
 }
 for(let s=0;s<2;s++)for(let k=0;k<profiles.length;k++){
  const scheme=schemes[s],profile=profiles[k],rect=[0,0,16,16],capture=nativeShellCapturedBinding(profile,scheme);
  const sourceRect=[-8,-8,1/capture.uniforms.displacementMatrix[0],-1/capture.uniforms.displacementMatrix[3]];
  // Synthetic controls for the explicit captured mapping and source formats,
  // not claimed to be the actual native capture textures.
  const source=s?AirMipSource.fromBGRA8Bytes([{width:2,height:2,values:[16,64,128,255,64,128,192,255,192,64,32,255,32,192,64,255]}]):AirMipSource.fromHalfWords([{width:2,height:2,words:[0x3400,0x3800,0x3a00,0x3c00,0x3800,0x3a00,0x3400,0x3c00,0x3a00,0x3400,0x3800,0x3c00,0x3400,0x3a00,0x3800,0x3c00]}]);
  const q=shellLayout("capture-fixture",rect,[shellNativeLayer("base",rect,3,scheme,profile)],{});
  const f=await renderShellFrame(q,scene,{width:2,height:2,origin:[4,4],samples:1},{backend:"cpu",nativeSource:{source,sourceRect,mapping:"captured"}});
  add("captured",[s,k],Array.from(f));
 }
 const run={schema:1,font:".SFNS-Regular",size:63,metrics:[10,60,12],glyphs:[{font:".SFNS-Regular",position:[5,0],contours:[[[[0,0],[1,2],[2,0]],[[2,0],[3,1],[4,1],[5,0]],[[5,0],[0,0]]]]}]};
 for(const origin of [[0,0],[10,20],[10000,-10000]])add("clock",origin,clockFontPaths(run,origin)[0].contours.flat(2).flat());
 return rows;
}
export async function shellFixtureText(){return (await shellFixtureRows()).map(([tag,i,o])=>tag+"|"+i.join(" ")+"|"+o.join(" ")).join("\n")+"\n";}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)process.stdout.write(await shellFixtureText());
