import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolvedMaterialVectorCombine as combine,resolvedMaterialVectorScale as scale,resolvedMaterialVectorNorm as norm,resolvedMaterialVectorFromResolved as construct,resolvedMaterialVectorDecodeTints as decode,resolvedMaterialVectorToResolved as toResolved, resolvedMaterialColor,resolvedMaterialHDREncode,resolvedMaterialHDRDecode,resolvedMaterialFocusDecode,resolvedMaterialStyleKey,resolvedMaterialHDRNorm,resolvedMaterialSpringZero,resolvedMaterialSpringAdvance} from "../web/index.mjs";
const D=x=>Buffer.from(x,"hex").readDoubleBE();
const W=x=>{const b=Buffer.alloc(8);b.writeDoubleBE(x);return b.toString("hex")};
const list=s=>s==="-"?[]:s.split(",");
const vector=s=>{
 const [scalar,pair,styles,tints]=s.split("|");
 return {scalar:D(scalar),pair:pair.split(",").map(D),styles:list(styles).map(x=>{const [k,v]=x.split(":");return [k,D(v)]}),tints:list(tints).map(x=>{const [k,v]=x.split(":");return [Number(k),v.match(/.{16}/g).map(D)]})};
};
const words=v=>[W(v.scalar),v.pair.map(W).join(","),v.styles.slice().sort((a,b)=>a[0].localeCompare(b[0])).map(([k,x])=>k+":"+W(x)).join(",")||"-",v.tints.slice().sort((a,b)=>a[0]-b[0]).map(([k,x])=>k+":"+x.map(W).join("")).join(",")||"-"].join("|");
test("native mounted concrete mixed vectors reproduce exact qualified words",()=>{
 const rows=readFileSync(new URL("../evidence/qualification/native-material-vector-v2/replay.tsv",import.meta.url),"utf8").trim().split("\n");
 const counts={A:0,S:0,N:0,G:0,D:0};
 for(const line of rows){
  const [op,...a]=line.split(" ");counts[op]++;
  if(op==="A")assert.equal(words(combine(vector(a[1]),vector(a[2]),a[0]==="1")),a[3]);
  else if(op==="S")assert.equal(words(scale(vector(a[1]),D(a[0]))),a[2]);
  else if(op==="N"){const n=norm(vector(a[0]),list(a[1]),list(a[2]).map(Number));assert.equal(W(n.partial),a[3]);assert.equal(W(n.total),a[4]);}
  else if(op==="G"){
   const x=resolvedMaterialHDREncode(a[0].split(",").map(D),a[1]==="-"?null:D(a[1])),y=a[2].split(",").map(D);
   for(let i=0;i<5;i++)assert.ok(i<3?Math.abs(x[i]-y[i])/Math.max(1,Math.abs(y[i]))<=2e-7:W(x[i])===W(y[i]));
  }else if(op==="D"){const x=resolvedMaterialHDRDecode(a[0].split(",").map(D));assert.equal(x.linearRGBA.map(W).join(","),a[1]);assert.equal(x.headroom===null?"-":W(x.headroom),a[2]);}
 }
 assert.deepEqual(counts,{A:401,S:369,N:200,G:231,D:211});
});
test("explicit nonzero UnitPoint and keyed HDR composition, not private producer proof",()=>{
 const bytes=Buffer.alloc(49);bytes[0]=1;bytes[12]=192;const key=resolvedMaterialStyleKey(bytes.toString("hex"));
 const a=construct(2,[.25,-.5],[[key,1]],[[1,{linearRGBA:[.25,.5,.75,.5],headroom:3}]]);
 assert.deepEqual(resolvedMaterialFocusDecode(a.pair),[.25,-.5]);assert.deepEqual(toResolved(a).focus,[.25,-.5]);
 const z=combine(a,a,true);assert.deepEqual(z.styles,[]);assert.deepEqual(z.tints,[[1,[0,0,0,0,3]]]);
 assert.equal(norm(z,[],[1]).total,0);
 assert.equal(decode(z)[0][1].headroom,3);
 assert.throws(()=>norm(a,[],[1]));
 assert.throws(()=>norm(a,[key],[2]));
 assert.throws(()=>scale(a,0));
 assert.throws(()=>combine(a,{...a,tints:[...a.tints,...a.tints]}));
 assert.throws(()=>scale({...a,styles:[[key,Number.MIN_VALUE]]},.1));
 assert.ok(Object.isFrozen(a.tints[0][1]));
});

