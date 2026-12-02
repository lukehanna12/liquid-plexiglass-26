import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {half} from "../web/native-field.mjs";
import {nativeSDFUnionPair,unionField,glassEffect} from "../web/index.mjs";
const dir=new URL("../evidence/qualification/native-container-union/",import.meta.url);
test("Native packed union arithmetic matches direct QuartzCore software routine",()=>{
 const data=gunzipSync(readFileSync(new URL("cases.tsv.gz",dir)));
 const m=JSON.parse(readFileSync(new URL("manifest.json",dir)));
 assert.equal(createHash("sha256").update(data).digest("hex"),m.rawSHA256);
 const h=half,f=Math.fround,q=h(1/127),sat=x=>Math.max(0,Math.min(1,x));
 let defined=0,undefinedCount=0;
 for(const l of data.toString().trim().split("\n")){
  const [s,a,b,ax,ay,bx,by,d,nx,ny]=l.split(" ").map(Number),a0=h(h(a)*q),b0=h(h(b)*q),na=[h(h(ax)*q),h(h(ay)*q)],nb=[h(h(bx)*q),h(h(by)*q)];
  const dot=h(h(na[0]*nb[0])+h(na[1]*nb[1])),k=h(sat(h(.5-.5*dot))*h(s)),delta=h(h(a)*q-b0);
  if(!k&&!delta){undefinedCount++;continue;}
  const z=k?sat(h(.5+h(h(delta*.5)/k))):Number(delta>0);
  const dist=h(f(f((b0-a0)*z+a0)+h(h(z*k)*h(z-1))));
  const norm=na.map((x,i)=>h(x+z*h(h([bx,by][i])*q-x)));
  const result=[Math.trunc(h(dist*127)),...norm.map(x=>Math.max(-128,Math.min(127,Math.trunc(h(x*127)))))].map(x=>x||0);
  assert.deepEqual(result,[d,nx,ny]);defined++;
 }
 assert.equal(defined,67704);assert.equal(undefinedCount,903);
});
test("Continuous union suppresses smoothing on parallel normals, retains opposition and raw normal",()=>{
 const a={distance:0,opticalNormal:[1,0]},b={distance:0,opticalNormal:[0,1]};
 assert.deepEqual(nativeSDFUnionPair(a,a,8),a);
 assert.deepEqual(nativeSDFUnionPair(a,b,8),{distance:-1,opticalNormal:[.5,.5]});
 assert.deepEqual(nativeSDFUnionPair(a,{distance:0,opticalNormal:[-1,0]},8),{distance:-2,opticalNormal:[0,0]});
 const c=nativeSDFUnionPair(a,b,8),d=nativeSDFUnionPair(c,a,8);
 assert.ok(Math.abs(d.distance+1.125)<1e-14);
 const s=glassEffect({rect:[0,0,40,40],shape:"capsule"}),t=glassEffect({rect:[42,0,40,40],shape:"capsule"});
 const u=unionField([s,t],41,20,8);
 for(const scale of [.125,2,64,1024]){
  const scaled=[s,t].map(v=>glassEffect({...v,rect:v.rect.map(x=>x*scale)}));
  const r=unionField(scaled,41*scale,20*scale,8*scale);
  assert.ok(Math.abs(r.distance-u.distance*scale)<1e-9*scale);
  assert.deepEqual(r.opticalNormal,u.opticalNormal);
 }
});
