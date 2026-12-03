// Build/test orchestration only; no global runtime registration.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {extensionLayout,runtimeFiles} from "./extension-layout.mjs";
const root=fileURLToPath(new URL("..",import.meta.url));
const layout=await extensionLayout(root);
const provenance=JSON.parse(await readFile(join(root,"evidence/source-provenance.json"),"utf8"));
const entries=new Map(provenance.modules.map(m=>[m.path,m]));
const active=layout.features;
const allowed=new Set(["web/extensions/index.mjs","types/extensions/index.d.mts","rust/extensions/mod.rs"]);
for(const f of active){
 if(f.targets.includes("web"))for(const d of ["web","types"])allowed.add(d+"/extensions/"+f.name.split("/")[0]+"/index."+(d==="web"?"mjs":"d.mts"));
 if(f.targets.includes("rust"))allowed.add("rust/extensions/"+f.name.split("/")[0]+"/mod.rs");
}
for(const p of await runtimeFiles(root,["web","types","rust"])){
 if(!/^(web|types|rust)\/extensions\//.test(p))continue;
 const feature=active.find(f=>f.targets.includes(p.startsWith("rust/")?"rust":"web")&&p.startsWith(p.startsWith("rust/")?"rust/"+f.rustBase+"/":(p.startsWith("web/")?"web/":"types/")+f.webBase+"/"));
 assert.ok(allowed.has(p)||feature,"Undeclared extension source: "+p);
 assert.equal(entries.get(p)?.classification,feature?"authored-extension":"maintenance",p);
 if(p.endsWith(".wgsl"))assert.ok(feature?.shaderAssets.includes(p.split("/").at(-1))&&p==="web/"+feature.webBase+"/"+p.split("/").at(-1),"Undeclared or misplaced extension shader: "+p);
}
const cargo=await readFile(join(root,"Cargo.toml"),"utf8");
assert.match(cargo,/\[features\]\s*\ndefault = \[\]\s*\nextensions = \[\]/);
const rustRoot=await readFile(join(root,"rust/lib.rs"),"utf8");
assert.ok(rustRoot.endsWith('#[cfg(feature = "extensions")]\npub mod extensions;\n'));
const rootMod=await readFile(join(root,"rust/extensions/mod.rs"),"utf8");
for(const category of new Set(active.filter(f=>f.targets.includes("rust")).map(f=>f.name.split("/")[0]))){
 assert.match(rootMod,new RegExp("pub mod "+category+";"));
 const body=await readFile(join(root,"rust/extensions",category,"mod.rs"),"utf8");
 for(const f of active.filter(f=>f.targets.includes("rust")&&f.name.startsWith(category+"/"))){
  const name=f.name.split("/")[1].replaceAll("-","_");
  assert.ok(body.includes('#[cfg(feature = "'+f.feature+'")]\npub mod '+name+';'),"Missing Rust feature guard: "+f.name);
 }
}
const mode=process.argv[2]??"portable";assert.ok(["portable","gpu"].includes(mode));
let checks=0;
for(const f of active){
 const commands=mode==="gpu"?f.checks.gpu:[...f.checks.portable,...f.checks.benchmarks];
 for(const p of commands){
  execFileSync(process.execPath,[...(f.checks.portable.includes(p)?["--test"]:[]),p],{cwd:root,stdio:"inherit",timeout:180000});
  checks++;
 }
}
console.log(JSON.stringify({scope:"Authored extensions only",mode,features:active.length,checks,classification:"authored-extension"}));
