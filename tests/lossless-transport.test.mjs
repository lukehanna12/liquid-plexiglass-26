import test from "node:test";
import assert from "node:assert/strict";
import {ContinuousScene} from "../web/sampling.mjs";
import {diamond,GROUPS,WEIGHTS} from "../web/native-diamond.mjs";
import {AirMipSource,gpuTransport} from "../web/air-mip-source.mjs";
import {decodeBinary16,binary16Bits} from "../web/binary16.mjs";
import {renderTile,OUTPUT} from "../web/gpu-evaluator.mjs";

test("scratch diamond exactly replays original ordered taps, including edges and degenerate source axes",()=>{
 let seed=0x19431;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
 for(const [width,height] of [[1,1],[1,17],[19,1],[17,19],[64,32]]){
  const scene=new ContinuousScene(width,height,Float64Array.from({length:width*height*4},()=>rand()*4-2),{origin:[-11.25,8.125],step:[.75,2.125]});
  const reference={step:scene.step,box:(x,y)=>scene.box(x,y)};
  for(let i=0;i<2048;i++){
   const p=[(rand()-.5)*width*4,(rand()-.5)*height*8,.125+rand()*8,.125+rand()*8];
   assert.deepEqual(diamond(scene,...p),diamond(reference,...p));
  }
  assert.throws(()=>diamond(scene,Number.MAX_VALUE,0,Number.MAX_VALUE,1),RangeError);
 }
 const custom={step:[1,1],calls:[],box(x,y){this.calls.push([x,y]);return [x,y,1,0];}};
 diamond(custom,0,0);assert.deepEqual(custom.calls,GROUPS.flat().map(([a,b])=>[2*a,2*b]));
 assert.equal(WEIGHTS.length,4);
});
test("native half storage and GPU-only transport preserve every finite half word including negative zero",()=>{
 const words=[];
 for(let i=0;i<65536;i++)if((i&0x7c00)!==0x7c00)words.push(i,0x8000,0,0x3c00);
 const source=AirMipSource.fromHalfWords([{width:1024,height:62,words}]);
 const expected=Float32Array.from(words,decodeBinary16),bits=Uint32Array.from(expected,binary16Bits);
 const full=source.transport(),gpu=source[gpuTransport]();
 assert.deepEqual(full.texels,expected);assert.deepEqual(full.words,bits);assert.deepEqual(gpu.words,bits);
 assert.deepEqual(full.meta,gpu.meta);assert.equal(gpu.texels,null);
 full.texels.fill(0);full.words.fill(0);gpu.words.fill(0);
 assert.deepEqual(source.transport().words,bits);
 assert.throws(()=>AirMipSource.fromHalfWords([{width:1,height:1,words:[0,0,0,0xbc00]}]),RangeError);
 assert.throws(()=>AirMipSource.fromHalfWords([{width:1,height:1,words:[0x7c00,0,0,0]}]),RangeError);
 assert.throws(()=>new AirMipSource([{width:1,height:1,values:[.123456,0,0,1]}],{sampling:"native-half"}),RangeError);
});
test("GPU-only BGRA8 and continuous transport preserve public operand and validation",()=>{
 for(const source of [AirMipSource.fromBGRA8Bytes([{width:2,height:1,values:[0,128,255,255,255,1,2,0]},{width:1,height:1,values:[1,2,3,4]}]),new AirMipSource([{width:1,height:1,values:[-.5,2,.25,1]}])]){
  const a=source.transport(),b=source[gpuTransport]();
  assert.deepEqual(a.meta,b.meta);assert.deepEqual(a.words,b.words);
  if(a.words)assert.equal(b.texels,null);else assert.deepEqual(a.texels,b.texels);
 }
 const overflow=new AirMipSource([{width:1,height:1,values:[Number.MAX_VALUE,0,0,1]}]);
 assert.throws(()=>overflow[gpuTransport](),/f32/);
});
test("ordinal reconstruction preserves final quadrature across batches split within pixels",async()=>{
 const width=97,height=21,samples=3,spp=samples*samples;
 const view={width,height,samples,origin:[-.125,1.375],density:1.25,magnification:2};
 const expected=new Float32Array(width*height*4);let i=0;
 const evaluator={async evaluate(rows){const out=new Float32Array(rows.length*OUTPUT);for(let j=0;j<rows.length;j++,i++){
  const [x,y]=rows[j],a=(i%3===0)?0:1;out[j*OUTPUT+8]=x/100;out[j*OUTPUT+9]=y/100;out[j*OUTPUT+10]=.25;out[j*OUTPUT+11]=a;
  const k=Math.floor(i/spp)*4;for(let c=0;c<3;c++)expected[k+c]+=out[j*OUTPUT+8+c]*a/spp;expected[k+3]+=a/spp;
 }return out;}};
 assert.deepEqual(await renderTile(evaluator,{...view,makeQuery:(x,y)=>[x,y]}),expected);
 assert.equal(i,width*height*spp);
});

