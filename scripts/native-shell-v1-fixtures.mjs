import {resolvedShellLayout,resolvedAppsGrid,appsGallery,renderShellFrame,ContinuousScene} from "../web/index.mjs";
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
export const shellCases=JSON.parse(readFileSync(new URL("../evidence/qualification/native-shell-v1/shell-cases.json",import.meta.url),"utf8"));
// Original synthetic background levels from the owned graph probe; the
// nonuniform spatial controls, viewport and explicit mask radii are projected
// test inputs, not captured native texture words or native framebuffer output.
export function projectedShellCase(c,mode=0){
 const edge=mode===1;
 const rect=[5.25,-3.5,c.width,c.height],g=c.gray;
 const panels=[{id:"panel",rect,radius:c.radius,subdued:c.subdued}];
 if(mode===2)panels.push({id:"front",rect,radius:c.radius,subdued:!c.subdued,opacity:.5});
 const grid=mode===3?resolvedAppsGrid({sectionCounts:[7,28],selected:[0,34]}):null;
 const q=grid?appsGallery({rect,scheme:c.scheme,slots:grid.slots}):resolvedShellLayout({kind:c.kind,scheme:c.scheme,rect,panels});
 const data=[];
 for(let i=0;i<9;i++)data.push(g,(g+i/8)/2,(1-g+i/8)/2,1);
 const step=[c.width/3,c.height/3],scene=new ContinuousScene(3,3,data,{origin:[rect[0]+step[0]/2,rect[1]+step[1]/2],step});
 const density=edge?2:1;
 const origin=edge?[rect[0]+c.radius*.25,rect[1]+c.radius*.25]:grid?[rect[0]+20+57.5-1.5,rect[1]+113+46-1]:[rect[0]+c.width/2-1.5,rect[1]+c.height/2-1];
 const viewport={width:3,height:2,origin,density,magnification:1,samples:1};
 return {q,scene,viewport};
}
export async function projectedShellRows(){
 const rows=[];
 for(const [i,c] of shellCases.entries())for(const mode of c.phase===3?(c.kind==="notification"?[0,1,2]:[0,1]):c.phase===0&&c.kind==="apps"?[0,3]:[0]){
  const {q,scene,viewport}=projectedShellCase(c,mode);
  const rgba=await renderShellFrame(q,scene,viewport,{backend:"cpu"});
  rows.push([i,mode,...rgba]);
 }
 return rows;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)process.stdout.write((await projectedShellRows()).map(r=>r.join(" ")).join("\n")+"\n");
