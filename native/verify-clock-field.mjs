import assert from "node:assert/strict";
import {spawnSync,execFileSync} from "node:child_process";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {clockGlassUnionPath,clockFontPaths,contourField} from "../web/index.mjs";
assert.equal(process.arch,"arm64");
assert.equal(execFileSync("sw_vers",["-buildVersion"],{encoding:"utf8"}).trim(),"25F80");
const dir=mkdtempSync(join(tmpdir(),"lp-clock-union-"));
try {
 const host=join(dir,"clock-font");
 const c=spawnSync("swiftc",["-O","docs/native/clock-font.swift","-o",host],{encoding:"utf8"});assert.equal(c.status,0,c.stderr);
 const get=(text,size)=>JSON.parse(execFileSync(host,[String(size),"--union"],{input:text,encoding:"utf8",maxBuffer:16*1024*1024}));
 let requests=0,samples=0,inside=0,skipped=0,maxSegments=0;
 const results=[];
 for(const text of ["DoFinances","See Projects","12:34","A\u0338"])for(const size of [8,19.8178,28,63,157.5,240]){
  const run=get(text,size),path=clockGlassUnionPath(run,size),glyphs=clockFontPaths(run).filter(g=>g.contours.length);
  assert.ok(path);maxSegments=Math.max(maxSegments,path.curves.length/12);
  const [x,y]=path.origin,s=path.scale;
  const points=[[x+s,y],[x-s,y],[x,y+s],[x,y-s]];
  for(const g of glyphs.slice(0,3)){
   const ps=g.contours.flat(2),xs=ps.map(p=>p[0]),ys=ps.map(p=>p[1]);
   const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys);
   points.push([l+(r-l)*.29,t+(b-t)*.41],[l+(r-l)*.61,t+(b-t)*.69]);
  }
  let n=0;
  for(const q of points){
   const a=contourField(path.contours,q,{fillRule:"nonzero",tolerance:.0001});
   const b=glyphs.map(g=>contourField(g.contours,q,{fillRule:"nonzero",tolerance:.0001}));
   if(a.distance===null||!a.converged||b.some(f=>f.distance===null||!f.converged)){skipped++;continue;}
   assert.equal(a.inside,b.some(f=>f.inside),JSON.stringify({text,size,q}));
   samples++;n++;inside+=Number(a.inside);
  }
  requests++;results.push({text,size,samples:n,segments:path.curves.length/12});
 }
 assert.equal(clockGlassUnionPath(get("   ",63),63),null);
 assert.ok(samples>=120&&inside>0);
 console.log(JSON.stringify({target:"25F80 / arm64",requests,samples,inside,skipped,maxSegments,results,scope:"Host normalized filled union versus independently evaluated per-glyph nonzero fill; no glyph controls or raster retained; no native distance solver equivalence."}));
}finally{rmSync(dir,{recursive:true,force:true});}
