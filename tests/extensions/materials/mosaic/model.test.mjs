import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {evaluateMosaic,mosaicBackdropWeights,sampleMosaicBackdrop,mosaicProbePositions} from "../../../../web/extensions/materials/mosaic/index.mjs";
import {cases} from "./cases.mjs";
const p={base:[.22,.4,.55],distance:-3,normal:[.707,-.707],edgeWidth:.75,size:53,tint:[0,0,0,1],backdrop:[.4,.3,.3],untinted:[.5,.7,.9]};
const close=(a,b,eps=1e-10)=>assert.ok(a.every((v,i)=>Math.abs(v-b[i])<=eps),JSON.stringify({a,b,eps}));
test("Mosaic exact neutral endpoints, black absorption, unified alpha",()=>{
 const full=evaluateMosaic(p);assert.ok(full.every((x,i)=>x<p.untinted[i]));
 assert.deepEqual(evaluateMosaic({...p,tint:[1,1,1,1]}),p.untinted);
 assert.deepEqual(evaluateMosaic({...p,tint:[.1,.5,.9,0]}),p.untinted);
 assert.deepEqual(evaluateMosaic({...p,tint:undefined}),p.untinted);
 for(const a of [0,.1,.25,.5,.75,1])close(evaluateMosaic({...p,tint:[0,0,0,a*.6]}),full.map((v,i)=>p.untinted[i]+(v-p.untinted[i])*a*.6));
});
test("Mosaic continuous scale/value/hue and logical backdrop coverage",()=>{
 assert.equal(mosaicProbePositions.length,9);
 assert.deepEqual(mosaicBackdropWeights(Array(9).fill([0,0,0])),[1,0,0]);
 assert.deepEqual(mosaicBackdropWeights(Array(9).fill([1,1,1])),[0,1,0]);
 assert.deepEqual(mosaicBackdropWeights(Array.from({length:9},(_,i)=>Array(3).fill(i%2))),[0,0,1]);
 const field=([x,y],lod)=>{assert.equal(lod,3);return [x/100,y/100,.3]};
 const a=sampleMosaicBackdrop([0,0,100,100],field),b=sampleMosaicBackdrop([0,0,200,200],([x,y],lod)=>field([x/2,y/2],lod));close(a,b);
 for(const size of [10,31.5,53,74.5,96])for(const tint of [[0,0,0,1],[.1,.2,.5,1],[.1,.2,1,1],[1,.4,.1,1],[.15,1,.2,1]]){
  close(evaluateMosaic({...p,size:size-.0001,tint}),evaluateMosaic({...p,size:size+.0001,tint}),1e-6);
  close(evaluateMosaic({...p,size,tint:[.1,.2,.499999,1]}),evaluateMosaic({...p,size,tint:[.1,.2,.500001,1]}),.001);
  close(evaluateMosaic({...p,size,tint:[1,.000001,0,1]}),evaluateMosaic({...p,size,tint:[1,0,.000001,1]}),.001);
  close(evaluateMosaic({...p,size,tint:[.6,.6,.600001,1]}),evaluateMosaic({...p,size,tint:[.600001,.6,.6,1]}),.001);
 }
 for(const q of cases())assert.ok(evaluateMosaic(q).every(x=>Number.isFinite(x)&&x>=-.75&&x<=1.25));
 for(const patch of [{size:0},{tint:[1,1,1,-1]},{edgeWidth:0},{distance:NaN},{strength:2},{backdrop:[1,1,1]}])assert.throws(()=>evaluateMosaic({...p,...patch}),RangeError);
});
test("independent Rust evaluator agrees on all calibration regimes",()=>{
 // The Rust unit test accepts explicit line-oriented fixture inputs via a
 // temporary file path, prints only test-tagged outputs, and remains
 // feature-gated. No CLI or native runtime namespace is changed.
 const rows=cases().filter((_,i)=>i%5===0);
 const expected=rows.map(evaluateMosaic);
 const input=rows.map(q=>[...q.base,q.distance,...q.normal,q.edgeWidth,q.size,...q.tint,q.gain??0,...q.backdrop].join(" ")).join("\n");
 // Build only the library test target containing this fixture; unrelated
 // integration targets and the CLI are qualified separately by CI.
 // Use stdin via a temporary file because libtest captures its own stdin.
 const temp=mkdtempSync(join(tmpdir(),"lp26-mosaic-parity-")),file=join(temp,"points.txt");writeFileSync(file,input);
 let output;try{output=execFileSync("cargo",["test","--offline","--lib","--features","extension-materials-mosaic","mosaic_parity_fixture","--","--nocapture"],{encoding:"utf8",env:{...process.env,LP_MOSAIC_FIXTURE:file},maxBuffer:4*1024*1024,timeout:120000});}finally{rmSync(temp,{recursive:true,force:true});}
 const actual=output.split("\n").filter(x=>x.startsWith("MOSAIC ")).map(x=>x.slice(7).split(" ").map(Number));
 assert.equal(actual.length,expected.length);
 for(let i=0;i<actual.length;i++)close(actual[i],expected[i],1e-8);
});

