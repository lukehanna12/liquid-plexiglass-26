import {build} from "esbuild";
import {mkdir,readdir,readFile,copyFile,writeFile,unlink} from "node:fs/promises";
import {resolve,join} from "node:path";
import {gzipSync,brotliCompressSync} from "node:zlib";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {pathToFileURL,fileURLToPath} from "node:url";
import {extKey,extensionLayout,selectedExtensionAssets} from "./extension-layout.mjs";
const root=fileURLToPath(new URL("..",import.meta.url));
export async function buildBrowser(output=resolve(root,"dist"),{features=[],sourceRoot=root}={}){
 const root=resolve(sourceRoot);
 output=resolve(output);await mkdir(output,{recursive:true});
 const assets=(await readdir(join(root,"web"))).filter(f=>f.endsWith(".wgsl"));
 const manifest=JSON.parse(await readFile(join(root,"package.json"),"utf8"));
 const canonical=Object.entries(manifest.exports).filter(([key])=>key.startsWith("./")&&!["./reference","./webgpu","./native-affine"].includes(key));
 const allowed=new Map(canonical.map(([key,value])=>[key.slice(2),value.import]));
 const layout=await extensionLayout(root,manifest);
 assert.ok(layout.shaders.every(f=>!assets.includes(f)),"Extension shader collides with native asset");
 const selected=[...new Set(features.flatMap(key=>key==="all"?[...allowed.keys()].filter(k=>!extKey("./"+k)):key==="all-extensions"?[...allowed.keys()].filter(k=>extKey("./"+k)):[key]))];
 const includeExtensions=selected.some(k=>extKey("./"+k));
 for(const key of selected)assert.ok(allowed.has(key),"Unknown feature "+key);
 const legacy={index:join(root,"web/index.mjs"),reference:join(root,"web/reference.mjs"),webgpu:join(root,"web/gpu-evaluator.mjs"),"native-affine":join(root,"web/native-affine.mjs")};
 const entryPoints=selected.length?Object.fromEntries(selected.map(key=>[key.replaceAll("/","-"),join(root,allowed.get(key))])):legacy;
 const existing=await readdir(output);
 const portableAsset="portable-fragment-kernels.mjs",portableHostAsset="portable-fragment-host.mjs";
 const generatedName=f=>[...Object.keys(legacy).map(k=>k+".mjs"),...Array.from(allowed.keys(),k=>k.replaceAll("/","-")+".mjs"),"distribution-report.json",portableAsset,portableHostAsset,...assets,...layout.shaders].includes(f)||/^chunk-[A-Z0-9]+\.mjs$/.test(f);
 if(existing.some(f=>!generatedName(f)))throw Error("Output contains non-distribution files; choose a clean directory");
 const result=await build({absWorkingDir:root,entryPoints,outdir:output,bundle:true,splitting:true,format:"esm",platform:"browser",target:"es2022",minify:true,legalComments:"inline",outExtension:{".js":".mjs"},entryNames:"[name]",chunkNames:"chunk-[hash]",metafile:true,logLevel:"silent"});
 const extensionInputs=Object.keys(result.metafile.inputs).filter(p=>p.replaceAll("\\","/").startsWith("web/extensions/"));
 assert.ok(includeExtensions||extensionInputs.length===0,"Native build includes extension modules");
 const extensionAssets=selectedExtensionAssets(root,layout,result.metafile.inputs);
 const nativeAssets=includeExtensions&&Object.keys(result.metafile.inputs).every(p=>p.replaceAll("\\","/").startsWith("web/extensions/"))?[]:assets;
 const copied=[...nativeAssets.map(name=>({name,source:join(root,"web",name)})),...extensionAssets];
 for(const {name,source} of copied){await copyFile(source,join(output,name));assert.deepEqual(await readFile(source),await readFile(join(output,name)),name);}
 const emittedAssets=copied.map(x=>x.name);
 // Inventory every native WGSL asset from the current revision, including
 // future additions. Raw assets are preserved for historical qualification.
 // The ordinary runtime applies this same source optimizer before compilation.
 const shaderOptimization=[];
 if(assets.length&&await readFile(join(root,"web","gpu-batch.mjs")).catch(e=>{if(e.code==="ENOENT")return null;throw e;})){
  const {optimizeGpuShader}=await import(pathToFileURL(join(root,"web","gpu-batch.mjs")).href);
  for(const {name,source} of copied.filter(x=>assets.includes(x.name))){
   const raw=await readFile(source,"utf8"),optimized=optimizeGpuShader(raw);
   assert.equal(optimizeGpuShader(optimized),optimized,name+" optimizer idempotence");
   const hash=s=>createHash("sha256").update(s).digest("hex");
   shaderOptimization.push({file:name,sourceSHA256:hash(raw),optimizedSHA256:hash(optimized),transformed:raw!==optimized});
  }
 }

 // Generate the already-qualified portable closures directly from the
 // source revision. This is build-time code preparation, not a render cache.
 // Legacy bundles and all raw WGSL assets remain byte-identical.
 const portableSources=["air-optics.wgsl","native-appearance.wgsl","portable-fragment.mjs","clock-font.mjs","portable-fragment-host.mjs"];
 let portableFragment=null;
 if((!selected.length||selected.includes("rendering/webgpu"))&&portableSources.slice(0,2).every(f=>assets.includes(f))){
  const [air,appearance,linkSource,clockSource,hostSource]=await Promise.all(portableSources.map(f=>readFile(join(root,"web",f))));
  const {linkPortableFragmentKernels}=await import(pathToFileURL(join(root,"web","portable-fragment.mjs")).href);
  const {nativeClockGlassProfile}=await import(pathToFileURL(join(root,"web","clock-font.mjs")).href);
  const args=[air.toString("utf8"),appearance.toString("utf8")];
  const general=linkPortableFragmentKernels(...args);
  const optimized=linkPortableFragmentKernels(...args,{optimize:true});
  const opaque=linkPortableFragmentKernels(...args,{optimize:true,opaqueOnly:true});
  const opaqueRgb=linkPortableFragmentKernels(...args,{optimize:true,opaqueOnly:true,opaqueRgbSource:true,packedAppearance:true});
  const profile=nativeClockGlassProfile("settled");
  const sourceSHA256=Object.fromEntries([air,appearance,linkSource,clockSource,hostSource].map((b,i)=>[portableSources[i],createHash("sha256").update(b).digest("hex")]));
  const text=[
   "// Generated by build-browser.mjs from the exact qualified package source.",
   "// The opaque path requires full coverage, pure host sampling and a qualified backend.",
   "export const general=Object.freeze("+JSON.stringify(general)+");",
   "export const optimized=Object.freeze("+JSON.stringify(optimized)+");",
   "export const opaque=Object.freeze("+JSON.stringify(opaque)+");",
   "export const opaqueRgb=Object.freeze("+JSON.stringify(opaqueRgb)+");",
   "export const clockProfile="+JSON.stringify(profile)+";",
   "export const sourceSHA256=Object.freeze("+JSON.stringify(sourceSHA256)+");",""
  ].join("\n");
  await writeFile(join(output,portableAsset),text);
  await writeFile(join(output,portableHostAsset),hostSource);
  emittedAssets.push(portableAsset,portableHostAsset);
  portableFragment={file:portableAsset,hostFile:portableHostAsset,sourceSHA256,generalBytes:Buffer.byteLength(general.air+general.appearance),optimizedBytes:Buffer.byteLength(optimized.air+optimized.appearance),opaqueBytes:Buffer.byteLength(opaque.air+opaque.appearance),opaqueRgbBytes:Buffer.byteLength(opaqueRgb.air+opaqueRgb.appearance),originalBytes:air.length+appearance.length};
 }
 const live=new Set([...Object.keys(result.metafile.outputs).map(f=>f.split("/").at(-1)),...emittedAssets,"distribution-report.json"]);
 for(const f of existing)if(!live.has(f))await unlink(join(output,f));
 for(const [entry,source] of Object.entries(entryPoints)){
  const a=await import(pathToFileURL(source).href),b=await import(pathToFileURL(join(output,entry+".mjs")).href);
  assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort(),entry+" exports");
 }
 const measure=async paths=>{let bytes=0,gzip=0,brotli=0;const files=[];for(const p of paths){const b=await readFile(p);const row={file:p.split("/").at(-1),bytes:b.length,gzip:gzipSync(b,{level:9}).length,brotli:brotliCompressSync(b).length};bytes+=row.bytes;gzip+=row.gzip;brotli+=row.brotli;files.push(row);}return {bytes,gzip,brotli,files};};
 const source=(await readdir(join(root,"web"))).filter(f=>/\.(mjs|js|wgsl)$/.test(f)&&!f.endsWith(".test.mjs")).map(f=>join(root,"web",f));
 if(includeExtensions)for(const p of extensionInputs)source.push(resolve(root,p));
 if(includeExtensions)source.push(...extensionAssets.map(x=>x.source));
 const generated=[...Object.keys(result.metafile.outputs).map(f=>resolve(root,f)),...emittedAssets.map(f=>join(output,f))];
 const report={source:await measure(source),distribution:await measure(generated),exports:Object.keys(entryPoints),shaderAssets:copied.map(x=>x.name),portableFragment,shaderOptimization,scope:includeExtensions?"explicit authored-extension distribution; selected extension shader assets and any required native assets":selected.length?"selected canonical feature distribution; all shared WGSL assets preserved; uncompressed and per-file compression estimates":"full portable browser API distribution; uncompressed, per-file gzip and Brotli estimates, not measured transfer latency"};
 await writeFile(join(output,"distribution-report.json"),JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify({sourceBytes:report.source.bytes,distributionBytes:report.distribution.bytes,sourceGzip:report.source.gzip,distributionGzip:report.distribution.gzip,sourceBrotli:report.source.brotli,distributionBrotli:report.distribution.brotli}));
 return report;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)await buildBrowser(process.argv[2],{features:process.argv.slice(3)});
