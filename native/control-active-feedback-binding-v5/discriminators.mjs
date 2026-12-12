import assert from "node:assert/strict";
import {nativeBackdropLuma} from "../../web/backdrop-feedback.mjs";
import {nativeLumaNotification} from "../../web/api-core.mjs";
import {binary16Bits,decodeBinary16} from "../../web/binary16.mjs";
import {standaloneDisplayConversion,decodeSRGB,encodeSRGB,halfTowardZeroBits} from "../../web/output-color.mjs";
const moduleIDs={DesignLibrary:"4A4E8FA7-6AC3-3D6B-B377-FD39089726BA",QuartzCore:"C57B87A6-283C-3588-87EF-145BBEE8E257",SwiftUICore:"A8FC6D2D-DFE9-3557-A734-7F2B231F8C97"};
const word=x=>Buffer.from(x.word,"hex").readFloatLE(0);
export function discriminate(fresh,persistent,screen,ties,near,neutral){
 const screenMap=new Map(screen.rows.map(r=>[JSON.stringify(r.rgb),r.conversions.screen.default]));
 function measure(corpus){
  let stages=0,checkpoints=0,delegates=0,observers=0,delivered=0,fp=0,byte=0,both=0,neither=0,screenFP=0;
  const out=new Map();
  for(const [key,{graphs,trace}] of Object.entries(corpus)){
   assert.deepEqual(trace.modules,moduleIDs);assert.deepEqual(trace.errors,[]);
   const samples=graphs.filter(g=>g.kind==="sample"||g.kind==="graph");
   const byPhase=new Map();
   for(const g of samples){if(!byPhase.has(g.stage))byPhase.set(g.stage,[]);byPhase.get(g.stage).push(g);}
   const rows=trace.rows;const observed=new Map();
   assert.equal(rows.filter(x=>x.site==="marker").length,byPhase.size);
   assert.equal(rows.filter(x=>x.site==="checkpoint").length,samples.length);
   assert.ok(rows.every(x=>["marker","checkpoint","delegate","observer"].includes(x.site)));
   for(const [phase,gs] of byPhase){
    assert.equal(gs.length,2);stages++;checkpoints+=2;assert.deepEqual(gs[0].rgb,gs[1].rgb);
    const ds=rows.filter(x=>x.phase===phase&&x.site==="delegate"),os=rows.filter(x=>x.phase===phase&&x.site==="observer");
    delegates+=ds.length;observers+=os.length;
    if(!ds.length)continue;
    const v=word(ds.at(-1));delivered++;
    assert.ok(Number.isInteger(v*64)&&v>=0&&v<=1);
    const c=standaloneDisplayConversion([...gs[0].rgb,1]);
    const rgb8=c.slice(0,3).reverse().map(x=>Math.round(Math.min(1,Math.max(0,x))*255));
    const a=nativeLumaNotification(nativeBackdropLuma({kind:"rgba-sums",rgba:c.map(x=>Math.max(0,x)),scale:1}))===v;
    const b=nativeLumaNotification(nativeBackdropLuma({kind:"bgra8",bgra:[...rgb8,255]}))===v;
    const s=screenMap.get(JSON.stringify(gs[0].rgb));assert.ok(s);
    screenFP+=Number(nativeLumaNotification(nativeBackdropLuma({kind:"rgba-sums",rgba:s.map(x=>Math.max(0,x)),scale:1}))===v);
    fp+=Number(a);byte+=Number(b);both+=Number(a&&b);neither+=Number(!a&&!b);
    observed.set(JSON.stringify(gs[0].rgb),v);
   }
   out.set(key,observed);
  }
  return {counts:{stages,checkpoints,delegates,observers,delivered,fp,byte,both,neither,screenFP},out};
 }
 const a=measure(fresh),b=measure(persistent);
 let shared=0,freshShared=0;
 const [toggle,segment]=[...b.out.entries()].filter(([k])=>k.includes("toggle")||k.includes("segmented")).map(([,v])=>v);
 for(const [k,v] of toggle){assert.equal(segment.get(k),v);shared++;}
 for(const [route,colors] of b.out)for(const [k,v] of a.out.get(route)??[]){assert.equal(colors.get(k),v);freshShared++;}
 const R={mini:16,small:18,regular:20,large:24};
 function roundStats(corpus){
  let n=0,up=0,even=0,down=0;
  for(const samples of Object.values(corpus))for(const g of samples.filter(x=>x.kind==="sample")){
   const w=g.width,r=R[g.size],v=g.value,blend=Math.min(1,50*v,50*(1-v));
   const width=(1-blend)*w*v+blend*((w-r)*v+r/2),edge=2*(g.rtl?w-width:width),i=Math.floor(edge),d=edge-i;
   const actual=g.graph.find(x=>x.path==="0/1/0/0/1").frame[2];
   const project=x=>g.rtl?w-x/2:x/2;
   n++;up+=Number(project(Math.floor(edge+.5))===actual);even+=Number(project(i+Number(d>.5||(d===.5&&i%2!==0)))===actual);down+=Number(project(i)===actual);
  }
  return {n,up,even,down};
 }
 const t=roundStats(ties),u=roundStats(near);
 assert.equal(shared,32);assert.equal(freshShared,36);
 assert.deepEqual([a.counts.stages,a.counts.checkpoints,a.counts.delegates,a.counts.observers,a.counts.delivered,a.counts.fp,a.counts.byte,a.counts.both,a.counts.neither],[160,320,329,69,69,59,45,36,1]);
 assert.deepEqual([b.counts.stages,b.counts.delivered,b.counts.fp,b.counts.screenFP],[88,88,80,80]);
 assert.deepEqual(t,{n:1112,up:1112,even:556,down:0});assert.equal(u.n,504);assert.equal(u.up,495);
 const neutralResults=[],neutralMaps=[];
 const half=x=>decodeBinary16(binary16Bits(x)),trunc=x=>decodeBinary16(halfTowardZeroBits(x));
 const formatCandidates={direct:x=>x,half,halfTrunc:trunc,linearHalf:x=>encodeSRGB(half(decodeSRGB(x))),linearHalfTrunc:x=>encodeSRGB(trunc(decodeSRGB(x))),unorm8:x=>Math.round(x*255)/255,unorm10:x=>Math.round(x*1023)/1023,unorm16:x=>Math.round(x*65535)/65535,xr10:x=>Math.max(0,Math.min(1,(Math.round(x*510+384)-384)/510))};
 for(const [key,{graphs,trace}] of Object.entries(neutral)){
  assert.deepEqual(trace.modules,moduleIDs);assert.deepEqual(trace.errors,[]);
  const samples=graphs.filter(g=>g.checkpoint===1),ds=new Map(trace.rows.filter(x=>x.site==="delegate").map(x=>[x.phase,word(x)]));
  const counts=[0,0,0,0,0],formatCounts=Object.fromEntries(Object.keys(formatCandidates).map(k=>[k,0]));
  assert.equal(samples.length,26);assert.equal(ds.size,26);
  for(const g of samples){
   const v=ds.get(g.stage),c=standaloneDisplayConversion([...g.rgb,1]),rgb8=c.slice(0,3).reverse().map(x=>Math.round(Math.min(1,Math.max(0,x))*255));
   const candidates=[nativeLumaNotification(g.level),nativeLumaNotification(nativeBackdropLuma({kind:"rgba-sums",rgba:c.map(x=>Math.max(0,x)),scale:1})),nativeLumaNotification(nativeBackdropLuma({kind:"bgra8",bgra:[...rgb8,255]})),nativeLumaNotification(Math.round(g.level*255)/255),nativeLumaNotification(nativeBackdropLuma({kind:"rgba-sums",rgba:g.p3.map(x=>Math.max(0,x)),scale:1}))];
   candidates.forEach((x,i)=>counts[i]+=Number(x===v));
   for(const [k,fn] of Object.entries(formatCandidates))formatCounts[k]+=Number(nativeLumaNotification(Math.min(1,Math.max(0,fn(g.level))))===v);
  }
  assert.deepEqual(counts,[20,19,16,16,20]);
  assert.deepEqual(formatCounts,{direct:20,half:20,halfTrunc:20,linearHalf:19,linearHalfTrunc:16,unorm8:16,unorm10:19,unorm16:19,xr10:20});
  neutralMaps.push([...ds]);
  neutralResults.push({key,stages:26,delivered:26,direct:counts[0],standaloneP3:counts[1],bgra8:counts[2],gray8:counts[3],nativeP3:counts[4],formatCounts});
 }
 assert.equal(neutralMaps.length,2);assert.deepEqual(neutralMaps[0],neutralMaps[1]);
 return {fresh:a.counts,persistent:b.counts,shared,freshShared,ties:t,near:u,neutral:neutralResults,neutralShared:26};
}
