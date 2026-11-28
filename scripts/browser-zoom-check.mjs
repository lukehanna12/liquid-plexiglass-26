// Native headed Chromium test, using the browser's tab zoom API in an isolated
// temporary profile. No screenshot comparison or access to user browser data.
import assert from "node:assert/strict";
import {chromium} from "playwright";
import {mkdtemp,mkdir,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {startServer} from "./serve.mjs";

if(process.platform!=="darwin"||process.arch!=="arm64")throw Error("Apple hardware session required");
const root=await mkdtemp(path.join(tmpdir(),"lp26-zoom-"));
const extension=path.join(root,"extension");
await mkdir(extension);
await writeFile(path.join(extension,"manifest.json"),JSON.stringify({manifest_version:3,name:"LP26 isolated test zoom",version:"1.0",permissions:["tabs"],background:{service_worker:"worker.js"}}));
await writeFile(path.join(extension,"worker.js"),"chrome.runtime.onInstalled.addListener(()=>{});");
const server=await startServer();let context;
try{
 context=await chromium.launchPersistentContext(path.join(root,"profile"),{channel:"chromium",headless:false,viewport:null,args:["--disable-extensions-except="+extension,"--load-extension="+extension,"--window-size=1000,800"]});
 const worker=context.serviceWorkers()[0]??await context.waitForEvent("serviceworker",{timeout:15000});
 const page=context.pages()[0]??await context.newPage();
 await page.goto(server.url);
 await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("continuous geometry"),{},{timeout:30000});
 const read=()=>page.evaluate(()=>{const c=document.querySelector("#glass"),r=c.getBoundingClientRect();return {dpr:devicePixelRatio,visualScale:visualViewport.scale,width:c.width,height:c.height,cssWidth:r.width,cssHeight:r.height,status:document.querySelector("#status").textContent};});
 const rows=[];
 for(const zoom of [1,1.25,1.5,1]){
  const before=await read();
  await worker.evaluate(async({url,zoom})=>{const tabs=await chrome.tabs.query({});const tab=tabs.find(t=>t.url===url);if(!tab)throw Error("Missing isolated test tab");await chrome.tabs.setZoom(tab.id,zoom);},{url:server.url+"/",zoom});
  await page.waitForFunction(({zoom,base})=>{const c=document.querySelector("#glass"),r=c.getBoundingClientRect();return Math.abs(devicePixelRatio-base*zoom)<.03&&Math.abs(c.width-Math.round(r.width*devicePixelRatio*visualViewport.scale))<=1&&document.querySelector("#status").textContent.includes("continuous geometry");},{zoom,base:rows[0]?.dpr??before.dpr},{timeout:30000});
  const measured=await read();rows.push({zoom,...measured});
  assert.ok(Math.abs(measured.width-Math.round(measured.cssWidth*measured.dpr*measured.visualScale))<=1);
 }
 assert.ok(rows[2].dpr>rows[0].dpr);assert.ok(Math.abs(rows[3].dpr-rows[0].dpr)<.03);
 const cdp=await context.newCDPSession(page);
 await cdp.send("Emulation.setPageScaleFactor",{pageScaleFactor:1.5});
 await page.waitForFunction(()=>{const c=document.querySelector("#glass");return visualViewport.scale>1.4&&Math.abs(c.width-Math.round(c.getBoundingClientRect().width*devicePixelRatio*visualViewport.scale))<=1;},{},{timeout:30000});
 const visualViewport=await read();
 await cdp.send("Emulation.setPageScaleFactor",{pageScaleFactor:1});
 const result={browser:"Chromium headed, isolated tab zoom API",rows,visualViewport,scope:"actual browser tab zoom; visual viewport scale is CDP-emulated, not a native trackpad gesture; numeric backing-store validation only"};
 await mkdir("benchmark-output",{recursive:true});await writeFile("benchmark-output/browser-zoom.json",JSON.stringify(result,null,2)+"\n");console.log(JSON.stringify(result));
}finally{await context?.close();await server.close();await rm(root,{recursive:true,force:true});}
