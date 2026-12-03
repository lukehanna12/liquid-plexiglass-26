// Build-time extension catalog and source discovery. Never imported by native runtime.
import assert from "node:assert/strict";
import {readFile,readdir,lstat} from "node:fs/promises";
import {join,resolve,relative,basename,sep} from "node:path";
const categories=new Set(["materials","geometry","optics","appearance","motion","components"]);
const slug=/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const segment=s=>s.replaceAll("-","_");
const extKey=k=>k==="./extensions"||k.startsWith("./extensions/");
export {extKey};
export async function runtimeFiles(root,dirs){
 const files=[];
 async function walk(dir,nested){
  for(const e of await readdir(join(root,dir),{withFileTypes:true})){
   const p=dir+"/"+e.name;
   assert.ok(!e.isSymbolicLink(),"Runtime symlinks are forbidden: "+p);
   if(e.isDirectory()){
    assert.ok(nested||e.name==="extensions"&&["web","rust","types"].includes(dir),"Unreviewed runtime directory: "+p);
    await walk(p,true);
   }else{
    assert.ok(e.isFile(),"Unexpected runtime entry: "+p);
    if(!e.name.endsWith(".test.mjs"))files.push(p);
   }
  }
 }
 for(const d of dirs)await walk(d,false);
 return files.sort();
}
const parse=async(root,p)=>JSON.parse(await readFile(join(root,p),"utf8"));
export async function extensionLayout(root,pkg){
 pkg??=await parse(root,"package.json");
 const catalog=await parse(root,"extensions.json");
 assert.equal(catalog.schema,1);assert.ok(Array.isArray(catalog.features));
 const keys=new Set(["./extensions"]),ids=new Set(),shaders=new Set(),features=[];
 const cargo=await readFile(join(root,"Cargo.toml"),"utf8").catch(e=>{if(e.code==="ENOENT")return null;throw e;});
 const exists=async p=>assert.ok((await lstat(join(root,p))).isFile(),"Expected file: "+p);
 const expectedEntry=async(key,base)=>{
  const entry=pkg.exports[key];
  assert.deepEqual(entry,{types:"./types/"+base+"/index.d.mts",import:"./web/"+base+"/index.mjs",default:"./web/"+base+"/index.mjs"},key);
  await exists("types/"+base+"/index.d.mts");await exists("web/"+base+"/index.mjs");
 };
 await expectedEntry("./extensions","extensions");
 for(const item of catalog.features){
  const {category,id,targets,shaderAssets,checks}=item;
  assert.ok(categories.has(category)&&slug.test(id),"Invalid extension category/id");
  const name=category+"/"+id;assert.ok(!ids.has(name),"Duplicate extension "+name);ids.add(name);
  assert.ok(Array.isArray(targets)&&targets.length>0&&new Set(targets).size===targets.length&&targets.every(t=>["web","rust"].includes(t)),name);
  assert.ok(Array.isArray(shaderAssets)&&checks&&typeof checks==="object",name);
  const webBase="extensions/"+name,rustBase="extensions/"+category+"/"+segment(id),feature="extension-"+category+"-"+id;
  if(targets.includes("web")){
   const categoryKey="./extensions/"+category,leaf="./"+webBase;
   if(!keys.has(categoryKey)){await expectedEntry(categoryKey,"extensions/"+category);keys.add(categoryKey);}
   await expectedEntry(leaf,webBase);keys.add(leaf);
  }else assert.equal(shaderAssets.length,0,name);
  if(targets.includes("rust")&&cargo!==null){
   assert.ok(cargo.split("\n").includes(feature+' = ["extensions"]'),"Missing explicit Cargo feature: "+feature);
   await exists("rust/"+rustBase+"/mod.rs");await exists("rust/extensions/"+category+"/mod.rs");
  }
  for(const asset of shaderAssets){
   assert.ok(typeof asset==="string"&&asset===basename(asset)&&asset.startsWith("extension-"+category+"-"+id+"-")&&asset.endsWith(".wgsl")&&!shaders.has(asset),"Invalid or duplicate shader asset: "+asset);
   shaders.add(asset);await exists("web/"+webBase+"/"+asset);
  }
  // Repository qualification inputs are absent in an installed npm package.
  if(cargo!==null){
   await exists("docs/extensions/"+name+".md");
   const qualification=await parse(root,"evidence/extensions/"+name+"/qualification.json");
   assert.equal(qualification.classification,"authored-extension");
   for(const k of ["model","parameters","limitations","resolutionIndependence","parity","performance"])assert.ok(typeof qualification[k]==="string"&&qualification[k].length>=20,name+" "+k);
   for(const k of ["portable","gpu","benchmarks"]){
    assert.ok(Array.isArray(checks[k]),name+" "+k);
    const prefix=k==="benchmarks"?"benchmarks/extensions/":"tests/extensions/";
    for(const path of checks[k]){
     assert.ok(typeof path==="string"&&path.startsWith(prefix+name+"/")&&!path.split("/").some(x=>x===".."||x==="."||x==="")&&path.endsWith(".mjs"),"Invalid extension check path: "+path);
     await exists(path);
    }
   }
   if(targets.includes("web"))assert.ok(checks.portable.length>0,name+" needs portable checks");
   if(shaderAssets.length)assert.ok(checks.gpu.length>0,name+" needs GPU checks");
   assert.ok(checks.benchmarks.length>0,name+" needs benchmark checks");
  }
  features.push({name,webBase,rustBase,feature,targets,shaderAssets,checks});
 }
 assert.deepEqual(Object.keys(pkg.exports).filter(extKey).sort(),[...keys].sort(),"Extension exports must match catalog");
 const names=Object.keys(pkg.exports).filter(k=>k.startsWith("./")).map(k=>k.slice(2).replaceAll("/","-"));
 assert.equal(new Set(names).size,names.length,"Browser entry name collision");
 return {features,keys:[...keys],shaders:[...shaders]};
}
export function selectedExtensionAssets(root,layout,inputs){
 const paths=Object.keys(inputs).map(p=>relative(root,resolve(root,p)).split(sep).join("/"));
 return layout.features.filter(f=>paths.some(p=>p.startsWith("web/"+f.webBase+"/"))).flatMap(f=>f.shaderAssets.map(name=>({name,source:join(root,"web",f.webBase,name)})));
}
