import test from "node:test";
import assert from "node:assert/strict";
import {readFile,readdir,access} from "node:fs/promises";
import {createHash} from "node:crypto";
import {runtimeFiles} from "../scripts/extension-layout.mjs";
import {fileURLToPath} from "node:url";
const root=new URL("../",import.meta.url);
const read=p=>readFile(new URL(p,root));
const json=async p=>JSON.parse(await read(p));
const blob=b=>createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex");
test("all runtime modules and typed entrypoints have exact source-bound assumption coverage",async()=>{
 const p=await json("evidence/source-provenance.json"),baseline=await json("evidence/release-baseline.json");
 const expected=["Cargo.toml","Cargo.lock","package.json","extensions.json",...await runtimeFiles(fileURLToPath(root),["web","rust","demo","types"])];
 assert.deepEqual(p.modules.map(x=>x.path).sort(),expected.sort());
 for(const m of p.modules){
  const bytes=await read(m.path),lines=bytes.toString("utf8").split("\n");
  assert.equal(blob(bytes),m.gitBlob,m.path);
  assert.ok(m.anchor&&lines[m.line-1].includes(m.anchor),m.path);
  assert.ok(["bounded-native","mixed","portable","host","diagnostic","maintenance","authored-extension"].includes(m.classification));
  assert.ok(m.scope.length>40,m.path);
 }
 assert.ok(baseline.annotations.length>=85);
});
test("only the six specified release gates remain, each with existing verification",async()=>{
 const r=await json("evidence/release-scope.json");
 assert.deepEqual(r.gates.map(g=>g.id),["resolution-independence","evidence-consistent-fidelity","public-interface","source-provenance","parity-production","general-maintenance"]);
 for(const gate of r.gates){assert.ok(gate.checks.length>=3);for(const p of gate.checks)await access(new URL(p,root));}
});
