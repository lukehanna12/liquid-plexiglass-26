import http from "node:http";
import {readFile,realpath} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";

const root=await realpath(fileURLToPath(new URL("..",import.meta.url)));
const types={".mjs":"text/javascript",".js":"text/javascript",".wgsl":"text/plain",".html":"text/html",".json":"application/json",".png":"image/png",".rgba":"application/octet-stream",".css":"text/css"};
export async function startServer(port=0){
 const server=http.createServer(async(req,res)=>{
  try{
   if(req.method!=="GET"&&req.method!=="HEAD"){res.writeHead(405,{Allow:"GET, HEAD"});res.end();return;}
   const pathname=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
   const local=pathname==="/"?"/demo/index.html":pathname;
   if(!["/web/","/demo/","/benchmark-output/capture/"].some(p=>local.startsWith(p)))throw Error("Restricted path");
   const resolved=await realpath(path.resolve(root,"."+local));
   const relative=path.relative(root,resolved).split(path.sep).join("/");
   if(!["web/","demo/","benchmark-output/capture/"].some(p=>relative.startsWith(p))||relative.split("/").some(p=>p.startsWith(".")))throw Error("Restricted path");
   const type=types[path.extname(resolved)];
   if(!type)throw Error("Unsupported asset");
   let data=await readFile(resolved);
   if(relative==="demo/test.html"&&process.env.LP_CI_GPU_SESSION==="1"){
    data=Buffer.concat([data,Buffer.from('<script type="module">import {startGpuExecutionSession} from "/web/gpu-batch.mjs";const session=startGpuExecutionSession({coldAcquisitions:0});addEventListener("pagehide",()=>session.close(),{once:true});</script>')]);
   }
   res.writeHead(200,{"Content-Type":type,"X-Content-Type-Options":"nosniff","Cache-Control":"no-store"});
   res.end(req.method==="HEAD"?undefined:data);
  }catch{res.writeHead(404);res.end("Not found");}
 });
 await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(port,"127.0.0.1",resolve);});
 return {url:"http://127.0.0.1:"+server.address().port,close:()=>new Promise((resolve,reject)=>{server.close(e=>e?reject(e):resolve());server.closeAllConnections();})};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const server=await startServer(3000);console.log(server.url);
}
