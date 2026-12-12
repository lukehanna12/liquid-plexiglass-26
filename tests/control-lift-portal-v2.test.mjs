import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {liftForegroundWords,renderNativeControlFrame,nativeControlState as state,advanceNativeControl as advance,nativeControlLayout as layout,nativeControlOptics} from "../web/native-controls.mjs";
import {AirMipSource} from "../web/air-mip-source.mjs";
const dir=new URL("../evidence/qualification/control-lift-portal-v2/",import.meta.url);
const evidence=JSON.parse(readFileSync(new URL("crops.json",dir))),text=readFileSync(new URL("crops.tsv",dir),"utf8");
const hash=b=>createHash("sha256").update(b).digest("hex");
const words=s=>{const b=Buffer.from(s,"hex");return Uint16Array.from({length:b.length/2},(_,i)=>b.readUInt16LE(2*i));};
test("exact retained native direct and clamped masked foreground source words",()=>{
 assert.equal(hash(text),evidence.wordsSHA256);
 const rows=text.trim().split("\n");assert.equal(rows.length,evidence.cases.length);assert.equal(rows.length,19);
 let copied=0,masked=0,direct=0;
 for(let i=0;i<rows.length;i++){
  const [name,x,y,w,h,width,height,input,output]=rows[i].split("\t"),e=evidence.cases[i],rect=[x,y,w,h].map(Number),ww=Number(width),hh=Number(height);
  assert.equal(name,e.name);assert.deepEqual(rect,e.rect);
  assert.equal(hash(Buffer.from(input,"hex")),e.inputWordsSHA256);assert.equal(hash(Buffer.from(output,"hex")),e.outputWordsSHA256);
  const source=words(input),expected=words(output);
  assert.deepEqual(liftForegroundWords(rect,ww,hh,source),expected,name);
  assert.deepEqual(source,words(input),"owned input not mutated");
  assert.equal(rect.every(Number.isInteger),e.direct);
  copied+=e.copyChannels;masked+=e.maskChannels;direct+=Number(e.direct);
 }
 assert.equal(copied,48216);assert.equal(masked,42216);assert.equal(direct,3);
});
test("crop producer rejects unqualified geometry and nonfinite half words",()=>{
 const w=new Uint16Array(4*3*4);w.fill(0x3c00);
 assert.throws(()=>liftForegroundWords([.25,0,2,2],4,3,w));
 assert.throws(()=>liftForegroundWords([0,0,5,2],4,3,w));
 const bad=w.slice();bad[0]=0x7c00;assert.throws(()=>liftForegroundWords([0,0,2,2],4,3,bad));
 const out=liftForegroundWords([.5,0,2,2],4,3,w);
 assert.deepEqual([...out.slice(0,16)],[0x3800,0x3800,0x3800,0x3800,0x3c00,0x3c00,0x3c00,0x3c00,0x3800,0x3800,0x3800,0x3800,0,0,0,0]);
});
test("settled lifted slider recaptures composition without final viewport dependence",async()=>{
 const src={source:new AirMipSource([{width:2,height:2,values:[.1,.2,.3,1,.8,.4,.1,1,.3,.6,.2,1,.6,.2,.7,1]}]),sourceRect:[0,0,240,80],edr:1};
 for(const scheme of ["light","dark"]){
  const s=advance(state("slider",{value:.5,scheme,reduceMotion:true}),"down",0,{position:.5,thumb:true}),l=layout(s,{rect:[0,30,180,16],time:.5,windowActive:true});
  assert.equal(l.glass[0].opacity,1);assert.deepEqual(l.glass[0].rect,[77.5,28,25,20]);
  const override=nativeControlOptics("slider-thumb",scheme,{sourceRect:src.sourceRect,pressed:true,edr:1,size:[25,20]});
  const v={origin:[77,28],width:26,height:20,samples:1};
  const a=await renderNativeControlFrame(l,null,v,{backend:"cpu",source:src}),b=await renderNativeControlFrame(l,null,v,{backend:"cpu",source:src,bindings:{"slider-thumb":override}});
  assert.ok(a.some((x,i)=>Math.abs(x-b[i])>1e-4),"new default differs from explicit historical source");
  assert.ok(a.every(Number.isFinite));
  const x=78.5,y=36.5,k=(8*26+1)*4;
  const z=await renderNativeControlFrame(l,null,{origin:[x-.5e-6,y-.5e-6],width:1,height:1,magnification:1e6,samples:1},{backend:"cpu",source:src});
  assert.ok(z.every((v,i)=>Math.abs(v-a[k+i])<1e-6),"same logical coordinate at 1e6 magnification");
 }
});
test("active toolbar default selects the observed complete background uniform descriptor",async()=>{
 const {decodeAirNoBleedUniforms}=await import("../web/air-uniforms.mjs");
 const proof=JSON.parse(readFileSync(new URL("toolbar.json",dir))),tsv=readFileSync(new URL("toolbar.tsv",dir),"utf8");
 assert.equal(hash(tsv),proof.wordsSHA256);
 let count=0;
 for(const line of tsv.trim().split("\n")){
  const [name,w,h,tw,th,hex]=line.split("\t"),size=[+w,+h],sr=[0,0,+tw*2,+th*2],scheme=name.includes("dark")?"dark":"light";
  const b=Uint8Array.from(Buffer.from(hex,"hex")),actual=decodeAirNoBleedUniforms(b,{layout:"sdf264",edr:1});
  const u=nativeControlOptics("toolbar-wrapper",scheme,{size,sourceRect:sr}).uniforms;
  for(const k of Object.keys(actual)){
   if(k==="displacementMatrix"){assert.deepEqual(u[k].map(Math.fround),actual[k]);continue;}
   if(k==="shadowOffset"){assert.ok(u[k].every((v,i)=>v===actual[k][i]));continue;}
   assert.deepEqual(u[k],actual[k],name+":"+k);
  }
  const inactive=nativeControlOptics("toolbar-wrapper",scheme,{size,sourceRect:sr,windowActive:false}).uniforms;
  assert.equal(inactive.blurWord,Math.fround(.2666666805744171));
  assert.notDeepEqual(inactive.shadowRows,u.shadowRows);
  const explicit=nativeControlOptics("toolbar-wrapper",scheme,{size,sourceRect:sr,selectedSurfaceScale:.25}).uniforms;
  assert.equal(explicit.blurWord,inactive.blurWord);
  count++;
 }
 assert.equal(count,proof.cases.reduce((s,c)=>s+c.bindings.length,0));assert.ok(count>=36);
});
