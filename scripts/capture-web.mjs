import {chromium} from "playwright";import {startServer} from "./serve.mjs";import {mkdir,readFile} from "node:fs/promises";
const density=Number(process.env.LP_DENSITY??2);if(!Number.isInteger(density)||density<1||density>8)throw RangeError("Density");const root="benchmark-output/capture",scenes=JSON.parse(await readFile(root+"/scenes.json","utf8")),out=root+"/candidates/lp26-webgpu";await mkdir(out,{recursive:true});
const server=await startServer();let browser;
try{browser=await chromium.launch({channel:"chromium",headless:true,args:["--enable-unsafe-webgpu",...(process.platform==="linux"?["--use-angle=swiftshader","--no-sandbox"]:[])]});
for(const c of scenes){const page=await browser.newPage({viewport:{width:c.width,height:c.height},deviceScaleFactor:density});try{await page.goto(server.url+"/demo/fixture.html");await page.waitForFunction(()=>typeof window.captureFixture==="function");await page.evaluate(async({c,density})=>window.captureFixture(c,density),{c,density});await page.screenshot({path:out+"/"+c.case+".png"});console.log("Captured",c.case);}finally{await page.close();}}
}finally{await browser?.close();await server.close();}
