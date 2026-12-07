import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {nativeBackdropLuma as luma,nativeBackdropScheme as scheme,nativeBackdropSpring as spring,nativeBackdropFace as face,nativeRegularBackdropFeedback as feedback} from '../web/index.mjs';
const root=new URL('../evidence/qualification/backdrop-feedback/',import.meta.url);
const read=p=>readFileSync(new URL(p,root));
const trace=JSON.parse(read('native-traces.json'));
const f=x=>Buffer.from(x.match(/../g).reverse().join(''),'hex').readFloatLE();
const word=x=>{const b=Buffer.alloc(4);b.writeFloatBE(x);return b.toString('hex')};
test('three resolved luma callback arithmetic paths match independently compiled ARM reference',()=>{
 let count=0;
 for(const line of read('arithmetic.tsv').toString().trim().split('\n')){
  const [t,...a]=line.split(' '),expected=a.pop();
  const input=t==='b'?{kind:'bgra8',bgra:a.map(Number)}:t==='r'?{kind:'rgba-sums',rgba:a.slice(0,4).map(f),scale:f(a[4])}:{kind:'luma-alpha-tiles',scale:f(a[0]),tiles:Array.from({length:+a[1]},(_,i)=>a.slice(2+2*i,4+2*i).map(f))};
  assert.equal(word(luma(input)),expected,line);count++;
 }
 assert.equal(count,8448);
 assert.throws(()=>luma({kind:'luma-alpha-tiles',tiles:[[1,1]],scale:1}));
 assert.throws(()=>luma({kind:'rgba-sums',rgba:[-1,0,0,1],scale:1}));
});
test('native observer and hysteresis selection traces',()=>{
 for(const [p,h] of Object.entries(trace.sourceSHA256))assert.equal(createHash('sha256').update(read(p)).digest('hex'),h);
 const d=trace.join.rows.find(r=>r.site==='delegate'),o=trace.join.rows.find(r=>r.site==='observer');
 assert.equal(d.word,o.word);assert.equal(o.optionalTag,0);
 let count=0;
 for(const run of trace.branchRuns){
  let selected,current;
  for(const r of run.rows){
   if(r.site==='selection'){selected=r;current=undefined;}
   if(r.site==='low'||r.site==='high')current=Number.parseInt(r.schemeByte,16);
   if(r.site==='return'){
    const output=Number.parseInt(r.schemeByte,16);
    assert.equal(scheme(run.context,(current??output)?'dark':'light',Buffer.from(selected.luminance,'hex').readFloatLE()),output?'dark':'light');count++;
   }
  }
 }
 assert.equal(count,24);
 for(const [ctx,lo,hi] of [['light',.2,.5],['dark',.6,.9]]){
  assert.equal(scheme(ctx,'light',Math.fround(lo)),'light');
  assert.equal(scheme(ctx,'dark',Math.fround(hi)),'dark');
 }
});
test('default native spring trajectory, bounded Float32 face reconstruction',()=>{
 let count=0,max=0,different=0;
 for(const run of trace.springRuns){
  let t=0,n,last;
  for(const row of run.rows){
   if(row.site==='observer')n=f(row.word.slice(2).padStart(8,'0'));
   if(row.site==='spring'){t=row.time;const b=Buffer.from(row.parameters,'hex');assert.deepEqual([0,8,16].map(i=>b.readDoubleLE(i)),[.5,1,0]);}
   if(row.site==='descriptor'&&n!==undefined){
    const a=feedback(run.initial,n,run.scheme,t),b=Buffer.from(row.descriptor,'hex'),v=Array.from({length:8},(_,i)=>b.readFloatLE(4*i));
    for(const e of [Math.abs(a.face.black-v[1]),Math.abs(a.face.white-v[2]),Math.abs(a.face.fill[3]-v[7])]){max=Math.max(max,e);different+=+(e!==0);}
    assert.equal(a.face.saturation,v[3]);last=a;count++;
   }
  }
  assert.ok(last.settled);assert.equal(last.luminance,last.target);
 }
 assert.equal(count,90);assert.ok(max<=9e-8);assert.equal(different,45);
 const s={position:0,velocity:0,acceleration:0,time:0},a=spring(s,1,.1),b=spring(spring(s,1,.05),1,.1);
 assert.deepEqual(a,b);
 assert.throws(()=>feedback(1,.1,'light',.1));
 assert.throws(()=>feedback(1,.125,'light',.1));
 assert.equal(face(0,'dark').black,Math.fround(.1));
});

test('existing Float32 feedback recurrence replays native causal scalar drift increments',()=>{
 const lines=readFileSync(new URL('../evidence/qualification/native-vector-dispatch/scalar-recurrence.tsv',import.meta.url),'utf8').trim().split('\n');
 for(const line of lines){
  const [target,elapsed,expected]=line.split(' ');
  assert.equal(word(feedback(1,+target,'light',+elapsed).luminance),expected,line);
 }
 assert.equal(lines.length,8);
});

test('native complete scalar spring state and terminal branch replay',()=>{
 const text=readFileSync(new URL('../evidence/qualification/native-spring-state/scalar-completion.tsv',import.meta.url),'utf8');
 let count=0;
 for(const line of text.trim().split('\n')){
  const [target,time,expected,settled]=line.split(' ');
  const q=feedback(1,+target,'light',+time);
  assert.equal(word(q.luminance),expected,line);assert.equal(q.settled,settled==='1',line);count++;
 }
 assert.equal(count,26);
});
test('native resolved scalar completion boundary and response coefficient arithmetic',async()=>{
 const {resolvedScalarSpringFinished:finish,resolvedSpringCoefficients:coeff}=await import('../web/backdrop-feedback.mjs');
 const root=new URL('../evidence/qualification/native-spring-state/',import.meta.url);
 const rows=readFileSync(new URL('scalar-boundaries.tsv',root),'utf8').trim().split('\n');
 for(const line of rows){
  const [d,p,v,a,e]=line.split(' ');
  assert.equal(finish(...[d,p,v,a].map(x=>Buffer.from(x,'hex').readFloatBE())),e==='1',line);
 }
 assert.equal(rows.length,4102);
 const cases=readFileSync(new URL('spring-coefficients.tsv',root),'utf8').trim().split('\n');
 const doubleWord=x=>{const b=Buffer.alloc(8);b.writeDoubleLE(x);return b.toString('hex')};
 for(const line of cases){
  const vals=line.split(' '),[response,k]=vals.splice(6);
  const a=coeff(...vals.map(Number));
  assert.equal(doubleWord(a.response),response,line);assert.equal(doubleWord(a.stiffness),k,line);
 }
 assert.equal(cases.length,42);
 assert.equal(coeff(.005,.65).stiffness,44999.99999999999);
 assert.equal(coeff(0,1).stiffness,44999.99999999999);
 assert.equal(coeff(.3,1,.2,.2,1,0).response,.5);
 assert.equal(coeff(.3,1,.2,.2,1,2).response,.3);
 assert.throws(()=>coeff(NaN,1));
});