test("explicit order and distinct headroom are separate from native slot allocation",()=>{
 const bytes=Buffer.alloc(49);bytes[0]=1;bytes[12]=192;const k=resolvedMaterialStyleKey(bytes.toString("hex"));bytes[0]=3;const j=resolvedMaterialStyleKey(bytes.toString("hex"));
 const a=construct(1,[0,0],[[j,1],[k,1]],[[2,{linearRGBA:[.25,.5,.75,.5],headroom:5}],[1,{linearRGBA:[.25,.5,.75,.5],headroom:1}]]);
 const b=construct(1,[0,0],[[k,1]],[[1,{linearRGBA:[.25,.5,.75,.5],headroom:4}]]);
 const z=combine(a,b,true);assert.deepEqual(z.styles,[[j,1]]);assert.deepEqual(z.tints[0],[1,[0,0,0,0,4]]);
 assert.deepEqual(a.tints.map(e=>e[0]),[1,2]);assert.throws(()=>norm(a,[k,k],[1,2]));assert.throws(()=>norm(a,[k,j],[2,2]));
 // A caller-resolved discriminating reduction order, not an observed allocator.
 const q={scalar:1,pair:[0,0],styles:[],tints:[[1,[1e8,0,0,0,1]],[2,[1,0,0,0,1]],[3,[1,0,0,0,1]]]};
 q.tints[0][1][0]=Math.fround(q.tints[0][1][0]);
 assert.notEqual(norm(q,[],[1,2,3]).total,norm(q,[],[2,3,1]).total);
});
const dv=new DataView(new ArrayBuffer(4));
const f32=s=>{dv.setUint32(0,parseInt(s,16));return dv.getFloat32(0);};
const w32=x=>{dv.setFloat32(0,x);return dv.getUint32(0).toString(16).padStart(8,"0");};
const fvec=s=>s.split(",").map(f32);
const fw=x=>x.map(w32).join(",");
function inside(v,s){const r=fvec(s);assert.ok(v.every((x,i)=>Number.isFinite(x)&&x>=r[2*i]&&x<=r[2*i+1]));}
test("new prospectively chosen color and LMS cancellation contexts use directed intervals",()=>{
 const lines=readFileSync(new URL("../evidence/qualification/native-material-vector-v2/color-replay.tsv",import.meta.url),"utf8").trim().split("\n");
 for(const l of lines){
  const [sp,input,opacity,h,nativeRGBA,nativeHDR,colorRange,directRange,composedRange]=l.split(" ");
  const head=f32(h),c=resolvedMaterialColor(["srgb","linear","p3"][+sp],fvec(input),fvec(opacity),head);
  inside(c.linearRGBA.slice(0,3),colorRange);
  const v=construct(0,[0,0],[],[[1,c]]).tints[0][1],direct=resolvedMaterialHDREncode(fvec(nativeRGBA),head);
  inside(v.slice(0,3),composedRange);inside(direct.slice(0,3),directRange);
  assert.equal(fw(v.slice(3)),nativeHDR.split(",").slice(3).join(","));
 }
 assert.equal(lines.length,1080);
});

test("four-tint native strengthening: exact slot-ordered arithmetic and post-tick projections",()=>{
 const rows=readFileSync(new URL("../evidence/qualification/native-mixed-strengthening-v1/replay.tsv",import.meta.url),"utf8").trim().split("\n");
 const counts={A:0,S:0,N:0,G:0,P:0};let normalFinish=0;
 for(const line of rows){
  const [op,...a]=line.split(" ");counts[op]++;
  if(op==="A")assert.equal(words(combine(vector(a[1]),vector(a[2]),a[0]==="1")),a[3]);
  else if(op==="S")assert.equal(words(scale(vector(a[1]),D(a[0]))),a[2]);
  else if(op==="N"){
   const v=vector(a[0]),order=list(a[2]).map(Number),n=norm(v,list(a[1]),order),colors=new Map(v.tints);
   assert.equal(W(resolvedMaterialHDRNorm(order.map(k=>colors.get(k)))),a[5]);
   assert.equal(W(n.partial),a[3]);assert.equal(W(n.total),a[4]);
  }else if(op==="G"){
   // Compare observed native gate registers, not a reconstructed target.
   const max=D(a[0]),threshold=D(a[1]);
   assert.equal(threshold,.0036);
   const done=max<=threshold&&(D(a[2])<=0||D(a[3])<=D(a[2]));
   assert.equal(done,a[4]==="1");normalFinish+=+done;
  }else if(op==="P"){
   // Zero integration ticks: replay actual captured post-tick vectors.
   const [target,position,velocity,acceleration]=a.slice(0,4).map(vector);
   const order=(s,t)=>({styles:list(s),tints:list(t).map(Number)});
   const unused={styles:[],tints:[]};
   const state={...resolvedMaterialSpringZero(),position,velocity,acceleration};
   const q=resolvedMaterialSpringAdvance(state,{response:D(a[8]),dampingFraction:D(a[9]),blendDuration:D(a[10])},target,0,{velocity:order(a[4],a[5]),acceleration:order(a[6],a[7]),tolerance:unused,residual:unused});
   assert.equal(q.finished,false);assert.equal(words(q.position),words(position));assert.equal(words(q.velocity),words(velocity));assert.equal(words(q.acceleration),words(acceleration));
  }
 }
 assert.deepEqual(counts,{A:142,S:125,N:102,G:50,P:17});
 assert.equal(normalFinish,1);
});
