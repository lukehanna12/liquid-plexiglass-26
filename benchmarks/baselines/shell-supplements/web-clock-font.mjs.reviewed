// Pure outline consumer for the installed native clock font. No font file,
// glyph table, bitmap atlas or size interpolation is included in this library.
const finite=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
export function clockFontRequest(text,size){
 if(typeof text!=="string"||text.length>4096||!Number.isFinite(size)||size<=0||size>1e6)throw RangeError("Invalid clock text request");
 return Object.freeze({text,size,family:".SFNS",weight:0,host:"CoreText system UI regular"});
}
// A host supplies the actual CoreText run at the requested optical size. The
// original line/quad/cubic controls are translated only, never flattened.
export function clockFontPaths(run,origin=[0,0]){
 if(!run||run.schema!==1||run.font!==".SFNS-Regular"||!Number.isFinite(run.size)||run.size<=0||run.size>1e6||!finite(run.metrics,3)||!finite(origin,2)||!Array.isArray(run.glyphs)||run.glyphs.length>8192)throw RangeError("Invalid native clock run");
 let total=0;
 return Object.freeze(run.glyphs.map(g=>{
  if(!g||typeof g.font!=="string"||!finite(g.position,2)||!Array.isArray(g.contours))throw RangeError("Invalid clock glyph");
  const contours=g.contours.map(c=>{
   if(!Array.isArray(c)||!c.length)throw RangeError("Invalid glyph contour");
   for(let i=0;i<c.length;i++){const a=c[i],b=c[(i+1)%c.length];if(!Array.isArray(a)||!Array.isArray(b)||!finite(a.at(-1),2)||!finite(b[0],2)||!a.at(-1).every((v,k)=>v===b[0][k]))throw RangeError("Open or discontinuous native contour");}
   return Object.freeze(c.map(s=>{
    if(!Array.isArray(s)||s.length<2||s.length>4||!s.every(p=>finite(p,2))||++total>1000000)throw RangeError("Invalid glyph segment");
    return Object.freeze(s.map(p=>{const q=[p[0]+g.position[0]+origin[0],p[1]+g.position[1]+origin[1]];if(!q.every(Number.isFinite))throw RangeError("Clock coordinate overflow");return Object.freeze(q);}));
   }));
  });
  return Object.freeze({font:g.font,contours:Object.freeze(contours)});
 }));
}
// SVG path is resolution-independent, with normal nonzero fill. Keep glyphs
// separate so overlapping shaped runs do not incorrectly cancel each other.
export function clockFontSVGPaths(run,origin=[0,0]){
 return Object.freeze(clockFontPaths(run,origin).map(g=>g.contours.map(c=>{
  let d="M"+c[0][0].join(" ");
  for(const s of c)d+=(s.length===2?"L":s.length===3?"Q":"C")+s.slice(1).map(p=>p.join(" ")).join(" ");
  return d+"Z";
 }).join("")));
}
