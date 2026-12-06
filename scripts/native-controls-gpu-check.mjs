import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
import {mkdir,writeFile} from "node:fs/promises";
const native=process.env.LP_NATIVE==="1";
const shard=process.env.LP_CONTROL_SHARD===undefined?null:Number(process.env.LP_CONTROL_SHARD);
const shardCount=Number(process.env.LP_CONTROL_SHARDS??4);
if(!Number.isInteger(shardCount)||shardCount<1||shardCount>98||shard!==null&&(!Number.isInteger(shard)||shard<0||shard>=shardCount||native))throw Error("Invalid hosted control shard");
if(native&&(process.platform!=="darwin"||process.arch!=="arm64"))throw Error("Apple silicon required");
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async({shard,shardCount})=>{
  const {nativeControlState:state,advanceNativeControl:advance,nativeControlLayout:layout,nativeControlHitTest:hit,renderNativeControlFrame}=await import("/web/index.mjs");
  const {createControlSolidEvaluator}=await import("/web/control-gpu.mjs");
  const {makeSource}=await import("/demo/air-fixtures.mjs");
  const source={source:makeSource(),sourceRect:[-16,-16,320,160]},g=await createControlSolidEvaluator(),adapter=g.adapter;g.dispose();
  let max=0,frames=0,channels=0,ordinal=0;const frameIds=[];
  const selected=()=>{const id=ordinal++;if(shard!==null&&id%shardCount!==shard)return false;frameIds.push(id);return true;};
  for(const scheme of ["dark","light"])for(const kind of ["button","segmented","slider","dropdown","glass-segmented","toolbar-segmented","toggle","glass-toggle"])for(let i=0;i<3;i++){
   if(!selected())continue;
   let s=state(kind,{scheme,style:kind==="button"?["regular","clear","prominent"][i]:"regular"}),time=0;
   if(kind==="button"&&i>0)s=advance(s,"down",0);
   if(["segmented","glass-segmented","toolbar-segmented"].includes(kind)){s=advance(s,"down",0,{index:1});if(i>0)s=advance(s,"up",.01,{index:1});time=.1;}
   if(kind==="slider"){s=advance(s,"down",0,{position:.8});time=[0,.145,.4][i];}
   if(kind==="dropdown"){s=advance(s,"open",0);s=advance(s,"move",0,{index:1});if(i>0){s=advance(s,i===1?"dismiss":"choose",.01,{index:1});time=.15;}}
 if(kind.includes("toggle")){s=advance(s,"down",0,{position:0,thumb:true});if(i===2)s=advance(s,"up",.24,{position:0,inside:true});time=[.10,.24,.38][i];}
   const l=layout(s,{rect:[0,0,kind==="slider"?240:kind==="glass-segmented"?169.5:kind==="toolbar-segmented"?184.5:kind.includes("toggle")?54:94,kind==="slider"?16:kind==="toolbar-segmented"?36:24],time});
   const v={width:4,height:3,origin:kind==="dropdown"?[42.125,62.125]:kind==="slider"?[l.regions.thumb[0]-3.125,15.125]:[2.125,5.125],samples:2};
   const a=await renderNativeControlFrame(l,null,v,{backend:"cpu",source}),b=await renderNativeControlFrame(l,null,v,{backend:"gpu",source});
   for(let j=0;j<a.length;j++){const e=Math.abs(a[j]-b[j]);if(!Number.isFinite(e)||e>2e-4)throw Error(JSON.stringify({kind,scheme,i,j,e,a:a[j],b:b[j]}));max=Math.max(max,e);channels++;}frames++;
  }
  // Full witness dimensions, including exact half-point segment boundaries.
  for(const scheme of ["dark","light"]){
   if(!selected())continue;
   const s=advance(state("segmented",{scheme}),"down",0,{index:1}),l=layout(s,{rect:[4,4,169.5,24],time:.15});
   const v={width:178,height:32,samples:1};
   const a=await renderNativeControlFrame(l,null,v,{backend:"cpu",source}),b=await renderNativeControlFrame(l,null,v,{backend:"gpu",source});
   for(let j=0;j<a.length;j++){const e=Math.abs(a[j]-b[j]);if(!Number.isFinite(e)||e>2e-4)throw Error(JSON.stringify({kind:"segment-boundary",scheme,j,e,a:a[j],b:b[j]}));max=Math.max(max,e);channels++;}frames++;
  }
  for(const scheme of ["dark","light"])for(const count of [1,6,12]){
   if(!selected())continue;
   let s=state("dropdown",{scheme,count});s=advance(s,"open",0);s=advance(s,"move",0,{index:0});
   const l=layout(s,{rect:[0,0,94,24],menuWidth:count===1?94:190}),v={width:12,height:10,origin:[6.125,33.125],samples:1};
   const a=await renderNativeControlFrame(l,null,v,{backend:"cpu",source}),b=await renderNativeControlFrame(l,null,v,{backend:"gpu",source});
   for(let j=0;j<a.length;j++){const e=Math.abs(a[j]-b[j]);if(!Number.isFinite(e)||e>2e-4)throw Error(JSON.stringify({kind:"menu-size",scheme,count,j,e,a:a[j],b:b[j]}));max=Math.max(max,e);channels++;}frames++;
  }
  for(const scheme of ["dark","light"]){
   const opts={rect:[0,0,240,16]};let s=state("slider",{scheme});s=advance(s,"down",0,hit(layout(s,opts),[69,8]));
   for(const [time,release] of [[.12,false],[.22,false],[.30,true]]){
    if(release)s=advance(s,"up",.24);
    if(!selected())continue;
    const l=layout(s,{...opts,time}),t=l.regions.thumb,v={width:32,height:26,origin:[t[0]-3.125,t[1]-3.125],samples:2};
    const a=await renderNativeControlFrame(l,null,v,{backend:"cpu",source}),b=await renderNativeControlFrame(l,null,v,{backend:"gpu",source});
    for(let j=0;j<a.length;j++){const e=Math.abs(a[j]-b[j]);if(!Number.isFinite(e)||e>2e-4)throw Error(JSON.stringify({kind:"slider-thumb-press",scheme,time,j,e}));max=Math.max(max,e);channels++;}frames++;
   }
  }
  for(const scheme of ["dark","light"])for(const kind of ["toggle","glass-toggle"]){
   let s=state(kind,{scheme}),opts={rect:[0,0,54,24]};
   s=advance(s,"set",0,{value:1});s=advance(s,"set",.14,{value:0});
   for(const time of [.18,.25]){
    if(!selected())continue;
    const l=layout(s,{...opts,time}),t=l.regions.thumb,v={width:4,height:3,origin:[t[0]-1.125,t[1]+4.125],samples:2};
    const a=await renderNativeControlFrame(l,null,v,{backend:"cpu",source}),b=await renderNativeControlFrame(l,null,v,{backend:"gpu",source});
    for(let j=0;j<a.length;j++){const e=Math.abs(a[j]-b[j]);if(!Number.isFinite(e)||e>2e-4)throw Error(JSON.stringify({kind,scheme,time,j,e}));max=Math.max(max,e);channels++;}frames++;
   }
   s=advance(state(kind,{scheme}),"down",0,{position:.1});s=advance(s,"cancel",.08);
   for(const time of [.13,.18]){
    if(!selected())continue;
    const l=layout(s,{...opts,time}),t=l.regions.thumb,v={width:4,height:3,origin:[t[0]-1.125,t[1]+4.125],samples:2};
    const a=await renderNativeControlFrame(l,null,v,{backend:"cpu",source}),b=await renderNativeControlFrame(l,null,v,{backend:"gpu",source});
    for(let j=0;j<a.length;j++){const e=Math.abs(a[j]-b[j]);if(!Number.isFinite(e)||e>2e-4)throw Error(JSON.stringify({kind,scheme,time,j,e}));max=Math.max(max,e);channels++;}frames++;
   }
  }
  for(const scheme of ["dark","light"])for(const age of [.045,.075,.14]){
   let s=state("slider",{scheme}),opts={rect:[0,0,240,16]};
   s=advance(s,"down",0,hit(layout(s,opts),[65,8]));s=advance(s,"up",age);
   for(const dt of [.02,.07]){
    if(!selected())continue;
    const time=age+dt,l=layout(s,{...opts,time}),t=l.regions.thumb,v={width:4,height:3,origin:[t[0]-1.125,t[1]+4.125],samples:2};
    const a=await renderNativeControlFrame(l,null,v,{backend:"cpu",source}),b=await renderNativeControlFrame(l,null,v,{backend:"gpu",source});
    for(let j=0;j<a.length;j++){const e=Math.abs(a[j]-b[j]);if(!Number.isFinite(e)||e>2e-4)throw Error(JSON.stringify({kind:"slider-interrupted-release",scheme,time,j,e}));max=Math.max(max,e);channels++;}frames++;
   }
  }
  for(const scheme of ["dark","light"])for(const [kind,style,h,enabled] of [["button","regular",13,true],["button","clear",20,true],["button","prominent",28,false],["glass-segmented","regular",36,true]]){
   if(!selected())continue;
   const l=layout(state(kind,{scheme,style,enabled,selected:1}),{rect:[0,0,kind==="button"?68.5:205.5,h]});
   const v={width:4,height:3,origin:[2.125,h/2-1.5],samples:2};
   const a=await renderNativeControlFrame(l,null,v,{backend:"cpu",source}),b=await renderNativeControlFrame(l,null,v,{backend:"gpu",source});
   for(let j=0;j<a.length;j++){const e=Math.abs(a[j]-b[j]);if(!Number.isFinite(e)||e>2e-4)throw Error(JSON.stringify({kind,scheme,style,h,j,e}));max=Math.max(max,e);channels++;}frames++;
  }
  return {adapter,frames,channels,frameIds,totalFrames:ordinal,shard,shardCount,maxAbsoluteError:max,scope:"Independent WGSL control solids, AIR optical and foreground evaluation; not native framebuffer equivalence"};
 },{shard,shardCount});
 assert.equal(result.totalFrames,98);assert.equal(result.frames,result.frameIds.length);
 if(shard===null){assert.equal(result.frames,98);assert.equal(result.channels,72448);}else assert.deepEqual(result.frameIds,Array.from({length:98},(_,i)=>i).filter(i=>i%shardCount===shard));
 if(native){assert.equal(result.adapter.vendor,"apple");assert.equal(result.adapter.isFallbackAdapter,false);}
 const report={native,...result};await mkdir("benchmark-output",{recursive:true});await writeFile("benchmark-output/native-controls-gpu.json",JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify(report));
}finally{await browser?.close();await server.close();}
