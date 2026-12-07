import assert from 'node:assert/strict';
import {
 resolvedAnimationStackClock as clock,resolvedAnimationStackZero as zero,resolvedAnimationStackAdvance as advance,
 resolvedAnimationTraversal as traversal,resolvedAnimationSchedule as schedule,resolvedSpringZero as springZero,
 resolvedSpringAdvance as spring,resolvedCubicAnimation as cubic,resolvedCircularAnimation as circular,
 resolvedInterpolatingSpring as analytic
} from '../web/index.mjs';
const D=x=>Buffer.from(x,'hex').readDoubleBE();
const W=(x,k='scalar64')=>{const b=Buffer.alloc(k==='scalar32'?4:8);if(k==='scalar32')b.writeFloatBE(x);else b.writeDoubleBE(x);return b.toString('hex')};
const words=(xs,k)=>xs===null?'-':xs.map(x=>W(x,k)).join(',');
const bit=x=>x==='1';
const stack=x=>x.split(',').map(w=>{const [k,v,r]=w.split(':');if(k==='r')return {kind:'repeat',count:v==='-'?null:Number(v),autoreverses:bit(r)};return {kind:['delay','speed','logical'][Number(k)],value:D(v)}});
const fp={response:.5,dampingFraction:.8,blendDuration:.1};
const ap={mass:1,stiffness:150,damping:15,initialVelocity:.2};
function child(base,k,target,t,state,logical){
 if(base===2){const s=spring({...state,logicalComplete:logical},fp,target,t);return {position:s.finished?null:s.position,logical:s.logicalComplete,state:s}}
 if(base===3){const s=analytic(k,ap,target,t,logical);return {position:s.position,logical:s.logicalComplete,state}}
 const s=base===0?cubic(k,[0,0,1,1],.5,target,t):circular(k,'inOut',.5,target,t);
 return {position:s.position,logical,state};
}

const ident=x=>x==='0'?null:x;
const input=s=>{const [e,p,o,i,a,d]=s.split(',');return {eventID:Number(e),payload:p,values:[o,i],root:{animation:ident(a),disablesAnimations:bit(d)}}};
const desc=x=>[x.eventID,x.payload,...x.values,x.root.animation??'0',Number(x.root.disablesAnimations)].join(',');
const visits=xs=>xs.map(desc).join(';')||'-';
const checkpoint={kind:'checkpoint'};
function operations(policy,nilOuter,nilInner,values){
 const a=[checkpoint,{kind:'implicit',animation:nilOuter?null:'11',value:values[0]},checkpoint];
 if(policy===1||policy===2)a.push({kind:'explicit',animation:policy===1?'13':null});
 if(policy===3||policy===4)a.push({kind:'disable',value:policy===3});
 return [...a,checkpoint,checkpoint,{kind:'implicit',animation:nilInner?null:'12',value:values[1]},checkpoint];
}
export function replayTimeFixture(text,observe=()=>{}){
 let state,ws,duration,counter,base,k,target,ss,previous,policy,nilOuter,nilInner,pending;
 const counts={N:0,S:0,R:0,A:0,T:0,V:0,Q:0,W:0,D:0};
 for(const line of text.trim().split('\n')){
  const [op,...a]=line.split('	');counts[op]++;
  switch(op){
   case 'N':state=zero();duration=D(a[1]);ws=stack(a[2]);counter=0;break;
   case 'S':{
    const t=D(a[0]),c=clock(ws,state,t);
    assert.equal(W(c.time),a[1],line);assert.equal(c.logicalComplete,bit(a[2]));assert.equal(counter,Number(a[3]));
    assert.equal(c.delegatesVelocity,false);assert.equal(c.delegatesMerge,false);
    const r=advance('scalar64',ws,state,[2.5],t,c.time>duration?null:[2.5*c.time],c.logicalComplete||c.time>=.125);
    assert.equal(words(r.position,'scalar64'),a[4],line);assert.equal(r.state.logicalComplete,bit(a[5]),line);
    assert.equal(r.resetChild,bit(a[6]),line);assert.equal(W(r.state.start),a[7],line);assert.equal(r.state.cycle,Number(a[8]),line);
    assert.equal(r.velocity,null);state=r.state;counter=r.resetChild?0:counter+1;break;
   }
   case 'R':base=Number(a[0]);k=['scalar64','scalar32','pair64'][Number(a[1])];target=k==='pair64'?[1.25,-2.5,.125,9]:[2.5];ws=stack(a[3]);state=zero();ss=springZero(k);break;
   case 'A':{
    const t=D(a[0]),c=clock(ws,state,t),v=child(base,k,target,c.time,ss,c.logicalComplete),r=advance(k,ws,state,target,t,v.position,v.logical);
    if(base===3&&k!=='scalar32'&&a[1]!=='-'){assert.ok(r.position);a[1].split(',').map(D).forEach((x,i)=>assert.ok(Math.abs(r.position[i]-x)<=2e-12*Math.max(1,Math.abs(x)),line));}
    else assert.equal(words(r.position,k),a[1],line);
    assert.equal(r.state.logicalComplete,bit(a[2]),line);state=r.state;ss=r.resetChild?springZero(k):v.state;
    observe({base,k,target,position:r.position,expected:a[1]});break;
   }
   case 'T':previous=[];policy=Number(a[1]);nilOuter=bit(a[2]);nilInner=bit(a[3]);break;
   case 'V':{
    const x=input(a[0]),r=traversal(previous,x.root,x.eventID,operations(policy,nilOuter,nilInner,x.values));
    assert.equal(r.eventID,x.eventID);assert.deepEqual(r.values,x.values);
    assert.equal(r.checkpoints.map(s=>(s.animation??'0')+':'+Number(s.disablesAnimations)).join(','),a[1],line);previous=r.values;break;
   }
   case 'Q':pending=null;break;
   case 'W':{const r=schedule(pending,{kind:'write',input:input(a[0])});assert.equal(visits(r.visits),a[1],line);pending=r.pending;break;}
   case 'D':{const r=schedule(pending,{kind:'drain'});assert.equal(visits(r.visits),a[0],line);pending=r.pending;break;}
   default:assert.fail(line);
  }
 }
 return counts;
}
