import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {clockGlassUnionPath,clockContentLanes,interpretNativeClockContentWord,nativeClockContentFormat,nativeClockGlassProfile,nativeClockGradientControlPoints,clockGradientProgress,contourField} from "../web/index.mjs";
const root=new URL("../evidence/qualification/native-clock-field/",import.meta.url);
const json=p=>JSON.parse(readFileSync(new URL(p,root),"utf8"));
test("native RGB101010 producer and packed field witnesses are source bound",()=>{
 const manifest=json("manifest.json");
 for(const [p,hash] of Object.entries(manifest.sha256))assert.equal(createHash("sha256").update(readFileSync(new URL(p,root))).digest("hex"),hash,p);
 const {runs}=json("field.json"),producer=json("producer.json"),format=nativeClockContentFormat();
 assert.equal(runs.length,3);assert.equal(runs[0].forcedAppearance,"NSAppearanceNameAqua");assert.equal(runs[1].forcedAppearance,"NSAppearanceNameDarkAqua");
 assert.equal(format.bitmapInfo,0x32006);assert.equal(format.alphaInfo,6);assert.equal(format.producerScale,2);assert.equal(format.colorMode,16);
 assert.deepEqual(format.wordBits,{distance:[20,10],normalX:[10,10],normalY:[0,10],padding:[30,2]});
 assert.deepEqual(producer.shapeModes,[{mode:2,argument:24},{mode:3,argument:1}]);
 assert.equal(producer.options.colorMode,format.colorMode);assert.equal(producer.options.scale,format.producerScale);
 assert.ok(producer.results.every(r=>r.image.slice(2).join()==="10,32,204806"));
 for(const r of runs){
  assert.deepEqual(r.cases.map(c=>c.geometry),runs[0].cases.map(c=>c.geometry));
  assert.deepEqual(r.graphs,runs[0].graphs);
  assert.ok(r.cases.every(c=>c.effectiveAppearance===r.forcedAppearance));
  assert.equal(r.cases.length,6);
  let words=0,stencils=0;
  for(const c of r.cases){
   const g=c.geometry[0];words+=g.nonzeroWords+g.zeroWords;stencils+=g.stableDerivativeSamples;
   assert.match(g.contentSHA256,/^[a-f0-9]{64}$/);assert.equal(g.nonzeroInvalidTopBits,0);assert.equal(g.bitmapInfo,format.bitmapInfo);
   assert.equal(g.image[0]*g.image[1],g.nonzeroWords+g.zeroWords);assert.equal(g.dataLength,g.image[4]*g.image[1]);
   if(c.size>=63){for(const lane of [[0,1],[1,0]]){
    const m=g.derivativeRegression.find(m=>m.normalLane===lane[0]&&m.coordinate===lane[1]);
    assert.ok(Math.abs(m.regressionCodesPerPoint+1023/25)<.2);assert.ok(m.negativeRMSE<.6);
   }}
  }
  assert.equal(words,633016);assert.equal(stencils,145879);
 }
 const u=json("union-host.json");assert.equal(u.requests,24);assert.equal(u.samples,228);assert.equal(u.skipped,0);assert.ok(u.inside>0&&u.maxSegments<=1024);
 assert.equal(nativeClockGlassProfile("settled").contentFormat,format);
 assert.equal(nativeClockGlassProfile("alternate").contentFormat,format);
});
test("packed field diagnostic and continuous lanes preserve axis order and endpoints",()=>{
 assert.equal(interpretNativeClockContentWord(0),null);
 for(const d of [0,1,41,511,1023])for(const x of [0,512,1023])for(const y of [0,512,1023]){
  const w=(0xc0000000+d*1048576+x*1024+y)>>>0,q=interpretNativeClockContentWord(w),lanes=clockContentLanes(q.distance,q.normal);
  assert.deepEqual(q.normal,[2*x/1023-1,2*y/1023-1]);assert.equal(q.distance,1-25*d/1023);
  assert.ok(Math.abs(lanes[0]-d/1023)<1e-15);assert.ok(Math.abs(lanes[1]-x/1023)<1e-15);assert.ok(Math.abs(lanes[2]-y/1023)<1e-15);
 }
 assert.deepEqual(clockContentLanes(-100,[0,1]),[1,.5,1]);assert.deepEqual(clockContentLanes(3,[-1,0]),[0,0,.5]);
 for(const w of [-1,1,0x80000000,0x100000000,1.5,NaN])assert.throws(()=>interpretNativeClockContentWord(w));
 assert.throws(()=>clockContentLanes(0,[2,0]));
});
test("native timing-function controls and 2050 CPU samples bound continuous curve error",()=>{
 const curves=json("gradient.json").curves;
 assert.deepEqual(nativeClockGradientControlPoints(),curves.map(c=>c.controls));
 assert.equal(nativeClockGlassProfile("settled").gradientControlPoints,nativeClockGradientControlPoints());
 let n=0;
 for(const [i,c] of curves.entries())for(const [j,v] of c.samples1024.entries()){
  assert.ok(Math.abs(clockGradientProgress(i,j/1024)-v)<2.3e-5);n++;
 }
 assert.equal(n,2050);assert.throws(()=>clockGradientProgress(2,.5));assert.throws(()=>clockGradientProgress(1,1.01));
});
function rect(x,y,w,h){const a=[x,y],b=[x+w,y],c=[x+w,y+h],d=[x,y+h];return [[a,b],[b,c],[c,d],[d,a]];}
const run={schema:1,font:".SFNS-Regular",size:20,opticalSize:20,pathMode:"normalized-winding",metrics:[15,10,0],
 glyphs:[{font:".SFNS-Regular",position:[0,0],contours:[rect(0,0,10,10)]},{font:".SFNS-Regular",position:[5,0],contours:[rect(0,0,10,10)]}],
 unionContours:[rect(0,0,15,10)]};
test("explicit normalized host union removes internal overlap boundaries",()=>{
 const p=clockGlassUnionPath(run,20,[3,4],.001);
 const at=point=>contourField(p.contours,point,{fillRule:p.fillRule,tolerance:p.tolerance}).distance;
 assert.equal(at([10.5,9]),-5);assert.equal(at([1,9]),2);assert.equal(p.fillRule,"nonzero");
 assert.equal(clockGlassUnionPath({...run,glyphs:[],unionContours:[]},20),null);
 for(const r of [{...run,pathMode:"raw-nonzero"},{...run,opticalSize:63},{...run,unionContours:undefined},{...run,unionContours:[]},{...run,glyphs:[]}])assert.throws(()=>clockGlassUnionPath(r,20));
 assert.throws(()=>clockGlassUnionPath(run,63));assert.throws(()=>clockGlassUnionPath(run,20,[0,0],0));
});