test("scalar query and optical presentation are exactly equal to the prior implementation",async()=>{
 const {readFile}=await import("node:fs/promises");
 const root=new URL("../",import.meta.url);
 const manifest=JSON.parse(await readFile(new URL("evidence/release-baseline.json",root)));
 const path=manifest.losslessTransportChanges.find(r=>r.path==="web/gpu-evaluator.mjs").baselineSource;
 const prior=(await readFile(new URL(path,root),"utf8")).replace(/from "\.\/([^"]+)"/g,(_,name)=>'from "'+new URL("web/"+name,root).href+'"');
 const old=await import("data:text/javascript;base64,"+Buffer.from(prior).toString("base64"));
 const {query,pointReference}=await import("../web/gpu-evaluator.mjs");
 const scene=new ContinuousScene(17,19,Float64Array.from({length:17*19*4},(_,i)=>i%4===3?1:((i*113)%997)/997),{origin:[-9,2],step:[1.5,.75]});
 let seed=0x271928;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
 for(let i=0;i<4096;i++){
  const mode=[4,5,6][i%3],r=3+rand()*5;
  const p={x:(rand()-.5)*100,y:(rand()-.5)*60,w:100,h:60,r,mode,radii:[-r,-r*1.1,-r*1.2,-r*1.3],sceneX:(rand()-.5)*50,sceneY:(rand()-.5)*50,blur:[1,1],diamondStep:[.3,1.2],regular:i%3!==0,airBackground:i%7===0,face:[.05,.8],tint:[.2,.4,.6,.3],pointer:[rand()*20,rand()*20,rand(),-rand()],hover:rand(),press:rand(),rows:[.75,.1,.05,.05,.05,.8,.05,.025,.05,.1,.85,.01]};
  const a=old.query(p),b=query(p);assert.deepEqual(b,a);assert.deepEqual(b.logical.lanes,a.logical.lanes);
  for(const precision of ["transport","logical"])assert.deepEqual(pointReference(b,scene,{kernel:"diamond",precision}),old.pointReference(a,scene,{kernel:"diamond",precision}));
 }
});

test("consolidated historical baseline aliases retain exact original bytes",async()=>{
 const {readFile,access}=await import("node:fs/promises");
 const {createHash}=await import("node:crypto");
 const root=new URL("../",import.meta.url),manifest=JSON.parse(await readFile(new URL("evidence/baseline-storage-aliases.json",root)));
 const release=JSON.parse(await readFile(new URL("evidence/release-baseline.json",root)));
 const paths=new Set(Object.values(release).flatMap(v=>Array.isArray(v)?v.flatMap(r=>[r.baselineSource,r.reviewedSource].filter(Boolean)):[]));
 assert.equal(manifest.removedFiles,manifest.aliases.length);
 assert.equal(manifest.removedBytes,manifest.aliases.reduce((n,r)=>n+r.bytes,0));
 assert.equal(new Set(manifest.aliases.map(r=>r.formerPath)).size,manifest.aliases.length);
 for(const r of manifest.aliases){
  assert.ok(paths.has(r.retainedPath));assert.ok(!paths.has(r.formerPath));
  await assert.rejects(access(new URL(r.formerPath,root)));
  const b=await readFile(new URL(r.retainedPath,root));assert.equal(b.length,r.bytes);
  assert.equal(createHash("sha256").update(b).digest("hex"),r.sha256);
  assert.equal(createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex"),r.gitBlob);
 }
});

test("paired performance receipt is scoped to the exact reviewed runtime layer",async()=>{
 const {readFile}=await import("node:fs/promises"),root=new URL("../",import.meta.url);
 const r=JSON.parse(await readFile(new URL("evidence/optimization/lossless-transport/receipt.json",root)));
 const b=JSON.parse(await readFile(new URL("evidence/release-baseline.json",root)));
 assert.deepEqual(r.sourceBlobs,b.losslessTransportChanges.map(({path,priorGitBlob,gitBlob})=>({path,priorGitBlob,gitBlob})));
 for(const row of [...r.cpu,r.half.constructor,r.half.transport]){
  assert.equal(row.oldSamples.length,9);assert.equal(row.newSamples.length,9);
  assert.ok([...row.oldSamples,...row.newSamples].every(v=>Number.isFinite(v)&&v>=0));
 }
 assert.equal(r.half.retainedBytesNew*5,r.half.retainedBytesOld);
 assert.equal(r.half.uploadStagingNew*2,r.half.uploadStagingOld);
});
