import { adapters } from "../benchmarks/runtime-adapters.mjs";
import { chromium } from "playwright";
import { build } from "esbuild";
import { PNG } from "pngjs";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, writeFile, copyFile, rm, readdir } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { resolve, join, relative, isAbsolute, dirname } from "node:path";
import { createHash } from "node:crypto";
import {readFileSync,existsSync} from "node:fs";
const native=process.env.LP_NATIVE==="1",compact=process.env.LP_DISTRIBUTION==="compact",fixture=process.env.LP_DISTRIBUTION==="fixture";
const filter=new Set((process.env.LP_RUNTIME_FILTER??"").split(",").filter(Boolean));
if(native){
 if(process.platform!=="darwin"||process.arch!=="arm64"||spawnSync("sw_vers",["-buildVersion"],{encoding:"utf8"}).stdout?.trim()!=="25F80"||spawnSync("sysctl",["-n","machdep.cpu.brand_string"],{encoding:"utf8"}).stdout?.trim()!=="Apple M2")throw Error("Exact target Mac required");
 if(!filter.size)throw Error("Native peer execution requires an explicit reviewed fixture filter");
}
const density=Number(process.env.LP_DENSITY??2);
const root=resolve("benchmark-output/capture"),dest=join(root,(native?"exploratory-native"+(compact?"-compact":fixture?"-fixture":""):compact?"exploratory-compact":fixture?"exploratory-fixture":"exploratory")+(density===2?"":"-"+density+"x"));
const ownDir=compact?join(root,"bundle-runtime"):resolve("web");
if(compact){const {buildBrowser}=await import("./build-browser.mjs");await buildBrowser(ownDir);}
const registry=JSON.parse(await readFile("benchmarks/competitors.json","utf8")).competitors;
const cases=JSON.parse(await readFile(join(root,"scenes.json"),"utf8")).filter(c=>c.id==="regular-pill-light");
if(!Number.isInteger(density)||density<1||density>4||cases.length!==2)throw Error("Invalid control set");
await mkdir(dest,{recursive:true});
const work=await mkdtemp(join(tmpdir(),"lp26-competitors-"));
const env={...process.env,GIT_CONFIG_GLOBAL:"/dev/null",GIT_CONFIG_NOSYSTEM:"1",GIT_TERMINAL_PROMPT:"0"};
delete env.GITHUB_TOKEN;delete env.GH_TOKEN;
function git(dir,...args){const p=spawnSync("git",["-c","core.hooksPath=/dev/null","-c","protocol.file.allow=never",...args],{cwd:dir,env,encoding:"utf8",timeout:45000,maxBuffer:1024*1024});if(p.status!==0)throw Error(p.stderr?.slice(-800)||"git failed");return p.stdout.trim();}
const pinned=JSON.parse(await readFile("benchmarks/operator-mappings.json","utf8")).mappings;
const report={kind:"exploratory default-API browser captures and resource timings; NOT native fidelity rankings",density,cases:cases.map(c=>c.case),environment:{platform:process.platform,arch:process.arch,node:process.version,backend:native?"Chrome Apple M2 hardware":"Chromium SwiftShader",distribution:compact?"compact":fixture?"fixture-minified":"source"},metricScope:{startup:"Navigation start to adapter-defined fixtureReady; actual first paint and equivalent readiness not independently established",storage:"Encoded body bytes of locally requested executable and stylesheet resources, excluding scene source and fixture HTML; not package or installed storage",renderSpeed:"Completed GPU draw via queue or explicit gl.finish, forced redraw; logical lens controls only; native and software environments separate; not equivalent native fidelity or fully qualified timing"},results:[]};
// Emulate Vite's inline worker import without running upstream build scripts.
// Workers use a blob containing a separately bundled, pinned source module.
const shaderLoaders={".svg":"dataurl",".png":"dataurl",".wgsl":"text",".glsl":"text",".vert":"text",".frag":"text"};
const inlineWorkerPlugin=folder=>({name:"pinned-inline-worker",setup(ctx){
 ctx.onResolve({filter:/\?worker&inline$/},args=>{
  const path=resolve(args.resolveDir,args.path.slice(0,-"?worker&inline".length)),rel=relative(folder,path);
  if(rel.startsWith("..")||isAbsolute(rel))throw Error("Worker outside pinned checkout");
  return {path,namespace:"pinned-worker"};
 });
 ctx.onLoad({filter:/.*/,namespace:"pinned-worker"},async args=>{
  const r=await build({entryPoints:[args.path],bundle:true,format:"iife",platform:"browser",write:false,minify:fixture,loader:shaderLoaders,logLevel:"silent"});
  const source=r.outputFiles[0].text;
  return {loader:"js",contents:"export default class InlineWorker extends Worker { constructor(options={}){ const url=URL.createObjectURL(new Blob(["+JSON.stringify(source)+"],{type:'text/javascript'})); super(url,options); URL.revokeObjectURL(url); } }",resolveDir:dirname(args.path)};
 });
}});
// Compile pinned Vue SFCs in memory; do not run upstream Vite configs.
const vuePlugin=folder=>({name:"pinned-vue",setup(ctx){
 ctx.onLoad({filter:/\.vue$/},async args=>{
  const rel=relative(folder,args.path);
  if(rel.startsWith("..")||isAbsolute(rel))throw Error("Vue file outside pinned checkout");
  const {parse,compileScript}=await import("@vue/compiler-sfc");
  const source=await readFile(args.path,"utf8");
  const parsed=parse(source,{filename:args.path});
  if(parsed.errors.length||parsed.descriptor.styles.length)throw Error("Unreviewed Vue SFC features");
  const code=compileScript(parsed.descriptor,{id:createHash("sha256").update(rel).digest("hex").slice(0,8),inlineTemplate:true,fs:{fileExists:existsSync,readFile:path=>readFileSync(path,"utf8")}});
  return {contents:code.content,loader:"ts",resolveDir:dirname(args.path)};
 });
}});
// Reproduce the pinned studio's Vite GLSL include semantics, without running its build config.
const shaderIncludePlugin=folder=>({name:"pinned-shader-includes",setup(ctx){
 async function expand(path,seen,active){
  const rel=relative(folder,path);
  if(rel.startsWith("..")||isAbsolute(rel))throw Error("Shader outside pinned checkout");
  if(active.has(path))throw Error("Cyclic shader include");
  if(seen.has(path))return "";
  seen.add(path);active.add(path);
  const src=await readFile(path,"utf8");
  let out="",last=0;
  for(const m of src.matchAll(/^\s*#include[ \t]+['"]([^'"]+)['"][ \t]*;?[ \t]*$/gm)){
   out+=src.slice(last,m.index)+await expand(resolve(dirname(path),m[1]),seen,active);
   last=m.index+m[0].length;
  }
  active.delete(path);return out+src.slice(last);
 }
 ctx.onLoad({filter:/\.(glsl|wgsl|vert|frag)$/},async args=>({contents:await expand(args.path,new Set(),new Set()),loader:"text"}));
}});
const rawAssetPlugin=()=>({name:"pinned-raw-svg",setup(ctx){
 ctx.onResolve({filter:/\.svg\?raw$/},async args=>{
  const result=await ctx.resolve(args.path.slice(0,-4),{resolveDir:args.resolveDir,kind:"import-statement"});
  if(result.errors.length)return {errors:result.errors};
  return {path:result.path,namespace:"raw-svg"};
 });
 ctx.onLoad({filter:/./,namespace:"raw-svg"},async args=>({contents:await readFile(args.path,"utf8"),loader:"text"}));
}});
const allowed=new Map();
const server=createServer((req,res)=>{const f=allowed.get(req.url);if(!f){res.writeHead(404);res.end();return;}res.writeHead(200,{"Content-Type":f.type,"Cache-Control":"no-store"});res.end(f.body);});
await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port;
let browser;
const isolated=process.env.LP_ISOLATE==="1";
const put=(path,body,type)=>allowed.set(path,{body,type});
function change(a,b,c){const x=PNG.sync.read(a),y=PNG.sync.read(b);if(x.width!==y.width||x.height!==y.height)throw Error("Frame dimensions differ");let err=0,n=0,changed=0;const [l,t,w,h]=c.rect.map(v=>v*density);for(let j=t;j<t+h;j++)for(let i=l;i<l+w;i++){const k=(j*x.width+i)*4;let d=0;for(let v=0;v<3;v++){d+=Math.abs(x.data[k+v]-y.data[k+v]);}err+=d;n+=3;if(d>6)changed++;}let outside=0,near=0,all=0;const margin=32*density;for(let j=0;j<x.height;j++)for(let i=0;i<x.width;i++){const k=(j*x.width+i)*4;let d=0;for(let v=0;v<3;v++)d+=Math.abs(x.data[k+v]-y.data[k+v]);if(d<=6)continue;all++;if(i>=l-margin&&i<l+w+margin&&j>=t-margin&&j<t+h+margin)near++;else outside++;}return {meanAbsoluteRGBChange:err/n,changedPixelFraction:changed/(w*h),changedPixels:all,changedPixelsWithinExpandedROI:near,outsideExpandedROIFraction:all?outside/all:null};}
try{
const launch=()=>chromium.launch({channel:native?"chrome":"chromium",headless:!native,chromiumSandbox:native,args:native?["--force-color-profile=srgb","--disable-extensions","--disable-background-networking","--disable-sync"]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox","--disable-dev-shm-usage","--force-color-profile=srgb"]});
browser=await launch();
report.environment.browserVersion=browser.version();report.environment.isolatedBrowserPerPeer=isolated;
const own={repository:"lp26-webgpu",revision:process.env.GITHUB_SHA??git(process.cwd(),"rev-parse","HEAD")};
for(const candidate of [own,...registry]){const isOwn=candidate===own,a=isOwn?{}:adapters[candidate.repository];if(!a||(!isOwn&&filter.size&&!filter.has(candidate.repository)))continue;const row={repository:candidate.repository,revision:candidate.revision,status:"failed",frames:[],fixtureScope:a.scope??null};report.results.push(row);
if(isolated&&!isOwn){await browser.close();browser=await launch();}
const folder=join(work,candidate.repository.replace("/","__"));await mkdir(folder,{recursive:true});
try{
if(!isOwn&&(!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(candidate.repository)||!/^[0-9a-f]{40}$/.test(candidate.revision)))throw Error("Invalid registry entry");
if(!isOwn){git(folder,"init","-q");git(folder,"fetch","--depth=1","--no-tags","https://github.com/"+candidate.repository+".git",candidate.revision);git(folder,"checkout","--detach","FETCH_HEAD");if(git(folder,"rev-parse","HEAD")!==candidate.revision)throw Error("Revision mismatch");}
allowed.clear();let tags="";
for(const [i,f] of (a.scripts??[]).entries()){const url="/script-"+i+".js";put(url,await readFile(join(folder,f)),"text/javascript");tags+='<script src="'+url+'"></script>';}
for(const [i,f] of (a.css??[]).entries()){const url="/style-"+i+".css";put(url,await readFile(join(folder,f)),"text/css");tags+='<link rel="stylesheet" href="'+url+'">';}
if(a.module){put("/module.js",await readFile(join(folder,a.module)),"text/javascript");}
if(isOwn){
 for(const f of await readdir(ownDir))if(/\.(mjs|js|wgsl)$/.test(f)&&!f.endsWith(".test.mjs"))put("/web/"+f,await readFile(join(ownDir,f)),f.endsWith(".wgsl")?"text/plain":"text/javascript");
 const ownApp=`import {Glass,glassEffect,ContinuousScene,createCanvasRenderer} from "/web/index.mjs";
const lens=document.getElementById("lens"),img=document.getElementById("source");
await img.decode();
const w=img.naturalWidth,h=img.naturalHeight,d=devicePixelRatio,r=lens.getBoundingClientRect();
const raw=document.createElement("canvas");raw.width=w;raw.height=h;
const cx=raw.getContext("2d");cx.drawImage(img,0,0);
const decode=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4};
const scene=new ContinuousScene(w,h,Float32Array.from(cx.getImageData(0,0,w,h).data,(v,i)=>i%4===3?v/255:decode(v)));
const canvas=document.createElement("canvas");canvas.width=r.width*d;canvas.height=r.height*d;canvas.style.cssText="position:absolute;inset:0;width:100%;height:100%;pointer-events:none";lens.append(canvas);
const renderer=await createCanvasRenderer(canvas,scene,{offscreen:true});
window.fixtureGpuAdapter={vendor:renderer.adapter.vendor,architecture:renderer.adapter.architecture,isFallbackAdapter:renderer.adapter.isFallbackAdapter};
const surface=glassEffect({id:"pilot",rect:[r.x,r.y,r.width,r.height],shape:"capsule",glass:Glass.regular.appearance("light")});
const draw=async()=>{const t=performance.now();renderer.draw(surface,{origin:[r.x,r.y],density:d,samples:2});await renderer.idle();return performance.now()-t;};
await draw();
window.firstCompletedFrameMs=performance.now();
const pixels=await renderer.readPixels(),straight=new Uint8ClampedArray(pixels);
for(let i=0;i<straight.length;i+=4){const a=straight[i+3];if(a>0&&a<255)for(let k=0;k<3;k++)straight[i+k]=Math.round(straight[i+k]*255/a);}
canvas.getContext("2d").putImageData(new ImageData(straight,canvas.width,canvas.height),0,0);
window.fixtureReady=true;
window.measureCompletedDraws=async()=>{const values=[];for(let i=0;i<3;i++)await draw();for(let i=0;i<12;i++)values.push(await draw());return {milliseconds:values,route:renderer.lastRoute,scope:"queue completion after draw; complete logical lens scene"};};
window.measureReadbackDraws=async()=>{const values=[];const draw=async()=>{const t=performance.now();renderer.draw(surface,{origin:[r.x,r.y],density:d,samples:2});const pixels=await renderer.readPixels();if(pixels.length!==canvas.width*canvas.height*4)throw Error("Unexpected readback length");return performance.now()-t;};for(let i=0;i<3;i++)await draw();for(let i=0;i<12;i++)values.push(await draw());return {milliseconds:values,bytes:canvas.width*canvas.height*4,scope:"forced draw and complete logical lens RGBA8 readback; mapAsync is the completion fence"};};
window.addEventListener("pagehide",()=>renderer.dispose(),{once:true});
`;
 if(fixture){
  const built=await build({stdin:{contents:ownApp.replace('from "/web/index.mjs"','from "./web/index.mjs"'),resolveDir:process.cwd(),loader:"js"},bundle:true,platform:"browser",format:"esm",minify:true,write:false,outfile:"app.js",logLevel:"silent"});
  put("/app.js",built.outputFiles[0].contents,"text/javascript");
  for(const f of await readdir("web"))if(f.endsWith(".wgsl"))put("/"+f,await readFile(join("web",f)),"text/plain");
 }else put("/app.js",ownApp,"text/javascript");tags+='<script type="module" src="/app.js"></script>';
}else if(a.bundle){let extracted="";
 if(a.extract){const source=await readFile(join(folder,a.extract.path),"utf8");const start=source.indexOf(a.extract.start),end=source.indexOf(a.extract.end,start);if(start<0||end<0||source.indexOf(a.extract.start,start+1)>=0)throw Error("Pinned demo extraction anchors mismatch");extracted=source.slice(start,end);row.extractedSourceSHA256=createHash("sha256").update(extracted).digest("hex");}
 const built=await build({stdin:{contents:"const lens=document.getElementById('lens');\n"+(a.bundlePrefix??"")+"\n"+extracted+"\n"+a.bundle+"\nwindow.fixtureReady=true;",resolveDir:folder,loader:"tsx"},bundle:true,platform:"browser",format:"esm",minify:fixture,write:false,outfile:"app.js",nodePaths:[resolve("node_modules")],jsx:"automatic",alias:Object.fromEntries(Object.entries(a.aliases??{}).map(([name,path])=>{const target=resolve(folder,path),rel=relative(folder,target);if(rel.startsWith("..")||isAbsolute(rel))throw Error("Unsafe pinned alias");return [name,target];})),plugins:[inlineWorkerPlugin(folder),...(a.vue?[vuePlugin(folder)]:[]),...(candidate.repository==="iyinchao/liquid-glass-studio"?[shaderIncludePlugin(folder)]:[]),rawAssetPlugin()],loader:shaderLoaders,logLevel:"silent"});for(const file of built.outputFiles){if(file.path.endsWith(".css")){put("/bundle.css",file.contents,"text/css");tags+='<link rel="stylesheet" href="/bundle.css">';}else put("/app.js",file.contents,"text/javascript");}tags+='<script type="module" src="/app.js"></script>';}
else{put("/app.js",(a.module?'import "/module.js";\n':'')+"const lens=document.getElementById('lens');\n"+a.code+"\nwindow.fixtureReady=true;","text/javascript");tags+='<script type="module" src="/app.js"></script>';}
const out=join(dest,candidate.repository.replace("/","__"));await mkdir(out,{recursive:true});
for(const c of cases){put("/source.png",await readFile(join(root,c.source)),"image/png");const [l,t,w,h]=c.rect;
const html='<!doctype html><meta charset="utf-8"><style>html,body{margin:0;padding:0;width:'+c.width+'px;height:'+c.height+'px;overflow:hidden;color-scheme:light}#source{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}#lens{position:absolute;left:'+l+'px;top:'+t+'px;width:'+w+'px;height:'+h+'px;border-radius:32px;box-sizing:border-box;}</style><img id="source" src="/source.png"><div id="lens"></div>';
put("/baseline",html,"text/html");put("/fixture",html+tags,"text/html");
const page=await browser.newPage({viewport:{width:c.width,height:c.height},deviceScaleFactor:density,serviceWorkers:"block",acceptDownloads:false,permissions:[]});const errors=[];
try{
await page.routeWebSocket("**/*",ws=>ws.close());
await page.route("**/*",route=>{const u=route.request().url();return u.startsWith(origin+"/")||u.startsWith("data:")||u.startsWith("blob:")?route.continue():route.abort();});
page.on("pageerror",e=>errors.push(String(e).slice(0,500)));
await page.goto(origin+"/baseline");await page.locator("#source").evaluate(el=>el.decode());const before=await page.screenshot();
await page.goto(origin+"/fixture");
try{await page.waitForFunction(()=>window.fixtureReady===true,{},{timeout:isOwn?45000:15000});}catch(e){throw Error([String(e),...errors].join("; "));}
await page.locator("#source").evaluate(el=>el.decode());
const startup=await page.evaluate(()=>performance.now());
const adapter=await page.evaluate(()=>window.fixtureGpuAdapter??null);
if(native&&isOwn&&(!adapter||adapter.vendor!=="apple"||adapter.isFallbackAdapter))throw Error("Apple GPU route unavailable");
await page.waitForTimeout(1500);
await page.evaluate(()=>window.freezeFixture?.());
const bounds=await page.locator("#lens").boundingBox();if(!bounds||[bounds.x-l,bounds.y-t,bounds.width-w,bounds.height-h].some(v=>Math.abs(v)>1))throw Error("Host geometry mismatch");
const after=await page.screenshot();const delta=change(before,after,c);
const resources=await page.evaluate(()=>{
 const out=new Map();
 for(const e of performance.getEntriesByType("resource")){
  let url;try{url=new URL(e.name,location.href);}catch{continue;}
  if(url.origin!==location.origin||![".js",".mjs",".css",".wgsl"].some(s=>url.pathname.endsWith(s)))continue;
  out.set(url.pathname,{path:url.pathname,encodedBodyBytes:e.encodedBodySize});
 }
 return [...out.values()];
});
const runtime={adapterReadyObservedMs:startup,gpuAdapter:adapter,encodedRuntimeResourceBytes:resources.reduce((sum,r)=>sum+r.encodedBodyBytes,0),resources,firstCompletedFrameMs:await page.evaluate(()=>Number.isFinite(window.firstCompletedFrameMs)?window.firstCompletedFrameMs:null),completedDraw:await page.evaluate(()=>typeof window.measureCompletedDraws==="function"?window.measureCompletedDraws():null),readbackDraw:await page.evaluate(()=>typeof window.measureReadbackDraws==="function"?window.measureReadbackDraws():null)};if(errors.length||delta.changedPixelFraction<0.005)throw Error(errors.join("; ")||"No observable lens effect");
const filename=c.case+".png";await writeFile(join(out,filename),after);row.frames.push({case:c.case,file:candidate.repository.replace("/","__")+"/"+filename,sha256:createHash("sha256").update(after).digest("hex"),sourceSha256:c.source_sha256,baselineRGBA256:createHash("sha256").update(PNG.sync.read(before).data).digest("hex"),bounds,runtime,...delta});
}finally{await page.close();}
}
row.status=row.frames.length===cases.length?"captured":"partial";
}catch(e){row.error=String(e).slice(0,1500);if(row.frames.length)row.status="partial";}
console.log(JSON.stringify({repository:row.repository,status:row.status,frames:row.frames.length,error:row.error,metrics:row.frames.map(f=>({case:f.case,startup:f.runtime.adapterReadyObservedMs,bytes:f.runtime.encodedRuntimeResourceBytes,completedDraw:f.runtime.completedDraw,readbackDraw:f.runtime.readbackDraw}))}));
await writeFile(join(dest,"report.json"),JSON.stringify(report,null,2)+"\n");
}
}finally{await browser?.close();await new Promise(r=>server.close(r));await rm(work,{recursive:true,force:true});}
report.pinnedCohort=pinned.map(p=>({repository:p.repository,revision:p.revision,runtimeStatus:report.results.find(r=>r.repository===p.repository&&r.revision===p.revision)?.status??"unmapped-runtime",nativeFidelity:"unqualified",renderSpeed:"unqualified",startupLatency:"exploratory or unavailable",storageSize:"exploratory or unavailable"}));
await writeFile(join(dest,"report.json"),JSON.stringify(report,null,2)+"\n");
if(report.results.find(r=>r.repository==="lp26-webgpu")?.status!=="captured")process.exitCode=1;
console.log(JSON.stringify({adapters:report.results.length,captured:report.results.filter(r=>r.status==="captured").length,frames:report.results.reduce((n,r)=>n+r.frames.length,0)}));
