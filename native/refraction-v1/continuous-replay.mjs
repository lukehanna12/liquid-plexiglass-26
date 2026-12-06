// Existing continuous production consumer, evaluated against actual target
// readbacks. Reference interpolation and quad width are explicitly ideal,
// not recovered hardware helper lanes. All mismatches retained.
import assert from "node:assert/strict";
import {readFileSync,writeFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {AirMipSource} from "../../web/air-mip-source.mjs";
import {decodeNativeSdfPrefix,nativeSdfField,nativeSdfAirPoint} from "../../web/native-field.mjs";
import {decodeAirNoBleedUniforms} from "../../web/air-uniforms.mjs";
import {evaluateAirBackground} from "../../web/air-optics.mjs";
import {binary16Bits,decodeBinary16} from "../../web/binary16.mjs";
const dir=new URL("../../evidence/qualification/native-refraction-v1/",import.meta.url);
const read=p=>readFileSync(new URL(p,dir));
const load=p=>JSON.parse(read(p));
const sourceCache=new Map();
function source(c){
 const key=c.sourceFiles.join("|");
 if(!sourceCache.has(key)){
  const levels=c.sourceFiles.map((p,l)=>{
   const b=read(p),width=c.sourceWidth>>l,height=c.sourceHeight>>l;
   return c.format==="half"?{width,height,words:Uint16Array.from({length:b.length/2},(_,i)=>b.readUInt16LE(i*2))}:{width,height,values:b};
  });
  sourceCache.set(key,c.format==="half"?AirMipSource.fromHalfWords(levels):AirMipSource.fromBGRA8Bytes(levels));
 }
 return sourceCache.get(key);
}
const report={};
for(const folder of ["","interventions/","active-handoff/"]){
 const cases=load(folder+"cases.json"),rows=JSON.parse(gunzipSync(read(folder+"readbacks.json.gz")));
 assert.equal(cases.length,rows.length);
 const stats={},differing=createHash("sha256");
 for(let i=0;i<cases.length;i++){
  const c=cases[i],r=rows[i];assert.equal(c.name,r.name);
  const raw=Buffer.from(r.first??r.hex,"hex"),binding=Buffer.from(c.uniform,"hex");
  const prefix=decodeNativeSdfPrefix(binding),u=decodeAirNoBleedUniforms(binding,{layout:"sdf272",edr:1}),s=source(c);
  const group=folder?folder==="active-handoff/"?(c.activeOuter?"active":"disabled"):c.name.split("-").slice(0,1).join("-"):c.format==="bgra8"?"rebound":c.name.split("-")[0];
  const st=stats[group]??={cases:0,words:0,exact:0,maxAbs:0};st.cases++;
  const at=(x,y,k)=>{
   const tx=(x+.5)/64,ty=(y+.5)/4,v=c.vertices;
   return v[k]+(v[8+k]-v[k])*tx+(v[24+k]-v[k])*ty;
  };
  const pos=(x,y)=>[at(x,y,4),at(x,y,5)];
  const dist=(x,y)=>prefix.mode<0?0:nativeSdfField(prefix,pos(x,y)).distance;
  for(let y=0;y<4;y++)for(let x=0;x<64;x++){
   const x0=x&~1,y0=y&~1;
   const fwidth=Math.abs(dist(x0+1,y)-dist(x0,y))+Math.abs(dist(x,y0+1)-dist(x,y0));
   const p=nativeSdfAirPoint(prefix,{position:pos(x,y),uv:[at(x,y,6),at(x,y,7)],fwidth,shadowOffset:u.shadowOffset});
   const out=evaluateAirBackground(p,u,(uv,lod)=>s.sample(uv,lod)).rgba;
   for(let k=0;k<4;k++){
    const j=4*(y*64+x)+k,a=raw.readUInt16LE(j*2),b=binary16Bits(out[k]);
    assert.ok(Number.isFinite(decodeBinary16(a))&&Number.isFinite(decodeBinary16(b)));
    st.words++;st.exact+=Number(a===b);st.maxAbs=Math.max(st.maxAbs,Math.abs(decodeBinary16(a)-decodeBinary16(b)));
    if(a!==b)differing.update(JSON.stringify([c.name,j,a,b])+"\n");
   }
  }
 }
 report[folder||"original"]={groups:stats,residualSHA256:differing.digest("hex")};
}
const path=new URL("continuous-replay.json",dir);
if(process.argv.includes("--write"))writeFileSync(path,JSON.stringify(report,null,2)+"\n");
else assert.deepEqual(report,JSON.parse(readFileSync(path)));
console.log(JSON.stringify(report));
