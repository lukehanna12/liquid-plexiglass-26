// Isolated WebGPU vector and group tests. No raster distance fields or screenshots.
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {startServer} from "./serve.mjs";
import {mkdir,writeFile} from "node:fs/promises";
const native=process.env.LP_NATIVE==="1";
if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Apple silicon required");
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const report=await page.evaluate(async()=>{
  const {ContinuousScene,Glass,glassEffect,prepareVectorPath,nativePublicOutline,createEvaluator,makeQuery,field,sample,renderUnion,sampleUnion,renderReference,render}=await import("/web/index.mjs");
  const source=new ContinuousScene(32,32,Float64Array.from({length:32*32*4},(_,i)=>i%4===3?1:((i*37)%251)/250),{step:[3,3]});
  const line=(a,b)=>[a,b],square=(a,b,c,d)=>[line([a,b],[c,b]),line([c,b],[c,d]),line([c,d],[a,d]),line([a,d],[a,b])];
  const outer=[line([-14,-20],[14,-20]),[[14,-20],[20,-20],[20,-14]],line([20,-14],[20,14]),[[20,14],[20,20],[14,20]],line([14,20],[-14,20]),[[-14,20],[-20,20],[-20,14]],line([-20,14],[-20,-14]),[[-20,-14],[-20,-20],[-14,-20]]];
  const hole=square(-6,-6,6,6);
  let count=0,unresolved=0,maxDistance=0,maxColor=0,adapter;
  for(const fillRule of ["evenodd","nonzero"]){
   const path=prepareVectorPath([outer,hole],{fillRule,tolerance:.002});
   const surface=glassEffect({id:"path",rect:[10,10,60,60],shape:"path",path,glass:Glass.clear});
   const points=[[25.1,40.2],[40.3,36.4],[49.2,41.1],[54.3,26.7],[58.8,21.3],[60.6,45.1],[33.4,32.6],[43.1,46.7],[23.7,26.2],[17.4,61.6],[49.8,56.3],[40.2,24.5]];
   const gpu=await createEvaluator(source,{path,kernel:"diamond"});adapter=gpu.adapter;
   try{
    const actual=await gpu.evaluate(points.map(([x,y])=>makeQuery(surface,x,y)));
    for(let i=0;i<points.length;i++){
     const [x,y]=points[i],f=field(surface,x,y),c=sample(surface,source,x,y),out=actual.subarray(i*16,i*16+16);
     if(out[11]<0){unresolved++;continue;}
     count++;const e=Math.abs(out[0]-f.distance);maxDistance=Math.max(maxDistance,e);
     if(e>.004||Math.sign(out[0])!==Math.sign(f.distance))throw Error("Vector field mismatch "+e);
     for(let k=0;k<4;k++){const got=k<3&&out[11]===0?0:out[8+k],err=Math.abs(got-c[k]);maxColor=Math.max(maxColor,err);if(err>.005)throw Error("Vector color mismatch "+err);}
    }
    const ambiguous=await gpu.evaluate([makeQuery(surface,60,40)]);if(ambiguous[11]!==-1)throw Error("Exact boundary must be unresolved");
   }finally{gpu.dispose();}
   // High-level path output checks use original contours in CPU fallback.
   const view={width:3,height:3,origin:[28.2,38.4],samples:1,magnification:2};
   const a=await render(surface,source,view),b=renderReference(surface,source,view);
   for(let i=0;i<a.length;i++)if(Math.abs(a[i]-b[i])>.005)throw Error("Vector frame mismatch");
  }
  if(count<18)throw Error("Insufficient resolved vector queries");
  let publicPathQueries=0,publicPathMax=0;
  for(const shape of ["rectangle","circle","capsule","capsule-circular","continuous","circular","uneven-continuous","uneven-circular"]){
   const contours=nativePublicOutline(shape,[-20,-16,40,32],[5,7,9,3]);
   const path=prepareVectorPath(contours,{tolerance:.002});
   const surface=glassEffect({id:"public",rect:[10,10,60,60],shape:"path",path,glass:Glass.clear});
   const points=[[42.7,41.3],[46.2,42.3],[50.2,37.8],[64.2,42.8],[40.3,62.2]];
   const gpu=await createEvaluator(source,{path,kernel:"diamond"});adapter=gpu.adapter;
   try{
    const actual=await gpu.evaluate(points.map(([x,y])=>makeQuery(surface,x,y)));
    for(let i=0;i<points.length;i++){
     const [x,y]=points[i],f=field(surface,x,y),out=actual.subarray(i*16,i*16+16);
     if(out[11]<0)throw Error("Generated public path unresolved "+shape+" at "+points[i]);
     const err=Math.abs(out[0]-f.distance);publicPathMax=Math.max(publicPathMax,err);
     if(err>.004||Math.sign(out[0])!==Math.sign(f.distance))throw Error("Generated public path mismatch "+shape+" "+err);
     publicPathQueries++;
    }
   }finally{gpu.dispose();}
  }
  const group=[glassEffect({id:"left",rect:[10,10,35,28],shape:"capsule",glass:Glass.regular}),glassEffect({id:"right",rect:[39,14,35,28],shape:"capsule",glass:Glass.regular})];
  let unionMax=0,unionCount=0;
  for(const spacing of [0,8]){
   const view={width:8,height:8,origin:[35.2,22.3],samples:1};
   const a=await renderUnion(group,source,view,{spacing});
   for(let y=0;y<8;y++)for(let x=0;x<8;x++){const b=sampleUnion(group,source,view.origin[0]+x+.5,view.origin[1]+y+.5,{spacing});for(let k=0;k<4;k++){const e=Math.abs(a[(y*8+x)*4+k]-b[k]);unionMax=Math.max(unionMax,e);if(e>.005)throw Error("Union mismatch "+e);}unionCount++;}
  }
  return {adapter,resolvedVectorQueries:count,unresolvedVectorQueries:unresolved,exactBoundaryRejections:2,maxDistance,maxColor,publicPathQueries,publicPathMax,unionCount,unionMax,scope:"owned GPU/CPU continuous vector and authored union parity; not native vector or merger equivalence"};
 });
 if(native)assert.ok(!report.adapter.isFallbackAdapter&&/apple/i.test(JSON.stringify(report.adapter)));
 await mkdir("benchmark-output",{recursive:true});await writeFile("benchmark-output/"+(native?"native-":"")+"vector-gpu.json",JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify(report));
}finally{await browser?.close();await server.close();}
