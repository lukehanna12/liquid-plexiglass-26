import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
export const inputs=readFileSync(new URL("../evidence/qualification/native-shell-v2/frame-inputs.txt",import.meta.url),"utf8").trim().split("\n").map(r=>{const [kind,...a]=r.split(" ");return [kind,...a.map(Number)];});
// Synthetic varying source pixels and explicit declaration choices. Geometry
// inputs are the observed counts/metrics/hosts, not observed final rectangles.
export async function project({row,index,backend="cpu"}){
 const m=await import(typeof window==="undefined"?"../web/index.mjs":"/web/index.mjs");
 const [kind,...a]=row,scheme=index%2?"light":"dark",subdued=index%3===1;
 let q;
 if(kind==="dock"){
  q=m.nativeDockCrowdedLayout({items:Array.from({length:a[0]},(_,i)=>({id:String(i),separator:a.slice(1).includes(i)})),scheme,radius:20});
 }else if(kind==="notification"){
  q=m.nativeNotificationLayout(m.advanceNotification(m.advanceNotification(m.notificationState(),"show"),"arrive"),{titleLines:a[0],bodyLines:a[1],bodyPrefixHardBreaks:a[2]},{scheme,subdued});
 }else if(kind==="apps"){
  q=m.nativeAppsView({mode:a[0]?"category":"catalog",sectionCounts:a[0]?[16]:[7,28],categoryWidths:[98.5,57.5,67.5],selected:[0],contentHeight:a[1],scheme});
 }else if(kind==="observation"){
  q=m.nativeNotificationObservation(["unseen","before-settlement","settled","after-settlement","absent"][a[3]],{titleLines:a[0],bodyLines:a[1],bodyPrefixHardBreaks:a[2]},a[5]?a.slice(6):null,{scheme,subdued}).layout;
 }else{
  q=m.nativeSquareWidgetHost({host:a.slice(0,4),onscreen:!!a[4],scheme,subdued,radius:20});
 }
 const rect=q.rect,g=(index%7+1)/8,data=[];
 for(let i=0;i<9;i++)data.push(g,(g+i/8)/2,(1-g+i/8)/2,1);
 const [x,y,w,h]=rect,step=[w/3,h/3],scene=new m.ContinuousScene(3,3,data,{origin:[x+step[0]/2,y+step[1]/2],step});
 const edge=index%2===1,origin=edge?[x+5,y+5]:kind==="apps"?[x+77.5-1.5,y+(a[0]?68:113)+46-1]:[x+w/2-1.5,y+h/2-1];
 const viewport={width:3,height:2,origin,density:edge?2:1,magnification:1,samples:1};
 return Array.from(await m.renderShellFrame(q,scene,viewport,{backend}));
}
export async function rows(){return Promise.all(inputs.map(async(row,index)=>[index,...await project({row,index})]));}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)process.stdout.write((await rows()).map(r=>r.join(" ")).join("\n")+"\n");
