import {readFileSync} from "node:fs";
export function temporalFrameFixture(strengthening=false){
 const path=strengthening?"native-animation-strengthening-v1/frames.json":"native-temporal-frame-v1/fixture.json";
 return JSON.parse(readFileSync(new URL("../evidence/qualification/"+path,import.meta.url),"utf8"));
}
// Serializable fixture inputs, shared only by test orchestration, not
// implementation arithmetic. In a browser supply the parsed JSON.
export async function replayTemporalFrames(fixture,api,backend){
 const {AirMipSource,Glass,glassEffect,resolvedTemporalZero,renderResolvedTemporalFrame,binary16Bits}=api;
 const decode=s=>Uint8Array.from(s.match(/../g).map(v=>parseInt(v,16)));
 const words=s=>{const b=decode(s),d=new DataView(b.buffer);return Array.from({length:b.length/2},(_,i)=>d.getUint16(i*2,true));};
 const word=v=>{const d=new DataView(new ArrayBuffer(8));d.setFloat64(0,v,false);return d.getBigUint64(0,false).toString(16).padStart(16,"0");};
 const number=s=>{const d=new DataView(new ArrayBuffer(8));d.setBigUint64(0,BigInt("0x"+s));return d.getFloat64(0);};
 const compare=(v,w,analytic=false)=>w===null?v===null:v!==null&&(analytic?Math.abs(v-number(w))<=2e-12*Math.max(1,Math.abs(number(w))):word(v)===w);
 const expected=new Map(fixture.expected.map(x=>[x.name,x.stages]));
 const residuals=[],stats={sequences:0,frames:0,words:0,sourceChanges:0,currentCaptures:0,positionChanges:0,finished:0,logical:0};
 for(const seq of fixture.sequences){
  const surface=glassEffect({rect:[0,0,64,4],glass:Glass.regular}),view={width:64,height:4,density:1,samples:1};
  const sources=seq.sources.map(n=>AirMipSource.fromHalfWords([{width:32,height:32,words:fixture.sourceWords[n]}]));
  const stages=seq.stages.map(s=>{
   const mapping={rect:[0,0,64,4],sdfRect:[s.vertices[4],s.vertices[5],s.vertices[12],s.vertices[21]]};
   if(["vibrant","backdrop","highlight","mask"].includes(s.kind))return {kind:s.kind,uniform:Uint16Array.from(words(s.uniform)),normal:[s.prefix[4],s.prefix[6]],mapping,coverage:s.coverage,scissor:s.scissor};
   return {bytes:decode(s.uniform),edrWord:binary16Bits(s.edr),bleedPositive:s.kind==="foreground"?null:s.bleed,mapping,scissor:s.scissor,...(s.captureBase?{captureCurrent:{base:s.captureBase}}:{sourceIndex:0})};
  });
  let state=resolvedTemporalZero();
  for(const f of seq.frames){
   const previous=state;
   const r=await renderResolvedTemporalFrame(surface,sources[f.generation%2],view,{state,time:f.time,visit:f.visit,sourceGeneration:f.generation,sourceRect:[-96,-14,256,32],backend,finiteSpatial:{initial:Uint16Array.from(seq.initials[f.generation%2]),stages,retainStages:true},tracks:seq.tracks});
   state=r.state;
   if(r.backend!==backend||r.reusedPriorFrame||r.sourceChanged!==(previous.sourceGeneration!==f.generation)||r.positionChanged!==(previous.position!==state.position)||state.sourceGeneration!==f.generation||r.currentCaptures!==1)throw Error("Frame resource state mismatch "+f.name);
   if(!compare(state.position,f.position,f.sample?.analytic)||state.logicalComplete!==f.logical||state.finished!==f.finished||state.stack.cycle!==f.cycle||word(state.stack.start)!==f.repeatStart)throw Error("Resolved time mismatch "+f.name+" "+word(state.position)+" vs "+f.position);
   if(f.sample){const h=f.sample;if(state.animationID!==h.animationID||state.sampleAnimationID!==h.animationID||!compare(state.sampleTime,h.time)||!compare(state.childTime,h.childTime)||!compare(state.childPosition,h.childPosition,h.analytic)||!compare(state.sampledPosition,h.sampledPosition,h.analytic)||!compare(state.velocity,h.velocity)||state.velocitySingular!==h.singular)throw Error("Animation handoff mismatch "+f.name);}
   for(let i=0;i<stages.length;i++){
    const want=words(expected.get(f.name)[i]),got=r.stageWords[i];
    if(got.length!==want.length)throw Error("Stage length");
    for(let j=0;j<want.length;j++)if(got[j]!==want[j])residuals.push([f.name,i,j,got[j],want[j]]);
    stats.words+=want.length;
   }
   const final=words(expected.get(f.name).at(-1));if(final.some((v,i)=>binary16Bits(r.rgba[i])!==v))throw Error("Final frame mismatch "+f.name);
   stats.frames++;stats.sourceChanges+=r.sourceChanged;stats.currentCaptures+=r.currentCaptures;stats.positionChanges+=r.positionChanged;stats.finished+=state.finished;stats.logical+=state.logicalComplete;
  }
  stats.sequences++;
 }
 return {stats,residuals};
}
