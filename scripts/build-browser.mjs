import {build} from "esbuild";
import {mkdir,readdir,readFile,copyFile,writeFile,unlink} from "node:fs/promises";
import {resolve,join} from "node:path";
import {gzipSync,brotliCompressSync} from "node:zlib";
import assert from "node:assert/strict";
import {pathToFileURL,fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("..",import.meta.url));
export async function buildBrowser(output=resolve(root,"dist"),{features=[]}={}){
 output=resolve(output);await mkdir(output,{recursive:true});
 const assets=(await readdir(join(root,"web"))).filter(f=>f.endsWith(".wgsl"));
 const manifest=JSON.parse(await readFile(join(root,"package.json"),"utf8"));
 const canonical=Object.entries(manifest.exports).filter(([key])=>key.startsWith("./")&&!["./reference","./webgpu","./native-affine"].includes(key));
 const allowed=new Map(canonical.map(([key,value])=>[key.slice(2),value.import]));
 const selected=features.includes("all")?[...allowed.keys()]:features;
 for(const key of selected)assert.ok(allowed.has(key),"Unknown feature "+key);
 const legacy={index:join(root,"web/index.mjs"),reference:join(root,"web/reference.mjs"),webgpu:join(root,"web/gpu-evaluator.mjs"),"native-affine":join(root,"web/native-affine.mjs")};
 const entryPoints=selected.length?Object.fromEntries(selected.map(key=>[key.replaceAll("/","-"),join(root,allowed.get(key))])):legacy;
 const existing=await readdir(output);
 const generatedName=f=>[...Object.keys(legacy).map(k=>k+".mjs"),...Array.from(allowed.keys(),k=>k.replaceAll("/","-")+".mjs"),"distribution-report.json",...assets].includes(f)||/^chunk-[A-Z0-9]+\.mjs$/.test(f);
 if(existing.some(f=>!generatedName(f)))throw Error("Output contains non-distribution files; choose a clean directory");
 const result=await build({entryPoints,outdir:output,bundle:true,splitting:true,format:"esm",platform:"browser",target:"es2022",minify:true,legalComments:"inline",outExtension:{".js":".mjs"},entryNames:"[name]",chunkNames:"chunk-[hash]",metafile:true,logLevel:"silent"});
 for(const f of assets){await copyFile(join(root,"web",f),join(output,f));assert.deepEqual(await readFile(join(root,"web",f)),await readFile(join(output,f)),f);}
 const live=new Set([...Object.keys(result.metafile.outputs).map(f=>f.split("/").at(-1)),...assets,"distribution-report.json"]);
 for(const f of existing)if(!live.has(f))await unlink(join(output,f));
 for(const [entry,source] of Object.entries(entryPoints)){
  const a=await import(pathToFileURL(source).href),b=await import(pathToFileURL(join(output,entry+".mjs")).href);
  assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort(),entry+" exports");
 }
 const measure=async paths=>{let bytes=0,gzip=0,brotli=0;const files=[];for(const p of paths){const b=await readFile(p);const row={file:p.split("/").at(-1),bytes:b.length,gzip:gzipSync(b,{level:9}).length,brotli:brotliCompressSync(b).length};bytes+=row.bytes;gzip+=row.gzip;brotli+=row.brotli;files.push(row);}return {bytes,gzip,brotli,files};};
 const source=(await readdir(join(root,"web"))).filter(f=>/\.(mjs|js|wgsl)$/.test(f)&&!f.endsWith(".test.mjs")).map(f=>join(root,"web",f));
 const generated=[...Object.keys(result.metafile.outputs).map(f=>resolve(f)),...assets.map(f=>join(output,f))];
 const report={source:await measure(source),distribution:await measure(generated),exports:Object.keys(entryPoints),shaderAssets:assets,scope:selected.length?"selected canonical feature distribution; all shared WGSL assets preserved; uncompressed and per-file compression estimates":"full portable browser API distribution; uncompressed, per-file gzip and Brotli estimates, not measured transfer latency"};
 await writeFile(join(output,"distribution-report.json"),JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify({sourceBytes:report.source.bytes,distributionBytes:report.distribution.bytes,sourceGzip:report.source.gzip,distributionGzip:report.distribution.gzip,sourceBrotli:report.source.brotli,distributionBrotli:report.distribution.brotli}));
 return report;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)await buildBrowser(process.argv[2],{features:process.argv.slice(3)});
