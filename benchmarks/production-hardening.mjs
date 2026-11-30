import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
const changes=JSON.parse(readFileSync(new URL("production-hardening.json",import.meta.url),"utf8"));
export function hardenProduction(path,source){
 const patches=changes[path];assert.ok(patches,path);
 const lines=source.match(/[^\n]*\n|[^\n]+$/g)??[];
 for(const p of [...patches].reverse()){
  assert.deepEqual(lines.slice(p.start,p.start+p.before.length),p.before,path);
  lines.splice(p.start,p.before.length,...p.after);
 }
 return lines.join("");
}
