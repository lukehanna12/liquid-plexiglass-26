import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {mkdir,writeFile} from "node:fs/promises";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
const native=process.env.LP_NATIVE==="1",root=new URL("../evidence/qualification/native-shell-v1/",import.meta.url);
const cases=JSON.parse(readFileSync(new URL("shell-cases.json",root),"utf8"));
const rows=readFileSync(new URL("projected-render.txt",root),"utf8").trim().split("\n").map(x=>x.split(" ").map(Number));
// Optional real requested-string host outline stays in the temporary
// native workspace. Do not serialize glyph data into the GPU receipt.
const hostRun=process.env.LP_CLOCK_HOST_RUN?JSON.parse(readFileSync(process.env.LP_CLOCK_HOST_RUN,"utf8")):null;
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const report=await page.evaluate(async({cases,rows,hostRun})=>{
  const {resolvedShellLayout,resolvedAppsGrid,appsGallery,renderShellFrame,ContinuousScene,clockGlassAlignedPlan,clockGlassUnionPath,contourField,nativeClockGlassVibrancyQuery,vibrantColorMatrix,createNativeAppearanceEvaluator}=await import("/web/index.mjs");
  const adapter=await navigator.gpu.requestAdapter();if(!adapter)throw Error("WebGPU unavailable");
  let frames=0,channels=0,maxError=0,maxCpuError=0,groupFrames=0,gridFrames=0;
  for(const row of rows){
   const c=cases[row[0]],mode=row[1],edge=mode===1,rect=[5.25,-3.5,c.width,c.height],g=c.gray;
   const panels=[{id:"panel",rect,radius:c.radius,subdued:c.subdued}];
   if(mode===2)panels.push({id:"front",rect,radius:c.radius,subdued:!c.subdued,opacity:.5});
   const grid=mode===3?resolvedAppsGrid({sectionCounts:[7,28],selected:[0,34]}):null;
   const q=grid?appsGallery({rect,scheme:c.scheme,slots:grid.slots}):resolvedShellLayout({kind:c.kind,scheme:c.scheme,rect,panels});
   const data=[];for(let i=0;i<9;i++)data.push(g,(g+i/8)/2,(1-g+i/8)/2,1);
   const step=[c.width/3,c.height/3],scene=new ContinuousScene(3,3,data,{origin:[rect[0]+step[0]/2,rect[1]+step[1]/2],step});
   const density=edge?2:1,origin=edge?[rect[0]+c.radius*.25,rect[1]+c.radius*.25]:grid?[rect[0]+20+57.5-1.5,rect[1]+113+46-1]:[rect[0]+c.width/2-1.5,rect[1]+c.height/2-1];
   const viewport={width:3,height:2,origin,density,magnification:1,samples:1};
   const cpu=await renderShellFrame(q,scene,viewport,{backend:"cpu"}),gpu=await renderShellFrame(q,scene,viewport,{backend:"gpu"});
   for(let i=0;i<cpu.length;i++){
    const ce=Math.abs(cpu[i]-row[i+2]),e=Math.abs(cpu[i]-gpu[i]);
    if(!Number.isFinite(e)||ce>2e-5||e>2e-3)throw Error(JSON.stringify({c,edge,i,ce,e}));
    maxCpuError=Math.max(maxCpuError,ce);maxError=Math.max(maxError,e);channels++;
   }
   if(mode===2){
    const single=resolvedShellLayout({kind:c.kind,scheme:c.scheme,rect,panels:panels.slice(0,1)});
    const plain=await renderShellFrame(single,scene,viewport,{backend:"cpu"});
    if(!cpu.some((v,i)=>Math.abs(v-plain[i])>1e-5))throw Error("Vacuous group projection");
    groupFrames++;
   }else if(mode===3){
    if(!q.layers.some(l=>l.id==="apps-slot-0")||q.layers.some(l=>l.id==="apps-slot-34"))throw Error("Apps grid integration");
    gridFrames++;
   }else frames++;

  }
  const a=[0,0],b=[20,0],c=[0,-20],outline=[[[a,b],[b,c],[c,a]]];
  const synthetic={schema:1,font:".SFNS-Regular",size:63,opticalSize:63,pathMode:"normalized-winding",metrics:[30,60,12],alignment:{mode:"tab-free",trailingWhitespace:0},glyphs:[{font:".SFNS-Regular",position:[0,0],contours:outline}],unionContours:outline};
  const evaluator=await createNativeAppearanceEvaluator();
  let clockQueries=0,clockInside=0,clockOutside=0,clockMaxError=0,actualHostQueries=0;
  try{
   for(const run of hostRun?[synthetic,hostRun]:[synthetic]){
    const plan=clockGlassAlignedPlan(run,run.size,"settled",{width:run.metrics[0]+40,flush:.5,baselineOrigin:[10,80]});
    const path=clockGlassUnionPath(run,run.size,plan.baselineOrigin);
    if(!path)throw Error("No clock union");
    const points=path.contours.flatMap(c=>c.flatMap(s=>s)),xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    const queries=[];
    for(let y=0;y<6;y++)for(let x=0;x<12;x++){
     const field=contourField(path.contours,[x0+(x+.371)*(x1-x0)/12,y0+(y+.413)*(y1-y0)/6],{fillRule:path.fillRule,tolerance:path.tolerance});
     if(!field.converged||field.distance===null)throw Error("Unresolved clock coverage");
     const cover=Number(field.distance<=0);clockInside+=cover;clockOutside+=1-cover;
     for(const variant of ["settled","alternate"])for(const layer of ["gradient","highlight"]){
      queries.push(nativeClockGlassVibrancyQuery(variant,layer,{sourceAlpha:cover,sampled:[.13,.31,.61,1],destination:[.2,.3,.4,1],clampLimit:1,preserveHue:false}));
     }
    }
    const values=await evaluator.evaluate(queries);
    values.forEach((v,i)=>{const expected=vibrantColorMatrix(queries[i]);for(let k=0;k<4;k++){const e=Math.abs(v.rgba[k]-expected[k]);if(!Number.isFinite(e)||e>2e-4)throw Error("Clock aligned appearance parity "+e);clockMaxError=Math.max(clockMaxError,e);}});
    clockQueries+=queries.length;if(run===hostRun)actualHostQueries+=queries.length;
   }
  }finally{await evaluator.dispose();}
  return {adapter:{vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter},frames,groupFrames,gridFrames,channels,maxError,maxCpuError,clockQueries,clockInside,clockOutside,clockMaxError,actualHostQueries,scope:"Projected declared-profile shell frames and explicit aligned continuous clock masks through existing native appearance operators; not native shell pixels, private state or timing."};
 },{cases,rows,hostRun});
 assert.equal(report.frames,96);assert.equal(report.groupFrames,5);assert.equal(report.gridFrames,3);assert.equal(report.channels,104*24);
 assert.ok(report.clockInside>0&&report.clockOutside>0);
 if(native){assert.ok(report.adapter.vendor==="apple"&&!report.adapter.isFallbackAdapter);assert.ok(report.actualHostQueries>0);}
 await mkdir("benchmark-output",{recursive:true});
 await writeFile("benchmark-output/native-shell-v1-gpu.json",JSON.stringify(report,null,2)+"\n");
 console.log(JSON.stringify(report));
}finally{await browser?.close();await server.close();}
