// Target 25F80/M2 source-bound native material bindings. See evidence/qualification/shell-materials/receipt.json.
import {decodeAirBackgroundUniforms} from "./air-uniforms.mjs";
import {AirMipSource} from "./air-mip-source.mjs";
import {ContinuousScene,axisTerms} from "./sampling.mjs";
import {vibrantColorMatrix} from "./native-appearance.mjs";
const CAPTURED=Object.freeze({
 "notification-light": "00002c430000e44100000000000000000000803f00000000000000000000803f000000005ccb483e0000a041000000000000003b0000000000000000000000bb9a9919c2abaaaa3d000000000000807f000080bf000000bf0000803f00000000000000000000807f0000f0415555553d00000000000000c1000000000000807fd13a27b124a47b341faaea392aa47b3421aa26b1123b7b34bb3b4bba14ad333b7cb39d3616ad333b7cb34bba7b3c333bbd3d07b87eaa0000cab0523c83aa0000cbb007b8223e0000000000008fc2f53d003c0000000000000000000000000000003c00000000003c003c000000000000cd34000000000000003c0000003c0000003c000000000000",
 "notification-dark": "00002c430000e44100000000000000000000803f00000000000000000000803f000000005ccb483e0000a041000000000000003b0000000000000000000000bb9a9919c2abaaaa3d000000000000807f000080bf000000bf0000803f00000000000000000000807f0000f0415555553d00000000000000c1000000000000807f323b70b15fa43d2e76aa3e3a65a43d2e78aa6fb1763b3d2e263bb9b59ca80000ceae2439a0a80000ceaeb9b5b63b0000263bb9b59ca80000ceae2439a0a80000ceaeb9b5b63b00000000000000000000003c0000000000000000000000000000003c00000000003c00bc003c00000000cd34000000000000003c0000003c0000003c000000000000",
 "notification-subdued-light": "00002c430000e44100000000000000000000803f00000000000000000000803f000000005ccb483e0000a041000000000000003b0000000000000000000000bb9a9919c2abaaaa3d000000000000807f000080bf000000bf0000004000000000000000000000807f0000f0415555553d00000000000000c1000000000000807fb63a98b24ea57b34d6ab8d3954a57b34d8ab97b2093b7b34bb3b4bba14ad333b7cb39d3616ad333b7cb34bba7b3c333bbd3d07b87eaa0000cab0523c83aa0000cbb007b8223e0000000000008fc2f53d003c0000000000000000000000000000003c00000000003c003c000000000000b832000000000000003c0000003c0000003c000000000000",
 "notification-subdued-dark": "00002c430000e44100000000000000000000803f00000000000000000000803f000000005ccb483e0000a041000000000000003b0000000000000000000000bb9a9919c2abaaaa3d000000000000807f000080bf000000bf0000004000000000000000000000807f0000f0415555553d00000000000000c1000000000000807f473b5ab0fda2662a2ba9833a09a3662a2da959b07e3b662a263bb9b59ca80000ceae2439a0a80000ceaeb9b5b63b0000263bb9b59ca80000ceae2439a0a80000ceaeb9b5b63b00000000000000000000003c0000000000000000000000000000003c00000000003c00bc003c00000000b832000000000000003c0000003c0000003c000000000000",
 "dock-light": "00007a430000ec4100000000000000000000803f00000000000000000000803f0000000049d6283f0000c84100000000abaaaa3a0000000000000000000080bb000070c2cdcc4c3d000000000000807f000080bf000000bf0000804000000000000000000000807f000096423bbf763c00000000000000c1000000000000807fd13a27b124a47b341faaea392aa47b3421aa26b1123b7b34fc3b70b962ac003a76b22a3864ac003a77b26fb9873c003a2b3c1fb09da20000e6a89c3baba20000e8a81eb0453c000000000000cdcccc3d003c0000000000000000000000000000003c00000000003c003c0000000000006632000000000000003c0000003c0000003c000000000000",
 "dock-dark": "00007a430000ec4100000000000000000000803f00000000000000000000803f0000000049d6283f0000c84100000000abaaaa3a0000000000000000000080bb000070c2cdcc4c3d000000000000807f000080bf000000bf0000804000000000000000000000807f000096423bbf763c00000000000000c1000000000000807f323b70b15fa43d2e76aa3e3a65a43d2e78aa6fb1763b3d2efc3b70b962ac003a76b22a3864ac003a77b26fb9873c003a2b3c1fb09da20000e6a89c3baba20000e8a81eb0453c000000000000cdcccc3d003c0000000000000000000000000000003c00000000003c003c0000000000006632000000000000003c0000003c0000003c000000000000",
 "apps-light": "0000d3430040904300000000000000000000803f00000000000000000000803f00000000000000000000c041000000000000803a0000000000000000abaaaaba000070c2cdcc4c3d000000000000807f000080bf000000bfcdcccc3f00000000f6e88c42ac8b683c00009642377a4b3c00000000000000c1000000000000807f983817b498a66639ddac4f369da66639deac17b4fe386639bb3b4bba14ad333b7cb39d3616ad333b7cb34bba7b3c333bbd3d07b87eaa0000cab0523c83aa0000cbb007b8223e0000000000008fc2f53d003c0000000000000000000000000000003c00000000003c003c0000000000000000000000000000003c0000003c0000003c000000000000",
 "apps-dark": "0000d3430040904300000000000000000000803f00000000000000000000803f00000000000000000000c041000000000000803a0000000000000000abaaaaba000070c2cdcc4c3d000000000000807f000080bf000000bfcdcccc3f00000000f6e88c42ac8b683c00009642377a4b3c00000000000000c1000000000000807f893877b432a729304eadf03536a729304fad76b4fa382930263bb9b59ca80000ceae2439a0a80000ceaeb9b5b63b0000263bb9b59ca80000ceae2439a0a80000ceaeb9b5b63b00000000000000000000003c0000000000000000000000000000003c00000000003c00bc003c000000000000000000000000003c0000003c0000003c000000000000",
 "widget-light": "0000a4420000a44200000000000000000000803f00000000000000000000803f00000000000000000000c041000000000000003b0000000000000000000000bb000070c2cdcc4c3d000000000000807f000080bf000000bf0000004000000000000000000000807f0000964290c1793c00000000000000c1000000000000807fd13a27b124a47b341faaea392aa47b3421aa26b1123b7b34bb3b4bba14ad333b7cb39d3616ad333b7cb34bba7b3c333bbd3d07b87eaa0000cab0523c83aa0000cbb007b8223e0000000000008fc2f53d003c0000000000000000000000000000003c00000000003c003c0000000000000038000000000000003c0000003c0000003c000000000000",
 "widget-dark": "0000a4420000a44200000000000000000000803f00000000000000000000803f00000000000000000000c041000000000000003b0000000000000000000000bb000070c2cdcc4c3d000000000000807f000080bf000000bf0000004000000000000000000000807f0000964290c1793c00000000000000c1000000000000807f323b70b15fa43d2e76aa3e3a65a43d2e78aa6fb1763b3d2e263bb9b59ca80000ceae2439a0a80000ceaeb9b5b63b0000263bb9b59ca80000ceae2439a0a80000ceaeb9b5b63b00000000000000000000003c0000000000000000000000000000003c00000000003c00bc003c000000000038000000000000003c0000003c0000003c000000000000",
 "widget-subdued-light": "0000a4420000a44200000000000000000000803f00000000000000000000803f00000000000000000000c041000000000000003b0000000000000000000000bb000070c2cdcc4c3d000000000000807f000080bf000000bf0000804000000000000000000000807f0000964290c1793c00000000000000c1000000000000807fb63a98b24ea57b34d6ab8d3954a57b34d8ab97b2093b7b34bb3b4bba14ad333b7cb39d3616ad333b7cb34bba7b3c333bbd3d07b87eaa0000cab0523c83aa0000cbb007b8223e0000000000008fc2f53d003c0000000000000000000000000000003c00000000003c003c0000000000009a35000000000000003c0000003c0000003c000000000000",
 "widget-subdued-dark": "0000a4420000a44200000000000000000000803f00000000000000000000803f00000000000000000000c041000000000000003b0000000000000000000000bb000070c2cdcc4c3d000000000000807f000080bf000000bf0000804000000000000000000000807f0000964290c1793c00000000000000c1000000000000807f473b5ab0fda2662a2ba9833a09a3662a2da959b07e3b662a263bb9b59ca80000ceae2439a0a80000ceaeb9b5b63b0000263bb9b59ca80000ceae2439a0a80000ceaeb9b5b63b00000000000000000000003c0000000000000000000000000000003c00000000003c00bc003c000000009a35000000000000003c0000003c0000003c000000000000"
});
// The exact original bytes are returned defensively. The two dead infinities
// are normalized only in a working copy, because the portable decoder rejects
// inactive singular operands. Source transport remains explicit.
export function nativeShellMaterial(kind,scheme){
 const key=kind+"-"+scheme;if(!Object.hasOwn(CAPTURED,key))throw RangeError("Unknown native shell profile");
 const hex=CAPTURED[key];return Object.freeze({kind,scheme,layout:"sdf264",get bytes(){return Uint8Array.from(hex.match(/../g),x=>parseInt(x,16));}});
}
// The original displacement map is available for a host holding the matching
// native capture source; never infer the private source extent or feedback law.
export function nativeShellCapturedBinding(kind,scheme,edr=1){
 const capture=nativeShellMaterial(kind,scheme),raw=capture.bytes,bytes=raw.slice(),d=new DataView(bytes.buffer,48);
 if(d.getUint16(180,true)===0&&!Number.isFinite(d.getFloat32(52,true)))d.setFloat32(52,1,true);
 if(d.getUint16(190,true)===0&&!Number.isFinite(d.getFloat32(76,true)))d.setFloat32(76,0,true);
 const decoded=decodeAirBackgroundUniforms(bytes,{layout:"sdf264",edr});
 const header=new DataView(raw.buffer);
 return Object.freeze({capture,uniforms:decoded.uniforms,bleed:decoded.bleed,
  // Owned probe's logical bounds and graph scale, not a capture-size formula.
  geometry:Object.freeze({size:Object.freeze([2*header.getFloat32(0,true),2*header.getFloat32(4,true)]),backdropScale:kind==="dock"?.5:.25})});
}
export function nativeShellBinding(kind,scheme,sourceRect,edr=1){
 if(!Array.isArray(sourceRect)||sourceRect.length!==4||!sourceRect.every(Number.isFinite)||sourceRect[2]<=0||sourceRect[3]<=0)throw RangeError("Invalid native shell source rectangle");
 const decoded=nativeShellCapturedBinding(kind,scheme,edr);
 // Host logical coordinate map. Exact captured words remain accessible.
 const matrix=Object.freeze([1/sourceRect[2],0,0,-1/sourceRect[3]]);
 if(!matrix.every(Number.isFinite))throw RangeError("Shell source precision exhausted");
 const uniforms=Object.freeze({...decoded.uniforms,displacementMatrix:matrix});
 return Object.freeze({...decoded,uniforms});
}
// A fixed-source adapter, not an output-dependent optical cache. Build a
// continuous box-integration pyramid from the immutable input image only.
// Hosts can instead supply the actual native half/BGRA8 mip source.
const scenes=new WeakMap();
export function shellSourceFromScene(scene){
 if(!(scene instanceof ContinuousScene))throw TypeError("ContinuousScene required");
 const cached=scenes.get(scene);if(cached)return cached;
 const {width,height,step,origin}=scene;
 if(width>4096||height>4096||width*height>12_582_912)throw RangeError("Shell source budget exceeded");
 const rect=[origin[0]-step[0]/2,origin[1]-step[1]/2,width*step[0],height*step[1]];
 if(!rect.every(Number.isFinite)||rect[2]<=0||rect[3]<=0)throw RangeError("Invalid source extent");
 const premul=scene.rgba;for(let i=0;i<premul.length;i+=4){const a=premul[i+3];if(a<0||a>1)throw RangeError("Invalid shell source alpha");for(let k=0;k<3;k++)premul[i+k]*=a;}
 const base=new ContinuousScene(width,height,premul,{origin,step});
 const levels=[{width,height,values:premul}];
 let w=width,h=height;
 while((w>1||h>1)&&levels.length<12){
  w=Math.max(1,Math.floor(w/2));h=Math.max(1,Math.floor(h/2));
  const dx=rect[2]/w,dy=rect[3]/h,values=new Float64Array(w*h*4);
  // Same binary64 box integration; each destination axis repeats across
  // the other dimension. Hoist only its exact, immutable sparse terms.
  const ax=dx/2/step[0],ay=dy/2/step[1];
  if(!Number.isFinite(ax)||!Number.isFinite(ay))throw RangeError("Source lattice coordinates overflow");
  const terms=(n,count,left,delta,offset,scale,r)=>Array.from({length:count},(_,i)=>{
   const center=(left+(i+.5)*delta-offset)/scale;
   if(!Number.isFinite(center))throw RangeError("Source lattice coordinates overflow");
   return axisTerms(n,center-r,center+r);
  });
  if(ax===0&&ay===0){
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const c=base.box(rect[0]+(x+.5)*dx,rect[1]+(y+.5)*dy,dx/2,dy/2);
    c[3]=Math.max(0,Math.min(1,c[3]));values.set(c,(y*w+x)*4);
   }
  }else{
   const xs=terms(width,w,rect[0],dx,origin[0],step[0],ax),ys=terms(height,h,rect[1],dy,origin[1],step[1],ay);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const off=(y*w+x)*4;
    // Identical nested term order, rectangle summation and per-channel
    // accumulation. Float64Array stores exactly the same Number values.
    for(const [i,j,wx] of xs[x])for(const [k,l,wy] of ys[y]){
     const weight=wx*wy;
     for(let c=0;c<4;c++)values[off+c]+=weight*base.rect(i,j,k,l,c);
    }
    values[off+3]=Math.max(0,Math.min(1,values[off+3]));
   }
  }
  levels.push({width:w,height:h,values});
 }
 const result=Object.freeze({source:new AirMipSource(levels),sourceRect:Object.freeze(rect),edr:1});
 scenes.set(scene,result);return result;
}

