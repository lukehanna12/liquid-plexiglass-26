import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,readFile,writeFile,mkdir,rm,readdir} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {build} from "esbuild";
import {buildBrowser} from "../../scripts/build-browser.mjs";
import {extensionLayout,runtimeFiles} from "../../scripts/extension-layout.mjs";
const root=fileURLToPath(new URL("../..",import.meta.url));
test("native browser bundle retains exact old build bytes; extensions are separately importable",async()=>{
 const dir=await mkdtemp(join(tmpdir(),"lp26-ext-isolation-"));
 try{
  const before=join(dir,"before"),after=join(dir,"after"),extension=join(dir,"extension");
  const legacy={index:join(root,"web/index.mjs"),reference:join(root,"web/reference.mjs"),webgpu:join(root,"web/gpu-evaluator.mjs"),"native-affine":join(root,"web/native-affine.mjs")};
  await build({entryPoints:legacy,outdir:before,bundle:true,splitting:true,format:"esm",platform:"browser",target:"es2022",minify:true,legalComments:"inline",outExtension:{".js":".mjs"},entryNames:"[name]",chunkNames:"chunk-[hash]",metafile:true,logLevel:"silent"});
  await buildBrowser(after);
  const original=(await readdir(before)).sort(),current=(await readdir(after)).filter(n=>n.endsWith(".mjs")&&!["portable-fragment-kernels.mjs","portable-fragment-host.mjs"].includes(n)).sort();
  assert.deepEqual(current,original);
  for(const p of original)assert.deepEqual(await readFile(join(after,p)),await readFile(join(before,p)),p);
  const nativeReport=JSON.parse(await readFile(join(after,"distribution-report.json"),"utf8"));
  assert.equal(nativeReport.portableFragment.file,"portable-fragment-kernels.mjs");
  assert.equal(nativeReport.portableFragment.hostFile,"portable-fragment-host.mjs");
  const {linkPortableFragmentKernels}=await import("../../web/portable-fragment.mjs");
  const {nativeClockGlassProfile}=await import("../../web/clock-font.mjs");
  const [air,appearance]=await Promise.all(["air-optics.wgsl","native-appearance.wgsl"].map(f=>readFile(join(root,"web",f),"utf8")));
  const compact=await import(pathToFileURL(join(after,nativeReport.portableFragment.file)).href);
  assert.deepEqual(compact.general,linkPortableFragmentKernels(air,appearance));
  assert.deepEqual(compact.optimized,linkPortableFragmentKernels(air,appearance,{optimize:true}));
  assert.deepEqual(compact.opaque,linkPortableFragmentKernels(air,appearance,{optimize:true,opaqueOnly:true}));
  assert.deepEqual(compact.opaqueRgb,linkPortableFragmentKernels(air,appearance,{optimize:true,opaqueOnly:true,opaqueRgbSource:true,packedAppearance:true}));
  assert.deepEqual(compact.clockProfile,nativeClockGlassProfile("settled"));
  assert.deepEqual(compact.sourceSHA256,nativeReport.portableFragment.sourceSHA256);
  assert.deepEqual(await readFile(join(after,"portable-fragment-host.mjs")),await readFile(join(root,"web","portable-fragment-host.mjs")));
  assert.ok(nativeReport.portableFragment.generalBytes<nativeReport.portableFragment.originalBytes);

  const {optimizeGpuShader}=await import("../../web/gpu-batch.mjs");
  const {createHash}=await import("node:crypto");
  assert.deepEqual(nativeReport.shaderOptimization.map(r=>r.file).sort(),nativeReport.shaderAssets.slice().sort());
  const hash=s=>createHash("sha256").update(s).digest("hex");
  for(const r of nativeReport.shaderOptimization){
   const raw=await readFile(join(root,"web",r.file),"utf8"),opt=optimizeGpuShader(raw);
   assert.equal(r.sourceSHA256,hash(raw));assert.equal(r.optimizedSHA256,hash(opt));assert.equal(r.transformed,raw!==opt);
  }
  for(const name of ["air-optics.wgsl","half-sampler.wgsl","native-compositor.wgsl"])assert.equal(nativeReport.shaderOptimization.find(r=>r.file===name).transformed,true);
  for(const p of nativeReport.shaderAssets){assert.ok(!p.startsWith("extension-"));assert.deepEqual(await readFile(join(after,p)),await readFile(join(root,"web",p)));}
  const ext=await buildBrowser(extension,{features:["extensions"]});
  assert.deepEqual(ext.exports,["extensions"]);
  const a=await import(pathToFileURL(join(root,"web/extensions/index.mjs")).href),b=await import(pathToFileURL(join(extension,"extensions.mjs")).href);
  assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort());
 }finally{await rm(dir,{recursive:true,force:true});}
});
test("synthetic future extension: nested paths, selective shaders and no native graph leakage",async()=>{
 const dir=await mkdtemp(join(tmpdir(),"lp26-ext-fixture-"));
 try{
  const make=async(p,s)=>{await mkdir(join(dir,p.split("/").slice(0,-1).join("/")),{recursive:true});await writeFile(join(dir,p),s);};
  const names=["first","second"];
  const entries={".":{import:"./web/index.mjs",types:"./types/index.d.mts",default:"./web/index.mjs"}};
  const put=async(base,body)=>{entries["./"+base]={import:"./web/"+base+"/index.mjs",types:"./types/"+base+"/index.d.mts",default:"./web/"+base+"/index.mjs"};await make("web/"+base+"/index.mjs",body);await make("types/"+base+"/index.d.mts","export {};");};
  await make("web/index.mjs","export const native=1;");
  for(const p of ["reference","gpu-evaluator","native-affine"])await make("web/"+p+".mjs","export const value=1;");
  await make("types/index.d.mts","export declare const native:number;");
  await make("web/native.wgsl","// native shader");
  await put("extensions",'export * as optics from "./optics/index.mjs";');
  await put("extensions/optics",'export * from "./first/index.mjs";\nexport * from "./second/index.mjs";');
  const features=[];
  for(const id of names){
   const shader="extension-optics-"+id+"-probe.wgsl";
   await put("extensions/optics/"+id,'export const '+id+' = new URL("./'+shader+'",import.meta.url).href;');
   await make("web/extensions/optics/"+id+"/"+shader,"// "+id);
   features.push({id,category:"optics",targets:["web"],shaderAssets:[shader],checks:{portable:[],gpu:[],benchmarks:[]}});
  }
  await make("package.json",JSON.stringify({type:"module",exports:entries}));
  await make("extensions.json",JSON.stringify({schema:1,features}));
  const layout=await extensionLayout(dir);assert.equal(layout.features.length,2);
  const native=await buildBrowser(join(dir,"native-dist"),{sourceRoot:dir});
  assert.deepEqual(native.shaderAssets,["native.wgsl"]);
  const leaf=await buildBrowser(join(dir,"leaf-dist"),{sourceRoot:dir,features:["extensions/optics/first"]});
  assert.deepEqual(leaf.shaderAssets,["extension-optics-first-probe.wgsl"]);
  const value=await import(pathToFileURL(join(dir,"leaf-dist/extensions-optics-first.mjs")).href);
  assert.equal(await readFile(fileURLToPath(value.first),"utf8"),"// first");
  const all=await buildBrowser(join(dir,"all-dist"),{sourceRoot:dir,features:["all-extensions"]});
  assert.equal(all.shaderAssets.length,2);
  assert.ok((await runtimeFiles(dir,["web","types"])).includes("web/extensions/optics/first/index.mjs"));
  await make("web/index.mjs",'export * from "./extensions/optics/first/index.mjs";');
  await assert.rejects(buildBrowser(join(dir,"bad-dist"),{sourceRoot:dir}),/Native build includes extension modules/);
  await make("extensions.json",JSON.stringify({schema:1,features:[features[0],features[0]]}));
  await assert.rejects(extensionLayout(dir),/Duplicate extension/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