test("Mosaic retains original recipe selection and neutral geometry",()=>{
 const baseline=readFileSync(new URL("../../../../benchmarks/baselines/mosaic/web-extensions-materials-mosaic-extension-materials-mosaic-tint.wgsl.reviewed",import.meta.url),"utf8");
 const extension=readFileSync(new URL("../../../../web/extensions/materials/mosaic/extension-materials-mosaic-tint.wgsl",import.meta.url),"utf8");
 assert.ok(extension.includes(baseline.slice(baseline.indexOf("// Circular hue"),baseline.indexOf("fn mosaicTint("))));
 assert.ok(extension.startsWith(baseline.slice(0,baseline.indexOf("fn mosaic_clockTintReserve("))));
});
test("Tint syntax and legacy effective alpha",()=>{
 for(const tint of ["#ff0000","#ff0000ff","rgb(255, 0, 0)","rgba(255,0,0,1)",[1,0,0],[1,0,0,1]])close(evaluateMosaic({...p,tint}),evaluateMosaic({...p,tint:[1,0,0,1]}));
 close(evaluateMosaic({...p,tint:"#80000080"}),evaluateMosaic({...p,tint:[128/255,0,0,128/255]}));
 for(const tint of ["#123","rgb(256,0,0)","rgba(0,0,0,1.1)","rgb(1,,2)",[1,0]])assert.throws(()=>evaluateMosaic({...p,tint}),RangeError);
});
test("Highlight correction preserves body and responds to tint, exposure and busyness",async()=>{
 const dir=mkdtempSync(join(tmpdir(),"lp26-mosaic-baseline-"));
 try{
  const path=join(dir,"old.mjs");
  writeFileSync(path,readFileSync(new URL("../../../../benchmarks/baselines/mosaic/web-extensions-materials-mosaic-index.mjs.reviewed",import.meta.url)));
  const old=(await import("file://"+path)).evaluateMosaic;
  for(const q of cases().filter(x=>x.distance===-4))close(evaluateMosaic(q),old(q),1e-10);
  const q={...p,size:96,base:[.65,.65,.65],distance:-.21,normal:[.70710678,-.70710678],tint:[0,0,0,1],backdrop:[0,1,0],gain:0};
  const flat=evaluateMosaic(q),busy=evaluateMosaic({...q,backdrop:[0,0,1]});
  assert.ok(flat.every((v,i)=>v<old(q)[i]));
  assert.ok(busy.every((v,i)=>v>flat[i]&&v<old(q)[i]));
  const red={...q,tint:[1,0,0,1]},a=evaluateMosaic(red),b=old(red);
  assert.ok(a[1]<b[1]&&a[2]<b[2]);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
