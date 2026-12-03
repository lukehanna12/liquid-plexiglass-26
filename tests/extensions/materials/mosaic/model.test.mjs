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
test("Mosaic exact neutral endpoints, black absorption, alpha times strength",()=>{
 const full=evaluateMosaic(p);assert.ok(full.every((x,i)=>x<p.untinted[i]));
 assert.deepEqual(evaluateMosaic({...p,tint:[1,1,1,1]}),p.untinted);
 assert.deepEqual(evaluateMosaic({...p,tint:[.1,.5,.9,0]}),p.untinted);
 assert.deepEqual(evaluateMosaic({...p,strength:0}),p.untinted);
 for(const a of [0,.1,.25,.5,.75,1])close(evaluateMosaic({...p,tint:[0,0,0,a],strength:.6}),full.map((v,i)=>p.untinted[i]+(v-p.untinted[i])*a*.6));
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
 const input=rows.map(q=>[...q.base,q.distance,...q.normal,q.edgeWidth,q.size,...q.tint,q.strength??1,q.gain??0,...q.backdrop].join(" ")).join("\n");
 // Use stdin via a temporary file because libtest captures its own stdin.
 const temp=mkdtempSync(join(tmpdir(),"lp26-mosaic-parity-")),file=join(temp,"points.txt");writeFileSync(file,input);
 let output;try{output=execFileSync("cargo",["test","--offline","--features","extension-materials-mosaic","mosaic_parity_fixture","--","--nocapture"],{encoding:"utf8",env:{...process.env,LP_MOSAIC_FIXTURE:file},maxBuffer:4*1024*1024,timeout:120000});}finally{rmSync(temp,{recursive:true,force:true});}
 const actual=output.split("\n").filter(x=>x.startsWith("MOSAIC ")).map(x=>x.slice(7).split(" ").map(Number));
 assert.equal(actual.length,expected.length);
 for(let i=0;i<actual.length;i++)close(actual[i],expected[i],1e-8);
});

test("Mosaic retains every calibrated upstream shader expression",()=>{
 const receipt=JSON.parse(readFileSync(new URL("../../../../evidence/extensions/materials/mosaic/qualification.json",import.meta.url)));
 const site=readFileSync(new URL("../../../../"+receipt.siteSource.excerpt,import.meta.url),"utf8");
 const extension=readFileSync(new URL("../../../../web/extensions/materials/mosaic/extension-materials-mosaic-tint.wgsl",import.meta.url),"utf8");
 const unprefix=extension.replaceAll(/\bmosaic_(\w+)/g,"$1");
 const exactSite=site.slice(0,site.indexOf("fn clockTintBackdrop("));
 assert.ok(unprefix.includes(exactSite),"Every candidate, weight, and native-derived highlight expression remains unchanged");
 const tint=site.slice(site.indexOf("fn adaptiveClockTint(")).trim().replace("fn adaptiveClockTint(","fn mosaicTint(");
 assert.ok(unprefix.replace(" if(tint.a<=0.0){return untinted;}\n","").includes(tint),"Tint stage is exact, except early zero-alpha identity");
});
