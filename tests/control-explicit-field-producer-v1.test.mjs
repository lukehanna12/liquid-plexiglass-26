import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {explicitSdfFieldWordV1 as field,explicitSdfGradientWordV1 as gradient} from "../web/index.mjs";
test("explicit field and gradient match independent native stored words",()=>{
 const rows=readFileSync(new URL("../evidence/qualification/control-explicit-field-producer-v1/points.tsv",import.meta.url),"utf8").trim().split("\n");
 let n=0;
 for(const row of rows){const [kind,...args]=row.split("\t"),a=args.map(Number),expected=a.slice(-4);const actual=kind==="f"?field(a.slice(0,2),a.slice(2,4),...a.slice(4,9)):gradient(...a.slice(0,9));assert.deepEqual(actual,expected,row);n+=4;}
 assert.equal(n,66416);
 assert.throws(()=>gradient(0,0,0,0,0,1,0,1,0),RangeError);
});
