import {chromium} from "playwright";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname} from "node:path";
const root=resolve(import.meta.dirname,"..");
const server=createServer(async(req,res)=>{try{const path=new URL(req.url,"http://localhost").pathname;if(path==="/"){res.setHeader("Content-Type","text/html");res.end("<body></body>");return;}const p=resolve(root,"."+path);if(!p.startsWith(root+"/"))throw Error("path");const b=await readFile(p);res.setHeader("Content-Type",[".mjs",".js"].includes(extname(p))?"text/javascript":"application/octet-stream");res.end(b);}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:false});
 const page=await browser.newPage({viewport:{width:800,height:600}});
 await page.goto("http://127.0.0.1:"+server.address().port);
 const result=await page.evaluate(async({sourceSize,iterations,largeSourceOnly,shared,allControls,density,transitions})=>{
 const m=await import("/web/index.mjs"),{controlExecution,createControlExecution,createControlSourcePool}=await import("/web/control-execution.mjs"),{createControlSolidEvaluator}=await import("/web/control-gpu.mjs");
 const e=await createControlSolidEvaluator(),adapter=e.adapter;e.dispose();if(adapter.vendor!=="apple"||adapter.isFallbackAdapter)throw Error("not physical Apple GPU");
 const [w,h]=sourceSize;
 const values=new Float64Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;values[i]=x/Math.max(1,w-1);values[i+1]=y/Math.max(1,h-1);values[i+2]=((x+y)%17)/16;values[i+3]=1;}
 if(largeSourceOnly){
  const {createAirOpticsEvaluator}=await import("/web/air-optics-gpu.mjs");
  const levels=[{width:w,height:h,values}];
  if(largeSourceOnly==="mips"){
   let lw=w,lh=h,prior=values;
   while(lw>1||lh>1){
    const nw=Math.max(1,Math.floor(lw/2)),nh=Math.max(1,Math.floor(lh/2)),next=new Float64Array(nw*nh*4);
    for(let y=0;y<nh;y++)for(let x=0;x<nw;x++)for(let k=0;k<4;k++){
     const i=(2*y*lw+2*x)*4+k,ix=Math.min(2*x+1,lw-1),iy=Math.min(2*y+1,lh-1);
     next[(y*nw+x)*4+k]=(prior[i]+prior[(2*y*lw+ix)*4+k]+prior[(iy*lw+2*x)*4+k]+prior[(iy*lw+ix)*4+k])/4;
    }
    levels.push({width:nw,height:nh,values:next});lw=nw;lh=nh;prior=next;
   }
  }
  const source=new m.AirMipSource(levels);
  const t=performance.now(),large=await createAirOpticsEvaluator(source,{reuse:true});
  try{
   const initializationMS=performance.now()-t;
   const {nativeControlOptics}=await import("/web/native-controls.mjs");
   const binding=nativeControlOptics("regular","dark",{sourceRect:[0,0,w,h],size:[90,24]});
   const points=[{uv:[.25,.25],normal:[1,0],distance:-2,shadowDistance:-2,coverage:1,shadowShapeOpacity:1},{uv:[.75,.75],normal:[0,1],distance:-1,shadowDistance:-1,coverage:1,shadowShapeOpacity:1}];
   const a=await large.evaluate(points,binding.uniforms,binding.bleed??null),b=await large.evaluate(points,binding.uniforms,binding.bleed??null);
   if(JSON.stringify(a)!==JSON.stringify(b))throw Error("Large source repeated dispatch mismatch");
   return {adapter:large.adapter,sourceSize,texels:source.texels,transportBytes:source.texels*16,initializationMS,points:a.length,repeatExact:true};
  }finally{large.dispose();}
 }
 const scene=w===2&&h===2?new m.ContinuousScene(2,2,[.1,.2,.3,1,.4,.2,.8,.75,.3,.7,.1,1,.8,.5,.1,.5],{origin:[-50,-20],step:[100,100]}):new m.ContinuousScene(w,h,values,{origin:[-50,-20],step:[200/w,200/h]});
 if(shared){
  const pool=createControlSourcePool(),sessions=[createControlExecution(pool),createControlExecution(pool)];
  const layouts=["button","slider"].map(kind=>m.nativeControlLayout(m.advanceNativeControl(m.nativeControlState(kind,{scheme:"dark",value:.5}),"down",0,kind==="slider"?{position:.5,thumb:true}:{inside:true}),{rect:[0,0,90,kind==="slider"?16:24],time:.1}));
  const view={width:98,height:40,origin:[-4,-8],samples:2};
  const frame=(l,session)=>m.renderNativeControlFrame(l,scene,view,{backend:"gpu",...(session?{[controlExecution]:session}:{})});
  const cold=await Promise.all(layouts.map(l=>frame(l,null)));
  const t=performance.now(),warm=await Promise.all(layouts.map((l,i)=>sessions[i].frame(()=>frame(l,sessions[i]))));
  const sharedMS=performance.now()-t;
  for(let i=0;i<cold.length;i++){const a=new Uint32Array(cold[i].buffer),b=new Uint32Array(warm[i].buffer);if(a.some((v,j)=>v!==b[j]))throw Error("Shared source parity");}
  sessions[0].dispose();
  const later=await sessions[1].frame(()=>frame(layouts[1],sessions[1]));
  if(new Uint32Array(later.buffer).some((v,j)=>v!==new Uint32Array(cold[1].buffer)[j]))throw Error("Shared source disposal parity");
  sessions[1].dispose();return {adapter,sourceSize,sharedMS,frames:3,words:3*view.width*view.height*4,repeatExact:true};
 }
 const median=a=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)];
 const results=[];
 if(transitions){
  const {controlSolidBounds}=await import("/web/control-gpu.mjs");
  const changed=new Float64Array(values);for(let i=0;i<changed.length;i+=4)changed[i]=1-changed[i];
  const changedScene=new m.ContinuousScene(w,h,changed,{origin:[-50,-20],step:[200/w,200/h]});
  for(const kind of ["dropdown","command-menu","glass-toggle","slider","button"]){
   const command=kind==="command-menu",session=createControlExecution(),cases=[];
   let state=command?m.nativeCommandMenuState({scheme:"dark",count:3}):m.nativeControlState(kind,{scheme:"dark",count:3,value:.5});
   const r=[0,0,kind==="slider"?240:kind==="glass-toggle"?54:90,kind==="slider"?16:24];
   if(kind==="dropdown"||command){
    state=command?m.advanceNativeCommandMenu(state,"open",0):m.advanceNativeControl(state,"open",0);
    for(const [i,index] of [0,1,2,1,0,2,1].entries()){
     state=command?m.advanceNativeCommandMenu(state,"move",i/100,{index}):m.advanceNativeControl(state,"move",i/100,{index});
     cases.push({state,time:i/100,scene:i===5?changedScene:scene,label:i===5?"changed-source":i===6?"restored-source":i<3?"new-highlight":"revisited-highlight"});
    }
   }else{
    state=m.advanceNativeControl(state,"down",0,kind==="slider"?{position:.5,thumb:true}:{inside:true});
    for(const [i,time] of [.05,.075,.1,.125,.15,.175,.2].entries())cases.push({state,time,scene:i===5?changedScene:scene,label:i===5?"changed-source":i===6?"restored-source":"changing-pose"});
   }
   const frame=async(c,session)=>{
    const l=command?m.nativeCommandMenuLayout(c.state,{rect:r,menuWidth:90,time:c.time}):m.nativeControlLayout(c.state,{rect:r,menuWidth:90,time:c.time,windowActive:true});
    const bounds=[r,l.regions.popup,l.regions.thumb,...l.solid.map(x=>x.id==="menu-highlight"&&l.regions.menuClip?l.regions.menuClip:controlSolidBounds(x)),...l.glass.map(x=>x.rect),l.backdrop?.rect].filter(Boolean);
    const left=Math.floor(Math.min(...bounds.map(x=>x[0]))*density)/density,top=Math.floor(Math.min(...bounds.map(x=>x[1]))*density)/density;
    const right=Math.ceil(Math.max(...bounds.map(x=>x[0]+x[2]))*density)/density,bottom=Math.ceil(Math.max(...bounds.map(x=>x[1]+x[3]))*density)/density;
    const viewport={width:Math.round((right-left)*density),height:Math.round((bottom-top)*density),origin:[left,top],density,samples:2};
    const f=()=>m.renderNativeControlFrame(l,c.scene,viewport,{backend:"gpu",...(session?{[controlExecution]:session}:{})});
    const t=performance.now(),rgba=await(session?session.frame(f):f());
    return {ms:performance.now()-t,words:new Uint32Array(rgba.buffer)};
   };
   try{
    await frame(cases[0],session);
    for(const [i,c] of cases.entries()){
     const a=await frame(c,null),b=await frame(c,session);
     if(a.words.length!==b.words.length||a.words.some((v,j)=>v!==b.words[j]))throw Error("Transition parity "+kind+" "+i);
     results.push({kind,density,step:i,label:c.label,words:a.words.length,candidateMS:b.ms});
    }
   }finally{session.dispose();}
  }
  return {adapter,sourceSize,results};
 }
 if(allControls){
  const {controlSolidBounds}=await import("/web/control-gpu.mjs");
  const cases=[["button",90,24,"pressed"],["slider",240,16,"rest"],["slider",240,16,"pressed"],["segmented",120,24,"pressed"],["glass-segmented",120,24,"pressed"],["toolbar-segmented",120,36,"pressed"],["toggle",54,24,"pressed"],["glass-toggle",54,24,"pressed"],["dropdown",90,24,"rest"],["dropdown",90,24,"open"],["command-menu",90,24,"rest"],["command-menu",90,24,"open"]];
  for(const [kind,w,h,phase] of cases){
   const rect=[0,0,w,h],command=kind==="command-menu";
   let state=command?m.nativeCommandMenuState({scheme:"dark",count:3}):m.nativeControlState(kind,{scheme:"dark",count:3,selected:1,value:.5});
   if(phase==="pressed")state=m.advanceNativeControl(state,"down",0,kind==="slider"?{position:.5,thumb:true}:kind.includes("segmented")?{index:1}:{inside:true});
   if(phase==="open")state=command?m.advanceNativeCommandMenu(m.advanceNativeCommandMenu(state,"open",0),"move",0,{index:1}):m.advanceNativeControl(m.advanceNativeControl(state,"open",0),"move",0,{index:1});
   const session=createControlExecution(),timings=[];let words=0;
   const frame=async(time,session)=>{
    const l=command?m.nativeCommandMenuLayout(state,{rect,menuWidth:90,time}):m.nativeControlLayout(state,{rect,menuWidth:90,time,windowActive:true});
    const bounds=[rect,l.regions.popup,l.regions.thumb,...l.solid.map(x=>x.id==="menu-highlight"&&l.regions.menuClip?l.regions.menuClip:controlSolidBounds(x)),...l.glass.map(x=>x.rect),l.backdrop?.rect].filter(Boolean);
    const left=Math.floor(Math.min(...bounds.map(x=>x[0]))*density)/density,top=Math.floor(Math.min(...bounds.map(x=>x[1]))*density)/density;
    const right=Math.ceil(Math.max(...bounds.map(x=>x[0]+x[2]))*density)/density,bottom=Math.ceil(Math.max(...bounds.map(x=>x[1]+x[3]))*density)/density;
    const viewport={width:Math.round((right-left)*density),height:Math.round((bottom-top)*density),origin:[left,top],density,samples:2};
    const f=()=>m.renderNativeControlFrame(l,scene,viewport,{backend:"gpu",...(session?{[controlExecution]:session}:{})});
    const t=performance.now(),rgba=await(session?session.frame(f):f());
    return {ms:performance.now()-t,words:new Uint32Array(rgba.buffer),viewport};
   };
   try{
    await frame(.1,session);
    for(let i=0;i<iterations;i++){
     const t=.05+i*.025;const a=await frame(t,null),b=await frame(t,session);
     if(a.words.length!==b.words.length||a.words.some((v,j)=>v!==b.words[j]))throw Error("All-control mismatch "+kind+" "+phase+" "+t);
     timings.push(b.ms);words+=a.words.length;
    }
    const sorted=[...timings].sort((a,b)=>a-b);
    results.push({kind,phase,density,frames:iterations,words,medianMS:median(timings),maxMS:sorted.at(-1),p95MS:sorted[Math.ceil(sorted.length*.95)-1],allUnder20:timings.every(t=>t<20),timings});
   }finally{session.dispose();}
  }
  return {adapter,sourceSize,results};
 }
 for(const [kind,rect,samples] of [["button",[0,0,90,24],2],["slider",[0,0,90,16],2],["glass-toggle",[0,0,54,24],2],["glass-segmented",[0,0,90,24],2]]){
 const s=m.nativeControlState(kind,{scheme:"dark",count:3,selected:1,value:kind.includes("toggle")?1:.5});
 const pressed=m.advanceNativeControl(s,"down",0,kind==="slider"?{position:.5,thumb:true}:kind==="glass-segmented"?{index:1}:{inside:true});
 const exec=createControlExecution(),cold=[],warm=[];let words=0;
 const frame=async(time,session)=>{const l=m.nativeControlLayout(pressed,{rect,time,windowActive:true});const v={width:rect[2]+8,height:rect[3]+16,origin:[-4,-8],samples};const f=()=>m.renderNativeControlFrame(l,scene,v,{backend:"gpu",...(session?{[controlExecution]:session}:{})});const t=performance.now();const out=await (session?session.frame(f):f());return [performance.now()-t,new Uint32Array(out.buffer)];};
 try{
 await frame(.1,null);await frame(.1,exec);
 for(let i=0;i<iterations;i++){const t=.05+i*.025;let a,b;if(i%2){b=await frame(t,exec);a=await frame(t,null);}else{a=await frame(t,null);b=await frame(t,exec);}if(a[1].length!==b[1].length||a[1].some((v,j)=>v!==b[1][j]))throw Error("mismatch "+kind+" "+t);words+=a[1].length;cold.push(a[0]);warm.push(b[0]);}
 results.push({kind,samples,frames:iterations,words,coldMedianMS:median(cold),warmMedianMS:median(warm),cold,warm});
 }finally{exec.dispose();}
 }
 return {adapter,sourceSize,results};
 },{sourceSize:[Number(process.env.LP_BENCH_WIDTH??2),Number(process.env.LP_BENCH_HEIGHT??2)],iterations:Number(process.env.LP_BENCH_ITERATIONS??7),largeSourceOnly:process.env.LP_BENCH_SOURCE_ONLY??false,shared:process.env.LP_BENCH_SHARED==="1",allControls:process.env.LP_BENCH_ALL==="1",density:Number(process.env.LP_BENCH_DENSITY??1),transitions:process.env.LP_BENCH_TRANSITIONS==="1"});
 console.log(JSON.stringify(result));
}finally{await browser?.close();server.close();}
