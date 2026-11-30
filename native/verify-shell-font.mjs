import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {clockFontPaths,clockFontSVGPaths} from "../web/index.mjs";
const target=JSON.parse(readFileSync(new URL("../evidence/qualification/shell-supplements/target.json",import.meta.url)));
const probe=spawnSync("sw_vers",["-buildVersion"],{encoding:"utf8"});
assert.equal(probe.stdout.trim(),target.target.build);assert.equal(process.arch,"arm64");
let glyphs=0,segments=0;
for(const {size,opticalSize} of target.font.samples){
 const result=spawnSync("swift",["docs/native/clock-font.swift",String(size)],{input:"12:34",encoding:"utf8",maxBuffer:4*1024*1024});
 assert.equal(result.status,0,result.stderr);const run=JSON.parse(result.stdout);
 assert.equal(run.font,target.font.family);assert.equal(run.opticalSize,opticalSize);assert.equal(run.size,size);assert.ok(run.metrics[0]>0);
 const paths=clockFontPaths(run,[1,2]);assert.equal(paths.length,5);assert.equal(clockFontSVGPaths(run).length,5);
 glyphs+=paths.length;segments+=paths.reduce((a,g)=>a+g.contours.reduce((n,c)=>n+c.length,0),0);
}
assert.ok(segments>0);
console.log(JSON.stringify({target:target.target,requests:target.font.samples.length,glyphs,segments,scope:"Native CoreText font selection, shaping and direct logical outlines; no font bytes retained."}));
