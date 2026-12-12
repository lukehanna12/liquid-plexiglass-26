import test from "node:test";
import assert from "node:assert/strict";
import {createControlExecution} from "../web/control-execution.mjs";
test("mounted execution reuses exact sources, retires replaced resources and drains disposal",async()=>{
 const s=createControlExecution(),a={},b={};let created=0,disposed=0;
 const make=async()=>{created++;return {dispose(){disposed++;}};};
 let first;
 await s.frame(async()=>{first=await s.get("air",a,make);assert.equal(await s.get("air",a,make),first);});
 await s.frame(async()=>{assert.equal(await s.get("air",a,make),first);await s.get("solid",null,make);});
 assert.equal(created,2);assert.equal(disposed,0);
 await s.frame(async()=>{assert.notEqual(await s.get("air",b,make),first);assert.equal(disposed,1);s.dispose();assert.equal(disposed,1);});
 assert.equal(disposed,3);await assert.rejects(s.frame(async()=>{}),/unavailable/);
});
test("failed frame drops GPU resources and can reacquire",async()=>{
 const s=createControlExecution();let disposed=0;
 const make=async()=>({dispose(){disposed++;}});
 await assert.rejects(s.frame(async()=>{await s.get("solid",null,make);throw Error("fault");}),/fault/);
 assert.equal(disposed,1);await s.frame(()=>s.get("solid",null,make));s.dispose();assert.equal(disposed,2);
});
test("concurrent immutable source acquisitions share one evaluator and compatible batches",async()=>{
 const s=createControlExecution(),key={},u={},v={};let created=0,disposed=0;const calls=[];
 const make=async()=>{created++;await Promise.resolve();return {async evaluate(rows,arg){calls.push([rows.slice(),arg]);return rows.map(x=>x*2);},dispose(){disposed++;}};};
 await s.frame(async()=>{
  const [a,b]=await Promise.all([s.get("air",key,make),s.get("air",key,make)]);
  assert.equal(a,b);assert.equal(created,1);
  assert.deepEqual(await Promise.all([a.evaluate([1,2],u),b.evaluate([3],u),b.evaluate([4],v)]),[[2,4],[6],[8]]);
  assert.deepEqual(calls,[[[1,2,3],u],[[4],v]]);
 });
 s.dispose();assert.equal(disposed,1);
});
test("shared batch failures reject all callers and release the evaluator",async()=>{
 const s=createControlExecution();let disposed=0;
 const make=async()=>({async evaluate(){throw Error("batch fault");},dispose(){disposed++;}});
 await assert.rejects(s.frame(async()=>{
  const a=await s.get("appearance",null,make);
  const results=await Promise.allSettled([a.evaluate([1]),a.evaluate([2])]);
  assert.deepEqual(results.map(r=>r.status),["rejected","rejected"]);throw results[0].reason;
 }),/batch fault/);
 assert.equal(disposed,1);
});
test("mounted views share one immutable AIR source, then retire it only after the final lease",async()=>{
 const {createControlSourcePool}=await import("../web/control-execution.mjs");
 const pool=createControlSourcePool(),a=createControlExecution(pool),b=createControlExecution(pool),key={};let made=0,disposed=0;
 const make=async()=>{made++;return {dispose(){disposed++;}};};
 const [x,y]=await Promise.all([a.frame(()=>a.get("air",key,make)),b.frame(()=>b.get("air",key,make))]);
 assert.equal(x,y);assert.equal(made,1);a.dispose();await Promise.resolve();assert.equal(disposed,0);
 b.dispose();await Promise.resolve();assert.equal(disposed,1);
});
test("failed shared source is retired without destroying another mounted view's lease",async()=>{
 const {createControlSourcePool}=await import("../web/control-execution.mjs");
 const pool=createControlSourcePool(),a=createControlExecution(pool),b=createControlExecution(pool),key={};let made=0,disposed=0;
 const make=async()=>{made++;return {dispose(){disposed++;}};};
 const old=await b.frame(()=>b.get("air",key,make));
 await assert.rejects(a.frame(async()=>{assert.equal(await a.get("air",key,make),old);throw Error("fault");}),/fault/);
 assert.equal(disposed,0);
 const next=await b.frame(()=>b.get("air",key,make));assert.notEqual(next,old);assert.equal(made,2);
 await Promise.resolve();assert.equal(disposed,1);a.dispose();b.dispose();await Promise.resolve();assert.equal(disposed,2);
});
test("scalar optical projection retains exact binary64 value and normal lanes",async()=>{
 const {controlOpticalField}=await import("../web/control-execution.mjs");
 const {mode4Field}=await import("../web/native-field.mjs");
 for(const [w,h,r] of [[90,24,12],[199,16,8],[31,19,2.5],[25.5,28.25,3.75]]){
  const surface={rect:[0,0,w,h],geometry:{nativeMode:4,radius:r}};
  for(let i=0;i<20000;i++){
   const x=((i*97)%1009)/1009*w*2-w,y=((i*179)%1013)/1013*h*2-h;
   const a=mode4Field(x-w/2,y-h/2,w,h,r),b=controlOpticalField(surface,x,y,()=>{throw Error("unexpected fallback");});
   assert.equal(b.distance,a.distance);assert.deepEqual(b.opticalNormal,a.opticalNormal);
  }
 }
});
test("packed requests preserve distinct source identity and exact typed slices",async()=>{
 const {controlAirRows,controlAppearanceRows}=await import("../web/control-execution.mjs");
 const s=createControlExecution();let calls=0;
 await s.frame(async()=>{
  const a=await s.get("air",{},async()=>({dispose(){},evaluate(){throw Error("wrong route");},[controlAirRows]:async rows=>{calls++;return Float32Array.from({length:rows.length/2},(_,i)=>i);}}));
  const u={},b=await Promise.all([a[controlAirRows](new Float32Array(8),u,null),a[controlAirRows](new Float32Array(16),u,null)]);
  assert.equal(calls,1);assert.deepEqual(Array.from(b[0]),[0,1,2,3]);assert.deepEqual(Array.from(b[1]),[4,5,6,7,8,9,10,11]);
  const c=await s.get("appearance",null,async()=>({dispose(){},evaluate(){throw Error("wrong route");},[controlAppearanceRows]:async rows=>Float32Array.from({length:rows.length/10},(_,i)=>i)}));
  const d=await Promise.all([c[controlAppearanceRows](new Float32Array(40)),c[controlAppearanceRows](new Float32Array(40))]);
  assert.deepEqual(d.map(x=>Array.from(x)),[[0,1,2,3],[4,5,6,7]]);
 });
 s.dispose();
});
test("conservative optical grid omits only points outside the proved support",async()=>{
 const {controlOpticalOutside,controlOpticalGrid,controlOpticalField}=await import("../web/control-execution.mjs");
 const {mode4Field}=await import("../web/native-field.mjs");
 for(const [w,h,r] of [[30,30,15],[240,16,8],[91.25,111.75,6.5],[1.75,2.25,.5]]){
  const left=-3.125,top=5.25,surface={rect:[left,top,w,h],geometry:{nativeMode:4,radius:r}};
  for(const rate of [1,1.25,2]){
   const view={width:123,height:117,origin:[-43.375,-37.25],rate};
   for(const [threshold,shift] of [[0,[0,0]],[18,[0,-7]],[54,[0,-8]],[.01,[1.25,-3.5]]]){
    const grid=controlOpticalGrid(surface,view,threshold,shift);
    assert.ok(grid);
    for(let j=0;j<view.height;j++)for(let i=0;i<view.width;i++){
     const x=view.origin[0]+(i+.5)/rate+shift[0],y=view.origin[1]+(j+.5)/rate+shift[1];
     const omitted=i<grid[0]||i>=grid[2]||j<grid[1]||j>=grid[3];
     if(omitted){
      assert.ok(controlOpticalOutside(surface,x,y,threshold));
      assert.ok(mode4Field(x-left-w/2,y-top-h/2,w,h,r).distance>threshold);
     }
    }
   }
  }
 }
});
test("prepared optical axes and distance-only shadow projection match canonical binary64 lanes",async()=>{
 const {prepareControlOpticalAxes,controlOpticalDistance}=await import("../web/control-execution.mjs");
 const {mode4Field}=await import("../web/native-field.mjs");
 for(const [w,h,r] of [[90,24,12],[240,16,8],[31.25,19.75,2.5],[25.5,28.25,3.75]]){
  const left=-17.125,top=4.375,surface={rect:[left,top,w,h],geometry:{nativeMode:4,radius:r}};
  const xs=Float64Array.from({length:131},(_,i)=>left+(i-43)*w/41),ys=Float64Array.from({length:109},(_,i)=>top+(i-39)*h/31);
  const fallback=()=>{throw Error("Unexpected fallback");},axes=prepareControlOpticalAxes(surface,xs,ys,fallback);
  for(let j=0;j<ys.length;j++)for(let i=0;i<xs.length;i++){
   const a=mode4Field(xs[i]-left-w/2,ys[j]-top-h/2,w,h,r),b=axes.field(i,j);
   assert.equal(b.distance,a.distance);assert.deepEqual(b.opticalNormal,a.opticalNormal);
   assert.equal(axes.distance(i,j),a.distance);
   assert.equal(controlOpticalDistance(surface,xs[i],ys[j],fallback),a.distance);
  }
 }
});
test("level-zero prepared source lattice preserves every binary64 interpolation word",async()=>{
 const {AirMipSource,prepareSourceLattice}=await import("../web/air-mip-source.mjs");
 for(const [w,h] of [[1,1],[17,13],[63,47]]){
  const v=Float64Array.from({length:w*h*4},(_,i)=>i%4===3?(i%19)/18:i%13===0?-0:((i*113)%997-450)/997);
  const s=new AirMipSource([{width:w,height:h,values:v}]);
  const xs=Float64Array.from({length:101},(_,i)=>(i-11)/79),ys=Float64Array.from({length:73},(_,i)=>(i-7)/61);
  const f=s[prepareSourceLattice](xs,ys),out=new Float64Array(4);
  for(let j=0;j<ys.length;j++)for(let i=0;i<xs.length;i++){
   f(i,j,out,0);assert.deepEqual(Array.from(out),s.sample([xs[i],ys[j]],0));
  }
 }
});
