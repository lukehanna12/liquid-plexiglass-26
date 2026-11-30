import assert from "node:assert/strict";
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {createHash} from "node:crypto";
import {PNG} from "pngjs";
const root="benchmark-output/capture";
const rows=JSON.parse(await readFile(root+"/scenes.json","utf8")).filter(c=>c.id==="regular-pill-light");
const sha=b=>createHash("sha256").update(b).digest("hex");
const report={target:"25F80 / Apple M2",scope:"Owned SwiftUI/CARenderer Metal target at 1x, sRGB BGRA8 normalized to top-left RGBA8. Not WindowServer, display-compositor or component-level equivalence.",density:1,replicates:2,exactGlassReplicates:true,sourceSHA256:sha(await readFile("native/OffscreenCapture.swift")),frames:[]};
assert.equal(rows.length,2);
await mkdir(root+"/native-offscreen-reference",{recursive:true});
for(const c of rows){
 const source=await readFile(root+"/"+c.source_raw);
 const file=(run,kind)=>readFile(root+"/native-offscreen-"+run+"/"+c.case+"-"+kind+"-1x.rgba");
 const [a,b,x,y]=await Promise.all([file("a","identity"),file("b","identity"),file("a","glass"),file("b","glass")]);
 const size=c.width*c.height*4;
 for(const frame of [a,b,x,y])assert.equal(frame.length,size);
 assert.deepEqual(a,source,"First identity must equal source exactly");
 assert.deepEqual(b,source,"Second identity must equal source exactly");
 const [left,top,width,height]=c.rect;
 let changed=0,outside=0,changedB=0,outsideB=0,replicateMismatch=0,maxReplicateCodeDelta=0;
 for(let i=0;i<size;i+=4){
  const px=(i/4)%c.width,py=Math.floor(i/4/c.width);
  let delta=0,deltaB=0;
  for(let k=0;k<4;k++){delta+=Math.abs(a[i+k]-x[i+k]);deltaB+=Math.abs(b[i+k]-y[i+k]);const diff=Math.abs(x[i+k]-y[i+k]);if(diff)replicateMismatch++;maxReplicateCodeDelta=Math.max(maxReplicateCodeDelta,diff);}
  assert.equal(x[i+3],255);assert.equal(y[i+3],255);
  if(delta>6){changed++;if(px<left||px>=left+width||py<top||py>=top+height)outside++;}
  if(deltaB>6){changedB++;if(px<left||px>=left+width||py<top||py>=top+height)outsideB++;}
 }
 assert.ok(changed>width*height*.8,"Observable native glass required");
 assert.equal(outside,0,"Native change outside intended lens");
 assert.ok(changedB>width*height*.8,"Second observable native glass required");
 assert.equal(outsideB,0);
 if(replicateMismatch)report.exactGlassReplicates=false;
 const png=PNG.sync.write({width:c.width,height:c.height,data:x});
 const pngB=PNG.sync.write({width:c.width,height:c.height,data:y});
 const fileName=c.case+"-a.png",fileB=c.case+"-b.png";
 await writeFile(root+"/native-offscreen-reference/"+fileName,png);
 await writeFile(root+"/native-offscreen-reference/"+fileB,pngB);
 report.frames.push({case:c.case,files:[fileName,fileB],width:c.width,height:c.height,roi:c.rect,sourceSHA256:c.source_sha256,identityRGBA256:sha(a),glassRGBA256:[sha(x),sha(y)],glassPNG256:[sha(png),sha(pngB)],changedPixels:[changed,changedB],changedOutsideROI:[outside,outsideB],replicateMismatch,maxReplicateCodeDelta});
}
await writeFile(root+"/native-offscreen-reference/report.json",JSON.stringify(report,null,2)+"\n");
console.log(JSON.stringify(report));
// Keep both measured witnesses even if the strict exact-replication gate fails.
if(!report.exactGlassReplicates)process.exitCode=1;
