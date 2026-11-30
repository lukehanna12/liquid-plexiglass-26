import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const root=new URL("../evidence/qualification/adaptive-face-binding/",import.meta.url);
const r=JSON.parse(readFileSync(new URL("receipt.json",root)));
const sha=x=>createHash("sha256").update(x).digest("hex");
test("native adaptive binding provenance and exact joined bytes",()=>{
 for(const [name,digest] of Object.entries(r.sourceSHA256))assert.equal(sha(readFileSync(new URL(name,root))),digest);
 const [light,replicate,dark,unobserved]=r.runs;
 assert.deepEqual(r.runs.map(x=>x.trace.rows.length),[9,9,9,0]);
 for(const run of r.runs){
  assert.deepEqual(run.trace.errors,[]);assert.equal(run.trace.pending,0);
  for(const row of run.trace.rows){
   const raw=Buffer.from(row.hex,"hex");assert.equal(raw.length,264);
   assert.equal(sha(raw),row.sha256);assert.equal(raw.subarray(128,152).toString("hex"),row.faceHalfLE);
  }
 }
 assert.equal(new Set([...light.trace.rows,...replicate.trace.rows].map(x=>x.faceHalfLE)).size,1);
 assert.equal(new Set(dark.trace.rows.map(x=>x.faceHalfLE)).size,1);
 assert.notEqual(dark.trace.rows[0].faceHalfLE,light.trace.rows[0].faceHalfLE);
 assert.equal(unobserved.shape,"capsule");
});
