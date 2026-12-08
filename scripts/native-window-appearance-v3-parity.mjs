import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import * as api from "../web/index.mjs";
import {frameCases,makeFrame} from "./native-window-appearance-fixtures.mjs";
import {readFileSync} from "node:fs";
const fixture=()=>JSON.parse(readFileSync(new URL("../evidence/qualification/native-window-appearance-v3/fixtures.json",import.meta.url),"utf8"));
const lines=execFileSync("cargo",["test","--offline","--quiet","--test","native_window_appearance_v3","settled_activation_graphs_v3","--","--nocapture"],{encoding:"utf8",maxBuffer:16*1024*1024}).split("\n").filter(x=>x.startsWith("APPEARANCE_FRAME "));
const expected=new Map(lines.map(l=>{const [,id,p,bytes,...values]=l.split(" ");return [id+" "+p,{bytes,values:values.map(Number)}]}));
let count=0,channels=0,max=0,bytes=0;
for(const c of frameCases(api,fixture()))for(const p of [false,true]){
 const f=makeFrame(api,c,p),k=c.r.id+" "+Number(p),e=expected.get(k);
 assert(e,k);
 assert.equal(Buffer.from(f.binding.bytes).toString("hex"),e.bytes,k+" binding");
 const out=await api.renderAirFrame(f.surface,f.source,f.binding.uniforms,f.view,{sourceRect:f.sourceRect,bleed:f.binding.bleed,backend:"cpu"});
 const values=Array.from(out.rgba??out.pixels??out).flat();
 assert.equal(values.length,e.values.length,k);
 for(let i=0;i<values.length;i++){const d=Math.abs(values[i]-e.values[i]);assert(d<=2e-6,k+" "+i+" "+d);max=Math.max(max,d);}
 channels+=values.length;bytes+=f.binding.bytes.length;count++;
}
assert.equal(count,expected.size);
console.log(JSON.stringify({frames:count,bindingBytes:bytes,channels,maxAbsoluteError:max}));
