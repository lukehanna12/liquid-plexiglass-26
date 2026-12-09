import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {sampledSdfCoverageWordV1 as cover} from "../web/index.mjs";
import {sampledSdfCoverageWordV1 as subpath} from "../web/api-optics-background.mjs";
test("resolved sampled SDF coverage matches every unique native resource replay witness",()=>{
 const lines=readFileSync(new URL("../evidence/qualification/control-sampled-sdf-resource-replay-v1/coverage.tsv",import.meta.url),"utf8").trim().split("\n");
 assert.equal(lines.length,4258);
 assert.equal(cover,subpath);
 for(const l of lines){const [d,w,a,expected]=l.split("\t").map(Number);assert.equal(cover(d,w,a),expected,l);}
 for(const args of [[NaN,0,0],[0x7c00,0,0],[0,0xbc00,0],[0,0,0x3d00],[0xbc00,0,0x3c40]])assert.throws(()=>cover(...args),RangeError);
});