// Exact CAColorMatrix words from the observed CASDFLayer vibrancy filters.
const VIBRANCY=Object.freeze({
 "notification-light": "3ee8993fe02d80bf16d9cebd000000006666663f075f98be9b55ff3e840dcfbd000000006666663f226c98be522780bf270fb33f000000006666663f0000000000000000000000000000803f00000000",
 "notification-dark": "7e8c2940121497bfd781f3bd000000009999193ef38eb3be7bf2e83f211ff4bd000000009999193e2aa9b3bef60697bfaa603840000000009999193e0000000000000000000000000000803f00000000",
 "notification-subdued-light": "3ee8993fe02d80bf16d9cebd000000006666663f075f98be9b55ff3e840dcfbd000000006666663f226c98be522780bf270fb33f000000006666663f0000000000000000000000000000803f00000000",
 "notification-subdued-dark": "7e8c2940121497bfd781f3bd000000009999193ef38eb3be7bf2e83f211ff4bd000000009999193e2aa9b3bef60697bfaa603840000000009999193e0000000000000000000000000000803f00000000",
 "dock-light": "6c78823fe3a51bbfb5157bbd000000006666263f6b0939bedd93173f917e7bbd000000006666263fa22339be559f1bbfa5bd913f000000006666263f0000000000000000000000000000803f00000000",
 "dock-dark": "1e859b3fce8892befaedebbc000000009999993e7b14aebd79c7813fb1bfecbc000000009999993ee848aebd976e92be67b3a23f000000009999993e0000000000000000000000000000803f00000000",
 "apps-light": "3ee8993fe02d80bf16d9cebd000000006666663f075f98be9b55ff3e840dcfbd000000006666663f226c98be522780bf270fb33f000000006666663f0000000000000000000000000000803f00000000",
 "apps-dark": "7e8c2940121497bfd781f3bd000000009999193ef38eb3be7bf2e83f211ff4bd000000009999193e2aa9b3bef60697bfaa603840000000009999193e0000000000000000000000000000803f00000000",
 "widget-light": "d781733fe02d00bf16d94ebd000000009999193f075f18be4772193ff2414fbd000000009999193f3e7918be522700bf0456863f000000009999193f0000000000000000000000000000803f00000000",
 "widget-dark": "151d813f13d024bf4aea84bd000000003333333f25e443bead690e3fb81e85bd000000003333333f5cfe43bef8c224bfae47913f000000003333333f0000000000000000000000000000803f00000000",
 "widget-subdued-light": "d781733fe02d00bf16d94ebd000000009999193f075f18be4772193ff2414fbd000000009999193f3e7918be522700bf0456863f000000009999193f0000000000000000000000000000803f00000000",
 "widget-subdued-dark": "151d813f13d024bf4aea84bd000000003333333f25e443bead690e3fb81e85bd000000003333333f5cfe43bef8c224bfae47913f000000003333333f0000000000000000000000000000803f00000000"
});

