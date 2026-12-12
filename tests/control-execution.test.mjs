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
test("bounded single-axis optical normals preserve signed zero and exact canonical lanes",async()=>{
 const {controlOpticalField,prepareControlOpticalAxes}=await import("../web/control-execution.mjs");
 const {mode4Field}=await import("../web/native-field.mjs");
 for(const [w,h,r] of [[90,24,12],[240,16,8],[31.25,19.75,2.5],[1e-6,1e6,1e-6],[1e6,1e-6,1e-6]]){
  const surface={rect:[0,0,w,h],geometry:{nativeMode:4,radius:r}};
  const xs=[...Array.from({length:151},(_,i)=>(i-75)*w/43+w/2),0,w/2,w,-0,Number.MIN_VALUE,-Number.MIN_VALUE];
  const ys=[...Array.from({length:149},(_,i)=>(i-74)*h/41+h/2),0,h/2,h,-0,Number.MIN_VALUE,-Number.MIN_VALUE];
  const fallback=()=>{throw Error("Unexpected fallback");},axes=prepareControlOpticalAxes(surface,xs,ys,fallback);
  for(let j=0;j<ys.length;j++)for(let i=0;i<xs.length;i++){
   const a=mode4Field(xs[i]-w/2,ys[j]-h/2,w,h,r),b=controlOpticalField(surface,xs[i],ys[j],fallback);
   assert.deepEqual(b.opticalNormal,a.opticalNormal);assert.equal(b.distance,a.distance);
   if(axes)assert.deepEqual(axes.field(i,j).opticalNormal,a.opticalNormal);
  }
 }
});
test("prepared rounded matrix coverage equals canonical binary64 alpha classification",async()=>{
 const {controlMatrixCoverage,controlSolidSample}=await import("../web/control-gpu.mjs");
 const {shellLayer}=await import("../web/shell-layout.mjs");
 for(const rect of [[0,0,90,24],[-13.25,4.5,23.75,18.25],[.125,.375,1.25,1.75]])for(const r of [0,Math.min(rect[2],rect[3])/2])for(const rate of [1,2,1.25]){
  const l=shellLayer("matrix-test",rect,r,"dark","solid",[.4,.3,.2,.7]),view={width:201,height:135,origin:[-30.375,-20.125],rate};
  const a=controlMatrixCoverage(l,view);
  for(let i=0;i<a.length;i++)assert.equal(a[i],Number(!!controlSolidSample(l,view.origin[0]+(i%view.width+.5)/rate,view.origin[1]+(Math.floor(i/view.width)+.5)/rate)[3]));
 }
});
test("mounted resource pool isolates kinds and retains each resource until its final view closes",async()=>{
 const {createControlSourcePool,createControlExecution,controlAirForegroundRows}=await import("../web/control-execution.mjs");
 const pool=createControlSourcePool(),a=createControlExecution(pool),b=createControlExecution(pool),calls=[],disposed=[];
 const factory=kind=>async()=>{calls.push(kind);return {kind,dispose(){disposed.push(kind);},evaluate:async p=>p,[controlAirForegroundRows]:async rows=>new Float32Array(rows.length/2)};};
 const read=s=>s.frame(async()=>Promise.all(["solid","appearance","air"].map(k=>s.get(k,null,factory(k)))));
 const [x,y]=await Promise.all([read(a),read(b)]);
 assert.deepEqual(calls.sort(),["air","appearance","solid"]);
 assert.equal(x[0],y[0]);assert.equal(x[1],y[1]);assert.equal(x[2],y[2]);assert.notEqual(x[0],x[1]);
 a.dispose();await Promise.resolve();assert.deepEqual(disposed,[]);
 await b.frame(async()=>{const e=await b.get("air",null,factory("air"));const u={};
  const r=await Promise.all([e[controlAirForegroundRows](new Float32Array(8),u),e[controlAirForegroundRows](new Float32Array(16),u)]);
  assert.deepEqual(r.map(x=>x.length),[4,8]);
 });
 b.dispose();await Promise.resolve();assert.deepEqual(disposed.sort(),["air","appearance","solid"]);
});
test("exact memo keys distinguish signed zero, null, undefined and changed operands",async()=>{
 const {controlExactKey}=await import("../web/control-execution.mjs");
 assert.notEqual(controlExactKey([-0]),controlExactKey([0]));
 assert.notEqual(controlExactKey([undefined]),controlExactKey([null]));
 assert.equal(controlExactKey({b:[1,-0],a:true}),controlExactKey({a:true,b:[1,-0]}));
 assert.notEqual(controlExactKey({x:1}),controlExactKey({x:1.0000000000000002}));
 assert.equal(controlExactKey([Infinity]),null);
 assert.equal(controlExactKey({get x(){throw Error("must not invoke");}}),null);
});
test("stage memo owns copies, checks resource health, and retires results after source replacement",async()=>{
 const {controlResourceCheck,controlExactKey}=await import("../web/control-execution.mjs");
 const s=createControlExecution(),a={},b={};let calls=0,healthy=true;
 const factory=async()=>({dispose(){},[controlResourceCheck](){if(!healthy)throw Error("resource lost");}});
 const key=controlExactKey([1,-0,2]);
 const run=source=>s.frame(async()=>{
  const resource=await s.get("air",source,factory);
  return s.memoPlane(resource,"test",key,16,async()=>{calls++;return Float32Array.of(1,-0,3,4);});
 });
 const first=await run(a);first[0]=99;
 const next=await run(a);assert.deepEqual(next,Float32Array.of(1,-0,3,4));assert.equal(calls,1);
 await run(b);assert.equal(calls,2);
 healthy=false;await assert.rejects(run(b),/resource lost/);healthy=true;
 await run(b);assert.equal(calls,3);
 s.dispose();
});
test("optical overlap reuses only bit-identical coordinates and recomputes missing samples",async()=>{
 const {controlResourceCheck,controlExactAxisOverlap}=await import("../web/control-execution.mjs");
 assert.deepEqual(controlExactAxisOverlap(-2,5,-1,6,2),[2,0,3]);
 assert.deepEqual(controlExactAxisOverlap(0,5,.25,5,1),[0,0,0]);
 for(const rate of [1,1.25,2,3,7])for(const origin of [-13.125,-0,0,100.00000000000001])for(const delta of [-5,-1,0,1,5]){
  const a=origin,b=origin+delta/rate,[i,j,count]=controlExactAxisOverlap(a,33,b,37,rate);
  for(let k=0;k<count;k++)assert.ok(Object.is(a+(i+k+.5)/rate,b+(j+k+.5)/rate));
 }
 const s=createControlExecution(),resource={dispose(){},[controlResourceCheck](){}},source={};let computed=0;
 const render=view=>s.frame(async()=>{
  await s.get("air",source,async()=>resource);
  const out=new Float32Array(view.width*view.height*4);
  const canonical=(x,y)=>[view.origin[0]+(x+.5)/view.rate,view.origin[1]+(y+.5)/view.rate,-0,1];
  const result=await s.memoOpticalPlane(resource,"optics",view,out,async overlap=>{
   for(let y=0;y<view.height;y++)for(let x=0;x<view.width;x++){
    if(overlap&&x>=overlap[0]&&x<overlap[2]&&y>=overlap[1]&&y<overlap[3])continue;
    out.set(canonical(x,y),(y*view.width+x)*4);computed++;
   }
   return out;
  });
  const expected=new Float32Array(out.length);
  for(let y=0;y<view.height;y++)for(let x=0;x<view.width;x++)expected.set(canonical(x,y),(y*view.width+x)*4);
  assert.deepEqual(result,expected);return result;
 });
 await render({width:5,height:5,origin:[0,0],rate:2});assert.equal(computed,25);
 await render({width:5,height:5,origin:[.5,0],rate:2});assert.equal(computed,30);
 await render({width:4,height:4,origin:[.5,.5],rate:2});assert.equal(computed,30);
 await render({width:5,height:5,origin:[.625,0],rate:2});assert.equal(computed,55);
 s.dispose();
});
test("direct packed geometry writes retain Float32 and binary64 values across axes and corners",async()=>{
 const {prepareControlOpticalAxes}=await import("../web/control-execution.mjs");
 const {mode4Field}=await import("../web/native-field.mjs");
 for(const [w,h,r] of [[90,24,12],[25.5,20.4,10.2],[.001,1e6,.0005]]){
  const surface={rect:[0,0,w,h],geometry:{nativeMode:4,radius:r}},xs=Float64Array.from({length:91},(_,i)=>(i-21)*w/49),ys=Float64Array.from({length:83},(_,i)=>(i-19)*h/43);
  const axes=prepareControlOpticalAxes(surface,xs,ys,()=>{throw Error("Unexpected fallback");}),row=new Float32Array(2);
  assert.ok(axes);
  for(let j=0;j<ys.length;j++)for(let i=0;i<xs.length;i++){
   const a=mode4Field(xs[i]-w/2,ys[j]-h/2,w,h,r),d=axes.write(i,j,row,0);
   assert.equal(d,a.distance);assert.deepEqual(row,Float32Array.from(a.opticalNormal));
  }
 }
});
test("tight mode-4 support has an exact rational Bernstein certificate",()=>{
 const choose=(n,k)=>{let x=1n;for(let j=1;j<=k;j++)x=x*BigInt(n-j+1)/BigInt(j);return x;};
 const scale=33554432n;
 const p=[9010405n,10637007n*4n,-238631n*512n,13237265n*8n,-485519n*64n];
 const upper=[377,405,404,381,329,268,210,162],lower=[494,477,452,422,389,355,323,292];
 const sqrtUpper=[1007783,1030777,1068001,1118034,1179248,1250000,1328769,1414214];
 for(let i=0;i<8;i++){
  const q=Array.from({length:5},(_,k)=>p.reduce((sum,a,j)=>j<k?sum:sum+a*choose(j,k)*BigInt(i)**BigInt(j-k)*8n**BigInt(4-j),0n));
  const den=scale*8n**4n*12n;
  for(let j=0;j<5;j++){
   let b=0n;for(let k=0;k<=j;k++)b+=q[k]*choose(j,k)*(12n/choose(4,k));
   assert.ok(b*1000n<BigInt(upper[i])*den);
  }
  const t=BigInt(sqrtUpper[i]),s=1000000n;
  assert.ok(t*t*64n>=s*s*(64n+BigInt(i+1)**2n));
  assert.ok(BigInt(lower[i])*t*(s+t)<1000n*s*s);
  assert.ok(upper[i]<lower[i]);
 }
});
