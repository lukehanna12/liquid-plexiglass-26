import test from "node:test";
import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
import {createHash} from "node:crypto";
const root=new URL("../",import.meta.url);
const record=JSON.parse(await readFile(new URL("evidence/release-baseline.json",root),"utf8"));
const read=p=>readFile(new URL(p,root));
const blob=b=>createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex");
test("qualification-only pass preserves all pinned runtime bytes",async()=>{
 const actual=[];
 for(const dir of ["web","rust","demo"])for(const e of await readdir(new URL(dir+"/",root),{withFileTypes:true})){
  assert.ok(e.isFile(),"New runtime directory requires review");
  if(!e.name.endsWith(".test.mjs"))actual.push(dir+"/"+e.name);
 }
 actual.push("Cargo.toml","Cargo.lock");
 assert.deepEqual(actual.sort(),record.runtime.map(r=>r.path).sort());
 for(const r of record.runtime)assert.equal(blob(await read(r.path)),r.gitBlob,r.path);
});
test("known non-native decisions are bound to pinned source and named anchors",async()=>{
 for(const r of record.annotations){
  const raw=await read(r.path);
  assert.equal(blob(raw),r.gitBlob,r.path);
  if(r.anchor)assert.ok(raw.toString("utf8").includes(r.anchor),r.path+" "+r.anchor);
  assert.ok(r.scope.length>30);
 }
 assert.ok(record.annotations.length>=35);
});
