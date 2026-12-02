import assert from "node:assert/strict";
import {spawnSync,execFileSync} from "node:child_process";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {clockGlassPlan,prepareClockOpticalMasters,clockOpticalPaths} from "../web/index.mjs";
assert.equal(process.arch,"arm64");
assert.equal(execFileSync("sw_vers",["-buildVersion"],{encoding:"utf8"}).trim(),"25F80");
const dir=mkdtempSync(join(tmpdir(),"lp-clock-host-"));
try{
 const host=join(dir,"clock-font");
 const c=spawnSync("swiftc",["-O","docs/native/clock-font.swift","-o",host],{encoding:"utf8"});
 assert.equal(c.status,0,c.stderr);
 const get=(text,size,raw=true)=>JSON.parse(execFileSync(host,[String(size),...(raw?["--raw"]:[])],{input:text,encoding:"utf8",maxBuffer:16*1024*1024}));
 let points=0,maxErrorEm=0,requests=0;
 const results=[];
 for(const text of ["DoFinances","See Projects","12:34"]){
  const low=get(text,17),high=get(text,28),model=prepareClockOpticalMasters(low,high);
  for(const size of [8,12,16,17,19.8178,20,24,25,28,40,63,78.75,120,157.5]){
   const run=get(text,size),exact=clockGlassPlan(run,size,"settled").glyphs;
   const normalized=get(text,size,false);assert.equal(normalized.pathMode,"normalized-winding");assert.equal(clockGlassPlan(normalized,size,"settled").glyphs.length,exact.length);
   const projected=clockOpticalPaths(model,size,run.opticalSize,run.glyphs.map(g=>g.position));
   assert.deepEqual(run.glyphs.map(g=>g.glyphId),model.glyphs.map(g=>g.glyphId));
   let error=0;
   for(let g=0;g<exact.length;g++){
    const a=exact[g].contours,b=projected[g].contours;
    assert.equal(a.length,b.length,text+" contours");
    for(let i=0;i<a.length;i++){
     assert.equal(a[i].length,b[i].length);
     for(let j=0;j<a[i].length;j++){
      assert.equal(a[i][j].length,b[i][j].length);
      for(let k=0;k<a[i][j].length;k++){
       const p=a[i][j][k],q=b[i][j][k];
       error=Math.max(error,Math.hypot(p[0]-q[0],p[1]-q[1])/size);points++;
      }
     }
    }
   }
   maxErrorEm=Math.max(maxErrorEm,error);requests++;
   results.push({text,size,opticalSize:run.opticalSize,errorEm:error});
  }
 }
 console.log(JSON.stringify({target:"25F80 / arm64",requests,points,maxErrorEm,results}));
 // This is a bounded master model, not bit-exact CoreText across all glyphs.
 assert.ok(maxErrorEm<.0004);
 assert.ok(results.filter(r=>r.text!=="12:34").every(r=>r.errorEm<.000006));
}finally{rmSync(dir,{recursive:true,force:true});}