/** Retain the graph operands without inferring mask or native layer order. */
export function nativeShellVibrancy(kind,scheme){
 const key=kind+"-"+scheme;
 if(!Object.hasOwn(VIBRANCY,key))throw RangeError("Unknown native shell profile");
 const hex=VIBRANCY[key],bytes=Uint8Array.from(hex.match(/../g),x=>parseInt(x,16)),d=new DataView(bytes.buffer);
 return Object.freeze({kind,scheme,clampLimit:1,backdropAware:null,preserveHue:null,matrix:Object.freeze(Array.from({length:20},(_,i)=>d.getFloat32(i*4,true))),get bytes(){return bytes.slice();}});
}
/** Host-resolved coverage, sample and destination. Null graph flags are not guessed. */
export function nativeShellVibrancyQuery(kind,scheme,{sourceAlpha,sampled,destination,preserveHue}={}){
 if(!Array.isArray(destination)||typeof preserveHue!=="boolean")throw RangeError("Explicit shell destination and hue policy required");
 const c=nativeShellVibrancy(kind,scheme);
 const q={kind:"vibrant",sourceAlpha,sampled:Array.isArray(sampled)?[...sampled]:sampled,destination:[...destination],matrix:c.matrix,clampLimit:c.clampLimit,preserveHue};
 vibrantColorMatrix(q);
 Object.freeze(q.sampled);Object.freeze(q.destination);return Object.freeze(q);
}
export function nativeShellVibrantLayer(kind,scheme,operands){
 return vibrantColorMatrix(nativeShellVibrancyQuery(kind,scheme,operands));
}
