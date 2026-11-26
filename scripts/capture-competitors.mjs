import { adapters } from "../benchmarks/runtime-adapters.mjs";
import { chromium } from "playwright";
import { build } from "esbuild";
import { PNG } from "pngjs";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, writeFile, copyFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { createHash } from "node:crypto";
const root=resolve("benchmark-output/capture"), dest=join(root,"exploratory");
const registry=JSON.parse(await readFile("benchmarks/competitors.json","utf8")).competitors;
const cases=JSON.parse(await readFile(join(root,"scenes.json"),"utf8")).filter(c=>c.id==="regular-pill-light");
const density=Number(process.env.LP_DENSITY??2);
if(!Number.isInteger(density)||density<1||density>4||cases.length!==2)throw Error("Invalid control set");
await mkdir(dest,{recursive:true});
const work=await mkdtemp(join(tmpdir(),"lp26-competitors-"));
const env={...process.env,GIT_CONFIG_GLOBAL:"/dev/null",GIT_CONFIG_NOSYSTEM:"1",GIT_TERMINAL_PROMPT:"0"};
delete env.GITHUB_TOKEN;delete env.GH_TOKEN;
function git(dir,...args){const p=spawnSync("git",["-c","core.hooksPath=/dev/null","-c","protocol.file.allow=never",...args],{cwd:dir,env,encoding:"utf8",timeout:45000,maxBuffer:1024*1024});if(p.status!==0)throw Error(p.stderr?.slice(-800)||"git failed");return p.stdout.trim();}
const report={kind:"exploratory default-API browser captures; NOT native fidelity rankings",density,cases:cases.map(c=>c.case),results:[]};
const allowed=new Map();
const server=createServer((req,res)=>{const f=allowed.get(req.url);if(!f){res.writeHead(404);res.end();return;}res.writeHead(200,{"Content-Type":f.type,"Cache-Control":"no-store"});res.end(f.body);});
await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port;
let browser;
const put=(path,body,type)=>allowed.set(path,{body,type});
function change(a,b,c){const x=PNG.sync.read(a),y=PNG.sync.read(b);if(x.width!==y.width||x.height!==y.height)throw Error("Frame dimensions differ");let err=0,n=0,changed=0;const [l,t,w,h]=c.rect.map(v=>v*density);for(let j=t;j<t+h;j++)for(let i=l;i<l+w;i++){const k=(j*x.width+i)*4;let d=0;for(let v=0;v<3;v++){d+=Math.abs(x.data[k+v]-y.data[k+v]);}err+=d;n+=3;if(d>6)changed++;}return {meanAbsoluteRGBChange:err/n,changedPixelFraction:changed/(w*h)};}
try{
browser=await chromium.launch({channel:"chromium",headless:true,args:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox","--disable-dev-shm-usage","--force-color-profile=srgb"]});
for(const candidate of registry){const a=adapters[candidate.repository];if(!a)continue;const row={repository:candidate.repository,revision:candidate.revision,status:"failed",frames:[]};report.results.push(row);
const folder=join(work,candidate.repository.replace("/","__"));await mkdir(folder,{recursive:true});
try{
if(!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(candidate.repository)||!/^[0-9a-f]{40}$/.test(candidate.revision))throw Error("Invalid registry entry");
git(folder,"init","-q");git(folder,"fetch","--depth=1","--no-tags","https://github.com/"+candidate.repository+".git",candidate.revision);git(folder,"checkout","--detach","FETCH_HEAD");if(git(folder,"rev-parse","HEAD")!==candidate.revision)throw Error("Revision mismatch");
allowed.clear();let tags="";
for(const [i,f] of (a.scripts??[]).entries()){const url="/script-"+i+".js";put(url,await readFile(join(folder,f)),"text/javascript");tags+='<script src="'+url+'"></script>';}
for(const [i,f] of (a.css??[]).entries()){const url="/style-"+i+".css";put(url,await readFile(join(folder,f)),"text/css");tags+='<link rel="stylesheet" href="'+url+'">';}
if(a.module){put("/module.js",await readFile(join(folder,a.module)),"text/javascript");}
if(a.bundle){const built=await build({stdin:{contents:"const lens=document.getElementById('lens');\n"+a.bundle+"\nwindow.fixtureReady=true;",resolveDir:folder,loader:"tsx"},bundle:true,platform:"browser",format:"esm",write:false,outfile:"app.js",nodePaths:[resolve("node_modules")],jsx:"automatic",loader:{".svg":"dataurl",".png":"dataurl",".wgsl":"text"},logLevel:"silent"});for(const file of built.outputFiles){if(file.path.endsWith(".css")){put("/bundle.css",file.contents,"text/css");tags+='<link rel="stylesheet" href="/bundle.css">';}else put("/app.js",file.contents,"text/javascript");}tags+='<script type="module" src="/app.js"></script>';}
else{put("/app.js",(a.module?'import "/module.js";\n':'')+"const lens=document.getElementById('lens');\n"+a.code+"\nwindow.fixtureReady=true;","text/javascript");tags+='<script type="module" src="/app.js"></script>';}
const out=join(dest,candidate.repository.replace("/","__"));await mkdir(out,{recursive:true});
for(const c of cases){put("/source.png",await readFile(join(root,c.source)),"image/png");const [l,t,w,h]=c.rect;
const html='<!doctype html><meta charset="utf-8"><style>html,body{margin:0;padding:0;width:'+c.width+'px;height:'+c.height+'px;overflow:hidden;color-scheme:light}#source{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}#lens{position:absolute;left:'+l+'px;top:'+t+'px;width:'+w+'px;height:'+h+'px;border-radius:32px;box-sizing:border-box;}</style><img id="source" src="/source.png"><div id="lens"></div>';
put("/baseline",html,"text/html");put("/fixture",html+tags,"text/html");
const page=await browser.newPage({viewport:{width:c.width,height:c.height},deviceScaleFactor:density});const errors=[];
try{
await page.route("**/*",route=>{const u=route.request().url();return u.startsWith(origin+"/")||u.startsWith("data:")||u.startsWith("blob:")?route.continue():route.abort();});
page.on("pageerror",e=>errors.push(String(e).slice(0,500)));
await page.goto(origin+"/baseline");await page.locator("#source").evaluate(el=>el.decode());const before=await page.screenshot();
await page.goto(origin+"/fixture");await page.waitForFunction(()=>window.fixtureReady===true,{},{timeout:8000});await page.locator("#source").evaluate(el=>el.decode());await page.waitForTimeout(1500);
const bounds=await page.locator("#lens").boundingBox();if(!bounds||[bounds.x-l,bounds.y-t,bounds.width-w,bounds.height-h].some(v=>Math.abs(v)>1))throw Error("Host geometry mismatch");
const after=await page.screenshot();const delta=change(before,after,c);if(errors.length||delta.changedPixelFraction<0.005)throw Error(errors.join("; ")||"No observable lens effect");
const filename=c.case+".png";await writeFile(join(out,filename),after);row.frames.push({case:c.case,file:candidate.repository.replace("/","__")+"/"+filename,sha256:createHash("sha256").update(after).digest("hex"),sourceSha256:c.source_sha256,bounds,...delta});
}finally{await page.close();}
}
row.status=row.frames.length===cases.length?"captured":"partial";
}catch(e){row.error=String(e).slice(0,1500);if(row.frames.length)row.status="partial";}
console.log(JSON.stringify({repository:row.repository,status:row.status,frames:row.frames.length,error:row.error}));
await writeFile(join(dest,"report.json"),JSON.stringify(report,null,2)+"\n");
}
}finally{await browser?.close();await new Promise(r=>server.close(r));await rm(work,{recursive:true,force:true});}
console.log(JSON.stringify({adapters:report.results.length,captured:report.results.filter(r=>r.status==="captured").length,frames:report.results.reduce((n,r)=>n+r.frames.length,0)}));
