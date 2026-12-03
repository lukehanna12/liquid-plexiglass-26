import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:true,...(process.env.LP_CHROME?{executablePath:process.env.LP_CHROME}:{}),args:["--enable-unsafe-webgpu","--use-angle=swiftshader","--enable-unsafe-swiftshader","--no-sandbox"]});
 const page=await browser.newPage({viewport:{width:220,height:150},deviceScaleFactor:1.25});page.on("console",m=>console.log(m.text()));
 await page.goto(server.url+"/demo/test.html");
 const result=await page.evaluate(async()=>{
  const {createFramePresenter,createEvaluator,renderTile,makeQuery,ContinuousScene,glassEffect,Glass}=await import("/web/index.mjs");
  const host=document.createElement("div");host.style.cssText="position:absolute;left:10.4px;top:12.8px;width:32px;height:24px";document.body.append(host);
  const scene=new ContinuousScene(1,1,[.2,.4,.6,1]);
  const surface=glassEffect({rect:[0,0,32,24],shape:"rounded-rectangle",radii:[4,4,4,4],glass:Glass.clear});
  console.log("Initializing real GPU");const gpu=await createEvaluator(scene,{kernel:"diamond",integrator:"direct"});console.log("GPU ready");let calls=0,fail=false,block=null;
  const presenter=createFramePresenter(host,async(v,token)=>{calls++;if(block)await block;if(fail)throw Error("intentional provider failure");if(!token.isCurrent())return new Float32Array(v.width*v.height*4);return renderTile(gpu,{...v,makeQuery:(x,y)=>makeQuery(surface,x,y)});},{tileSize:24});
  const verify=plan=>{
   const canvases=[...host.querySelectorAll("canvas")];if(canvases.length!==plan.tiles.length)throw Error("Tile count");
   for(let i=0;i<canvases.length;i++){const c=canvases[i],t=plan.tiles[i],r=c.getBoundingClientRect();if(c.width!==t.pixel[2]||c.height!==t.pixel[3]||Math.abs(r.width*plan.pixelRatio-c.width)>.05||Math.abs(r.height*plan.pixelRatio-c.height)>.05)throw Error("Stretched tile");}
   return canvases.some(c=>c.getContext("2d").getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>0));
  };
  try{
   console.log("First frame");const first=await presenter.draw({logicalWidth:32,samples:1});if(!verify(first))throw Error("No GPU coverage");
   // Discrete CSS transform changes regenerate without an explicit draw.
   host.style.transformOrigin="0 0";host.style.transform="scale(2)";
   console.log("Scaled frame");for(let i=0;i<200&&presenter.lastPlan?.rate!==first.rate*2;i++)await new Promise(r=>setTimeout(r,25));const scaled=presenter.lastPlan;if(!scaled)throw Error("Automatic transform redraw missing");if(!verify(scaled)||scaled.rate!==first.rate*2)throw Error("CSS zoom did not regenerate");
   let release;block=new Promise(r=>release=r);
   const old=presenter.draw({logicalWidth:32,origin:[0,0],samples:1});
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   const latest=presenter.draw({logicalWidth:32,origin:[1000,1000],samples:1});block=null;release();
   const [a,b]=await Promise.all([old,latest]);if(a!==b||presenter.lastPlan!==b||verify(b))throw Error("Stale frame published");
   fail=true;let rejected=false;try{await presenter.draw({logicalWidth:32,samples:1});}catch{rejected=true;}
   if(!rejected||host.querySelector("canvas")||presenter.lastPlan)throw Error("Failed render kept stale pixels");
   fail=false;const last=await presenter.draw({logicalWidth:32,samples:1});if(!verify(last))throw Error("Recovery failed");
   return {first:first.rate,scaled:scaled.rate,calls,tiles:last.tiles.length,realGPU:true};
  }finally{presenter.dispose();gpu.dispose();if(host.children.length)throw Error("Presenter leaked tiles");host.remove();}
 });
 assert.equal(result.realGPU,true);console.log(JSON.stringify(result));
}finally{await browser?.close();await server.close();}
