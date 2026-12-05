import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {decodeNativeSdfPrefix,nativeSdfField,nativeSdfAirPoint,half} from '../../web/native-field.mjs';
import {decodeAirNoBleedUniforms} from '../../web/air-uniforms.mjs';
import {evaluateAirNoBleed} from '../../web/air-optics.mjs';
const dir=new URL('../../evidence/qualification/native-sdf-mesh-v1/',import.meta.url);
const bytes=n=>readFileSync(new URL(n,dir));
const rows=JSON.parse(gunzipSync(bytes('fragment-replay.json.gz')));
const cases=new Map(JSON.parse(bytes('raster-cases.json')).map(c=>[c.name,c]));
const base=readFileSync(new URL('../../evidence/oracle/model/primary_evidence/target_gpu/direct_samples/base_uniform.bin',import.meta.url));
const materials=[base,bytes('shadow-template.bin')].map(b=>decodeAirNoBleedUniforms(b,{layout:'sdf272',edr:1}));
const seeds=[[.25,.5,.75,1],[.75,.125,.375,1]];
const stats={};let skipped=0;
for(const [name,i,p,v,q,...actual] of rows){
 const c=cases.get(name),shadow=c.shadow,mode=shadow?'negative':'positive';
 const u=materials[+shadow],prefix=decodeNativeSdfPrefix(Buffer.from(p,'hex'));
 const a=stats[name]??={mode,pixels:0,nonzero:0,partial:0,fullyOpaque:0,seedChanged:0,candidates:{}};
 const x=i%c.width,y=Math.floor(i/c.width);
 const ds=q.map(p=>nativeSdfField(prefix,p.slice(0,2)).distance);
 a.pixels++;a.nonzero+=actual[0][3]!==0;a.partial+=actual[0][3]>0&&actual[0][3]<1;a.fullyOpaque+=actual[0][3]===1;a.seedChanged+=actual[0].some((v,k)=>v!==actual[1][k]);
 for(const kind of ['real-fine','real-coarse','half-distance-fine','half-distance-coarse']){
  const h=kind.startsWith('half'),d=h?ds.map(half):ds,fine=kind.endsWith('fine'),j=fine?(y%2)*2:0,k=fine?x%2:0;
  const dx=d[j+1]-d[j],dy=d[k+2]-d[k],width=h?half(Math.abs(half(dx))+Math.abs(half(dy))):Math.abs(dx)+Math.abs(dy);
  const point=nativeSdfAirPoint(prefix,{position:v.slice(0,2),uv:v.slice(2),fwidth:width,shadowOffset:u.shadowOffset});
  const s=a.candidates[kind]??={lanes:0,exactHalf:0,maxAbsMicro:0,interiorLanes:0,interiorExact:0};
  for(let seed=0;seed<2;seed++){
   const pred=evaluateAirNoBleed(point,u,()=>seeds[seed]).rgba;
   for(let l=0;l<4;l++){
    const v=half(pred[l]),actualLane=actual[seed][l];assert.ok(Number.isFinite(v)&&Number.isFinite(actualLane));
    s.lanes++;s.exactHalf+=v===actualLane;s.maxAbsMicro=Math.max(s.maxAbsMicro,Math.ceil(Math.abs(v-actualLane)*1e6));
    if(!shadow&&(point.coverage===0||point.coverage===1)){s.interiorLanes++;s.interiorExact+=v===actualLane;}
   }
  }
 }
}
assert.ok(rows.length>1000&&Object.values(stats).some(r=>r.mode==='negative'&&r.nonzero>0)&&Object.values(stats).some(r=>r.mode==='positive'&&r.partial>0&&r.seedChanged>0));
const report={schema:'lp26-native-sdf-fragment-comparison-v1',scope:'Independent continuous AIR-derived SDF and no-bleed optical evaluator with explicit fine/coarse candidate footprint. Measured errors are residuals, not tolerances or proof of native finite semantics.',rows:rows.length,stats,sourceSHA256:createHash('sha256').update(readFileSync(new URL(import.meta.url))).digest('hex'),inputSHA256:createHash('sha256').update(gunzipSync(bytes('fragment-replay.json.gz'))).digest('hex')};
if(process.argv.includes('--write'))writeFileSync(new URL('fragment-receipt.json',dir),JSON.stringify(report,null,2)+'\n');
else assert.deepEqual(report,JSON.parse(bytes('fragment-receipt.json')));
console.log(JSON.stringify(report));
