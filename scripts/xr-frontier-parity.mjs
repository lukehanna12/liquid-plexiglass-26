import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {join} from "node:path";
import {xrFrontierCases,float} from "./xr-frontier-cases.mjs";
import {encodeFixedOutput,OUTPUT_FORMATS} from "../web/output-color.mjs";
const root=new URL("../evidence/qualification/native-xr-frontier/",import.meta.url);
const witness=JSON.parse(readFileSync(new URL("witness.json",root)));
const {rows,grayscale}=xrFrontierCases();
assert.equal(rows.length,witness.rows);assert.equal(grayscale,witness.grayscale);
const hash=b=>createHash("sha256").update(b).digest("hex");
const build=spawnSync("cargo",["build","--quiet","--release"],{encoding:"utf8"});
assert.equal(build.status,0,build.stderr);
const metadata=spawnSync("cargo",["metadata","--format-version","1","--no-deps"],{encoding:"utf8"});
assert.equal(metadata.status,0,metadata.stderr);
const exe=join(JSON.parse(metadata.stdout).target_directory,"release",process.platform==="win32"?"lp26.exe":"lp26");
for(const [format,record] of Object.entries(witness.formats)){
 const bytes=gunzipSync(readFileSync(new URL(format+".bin.gz",root)));
 assert.equal(bytes.length,rows.length*8);assert.equal(hash(bytes),record.codeSHA256);
 const fmt=OUTPUT_FORMATS.indexOf(format);
 // Chunk the CLI replay to avoid relying on unlimited process buffers.
 for(let start=0;start<rows.length;start+=8192){
  const cases=rows.slice(start,start+8192).map(r=>r.map(float));
  const input=cases.map(a=>[fmt,...a].join(" ")).join("\n")+"\n";
  const run=spawnSync(exe,["--output-contract"],{input,encoding:"utf8",maxBuffer:1024*1024});
  assert.equal(run.status,0,run.stderr);const lines=run.stdout.trim().split("\n");assert.equal(lines.length,cases.length);
  for(let i=0;i<cases.length;i++){
   const expected=Buffer.alloc(8);
   for(let j=0;j<4;j++)expected.writeUInt16LE(bytes.readUInt16LE((start+i)*8+j*2)<<6,j*2);
   assert.deepEqual(Buffer.from(encodeFixedOutput(cases[i],format)),expected,format+" JS "+(start+i));
   assert.equal(lines[i],expected.toString("hex"),format+" Rust "+(start+i));
  }
 }
 console.log(JSON.stringify({format,rows:rows.length,mismatches:0,scope:"explicit native Metal output-format witnesses; not active-display lineage"}));
}
